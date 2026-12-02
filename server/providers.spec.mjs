import { test } from 'node:test';
import assert from 'node:assert/strict';
import { providers } from './providers.mjs';

test('网站和小程序使用各自 AppID，网站从授权资料补齐 UnionID', async () => {
  const env = {
    WX_WEB_APP_ID: 'site',
    WX_WEB_SECRET: 'test-site',
    WX_CALLBACK_URL: 'https://api.example.org/api/auth/wechat/web/callback',
    WX_MINI_APP_ID: 'mini',
    WX_MINI_SECRET: 'test-mini',
    WX_PLATFORM_ID: 'platform',
  };
  const calls = [];
  const wx = providers(env, async (url) => {
    calls.push(url);
    const answers = {
      '/sns/oauth2/access_token': { openid: 'site-user', access_token: 'private-token' },
      '/sns/userinfo': { openid: 'site-user', unionid: 'person' },
      '/sns/jscode2session': { openid: 'mini-user', unionid: 'person', session_key: 'private-key' },
    };
    return Response.json(answers[url.pathname]);
  });
  const authUrl = new URL(wx.authorize('one-time-state'));
  assert.equal(authUrl.searchParams.get('scope'), 'snsapi_login');
  assert.equal(authUrl.searchParams.get('redirect_uri'), env.WX_CALLBACK_URL);
  assert.deepEqual(await wx.web('code'), [
    ['wechat', 'site', 'site-user'],
    ['union', 'platform', 'person'],
  ]);
  assert.deepEqual(await wx.mini('code'), [
    ['wechat', 'mini', 'mini-user'],
    ['union', 'platform', 'person'],
  ]);
  assert.equal(calls[0].searchParams.get('appid'), 'site');
  assert.equal(calls[2].searchParams.get('appid'), 'mini');
});

test('真实 SMTP 适配器将验证码发送到本地测试收件箱', async (t) => {
  const { createServer } = await import('node:net');
  const { once } = await import('node:events');
  let message = '';
  const smtp = createServer((socket) => {
    socket.setEncoding('utf8');
    socket.write('220 local.test ESMTP\r\n');
    let buffer = '',
      reading = false;
    socket.on('data', (chunk) => {
      buffer += chunk;
      while (buffer.includes('\r\n')) {
        const end = buffer.indexOf('\r\n'),
          line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (reading && line !== '.') {
          message += line + '\n';
          continue;
        }
        if (reading) {
          reading = false;
          socket.write('250 queued\r\n');
        } else if (line.startsWith('EHLO')) socket.write('250-local.test\r\n250 8BITMIME\r\n');
        else if (line === 'DATA') {
          reading = true;
          socket.write('354 continue\r\n');
        } else if (line === 'QUIT') socket.end('221 bye\r\n');
        else socket.write('250 ok\r\n');
      }
    });
  });
  smtp.listen(0, '127.0.0.1');
  await once(smtp, 'listening');
  t.after(() => new Promise((resolve) => smtp.close(resolve)));
  await providers({
    SMTP_URL: 'smtp://127.0.0.1:' + smtp.address().port,
    MAIL_FROM: 'chess@example.org',
  }).send('student@example.org', '314159');
  assert.match(message, /To: student@example.org/);
  const body = message.split('\n\n').slice(1).join('\n\n').trim();
  const text = message.includes('Content-Transfer-Encoding: base64')
    ? Buffer.from(body, 'base64').toString()
    : body;
  assert.match(text, /314159/);
});

test('a standalone game can sign in before binding an Open Platform namespace',async()=>{
  const wx=providers({WX_MINI_APP_ID:'game',WX_MINI_SECRET:'secret'},
    async()=>Response.json({openid:'player',unionid:'unscoped'}));
  assert.ok(wx.methods.mini);
  assert.deepEqual(await wx.mini('code'),[['wechat','game','player']]);
});
