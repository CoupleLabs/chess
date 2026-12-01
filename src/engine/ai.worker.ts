import { AIEngine } from './AIEngine';
import type { Board, Move, PieceColor } from '../types';

self.onmessage = ({ data }: MessageEvent<{ board: Board; color: PieceColor; lastMove: Move | null }>) => {
  self.postMessage(AIEngine.calculateBestMove(data.board, data.color, 3, data.lastMove));
};
