import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { ChessEngine } from '../engine';
import { tryMove } from './matePuzzles';
import { square } from './openings';
import { analyzeFirst, twoMovePuzzles } from './twoMovePuzzles';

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

describe('二步杀', () => {
  it.each([
    [0, 'a2', 'a7'], [0, 'b1', 'g1'], [1, 'd5', 'g5'], [2, 'd5', 'g8'],
  ] as const)('puzzle %i has no immediate mate and accepts %s–%s against every defense', (level, from, to) => {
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
    expect(screen.getByText('已通关 0 / 3')).toBeDefined();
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
    expect(screen.getByRole('heading', { name: '全部通关' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: '一步杀' }));
    expect(screen.getByText('已通关 0 / 3')).toBeDefined();
    await user.click(screen.getByRole('button', { name: '二步杀' }));
    expect(screen.getByText('已通关 3 / 3')).toBeDefined();
    await user.click(screen.getByRole('button', { name: /重新闯关/ }));
    expect(screen.getByText('已通关 0 / 3')).toBeDefined();
  });
});
