import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { ChessEngine } from '../engine';
import { tryMove } from './matePuzzles';
import { square } from './openings';
import { afterReply, analyzeFirst, readTwoMoveProgress, twoMovePuzzles } from './twoMovePuzzles';

function attempt(from: string, to: string) { return { from: square(from), to: square(to) }; }

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => items.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

const keys = [
  [0, 'a2', 'a7'], [0, 'b1', 'g1'], [1, 'd5', 'g5'], [2, 'd5', 'g8'],
  [3, 'b6', 'b1'],
  [4, 'f8', 'h8'],
  [5, 'b7', 'h1'],
  [6, 'g5', 'd8'],
  [7, 'd5', 'f7'],
  [8, 'e1', 'g3'],
  [9, 'g3', 'g4'],
  [10, 'f2', 'f7'],
  [11, 'f7', 'f6'],
  [12, 'f5', 'f7'],
  [13, 'c4', 'f4'],
  [14, 'h7', 'h5'],
  [15, 'd7', 'd8'],
  [16, 'g5', 'g4'],
  [17, 'g8', 'f8'],
] as const;

describe('二步杀', () => {
  it.each(keys)('puzzle %i has no immediate mate and accepts %s–%s against every defense', (level, from, to) => {
    const puzzle = twoMovePuzzles[level];
    const other = puzzle.side === 'white' ? 'black' : 'white';
    expect(ChessEngine.isInCheck(puzzle.board, other)).toBe(false);
    for (const start of ChessEngine.getAllPiecesPositions(puzzle.board, puzzle.side)) {
      for (const dest of ChessEngine.getValidMoves(puzzle.board, start)) {
        expect(tryMove(puzzle, { from: start, to: dest })?.isCheckmate).toBe(false);
      }
    }
    const key = tryMove(puzzle, attempt(from, to))!;
    const analysis = analyzeFirst(key);
    expect(analysis.forced).toBe(true);
    if (level === 1 && analysis.forced) expect(analysis.replies).toHaveLength(3);
  });

  it('rejects a first move that mates a cooperative defender but fails to a capture', () => {
    const puzzle = twoMovePuzzles[2];
    const first = tryMove(puzzle, attempt('d5', 'a8'))!;
    const analysis = analyzeFirst(first);
    expect(analysis).toEqual({ forced: false, escape: attempt('f8', 'a8') });
    const block = ChessEngine.makeMove(first.newBoard, square('f8'), square('b8'), first.move);
    expect(tryMove({ side: 'white', board: block.newBoard }, attempt('a8', 'b8'), block.move)?.isCheckmate).toBe(true);
  });

  it('requires both player moves, resumes after the exact reply, and unlocks all levels', async () => {
    const user = userEvent.setup();
    const cell = (name: string) => screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') });
    async function play(from: string, to: string) {
      await user.click(cell(from));
      await user.click(cell(to));
    }
    const visit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '二步杀' }));
    await play('a2', 'a3');
    expect(screen.getByRole('status').textContent).toContain('无法将死');
    await play('a2', 'a7');
    expect(screen.getByText('已通关 0 / 18')).toBeDefined();
    expect(cell('g8').getAttribute('aria-label')).toContain('black king');
    visit.unmount();
    window.history.replaceState(null, '', '/');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 二步杀/ }));
    expect(cell('g8').getAttribute('aria-label')).toContain('black king');
    await play('b1', 'b2');
    expect(screen.queryByRole('button', { name: /下一关/ })).toBeNull();
    await play('b1', 'b8');
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    expect(screen.getAllByRole('gridcell')[0]).toBe(cell('h1'));
    await play('d5', 'g5');
    await play('g5', 'g2');
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    await play('d5', 'g8');
    expect(cell('g8').getAttribute('aria-label')).toContain('black rook');
    await play('h6', 'f7');
    expect(screen.getByRole('heading', { name: '将死，本关通过' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: '一步杀' }));
    expect(screen.getByText('已通关 0 / 18')).toBeDefined();
    await user.click(screen.getByRole('button', { name: '二步杀' }));
    expect(screen.getByText('已通关 3 / 18')).toBeDefined();
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    for (const [index, from, to] of keys.filter(([level]) => level >= 3)) {
      fireEvent.click(cell(from));
      fireEvent.click(cell(to));
      const current = twoMovePuzzles[index];
      const line = readTwoMoveProgress().lines[index];
      const defense = afterReply(current, line);
      const puzzle = { board: defense.newBoard, side: current.side };
      const finish = ChessEngine.getAllPiecesPositions(puzzle.board, puzzle.side).flatMap(start =>
        ChessEngine.getValidMoves(puzzle.board, start, defense.move).map(end => ({ from: start, to: end }))
      ).find(candidate => tryMove(puzzle, candidate, defense.move)?.isCheckmate)!;
      for (const p of [finish.from, finish.to]) fireEvent.click(cell(String.fromCharCode(97 + p.col) + (8 - p.row)));
      if (index < twoMovePuzzles.length - 1) fireEvent.click(screen.getByRole('button', { name: /下一关/ }));
    }
    expect(screen.getByRole('heading', { name: '全部通关' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /重新闯关/ }));
    await user.click(screen.getByRole('button', { name: '确认重新闯关' }));
    expect(screen.getByText('已通关 0 / 18')).toBeDefined();
  }, 15000);
});
