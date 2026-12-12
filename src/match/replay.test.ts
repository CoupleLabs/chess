import { describe, expect, it } from 'vitest';
import { ChessEngine } from '../engine/ChessEngine';
import { AIEngine } from '../engine/AIEngine';
import { includesPosition, type Move, type PromotionPieceType } from '../types';
import { advance, bestReply, findChallenge, keyReason, replayGame, solved } from './replay';

const square = (name: string) => ({ row: 8 - Number(name[1]), col: name.charCodeAt(0) - 97 });

function game(sequence: string, promotionType?: PromotionPieceType) {
  const moves: Move[] = [];
  let frame = replayGame([])[0];
  for (const pair of sequence.split(' ')) {
    const from = square(pair);
    const to = square(pair.slice(2));
    expect(includesPosition(ChessEngine.getValidMoves(frame.board, from, frame.lastMove), to)).toBe(true);
    frame = advance(frame, { from, to, promotionType });
    moves.push(frame.lastMove!);
  }
  return moves;
}

describe('match replay', () => {
  it('retains the last double push, en passant capture and castling rights at each ply', () => {
    const moves = game('e2e4 a7a6 e4e5 d7d5 e5d6 e7d6 g1f3 g8f6 f1e2 f8e7 e1g1');
    const snapshot = structuredClone(moves);
    const frames = replayGame(moves);
    expect(ChessEngine.canEnPassant(frames[4].board, square('e5'), square('d6'), frames[4].lastMove)).toBe(true);
    expect(frames[5].board[3][3]).toBeNull();
    expect(keyReason(frames[5])).toBe('吃过路兵');
    expect(ChessEngine.canCastle(frames[10].board, 'white', 'kingside')).toBe(true);
    expect(frames[11].board[7][5]).toMatchObject({ type: 'rook', hasMoved: true });
    expect(frames[11].board[7][6]).toMatchObject({ type: 'king', hasMoved: true });
    expect(moves).toEqual(snapshot);
  });

  it('preserves an underpromotion and allows a different promotion from the same position', () => {
    const moves = game('a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2 b7a8', 'knight');
    const frames = replayGame(moves);
    const other = advance(frames[8], { ...moves[8], promotionType: 'rook' });
    expect(other.board[0][0]?.type).toBe('rook');
    expect(frames[9].board[0][0]?.type).toBe('knight');
    expect(frames[8].board[1][1]?.type).toBe('pawn');
  });

  it('requires a verified mating reply and a way out, never a numerical loss alone', () => {
    const moves = game('f2f3 e7e5 g2g4 d8h4');
    const frames = replayGame(moves);
    const review = AIEngine.reviewMove(frames[2].board, moves[2], moves[1]);
    const check = (changes: Partial<typeof review>) =>
      findChallenge(frames, moves, new Map([[moves[2], { ...review, ...changes }]]), 'white');
    expect(check({})).toMatchObject({ index: 2, goal: 'allowed', reply: { isCheckmate: true } });
    expect(check({ mate: null, loss: 5000 })).toBeNull();
    expect(check({ reply: moves[1] })).toBeNull();
    expect(check({ best: moves[2] })).toBeNull();
    expect(findChallenge(frames, moves, new Map([[moves[2], review]]), 'black')).toBeNull();
  });

  it('accepts multiple mating moves, independently of which hint the engine gave', () => {
    const before = replayGame([])[0];
    before.board = before.board.map(row => row.map(() => null));
    before.board[0][0] = { type: 'king', color: 'black', hasMoved: true };
    before.board[1][2] = { type: 'king', color: 'white', hasMoved: true };
    before.board[2][1] = { type: 'queen', color: 'white', hasMoved: true };
    const play = (to: string) => advance(before, { from: square('b6'), to: square(to) });
    const original = play('d6');
    const move = original.lastMove!;
    const review = AIEngine.reviewMove(before.board, move, null);
    const challenge = findChallenge([before, original], [move], new Map([[move, review]]), 'white');
    expect(challenge?.goal).toBe('missed');
    for (const to of ['a6', 'b7', 'b8']) {
      const trial = play(to);
      expect(solved('missed', trial, bestReply(trial))).toBe(true);
    }
    expect(solved('missed', original, bestReply(original))).toBe(false);
  });
});
