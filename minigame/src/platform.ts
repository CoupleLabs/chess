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
        timeout: 10000,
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
      content: editable ? '' : content,
      editable,
      placeholderText: editable ? content : undefined,
      success: (r) => resolve(r.confirm ? (editable ? (r.content ?? '').trim() : 'ok') : null),
      fail: () => reject(new Error('无法打开输入框，请重试。')),
    }),
  );
}
export const login = () =>
  new Promise<string>((resolve, reject) =>
    wx.login({
      success: (r) => resolve(r.code),
      fail: () => reject(new Error('微信登录未完成，请重试。')),
    }),
  );
