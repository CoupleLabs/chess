import Taro from '@tarojs/taro';
import { wechatSounds } from '../../src/audio/wechatSound';

export function soundEnabled() {
  try {
    return Taro.getStorageSync('sky.sound.off') !== true;
  } catch {
    return true;
  }
}
export const playChessSound = wechatSounds(() => Taro.createInnerAudioContext(), '/sounds', soundEnabled);
