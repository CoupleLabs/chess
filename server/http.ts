import { learningService, recordEvent, weeklyPractice } from './learning.ts';
import { recoverProgress } from './recovery.ts';
import { storeBook, loadBook } from './exams.ts';
import { isIP } from 'node:net';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import type { providers as makeProviders } from './providers.ts';
import { type Store, type Session, type IdentityKey, requireValue, digest, token } from './store.ts';
import { identityService } from './identity.ts';

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  let length = 0;
  const chunks = [];
  for await (const chunk of req) {
    length += chunk.length;
    requireValue(length <= 512000, 413, '数据过大。');
    chunks.push(chunk);
  }
  let data: unknown;
  try {
    data = JSON.parse(Buffer.concat(chunks).toString() || '{}');
  } catch {
    /* validated below */
  }
  requireValue(data && typeof data === 'object' && !Array.isArray(data), 400, '请求格式错误。');
  return data as Record<string, unknown>;
}
export function accountServer({ store, providers, secret, webUrl, trustedProxy }: {
  store: Store;
  providers: ReturnType<typeof makeProviders>;
  secret: string;
  webUrl: string;
  trustedProxy?: string;
}) {
  const dailyPlan = learningService(store);
  const auth = identityService(store);
  const { run, one, all, transaction } = store;
  const origin = new URL(webUrl).origin;
  const secure = origin.startsWith('https:');
  requireValue(
    secure || ['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname),
    500,
    'Web 站点需要 HTTPS。',
  );
  requireValue(secret?.length >= 32, 500, 'AUTH_SECRET 至少需要 32 个字符。');
  async function handle(req: IncomingMessage, res: ServerResponse) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    const method = req.method;
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname.replace(/^\/api(?=\/)/, '');
    const post = (route: string) => method === 'POST' && path === route;
    const caller = req.headers.origin;
    if (caller) {
      requireValue(caller === origin, 403, '请求来源不匹配。');
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
    }
    if (method === 'OPTIONS') {
      res.setHeader(
        'Access-Control-Allow-Headers',
        'content-type,x-chess-client,x-chess-device,authorization',
      );
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.writeHead(204).end();
      return;
    }
    if (method === 'GET' && path === '/auth/device') {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ device: token() }));
      return;
    }
    const cookies = Object.fromEntries((req.headers.cookie ?? '').split(/; */).map((c) => c.split('=')));
    const cookiePrefix = secure ? '__Host-' : '';
    const cookie = (name: string, value: string, seconds: number) =>
      res.appendHeader(
        'Set-Cookie',
        cookiePrefix +
          name +
          '=' +
          value +
          '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
          seconds +
          (secure ? '; Secure' : ''),
      );
    const mini = req.headers['x-chess-client'] === 'mini';
    const client = mini ? 'mini' : 'web';
    if (method === 'POST') {
      requireValue(
        req.headers['x-chess-client'] === client &&
          req.headers['content-type']?.startsWith('application/json'),
        403,
        '缺少请求验证。',
      );
      requireValue(!mini || !caller, 403, '客户端来源无效。');
    }
    const body: Record<string, unknown> = method === 'POST' ? await readBody(req) : {};
    const access = mini
      ? req.headers.authorization?.replace(/^Bearer /, '')
      : cookies[cookiePrefix + 'chess_session'];
    const current =
      (access &&
        one<Session>(
          'SELECT * FROM sessions WHERE id=? AND client=? AND expires>?',
          digest(access),
          client,
          Date.now(),
        )) ||
      null;
    function signedIn() {
      requireValue(current, 401, '请先登录。');
      return current.account;
    }
    let device = mini ? req.headers['x-chess-device'] : cookies[cookiePrefix + 'chess_device'];
    if (!device && !mini) {
      device = token();
      cookie('chess_device', device, 86400);
    }
    const owner = digest(client + ':' + (device ?? ''));
    if (mini)
      requireValue(
        typeof device === 'string' && /^[a-zA-Z0-9_-]{24,128}$/.test(device),
        400,
        '设备凭证无效。',
      );
    function reply(data: unknown) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
    }
    function deliver<T extends { credentials?: { access: string; refresh: string | null } }>(data: T) {
      if (data.credentials && !mini) {
        cookie('chess_session', data.credentials.access, 7 * 86400);
        delete data.credentials;
      }
      reply(data);
    }
    const proof = (keys: IdentityKey[]) => store.issue('proof', owner, { keys, session: current?.id ?? null });
    const peer = req.socket.remoteAddress ?? '';
    const forwarded = req.headers['x-real-ip'];
    const source =
      trustedProxy && peer === trustedProxy && typeof forwarded === 'string' && isIP(forwarded)
        ? forwarded
        : peer;
    function checkIntent() {
      if (body.intent === 'link')
        requireValue(current && current.account === body.account, 401, '会话已过期，请重新登录。');
      if (body.intent === 'login') requireValue(!current, 409, '已有登录会话，请重新打开账户页。');
    }
    if (method === 'GET' && path === '/me')
      return reply({ account: current ? auth.describe(current.account) : null, methods: providers.methods });
    if (post('/auth/email/challenges')) {
      checkIntent();
      const email = String(body.email ?? '')
        .trim()
        .toLowerCase();
      requireValue(
        email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email),
        400,
        '请输入有效的邮箱地址。',
      );
      store.limit('email-source:' + source, 50, 3600000);
      store.limit('email-send:' + digest(email), 1, 60000);
      store.limit('email-hour:' + digest(email), 8, 3600000);
      const code = String(randomInt(100000, 1000000));
      const salt = token();
      const mac = createHmac('sha256', secret)
        .update(salt + code)
        .digest('hex');
      const id = store.issue('email', owner, { email, salt, mac, session: current?.id ?? null });
      try {
        await providers.send(email, code);
      } catch {
        run('DELETE FROM challenges WHERE id=?', digest(id));
        throw Object.assign(new Error('验证码邮件暂时无法发送，请稍后重试。'), { status: 503 });
      }
      run(
        "DELETE FROM challenges WHERE kind='email' AND owner=? AND json_extract(data,'$.email')=? AND rowid < (SELECT rowid FROM challenges WHERE id=?)",
        owner,
        email,
        digest(id),
      );
      return reply({ challenge: id });
    }
    if (post('/auth/email/verify')) {
      const row = store.challenge(body.challenge, 'email', owner);
      requireValue(row.tries < 5 && row.data.session === (current?.id ?? null), 400, '请重新获取验证码。');
      run('UPDATE challenges SET tries=tries+1 WHERE id=?', row.id);
      const mac = createHmac('sha256', secret)
        .update(row.data.salt + String(body.code))
        .digest('hex');
      requireValue(timingSafeEqual(Buffer.from(mac), Buffer.from(row.data.mac)), 400, '验证码不正确。');
      run('DELETE FROM challenges WHERE id=?', row.id);
      return reply({ proof: proof([['email', 'chess', row.data.email]]) });
    }
    if (post('/auth/wechat/mini')) {
      checkIntent();
      requireValue(mini && typeof body.code === 'string' && body.code.length <= 512, 400, '微信凭证无效。');
      store.limit('wx:' + source, 120, 60000);
      return reply({ proof: proof(await providers.mini(body.code)) });
    }
    if (post('/auth/wechat/web/start')) {
      checkIntent();
      requireValue(!mini, 400, '请在网页操作。');
      const state = store.issue('oauth', owner, { session: current?.id ?? null });
      return reply({ url: providers.authorize(state) });
    }
    if (method === 'GET' && path === '/auth/wechat/web/callback') {
      let result;
      try {
        const row = store.challenge(url.searchParams.get('state'), 'oauth', owner);
        requireValue(row.data.session === (current?.id ?? null), 409, '会话已变更。');
        run('DELETE FROM challenges WHERE id=?', row.id);
        const code = url.searchParams.get('code');
        requireValue(code, 400, '微信授权已取消。');
        result = { proof: proof(await providers.web(code)) };
      } catch {
        result = { error: '微信授权已取消或过期，请重试。' };
      }
      cookie('chess_result', store.issue('result', owner, result), 300);
      res.writeHead(303, { Location: webUrl.split('#')[0] + '#account' }).end();
      return;
    }
    if (post('/auth/wechat/web/result')) {
      if (!cookies[cookiePrefix + 'chess_result']) return reply({});
      cookie('chess_result', '', 0);
      const row = store.challenge(cookies[cookiePrefix + 'chess_result'], 'result', owner);
      run('DELETE FROM challenges WHERE id=?', row.id);
      return reply(row.data);
    }
    if (post('/auth/finish')) return deliver(auth.finish(body, owner, current, client));
    if (post('/auth/refresh')) {
      requireValue(mini, 400, '请重新登录。');
      return deliver({ credentials: auth.rotate(body.refresh) });
    }
    if (post('/auth/logout')) {
      if (current) run('DELETE FROM sessions WHERE id=?', current.id);
      if (mini && body.refresh) run('DELETE FROM sessions WHERE refresh=?', digest(String(body.refresh)));
      if (!mini) {
        cookie('chess_session', '', 0);
        cookie('chess_device', '', 0);
        cookie('chess_result', '', 0);
      }
      return reply({});
    }
    if (post('/auth/unlink')) {
      requireValue(current, 401, '请先登录。');
      const account = current.account;
      requireValue(Date.now() - current.verified < 300000, 403, '请先重新验证当前登录方式。');
      requireValue(body.kind === 'wechat' || body.kind === 'email', 400, '登录方式无效。');
      const info = auth.describe(account);
      requireValue(info.wechat && info.emails.length, 409, '请先添加另一种登录方式。');
      run(
        body.kind === 'email'
          ? "DELETE FROM identities WHERE account=? AND kind='email'"
          : "DELETE FROM identities WHERE account=? AND kind IN ('wechat','union')",
        account,
      );
      run('DELETE FROM sessions WHERE account=? AND id!=?', account, current.id);
      return reply({ account: auth.describe(account) });
    }
    if (post('/auth/pair/start')) {
      requireValue(!current, 400, '请从未登录的设备发起。');
      const linkedProof = body.proof ?? null;
      if (linkedProof != null) {
        requireValue(typeof linkedProof === 'string', 400, '验证凭证无效。');
        store.challenge(linkedProof, 'proof', owner);
      }
      requireValue(!mini || linkedProof, 400, '请先验证微信身份。');
      store.limit('pair-start:' + source, 30, 60000);
      const code = String(randomInt(10000000, 100000000));
      const request = store.issue('pair', owner, {
        code: digest(code),
        linkedProof,
        client,
        device: String(req.headers['user-agent'] ?? '').slice(0, 100),
      });
      return reply({ request, code });
    }
    if (post('/auth/pair/inspect') || post('/auth/pair/approve')) {
      requireValue(current, 401, '请先登录。');
      requireValue(typeof body.code === 'string' && /^\d{8}$/.test(body.code), 400, '请输入网页上的八位配对码。');
      store.limit('pair-try:' + current.account, 15, 60000);
      const rows = all<{ id: string; data: string }>(
        "SELECT * FROM challenges WHERE kind='pair' AND expires>? AND json_extract(data,'$.code')=?",
        Date.now(),
        digest(body.code),
      );
      requireValue(rows.length === 1, 400, '配对码已失效。');
      const row = rows[0],
        data = JSON.parse(row.data);
      requireValue(client !== data.client, 400, '请在另一端确认。');
      requireValue(!data.account, 409, '已确认。');
      if (data.linkedProof)
        requireValue(current.verified > Date.now() - 300000, 403, '请先重新验证当前登录方式。');
      if (post('/auth/pair/approve'))
        run(
          'UPDATE challenges SET data=? WHERE id=?',
          JSON.stringify({ ...data, account: current.account }),
          row.id,
        );
      return reply({ website: origin, device: data.device, link: !!data.linkedProof });
    }
    if (post('/auth/pair/cancel')) {
      run(
        "DELETE FROM challenges WHERE kind='pair' AND owner=? AND id=?",
        owner,
        digest(String(body.request)),
      );
      return reply({});
    }
    if (post('/auth/pair/poll')) {
      requireValue(!current, 400, '请重新发起。');
      const row = store.challenge(body.request, 'pair', owner);
      if (!row.data.account) return reply({ pending: true });
      run('DELETE FROM challenges WHERE id=?', row.id);
      if (row.data.linkedProof)
        return deliver(
          auth.finish({ proofs: [row.data.linkedProof] }, owner, null, client, row.data.account),
        );
      requireValue(one('SELECT id FROM accounts WHERE id=?', row.data.account), 409, '账户已变更。');
      return deliver({
        account: auth.describe(row.data.account),
        credentials: auth.session(row.data.account, 'web', 0),
      });
    }
    const account = signedIn();
    function nickname(value: unknown) {
      const name = typeof value === 'string' && value.trim();
      requireValue(name && [...name].length <= 24, 400, '请输入 1 至 24 个字符的昵称。');
      return name;
    }
    function createLearner(name: string) {
      const id = randomUUID();
      run('INSERT INTO learners VALUES(?,?,?)', id, account, name);
      return { id, name };
    }
    if (path === '/me/learners') {
      if (method === 'GET') return reply(auth.learners(account));
      if (method === 'POST') return reply(createLearner(nickname(body.name)));
    }
    if (post('/me/learners/default')) {
      // Two devices may complete the first sign-in together or retry a lost reply.
      return reply(transaction(() => auth.learners(account)[0] ?? createLearner(nickname(body.name))));
    }
    const rename = /^\/me\/learners\/([\w-]+)\/name$/.exec(path);
    if (method === 'POST' && rename) {
      const name = nickname(body.name);
      const update = run('UPDATE learners SET name=? WHERE id=? AND account=?', name, rename[1], account);
      requireValue(update.changes === 1, 404, '未找到棋手档案。');
      return reply({ id: rename[1], name });
    }
    const learning = /^\/me\/learners\/([\w-]+)\/(daily-plan|practice-events|weekly-practice)$/.exec(path);
    if (learning) {
      const [, learner, route] = learning;
      requireValue(one('SELECT id FROM learners WHERE id=? AND account=?', learner, account), 404, '未找到学员。');
      if (route === 'weekly-practice') {
        requireValue(method === 'GET', 405, '请使用 GET 读取周报。');
        return reply(weeklyPractice(store, learner));
      }
      requireValue(method === 'POST', 405, '请使用 POST 提交练习。');
      if (route === 'daily-plan') return reply(await dailyPlan(learner, body));
      recordEvent(store, learner, body);
      return reply({ saved: true });
    }
    const recovery = /^\/me\/learners\/([\w-]+)\/recover$/.exec(path);
    if (method === 'POST' && recovery) return reply(recoverProgress(store, account, recovery[1], body));
    const match = /^\/me\/learners\/([\w-]+)\/progress$/.exec(path);
    if (match) {
      const learner = match[1];
      requireValue(
        one('SELECT id FROM learners WHERE id=? AND account=?', learner, account),
        404,
        '未找到学员。',
      );
      if (method === 'GET')
        return reply(
          Object.fromEntries(
            all<{ slot: string; version: number; data: string }>('SELECT * FROM progress WHERE learner=?', learner).map((row) => [
              row.slot,
              {
                version: row.version,
                value:
                  row.slot === 'chess.academy.v1'
                    ? loadBook(store, learner, JSON.parse(row.data))
                    : JSON.parse(row.data),
              },
            ]),
          ),
        );
      if (method === 'POST') {
        const { slot, version, op, value } = body;
        requireValue(
          typeof slot === 'string' &&
            /^[a-zA-Z0-9.-]{1,80}$/.test(slot) &&
            typeof version === 'number' && Number.isSafeInteger(version) &&
            version >= 0 &&
            typeof op === 'string' &&
            /^[\w-]{12,100}$/.test(op) &&
            typeof value === 'string',
          400,
          '进度格式无效。',
        );
        const hash = digest(JSON.stringify([slot, version, value]));
        const saved = transaction(() => {
          const previous = one<{ hash: string; version: number }>('SELECT hash,version FROM writes WHERE learner=? AND op=?', learner, op);
          if (previous) {
            requireValue(previous.hash === hash, 409, '提交编号已使用。');
            return previous.version;
          }
          const row = one<{ version: number }>('SELECT version FROM progress WHERE learner=? AND slot=?', learner, slot);
          requireValue((row?.version ?? 0) === version, 409, '另一台设备已更新进度，请重新载入。');
          const storedValue = slot === 'chess.academy.v1' ? storeBook(store, learner, value) : value;
          run(
            'INSERT INTO progress VALUES(?,?,?,?) ON CONFLICT(learner,slot) DO UPDATE SET version=excluded.version,data=excluded.data',
            learner,
            slot,
            version + 1,
            JSON.stringify(storedValue),
          );
          run('INSERT INTO writes VALUES(?,?,?,?)', learner, op, hash, version + 1);
          return version + 1;
        });
        return reply({ version: saved });
      }
    }
    requireValue(false, 404, '接口不存在。');
  }
  const server = createServer((req, res) =>
    handle(req, res).catch((error) => {
      res.writeHead(error.status ?? 500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: error.status ? error.message : '账户服务暂时不可用。' }));
    }),
  );
  const timer = setInterval(() => store.cleanup(), 60000).unref();
  server.on('close', () => clearInterval(timer));
  return server;
}
