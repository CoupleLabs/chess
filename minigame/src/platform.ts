import { createWechatClient } from '../../src/account/wechatClient';
declare const CHESS_API_URL: string;

const authKey = (key: string) => CHESS_API_URL + ':' + key;

export const api = createWechatClient({
  get: (key) => wx.getStorageSync(authKey(key)),
  set: (key, value) => wx.setStorageSync(authKey(key), value),
  remove: (key) => wx.removeStorageSync(authKey(key)),
  send: (path, header, data) =>
    new Promise((resolve, reject) =>
      wx.request({
        url: CHESS_API_URL + path,
        method: data ? 'POST' : 'GET',
        header,
        data,
        timeout: path === '/auth/logout' ? 3500 : path.endsWith('/daily-plan') ? 18000 : 10000,
        success: (r) => resolve({ statusCode: r.statusCode, data: r.data }),
        fail: () => reject(new Error('无法连接账户服务，请检查网络和接口域名。')),
      }),
    ),
});
export const disk = {
  getItem: (key: string) => (wx.getStorageSync(key) as string) || null,
  setItem: (key: string, value: string) => wx.setStorageSync(key, value),
  removeItem: (key: string) => wx.removeStorageSync(key),
};
export const guest = {
  getItem: (key: string) => disk.getItem('chess.guest.' + key),
  setItem: (key: string, value: string) => disk.setItem('chess.guest.' + key, value),
};
export function modal(title: string, content: string, editable = false): Promise<string | null> {
  return new Promise((resolve, reject) =>
    wx.showModal({
      title,
      ...(editable ? { editable: true, placeholderText: content } : { content }),
      success: (r) => resolve(r.confirm ? (editable ? (r.content ?? '').trim() : 'ok') : null),
      fail: (error) => {
        if (error.errMsg?.includes('cancel')) resolve(null);
        else reject(new Error(editable ? '暂时无法输入，请稍后重试。' : '暂时无法确认，请稍后重试。'));
      },
    }),
  );
}
export const login = () =>
  new Promise<string>((resolve, reject) =>
    wx.login({
      timeout: 10000,
      success: (r) => r.code ? resolve(r.code) : reject(new Error('未取得微信登录凭证，请重试。')),
      fail: () => reject(new Error('微信登录未完成，请重试。')),
    }),
  );

// Only read previously granted data after the player asks to use their nickname.
export function authorizedNickname(): Promise<string | undefined> {
  return new Promise(resolve => {
    if (!wx.getSetting || !wx.getUserInfo) { resolve(undefined); return; }
    wx.getSetting({
      success: r => {
        if (!r.authSetting?.['scope.userInfo']) { resolve(undefined); return; }
        wx.getUserInfo({
          withCredentials: false, lang: 'zh_CN',
          success: info => resolve(gameNickname(info.userInfo?.nickName)),
          fail: () => resolve(undefined),
        });
      },
      fail: () => resolve(undefined),
    });
  });
}

export function gameNickname(value: string | undefined) {
  const name = value?.trim();
  return name && name !== '微信用户' ? [...name].slice(0, 24).join('') : undefined;
}

export function installPrivacyPrompt() {
  // WeChat invokes this callback with its event reporter. The bundled SDK
  // typings currently describe the callback parameter as GeneralCallbackResult.
  type Report = (value: { event: 'exposureAuthorization' | 'agree' | 'disagree' }) => void;
  wx.onNeedPrivacyAuthorization?.(callback => {
    if (typeof callback !== 'function') return;
    const report = callback as Report;
    function show() {
      wx.showActionSheet({
        alertText: '棋境冒险使用你授权的昵称来显示棋手证。请选择是否同意隐私保护指引。',
        itemList: ['查看隐私保护指引', '同意并继续', '不同意'],
        success: choice => {
          if (choice.tapIndex === 0) {
            wx.openPrivacyContract({ success: show, fail: () => report({ event: 'disagree' }) });
          } else {
            report({ event: choice.tapIndex === 1 ? 'agree' : 'disagree' });
          }
        },
        fail: () => report({ event: 'disagree' }),
      });
      report({ event: 'exposureAuthorization' });
    }
    show();
  });
}
