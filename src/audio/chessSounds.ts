import type { Board, Position, MoveResult } from '../types';

export type ChessSound = 'move' | 'capture' | 'invalid' | 'finish';

export function moveSound(result: Pick<MoveResult, 'move' | 'isCheckmate' | 'isStalemate'>): ChessSound {
  if (result.isCheckmate || result.isStalemate) return 'finish';
  return result.move.capturedPiece || result.move.isEnPassant ? 'capture' : 'move';
}

export function legalMoveSound(board: Board, from: Position, to: Position): ChessSound {
  const enPassant = board[from.row][from.col]?.type === 'pawn' && from.col !== to.col;
  return board[to.row][to.col] || enPassant ? 'capture' : 'move';
}
