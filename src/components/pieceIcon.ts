import type { Piece } from '../types';

const icons = import.meta.glob<string>('../assets/chess-pieces/*.svg', {
  eager: true, import: 'default', query: '?url',
});

export function pieceIcon({ color, type }: Piece): string {
  return icons[`../assets/chess-pieces/${color}-${type}.svg`];
}
