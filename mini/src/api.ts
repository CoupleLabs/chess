import Taro from '@tarojs/taro';
import { createWechatClient } from '../../src/account/wechatClient';
declare const CHESS_API_URL: string;
export const { request, credentials, saveSession } = createWechatClient({
  get: (key) => Taro.getStorageSync(key),
  set: (key, value) => Taro.setStorageSync(key, value),
  remove: (key) => Taro.removeStorageSync(key),
  send: (path, header, data) =>
    Taro.request({ url: CHESS_API_URL + path, method: data ? 'POST' : 'GET', header, data }),
});
