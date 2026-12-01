import { describe, expect, it } from 'vitest';
import { ChessEngine } from '../engine/ChessEngine';
import { ReviewLine } from './reviewLine';
import type { Move } from '../types';

function game(...sequence: string[]) {
  let board = ChessEngine.initializeBoard();
  const moves: Move[] = [];
  const square = (name: string) => ({ row: 8 - Number(name[1]), col: name.charCodeAt(0) - 97 });
  for (const pair of sequence) {
    const result = ChessEngine.makeMove(board, square(pair), square(pair.slice(2)), moves.at(-1));
    board = result.newBoard;
    moves.push(result.move);
  }
  return moves;
}

describe('two-ply move reviews', () => {
  it('scores a mating move for Black and identifies the reply White allowed', () => {
    const moves = game('f2f3','e7e5','g2g4','d8h4');
    const result = new ReviewLine().update(moves);
    expect(result[2].mate).toBe('allowed');
    expect(result[3].loss).toBe(0);
    expect(result[3].best.to).toEqual(moves[3].to);
  });

  it('keeps equal-quality moves tied and discards withdrawn variations', () => {
    const line = new ReviewLine();
    const first = line.update(game('b1c3','e7e5'));
    expect(first[0].loss).toBe(0);
    expect(line.update(game('g1f3'))[0].loss).toBe(0);
    const replacement = game('f2f3','e7e5','g2g4');
    expect(line.update(replacement)).toEqual(new ReviewLine().update(replacement));
    expect(line.update([])).toEqual([]);
  });
});
