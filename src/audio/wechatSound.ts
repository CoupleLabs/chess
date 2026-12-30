import type { ChessSound } from './chessSounds';

interface SoundPlayer {
  src: string;
  volume: number;
  stop(): void;
  play(): void;
}

export function wechatSounds(create: () => SoundPlayer, directory: string, enabled = () => true) {
  const players = new Map<ChessSound, SoundPlayer>();
  let active: SoundPlayer | undefined;
  return (sound: ChessSound) => {
    if (!enabled()) return;
    try {
      let player = players.get(sound);
      if (!player) {
        player = create();
        player.src = directory + '/' + sound + '.mp3';
        player.volume = 0.85;
        players.set(sound, player);
      }
      active?.stop();
      active = player;
      player.play();
    } catch {
      // A device without audio output can still process the move normally.
    }
  };
}
