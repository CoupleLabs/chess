import { wechatSounds } from '../../src/audio/wechatSound';

export const playChessSound = wechatSounds(() => wx.createInnerAudioContext(), 'sounds');
