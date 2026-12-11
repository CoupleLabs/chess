import Taro from '@tarojs/taro';
import { wechatSounds } from '../../src/audio/wechatSound';

export const playChessSound = wechatSounds(() => Taro.createInnerAudioContext(), '/sounds');
