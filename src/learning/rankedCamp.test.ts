import { it, expect } from 'vitest';
import { campCourses, enterCampLevel, readCamp, recordDrill } from './rankedCamp';
import { campReply } from './campDrills';
import { matePosition } from './catalog/mateCatalog';
import { tryMove } from './matePuzzles';
import { square } from './openings';
import { ChessEngine } from '../engine';
import { analyzeFirst } from './twoMovePuzzles';
import { originalCamp } from './originalCamp';
import type { Board, Move, PieceColor } from '../types';

function legalMoves(board: Board, side: PieceColor, last?: Move) {
  return ChessEngine.getAllPiecesPositions(board, side).flatMap((from) =>
    ChessEngine.getValidMoves(board, from, last).map((to) => ChessEngine.makeMove(board, from, to, last)),
  );
}
it.each(campCourses)('$rank has legal, solvable drills and distinct save ids', (course) => {
  const ids = new Set<string>();
  for (const level of course.levels) {
    const master = level.grade === '一级';
    expect(level.stations).toHaveLength(master ? 16 : 10);
    expect(level.practiceCount).toBe(master ? 11 : 8);
    expect(level.stations.slice(level.practiceCount).every(([, task]) => task.kind !== 'choice')).toBe(true);
    for (const [id, t] of level.stations) {
      expect(ids.has(id)).toBe(false);
      ids.add(id);
      if (t.kind === 'choice') {
        expect(t.options[t.answer]).toBeTruthy();
        continue;
      }
      if (t.kind === 'mate') {
        for (const path of t.puzzle.lines) {
          expect(path).toHaveLength(2 * t.puzzle.depth - 1);
          let { board } = matePosition(t.puzzle, []);
          let last: Move | undefined;
          let side = t.puzzle.side;
          path.forEach((move, i) => {
            const next = tryMove({ board, side }, { from: square(move.slice(0, 2)), to: square(move.slice(2)) }, last);
            expect(next, t.topic + ' ' + move).toBeTruthy();
            expect(next!.isCheckmate, t.topic).toBe(i === path.length - 1);
            board = next!.newBoard;
            last = next!.move;
            side = side === 'white' ? 'black' : 'white';
          });
        }
        continue;
      }
      expect(ChessEngine.isInCheck(t.board, t.side === 'white' ? 'black' : 'white'), t.topic).toBe(false);
      const solutions = legalMoves(t.board, t.side, t.kind === 'board' ? t.lastMove : undefined).filter((r) => t.accepts(r.move, r));
      expect(solutions.length, t.topic).toBeGreaterThan(0);
      if (t.kind !== 'line') continue;
      for (const first of solutions) {
        const reply = campReply(t, first);
        expect(reply, t.topic).not.toBeNull();
        const finishes = legalMoves(reply!.newBoard, t.side, reply!.move).filter((r) => t.finishes(r.move, r));
        expect(finishes.length, t.topic).toBeGreaterThan(0);
        if (t.topic === '弃后闷杀') expect(analyzeFirst(first).forced).toBe(true);
      }
    }
  }
});
it('preserves legacy completions and mistakes while recording new coursework', () => {
  const keys = Object.entries(originalCamp).flatMap(([course, drills]) =>
    Object.keys(drills).map((id) => course + '/' + id),
  );
  keys.push('tactics/checkpoint-十级', 'analysis/checkpoint-一级');
  const slots = new Map([['chess.ranked-camp.v1', JSON.stringify({ cleared: keys, mistakes: keys })]]);
  const storage = {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem: (key: string, value: string) => { slots.set(key, value); },
    removeItem: (key: string) => { slots.delete(key); },
  };
  expect(readCamp(storage)).toEqual({ cleared: keys, mistakes: keys });
  enterCampLevel(storage, '三级');
  recordDrill(storage, 'endings/breakthrough', false);
  expect(readCamp(storage).mistakes).toContain('endings/breakthrough');
  recordDrill(storage, 'endings/breakthrough', true);
  recordDrill(storage, 'endings/breakthrough', true);
  expect(readCamp(storage)).toEqual({
    cleared: [...keys, 'endings/breakthrough'],
    mistakes: keys,
    current: '三级',
  });
});
