import { AIEngine } from '../../src/engine/AIEngine';
import type { Board, Move, PieceColor } from '../../src/types';
type SearchRequest = { board: Board; side: PieceColor; last: Move | null };
declare const worker: {
  onMessage(fn: (request: SearchRequest | { message: SearchRequest }) => void): void;
  postMessage(reply: { move: Move | null }): void;
};
worker.onMessage((payload) => {
  const { board, side, last } = 'message' in payload ? payload.message : payload;
  worker.postMessage({ move: AIEngine.calculateBestMove(board, side, 2, last) });
});
