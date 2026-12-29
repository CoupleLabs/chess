import { AIEngine } from './AIEngine';
import type { Board, Move, PieceColor, SkillDepth } from '../types';

self.onmessage = ({ data }: MessageEvent<{ depth: SkillDepth; board: Board; color: PieceColor; lastMove: Move | null }>) => {
  self.postMessage(AIEngine.calculateBestMove(data.board, data.color, data.depth, data.lastMove));
};
