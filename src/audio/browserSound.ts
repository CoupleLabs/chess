import { getPreferences } from '../preferences';
import move from '../assets/sounds/move.mp3';
import capture from '../assets/sounds/capture.mp3';
import invalid from '../assets/sounds/invalid.mp3';
import finish from '../assets/sounds/finish.mp3';
import type { ChessSound } from './chessSounds';

const files = { move, capture, invalid, finish };
const players = new Map<ChessSound, HTMLAudioElement>();
let active: HTMLAudioElement | undefined;

export function prepareChessSounds() {
  if (players.size || typeof Audio === 'undefined' || !new Audio().canPlayType('audio/mpeg')) return;
  for (const sound of Object.keys(files) as ChessSound[]) {
    const player = new Audio(files[sound]);
    player.preload = 'auto';
    player.volume = 0.85;
    players.set(sound, player);
  }
}

export function stopChessSound() {
  active?.pause();
}

export function playChessSound(sound: ChessSound) {
  if(!getPreferences().sound) return;
  const player = players.get(sound);
  if (!player) return;
  if (active && active !== player) active.pause();
  player.currentTime = 0;
  active = player;
  void player.play().catch(() => {
    // The browser can suspend audio when the tab or device is interrupted.
  });
}
