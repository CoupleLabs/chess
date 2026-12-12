import { AIEngine, type MoveReview } from '../engine/AIEngine';
import { ChessEngine } from '../engine/ChessEngine';
import { includesPosition, type GameState, type Move, type PieceColor, type Position } from '../types';

export const names = { king: '王', queen: '后', rook: '车', bishop: '象', knight: '马', pawn: '兵' };

export function squareName(p: Position) { return String.fromCharCode(97 + p.col) + (8 - p.row); }

export function notation(move: Move) {
  const promotion = move.promotionType ? '=' + names[move.promotionType] : '';
  return `${names[move.piece.type]} ${squareName(move.from)}→${squareName(move.to)}${promotion}`;
}

export type Frame = Pick<GameState, 'board' | 'lastMove' | 'currentTurn' | 'isCheck' | 'isCheckmate' | 'isStalemate' | 'winner'>;
type Step = Pick<Move, 'from' | 'to' | 'promotionType'>;

export function advance(before: Frame, step: Step): Frame {
  const { newBoard, move, isCheck, isCheckmate, isStalemate } = ChessEngine.makeMove(
    before.board, step.from, step.to, before.lastMove, step.promotionType,
  );
  return {
    board: newBoard, lastMove: move, isCheck, isCheckmate, isStalemate,
    currentTurn: move.piece.color === 'white' ? 'black' : 'white',
    winner: isCheckmate ? move.piece.color : isStalemate ? 'draw' : null,
  };
}

// frames[i] is the position BEFORE moves[i]. Only replay the real game once.
export function replayGame(moves: readonly Move[]): Frame[] {
  const frames: Frame[] = [{
    board: ChessEngine.initializeBoard(), lastMove: null, currentTurn: 'white',
    isCheck: false, isCheckmate: false, isStalemate: false, winner: null,
  }];
  for (const move of moves) frames.push(advance(frames.at(-1)!, move));
  return frames;
}

// At depth one every immediate mate outranks every non-mate (including underpromotions).
export function bestReply(after: Frame) {
  if (after.isCheckmate || after.isStalemate) return null;
  const move = AIEngine.calculateBestMove(after.board, after.currentTurn, 1, after.lastMove);
  return move && advance(after, move);
}

function verify(frame: Frame, move: Move) {
  if (ChessEngine.getPieceAt(frame.board, move.from)?.color !== frame.currentTurn ||
      !includesPosition(ChessEngine.getValidMoves(frame.board, move.from, frame.lastMove), move.to)) return null;
  return advance(frame, move);
}

export interface Challenge {
  index: number;
  goal: 'missed' | 'allowed';
  hint: Move;
  reply: Frame | null;
}

export function solved(goal: Challenge['goal'], after: Frame, reply: Frame | null) {
  return goal === 'missed' ? after.isCheckmate : !reply?.isCheckmate;
}

export function findChallenge(
  frames: Frame[], moves: Move[], reviews: Map<Move, MoveReview>, player: PieceColor,
): Challenge | null {
  for (let index = moves.length - 1; index >= 0; index--) {
    const move = moves[index];
    const review = reviews.get(move);
    if (move.piece.color !== player || !review?.mate) continue;
    const original = frames[index + 1];
    if (original.isCheckmate) continue;
    const reply = review.reply ? verify(original, review.reply) : null;
    if (review.mate === 'allowed' && !reply?.isCheckmate) continue;
    const alternative = verify(frames[index], review.best);
    if (!alternative || !solved(review.mate, alternative, bestReply(alternative))) continue;
    return { index, goal: review.mate, hint: review.best, reply };
  }
  return null;
}

export function keyReason(after: Frame, review?: MoveReview) {
  if (after.isCheckmate) return '将死';
  if (after.isStalemate) return '僵局';
  if (review?.mate === 'missed') return '错过将死';
  if (review?.mate === 'allowed') return '对手可将死';
  if (after.lastMove?.promotionType) return '升变';
  if (after.lastMove?.isCastling) return '易位';
  if (after.lastMove?.isEnPassant) return '吃过路兵';
  if (after.isCheck) return '将军';
  if (review && review.loss >= 100) return '值得复盘';
  if (after.lastMove?.capturedPiece) return '吃子';
  return null;
}
