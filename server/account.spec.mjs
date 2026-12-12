import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { accountServer } from './http.ts';
import { openStore, token, digest } from './store.ts';

async function setup(t) {
  const store = openStore(':memory:'),
    mail = new Map();
  const server = accountServer({
    store,
    secret: token(),
    webUrl: 'http://localhost:5173/chess/',
    providers: {
      methods: { web: true, mini: true, email: true },
      async send(email, code) {
        mail.set(email, code);
      },
      authorize: (state) => 'https://open.weixin.qq.com/?state=' + state,
      async web(code) {
        assert.equal(code, 'verified');
        return [
          ['wechat', 'web', 'web-id'],
          ['union', 'platform', 'shared'],
        ];
      },
      async mini(code) {
        return code === 'verified'
          ? [
              ['wechat', 'mini', 'mini-id'],
              ['union', 'platform', 'shared'],
            ]
          : [['wechat', 'mini', code]];
      },
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    store.db.close();
  });
  function client(type = 'web') {
    const cookies = {},
      device = token();
    let access, refresh;
    async function call(path, data, options = {}) {
      const r = await fetch('http://127.0.0.1:' + server.address().port + '/api' + path, {
        redirect: 'manual',
        method: data ? 'POST' : 'GET',
        headers: {
          'content-type': 'application/json',
          'x-chess-client': type,
          'x-chess-device': device,
          ...(access ? { authorization: 'Bearer ' + access } : {}),
          cookie: Object.entries(cookies)
            .map((x) => x.join('='))
            .join('; '),
          ...options,
        },
        body: data ? JSON.stringify(data) : undefined,
      });
      for (const h of r.headers.getSetCookie()) {
        const [key, value] = h.split(';')[0].split('=');
        cookies[key] = value;
      }
      const result = await r.json().catch(() => ({}));
      if (result.credentials) {
        access = result.credentials.access;
        refresh = result.credentials.refresh;
      }
      return { status: r.status, ...result };
    }
    const finish = (proofs, params = {}) => call('/auth/finish', { proofs, ...params });
    async function emailProof(email) {
      const { challenge } = await call('/auth/email/challenges', { email });
      const { proof } = await call('/auth/email/verify', { challenge, code: mail.get(email) });
      assert.ok(proof);
      return proof;
    }
    async function webProof() {
      const { url } = await call('/auth/wechat/web/start', {});
      const state = new URL(url).searchParams.get('state');
      assert.equal((await call('/auth/wechat/web/callback?code=verified&state=' + state)).status, 303);
      return (await call('/auth/wechat/web/result', {})).proof;
    }
    return { call, finish, emailProof, webProof, refresh: () => refresh };
  }
  return { client, store, mail };
}
test('邮箱账户绑定网站微信后，小程序续学，网站扫码返回同一账户', async (t) => {
  const { client } = await setup(t),
    web = client(),
    mini = client('mini');
  const proof = await web.emailProof('owner@example.org');
  assert.equal((await web.finish([proof])).next, 'choose');
  const { account } = await web.finish([proof], { create: true });
  const learner = await web.call('/me/learners', { name: '小骑士' });
  assert.equal((await web.finish([await web.webProof()])).account.id, account.id);
  const wx = await mini.call('/auth/wechat/mini', { code: 'verified' });
  const connected = await mini.finish([wx.proof]);
  assert.equal(connected.account.learners[0].id, learner.id);
  const path = '/me/learners/' + learner.id + '/progress';
  const write = { slot: 'chess.mate-in-one.v1', op: token(), version: 0, value: '{"level":0,"wins":[]}' };
  assert.equal((await mini.call(path, write)).version, 1);
  assert.equal((await mini.call(path, write)).version, 1);
  assert.equal((await web.call(path, { ...write, op: token() })).status, 409);
  assert.equal((await web.call(path))[write.slot].version, 1);
  const other = client();
  await other.finish([await other.emailProof('other@example.org')], { create: true });
  assert.equal((await other.call(path)).status, 404);
  assert.equal((await other.call(path, write)).status, 404);
  await web.call('/auth/logout', {});
  assert.equal((await web.finish([await web.webProof()])).account.id, account.id);
});
test('家长周报按北京时间周一开始，保留每天首次答案与首次成功的帮助方式，限制学员访问', async t => {
  const { client } = await setup(t);
  const web = client(), other = client();
  const now = Date.parse('2026-12-08T09:00:00+08:00');
  t.mock.method(Date, 'now', () => now);
  await web.finish([await web.webProof()], { create: true });
  await other.finish([await other.emailProof('other@example.org')], { create: true });
  const learner = await web.call('/me/learners', { name: '小骑士' });
  const sibling = await web.call('/me/learners', { name: '小象' });
  const base = '/me/learners/' + learner.id;
  const report = base + '/weekly-practice';
  const task = 'academy/meadow/safe-capture';
  const play = (at, correct, assistance) => web.call(base + '/practice-events', {
    id: token(), task, correct, assistance, at,
  });
  const monday = Date.parse('2026-12-07T00:00:00+08:00');
  await play(monday - 1, true, 'none');
  await play(monday + 1, true, 'demo');
  await play(monday, false, 'none');
  await play(monday + 2, true, 'none');
  await play(now, false, 'none');
  assert.deepEqual(await web.call(report), {
    status: 200, start: '2026-12-07', today: '2026-12-08',
    rows: [
      { task, day: '2026-12-07', firstCorrect: 0, completed: 1, assistance: 'demo' },
      { task, day: '2026-12-08', firstCorrect: 0, completed: 0, assistance: null },
    ],
  });
  assert.equal((await other.call(report)).status, 404);
  assert.deepEqual((await web.call('/me/learners/' + sibling.id + '/weekly-practice')).rows, []);
});
test('网页补传的历史题可在小游戏复习，两端共用题单和理由', async (t) => {
  const { client } = await setup(t);
  const web = client(), mini = client('mini');
  await web.finish([await web.webProof()], { create: true });
  const learner = await web.call('/me/learners', { name: '小骑士' });
  const wx = await mini.call('/auth/wechat/mini', { code: 'verified' });
  await mini.finish([wx.proof]);
  const path = '/me/learners/' + learner.id;
  const task = 'academy/past/one';
  const event = { id: token(), task, correct: true, assistance: 'demo', at: Date.now() - 45 * 86400000 };
  assert.equal((await web.call(path + '/practice-events', event)).saved, true);
  const candidates = ['academy/previous/one', 'academy/new/two', 'mate/one', 'mate/two'];
  const daily = path + '/daily-plan';
  for (const invalid of [{ current: [task] }, { current: ['mate/one'] }, { reviewCandidates: ['exam/one'] }])
    assert.equal((await mini.call(daily, { candidates, ...invalid })).status, 400);
  const plan = await mini.call(daily, { candidates, reviewCandidates: [task], current: ['academy/new/two'] });
  assert.deepEqual(plan.tasks, [task, 'academy/new/two', 'mate/one']);
  assert.equal(plan.reasons[task], '上次看过示范');
  assert.deepEqual(await web.call(daily, { candidates }), plan);
});

test('无 UnionID 时邮箱证明可关联；两个已有账户须确认后才合并并撤销旧会话', async (t) => {
  const { client, store } = await setup(t),
    web = client(),
    mini = client('mini'),
    second = client('mini');
  const wx = await mini.call('/auth/wechat/mini', { code: 'only-mini' });
  const a = (await mini.finish([wx.proof], { create: true })).account;
  await mini.call('/me/learners', { name: '同名' });
  const b = (await web.finish([await web.emailProof('two@example.org')], { create: true })).account;
  const l = await web.call('/me/learners', { name: '同名' });
  const foreign = await mini.emailProof('second@example.org');
  await mini.finish([foreign]); // binds a new, verified address to the current account
  const p = (await second.call('/auth/wechat/mini', { code: 'only-mini' })).proof;
  assert.equal((await second.finish([p])).account.id, a.id);
  const sourceProof = (await mini.call('/auth/wechat/mini', { code: 'only-mini' })).proof;
  // Advance the email resend window before verifying the second account again.
  store.run('UPDATE limits SET expires=0 WHERE id=?', 'email-send:' + digest('two@example.org'));
  const targetProof = await mini.emailProof('two@example.org');
  const conflict = await mini.finish([sourceProof, targetProof]);
  assert.equal(conflict.next, 'merge');
  assert.equal(conflict.accounts.length, 2);
  assert.equal((await web.call('/me')).account.id, b.id);
  assert.equal((await mini.finish([sourceProof, targetProof], { merge: true })).status, 400);
  const merged = await mini.finish([sourceProof, targetProof], { merge: conflict.mergeToken });
  assert.equal((await mini.finish([sourceProof, targetProof], { merge: conflict.mergeToken })).next, 'done');
  assert.equal(merged.account.id, a.id);
  assert.equal(merged.account.learners.length, 2);
  assert.ok(merged.account.learners.some((x) => x.id === l.id));
  assert.equal((await web.call('/me')).account, null);
  assert.equal((await second.call('/me')).account, null);
});
test('邮箱挑战限次、过期、单次使用与浏览器来源检查', async (t) => {
  const { client, store, mail } = await setup(t),
    a = client(),
    b = client();
  const email = 'test@example.org',
    { challenge } = await a.call('/auth/email/challenges', { email });
  assert.equal((await a.call('/auth/email/challenges', { email })).status, 429);
  assert.equal((await b.call('/auth/email/verify', { challenge, code: mail.get(email) })).status, 400);
  for (let i = 0; i < 5; i++)
    assert.equal((await a.call('/auth/email/verify', { challenge, code: '000000' })).status, 400);
  assert.equal((await a.call('/auth/email/verify', { challenge, code: mail.get(email) })).status, 400);
  const p = await a.emailProof('fresh@example.org');
  assert.equal((await b.finish([p], { create: true })).status, 400);
  assert.equal((await a.finish([p], { create: true })).status, 200);
  assert.equal((await a.finish([p])).status, 400);
  assert.equal((await a.call('/auth/logout', {}, { origin: 'https://foreign.example' })).status, 403);
  const expired = await a.emailProof('expired@example.org');
  store.run('UPDATE challenges SET expires=0 WHERE id=?', digest(expired));
  assert.equal((await a.finish([expired])).status, 400);
});
test('OAuth state 绑定浏览器，仅有效回调签发证明；刷新令牌使用一次', async (t) => {
  const { client } = await setup(t),
    web = client(),
    foreign = client(),
    mini = client('mini');
  const start = await web.call('/auth/wechat/web/start', {}),
    state = new URL(start.url).searchParams.get('state');
  const callback = '/auth/wechat/web/callback?code=verified&state=' + state;
  await foreign.call(callback);
  assert.ok((await foreign.call('/auth/wechat/web/result', {})).error);
  await web.call(callback);
  assert.ok((await web.call('/auth/wechat/web/result', {})).proof);
  await web.call(callback);
  assert.ok((await web.call('/auth/wechat/web/result', {})).error);
  const wx = await mini.call('/auth/wechat/mini', { code: 'verified' });
  await mini.finish([wx.proof], { create: true });
  const old = mini.refresh();
  assert.ok((await mini.call('/auth/refresh', { refresh: old })).credentials);
  assert.equal((await mini.call('/auth/refresh', { refresh: old })).status, 401);
});
test('手机网页配对需要小程序确认，仅原浏览器可兑换一次', async (t) => {
  const { client } = await setup(t),
    web = client(),
    other = client(),
    mini = client('mini');
  const wx = await mini.call('/auth/wechat/mini', { code: 'verified' });
  const { account } = await mini.finish([wx.proof], { create: true });
  const { code, request } = await web.call('/auth/pair/start', {});
  assert.ok((await web.call('/auth/pair/poll', { request })).pending);
  assert.equal((await mini.call('/auth/pair/inspect', { code })).website, 'http://localhost:5173');
  await mini.call('/auth/pair/approve', { code });
  assert.equal((await other.call('/auth/pair/poll', { request })).status, 400);
  assert.equal((await web.call('/auth/pair/poll', { request })).account.id, account.id);
  assert.equal((await web.call('/auth/pair/poll', { request })).status, 400);
});
test('缺少 UnionID 时，已登录的网页可以确认新小程序身份，取消的配对码失效', async (t) => {
  const { client } = await setup(t),
    web = client(),
    mini = client('mini');
  const a = (await web.finish([await web.emailProof('link@example.org')], { create: true })).account;
  const { proof } = await mini.call('/auth/wechat/mini', { code: 'no-union' });
  const cancelled = await mini.call('/auth/pair/start', { proof });
  await mini.call('/auth/pair/cancel', { request: cancelled.request });
  assert.equal((await web.call('/auth/pair/approve', { code: cancelled.code })).status, 400);
  const pair = await mini.call('/auth/pair/start', { proof });
  assert.equal((await web.call('/auth/pair/inspect', { code: pair.code })).link, true);
  await web.call('/auth/pair/approve', { code: pair.code });
  const result = await mini.call('/auth/pair/poll', { request: pair.request });
  assert.equal(result.account.id, a.id);
  const again = client('mini'),
    verified = await again.call('/auth/wechat/mini', { code: 'no-union' });
  assert.equal((await again.finish([verified.proof])).account.id, a.id);
});
test('会话过期后的绑定请求需要重新登录，解绑时保留最后一种登录方式', async (t) => {
  const { client, store } = await setup(t),
    web = client();
  const a = (await web.finish([await web.webProof()], { create: true })).account;
  assert.equal((await web.call('/auth/unlink', { kind: 'wechat' })).status, 409);
  store.run('UPDATE sessions SET verified=0');
  const email = await web.emailProof('bind@example.org');
  assert.equal((await web.finish([email])).status, 403);
  const wx = await web.webProof();
  await web.finish([wx, email]);
  assert.equal((await web.call('/auth/unlink', { kind: 'wechat' })).account.wechat, false);
  await web.call('/auth/logout', {});
  assert.equal((await web.call('/auth/wechat/web/start', { intent: 'link', account: a.id })).status, 401);
});
test('续考草稿按 attemptId 提交一次，网络重试保留原成绩', async (t) => {
  const { client, store } = await setup(t),
    web = client();
  await web.finish([await web.webProof()], { create: true });
  const learner = await web.call('/me/learners', { name: '验收学员' }),
    path = '/me/learners/' + learner.id + '/progress';
  const attempt = {
    attemptId: token(),
    stage: 'meadow',
    questions: ['a', 'b', 'c', 'd'],
    answers: [{ text: 'a', correct: true }],
  };
  const book = { stage: 'meadow', chapter: 'base', learned: [], mistakes: [], results: [], draft: attempt };
  const slot = 'chess.academy.v1';
  assert.equal(
    (await web.call(path, { slot, version: 0, op: token(), value: JSON.stringify(book) })).version,
    1,
  );
  assert.deepEqual(JSON.parse((await web.call(path))[slot].value).draft, attempt);
  const result = { ...attempt, answers: Array(4).fill(attempt.answers[0]), date: '2026-12-01T00:00:00Z' };
  const completed = { ...book, draft: null, results: [result] };
  const write = { slot, version: 1, op: token(), value: JSON.stringify(completed) };
  await web.call(path, write);
  assert.equal((await web.call(path, write)).version, 2);
  assert.equal(store.one('SELECT count(*) AS n FROM attempts').n, 1);
  assert.deepEqual(JSON.parse((await web.call(path))[slot].value), completed);
  result.date = 'changed';
  assert.equal(
    (await web.call(path, { ...write, version: 2, op: token(), value: JSON.stringify(completed) })).status,
    409,
  );
});
test('冲突副本可重复恢复，原学员保留云端版本', async (t) => {
  const { client } = await setup(t),
    web = client();
  await web.finish([await web.webProof()], { create: true });
  const learner = await web.call('/me/learners', { name: '小马' }),
    base = '/me/learners/' + learner.id;
  await web.call(base + '/progress', { op: token(), version: 0, slot: 'lesson', value: 'cloud' });
  const edit = { op: token(), edits: [{ slot: 'lesson', value: 'device' }] };
  const copy = await web.call(base + '/recover', edit);
  assert.equal((await web.call(base + '/recover', edit)).id, copy.id);
  assert.equal((await web.call('/me/learners/' + copy.id + '/progress')).lesson.value, 'device');
  assert.equal((await web.call(base + '/progress')).lesson.value, 'cloud');
});

test('默认棋手档案在并发登录时只创建一次，改名保留进度且限于本人', async t => {
  const { client } = await setup(t);
  const a = client('mini'), b = client('mini');
  for (const [c, code] of [[a, 'player-a'], [b, 'player-b']]) {
    const { proof } = await c.call('/auth/wechat/mini', { code });
    await c.finish([proof], { create: true });
  }
  const first = () => a.call('/me/learners/default', { name: '微信小马' });
  const [profile, again] = await Promise.all([first(), first()]);
  assert.deepEqual(again, profile);
  assert.equal(profile.status, 200);
  assert.equal((await a.call('/me')).account.learners.length, 1);
  const path = '/me/learners/' + profile.id;
  await a.call(path + '/progress', { slot: 'chess.study-section', value: 'mate', version: 0, op: token() });
  assert.equal((await b.call(path + '/name', { name: '陌生人' })).status, 404);
  assert.equal((await a.call(path + '/name', { name: '  ' })).status, 400);
  assert.deepEqual(await a.call(path + '/name', { name: '棋棋' }), { status: 200, id: profile.id, name: '棋棋' });
  assert.equal((await first()).name, '棋棋');
  assert.equal((await a.call(path + '/progress'))['chess.study-section'].value, 'mate');
});
