import { AIEngine, type MoveReview } from '../engine/AIEngine';
import { ChessEngine } from '../engine/ChessEngine';
import { positionsEqual, type Board, type Move } from '../types';

export interface ReviewRequest { id: number; moves: Move[] }
export interface ReviewReply { id: number; reviews: MoveReview[] }

export class ReviewLine {
  private frames: { move: Move; after: Board; review: MoveReview }[] = [];

  update(moves: Move[]): MoveReview[] {
    let common = 0;
    while (common < moves.length && common < this.frames.length) {
      const previous = this.frames[common].move;
      const next = moves[common];
      if (!positionsEqual(previous.from, next.from) || !positionsEqual(previous.to, next.to)
        || previous.promotionType !== next.promotionType) break;
      common++;
    }
    this.frames.length = common;
    for (const move of moves.slice(common)) {
      const last = this.frames.at(-1);
      const board = last?.after ?? ChessEngine.initializeBoard();
      const review = AIEngine.reviewMove(board, move, last?.move ?? null);
      const after = ChessEngine.makeMove(board, move.from, move.to, last?.move, move.promotionType).newBoard;
      this.frames.push({ move, after, review });
    }
    return this.frames.map(frame => frame.review);
  }
}
