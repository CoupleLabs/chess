import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { ChessEngine } from '../engine';
import { puzzles, tryMove } from './matePuzzles';
import { square } from './openings';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('一步杀', () => {
  it.each(puzzles)('$title starts legally and has a mate in one', puzzle => {
    expect(ChessEngine.isInCheck(puzzle.board, 'white')).toBe(false);
    expect(ChessEngine.isInCheck(puzzle.board, 'black')).toBe(false);
    const pieces = ChessEngine.getAllPiecesPositions(puzzle.board, puzzle.side);
    const canMate = pieces.some(from => ChessEngine.getValidMoves(puzzle.board, from)
      .some(to => tryMove(puzzle, { from, to })?.isCheckmate));
    expect(canMate).toBe(true);
  });

  it.each(['h4', 'h1'])('accepts a queen mate on %s', target => {
    expect(tryMove(puzzles[1], { from: square('e4'), to: square(target) })?.isCheckmate).toBe(true);
  });

  it('rejects checks and stalemates, resumes the solved board and completes all levels', async () => {
    const user = userEvent.setup();
    const cell = (name: string) => screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') });
    async function move(from: string, to: string) {
      await user.click(cell(from));
      await user.click(cell(to));
    }
    const firstVisit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '一步杀' }));
    await user.click(screen.getByRole('button', { name: '看提示' }));
    await move('e1', 'e7');
    expect(screen.getByRole('status').textContent).toContain('没有将军');
    await move('e1', 'e8');
    expect(screen.getByText('已通关 1 / 18')).toBeDefined();
    firstVisit.unmount();
    window.history.replaceState(null, '', '/');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 一步杀/ }));
    expect(cell('e8').getAttribute('aria-label')).toContain('white rook');
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    await move('e4', 'd4');
    expect(screen.getByRole('status').textContent).toContain('还能应将');
    await move('e4', 'g6');
    expect(screen.getByRole('status').textContent).toContain('逼和');
    expect(screen.queryByRole('button', { name: /下一关/ })).toBeNull();
    await move('e4', 'h1');
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    expect(screen.getAllByRole('gridcell')[0]).toBe(cell('h1'));
    await move('d3', 'f2');
    expect(screen.getByRole('heading', { name: '将死，本关通过' })).toBeDefined();
    expect(screen.getByText('已通关 3 / 18')).toBeDefined();
    // This round was resumed from the map, so Back restores that entry point.
    await user.click(screen.getByRole('button', { name: '返回首页' }));
    expect(location.hash).toBe('#home');
    await user.click(screen.getByRole('button',{name:'训练'}));
    await user.click(screen.getByRole('button', { name: '开局训练' }));
    await user.click(screen.getByRole('button', { name: /意大利开局/ }));
    expect(screen.getByRole('heading', { name: '意大利开局' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: '一步杀' }));
    await user.click(screen.getByRole('button', { name: /下一关/ }));
    for (const puzzle of puzzles.slice(3)) {
      const win = ChessEngine.getAllPiecesPositions(puzzle.board, puzzle.side).flatMap(from =>
        ChessEngine.getValidMoves(puzzle.board, from).map(to => ({ from, to }))
      ).find(attempt => tryMove(puzzle, attempt)?.isCheckmate)!;
      for (const p of [win.from, win.to]) fireEvent.click(cell(String.fromCharCode(97 + p.col) + (8 - p.row)));
      if (puzzle !== puzzles.at(-1)) fireEvent.click(screen.getByRole('button', { name: /下一关/ }));
    }
    expect(screen.getByRole('heading', { name: '全部通关' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /重新闯关/ }));
    await user.click(screen.getByRole('button', { name: '确认重新闯关' }));
    expect(screen.getByText('已通关 0 / 18')).toBeDefined();
  }, 30_000);
});
