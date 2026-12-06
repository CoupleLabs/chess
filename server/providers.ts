import nodemailer from 'nodemailer';
import { type IdentityKey, requireValue } from './store.ts';

export function providers(env: NodeJS.ProcessEnv, request = fetch) {
  const { WX_MINI_APP_ID, WX_MINI_SECRET, WX_WEB_APP_ID, WX_WEB_SECRET, WX_PLATFORM_ID, WX_CALLBACK_URL } =
    env;
  const mail = env.SMTP_URL && nodemailer.createTransport(env.SMTP_URL, { from: env.MAIL_FROM });
  const methods = {
    email: !!(mail && env.MAIL_FROM),
    mini: !!(WX_MINI_APP_ID && WX_MINI_SECRET),
    web: !!(WX_WEB_APP_ID && WX_WEB_SECRET && WX_CALLBACK_URL),
  };
  async function wechat(path: string, args: Record<string, string>) {
    const url = new URL(path, 'https://api.weixin.qq.com');
    url.search = new URLSearchParams(args).toString();
    const response = await request(url, { signal: AbortSignal.timeout(10000) });
    const data: unknown = await response.json();
    requireValue(
      response.ok && typeof data === 'object' && data !== null &&
        !('errcode' in data && data.errcode) && 'openid' in data &&
        typeof data.openid === 'string' && data.openid,
      400,
      '微信授权未完成，请重新授权。',
    );
    return {
      openid: data.openid,
      unionid: 'unionid' in data && typeof data.unionid === 'string' ? data.unionid : undefined,
      access_token: 'access_token' in data && typeof data.access_token === 'string' ? data.access_token : undefined,
    };
  }
  function identities(app: string, data: { openid: string; unionid?: string }) {
    const keys: IdentityKey[] = [['wechat', app, data.openid]];
    if (data.unionid && WX_PLATFORM_ID) keys.push(['union', WX_PLATFORM_ID, data.unionid]);
    return keys;
  }
  return {
    methods,
    async send(email: string, code: string) {
      requireValue(mail && methods.email, 503, '邮箱登录尚未配置。');
      await mail.sendMail({
        to: email,
        subject: '棋境冒险登录验证码',
        text: '你的验证码为 ' + code + '，5 分钟内有效。请勿转发。',
      });
    },
    authorize(state: string) {
      requireValue(WX_WEB_APP_ID && WX_WEB_SECRET && WX_CALLBACK_URL, 503, '网站微信登录尚未配置。');
      return (
        'https://open.weixin.qq.com/connect/qrconnect?' +
        new URLSearchParams({
          appid: WX_WEB_APP_ID,
          redirect_uri: WX_CALLBACK_URL,
          response_type: 'code',
          scope: 'snsapi_login',
          state,
        }) +
        '#wechat_redirect'
      );
    },
    async web(code: string) {
      requireValue(WX_WEB_APP_ID && WX_WEB_SECRET && WX_CALLBACK_URL, 503, '网站微信登录尚未配置。');
      const data = await wechat('/sns/oauth2/access_token', {
        appid: WX_WEB_APP_ID,
        secret: WX_WEB_SECRET,
        code,
        grant_type: 'authorization_code',
      });
      // Some website grants expose UnionID only through the authorized profile endpoint.
      if (WX_PLATFORM_ID && !data.unionid && data.access_token) {
        const profile = await wechat('/sns/userinfo', {
          access_token: data.access_token,
          openid: data.openid,
        });
        requireValue(profile.openid === data.openid, 400, '微信授权身份不一致。');
        data.unionid = profile.unionid;
      }
      return identities(WX_WEB_APP_ID, data);
    },
    async mini(code: string) {
      requireValue(WX_MINI_APP_ID && WX_MINI_SECRET, 503, '小程序微信登录尚未配置。');
      return identities(
        WX_MINI_APP_ID,
        await wechat('/sns/jscode2session', {
          appid: WX_MINI_APP_ID,
          secret: WX_MINI_SECRET,
          js_code: code,
          grant_type: 'authorization_code',
        }),
      );
    },
  };
}
