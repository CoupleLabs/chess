import { wechatSounds } from '../../src/audio/wechatSound';

const muteKey = 'sky.sound.off';
export function soundEnabled() {
  try {
    return wx.getStorageSync(muteKey) !== true;
  } catch {
    return true;
  }
}
export function toggleSound() {
  wx.setStorageSync(muteKey, soundEnabled());
}
export const playChessSound = wechatSounds(() => wx.createInnerAudioContext(), 'sounds', soundEnabled);
