import { it, expect } from 'vitest';
import { campCourses } from './rankedCamp';
import { ChessEngine } from '../engine';
it.each(campCourses)('$rank has legal, solvable drills', (c) => {
  expect(Object.keys(c.drills)).toHaveLength(4);
  for (const t of Object.values(c.drills)) {
    if (t.kind === 'choice') {
      expect(t.options[t.answer]).toBeTruthy();
      continue;
    }
    expect(ChessEngine.isInCheck(t.board, t.side === 'white' ? 'black' : 'white'), t.topic).toBe(false);
    const solved = ChessEngine.getAllPiecesPositions(t.board, t.side).some((from) =>
      ChessEngine.getValidMoves(t.board, from).some((to) =>
        t.accepts({ from, to }, ChessEngine.makeMove(t.board, from, to)),
      ),
    );
    expect(solved, t.topic).toBe(true);
  }
});
