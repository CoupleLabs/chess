import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { openings, openingIds, square, type Opening } from './openings';
import { ChessEngine } from '../engine';
import { positionsEqual, type Move } from '../types';

beforeEach(() => {
    window.history.replaceState(null, "", "/");
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

function land() {
  const piece = document.querySelector('[data-animating] > span');
  expect(piece).not.toBeNull();
  fireEvent.animationEnd(piece!);
}

function finishPracticeMove() {
  if (document.querySelector('[data-animating]')) land();
  if (document.querySelector('[data-animating]')) land();
}

describe('开局闯关', () => {
  it.each([
    { title: '意大利开局', destination: 'c4', alternative: 'b5', other: '西班牙开局' },
    { title: '西班牙开局', destination: 'b5', alternative: 'c4', other: '意大利开局' },
  ])('restores $title independently and checks its bishop move in both phases', async ({ title, destination, alternative, other }) => {
    const user = userEvent.setup();
    async function move(from: string, to: string) {
      for (const square of [from, to]) {
        await user.click(screen.getByRole('gridcell', { name: new RegExp('^' + square + ',') }));
      }
      finishPracticeMove();
    }
    const firstVisit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '开局训练' }));
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: title }));
    await user.click(screen.getByRole('button', { name: '在棋盘上提示' }));
    await move('d2', 'd4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    expect(screen.getByRole('gridcell', { name: /d2, white pawn/ })).toBeDefined();
    await move('e2', 'e4');
    expect(screen.getByRole('gridcell', { name: /e5, black pawn/ })).toBeDefined();
    firstVisit.unmount();
    window.history.replaceState(null, '', '/');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习/ }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    await move('g1', 'f3');
    expect(screen.getByRole('gridcell', { name: /c6, black knight/ })).toBeDefined();
    await move('f1', alternative);
    expect(screen.getByRole('status').textContent).toContain(other);
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    await move('f1', destination);
    expect(screen.getByRole('heading', { name: '跟练完成' })).toBeDefined();
    expect(screen.queryByText('开局成功')).toBeNull();
    await user.click(screen.getByRole('button', { name: /开始独立挑战/ }));
    expect(screen.queryByRole('button', { name: '在棋盘上提示' })).toBeNull();
    await move('e2', 'e3');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await move('e2', 'e4');
    await move('g1', 'f3');
    await move('f1', alternative);
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    await move('f1', destination);
    expect(screen.getByRole('heading', { name: '开局成功' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /返回首页/ }));
    await user.click(screen.getByRole('button', { name: new RegExp('复习' + title) }));
    expect(screen.getByRole('heading', { name: '开局成功' })).toBeDefined();
  }, 30_000);

  it('keeps existing Italian progress when switching to Spanish and back', async () => {
    localStorage.setItem('chess.italian.v1', JSON.stringify({ phase: 'challenge', step: 2, mastered: false }));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习/ }));
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '西班牙开局' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await user.click(screen.getByRole('gridcell', { name: /^e2,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^e4,/ }));
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '意大利开局' }));
    expect(screen.getByText('独立挑战')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '西班牙开局' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
  });

  it('replays the accepted gambit capture and requires the full line to master it', async () => {
    const user = userEvent.setup();
    async function move(from: string, to: string) {
      for (const square of [from, to]) {
        await user.click(screen.getByRole('gridcell', { name: new RegExp('^' + square + ',') }));
      }
    }
    const firstVisit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '开局训练' }));
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '后翼弃兵' }));
    await move('d2', 'd4');
    expect(screen.getByRole('gridcell', { name: /^d5, black pawn/ })).toBeDefined();
    await move('c2', 'c3');
    expect(screen.getByRole('status').textContent).toContain('保护 d4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    await move('c2', 'c4');
    firstVisit.unmount();
    window.history.replaceState(null, '', '/');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 后翼弃兵/ }));
    expect(screen.getByRole('gridcell', { name: /^c4, black pawn/ })).toBeDefined();
    expect(screen.getByRole('gridcell', { name: /^d5, empty/ })).toBeDefined();
    await move('e2', 'e3');
    expect(screen.getByRole('heading', { name: '跟练完成' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /开始独立挑战/ }));
    await move('d2', 'd4');
    await move('c2', 'c4');
    await move('e2', 'e4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    expect(screen.queryByText('开局成功')).toBeNull();
    await move('e2', 'e3');
    expect(screen.getByRole('heading', { name: '开局成功' })).toBeDefined();
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '西班牙开局' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '后翼弃兵' }));
    expect(screen.getByRole('heading', { name: '开局成功' })).toBeDefined();
  });

  it('teaches the Sicilian from Black’s side and restores the correct moves and scoresheet', async () => {
    const user = userEvent.setup();
    const cell = (name: string) => screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') });
    async function move(from: string, to: string) {
      await user.click(cell(from));
      await user.click(cell(to));
    }
    const visit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '开局训练' }));
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '西西里防御' }));
    expect(screen.getAllByRole('gridcell')[0]).toBe(cell('h1'));
    await user.click(cell('h1'));
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(document.activeElement).toBe(cell('g2'));
    await move('e4', 'e5');
    expect(cell('e4').getAttribute('aria-label')).toContain('white pawn');
    await move('c7', 'c6');
    expect(screen.getByRole('status').textContent).toContain('卡罗康');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await move('c7', 'c5');
    visit.unmount();
    window.history.replaceState(null, '', '/');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 西西里防御/ }));
    expect(cell('f3').getAttribute('aria-label')).toContain('white knight');
    expect(screen.getByText('1. e4 c5')).toBeDefined();
    await move('d7', 'd6');
    await move('c5', 'd4');
    expect(screen.getByRole('heading', { name: '跟练完成' })).toBeDefined();
    expect(screen.getByText('3. d4 cxd4')).toBeDefined();
    await user.click(screen.getByRole('button', { name: /开始独立挑战/ }));
    expect(screen.getByRole('heading', { name: '轮到你执黑' })).toBeDefined();
    expect(cell('e4').getAttribute('aria-label')).toContain('white pawn');
    await move('c7', 'c5');
    await move('d7', 'd6');
    await move('c5', 'c4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    await move('c5', 'd4');
    expect(cell('d4').getAttribute('aria-label')).toContain('black pawn');
    expect(screen.getByRole('heading', { name: '开局成功' })).toBeDefined();
    await user.selectOptions(screen.getByLabelText('选择开局'), screen.getByRole('option', { name: '后翼弃兵' }));
    expect(screen.getAllByRole('gridcell')[0]).toBe(cell('a8'));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });

  it('starts a fresh lesson if the local save is unreadable', async () => {
    localStorage.setItem('chess.italian.v1', '{');
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /打开冒险地图/ }));
    await userEvent.click(screen.getByRole('button', { name: '开局训练' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });
});

it('previews a move without advancing and restores the board for practice', () => {
  window.history.replaceState(null, '', '/#learn');
  vi.useFakeTimers();
  try {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '演示这一步' }));
    const pawn = screen.getByRole('gridcell', { name: /^e2,/ });
    expect(pawn.dataset.animating).toBe('true');
    fireEvent.click(pawn);
    fireEvent.click(screen.getByRole('gridcell', { name: /^e4,/ }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    land();
    expect(screen.getByRole('gridcell', { name: /^e7,/ }).dataset.animating).toBe('true');
    expect(screen.getByRole('gridcell', { name: /^e4, white pawn/ })).toBeDefined();
    land();
    expect(screen.getByRole('gridcell', { name: /^e5, black pawn/ })).toBeDefined();
    act(() => vi.runAllTimers());
    expect(pawn.dataset.animating).toBeUndefined();
    expect(screen.getByRole('button', { name: '演示这一步' }).hasAttribute('disabled')).toBe(false);
    fireEvent.click(pawn);
    fireEvent.click(screen.getByRole('gridcell', { name: /^e4,/ }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    finishPracticeMove();
    fireEvent.click(screen.getByRole('button', { name: '演示这一步' }));
    expect(screen.getByRole('gridcell', { name: /^g1,/ }).dataset.animating).toBe('true');
    fireEvent.change(screen.getByLabelText('选择开局'), { target: { value: 'spanish' } });
    act(() => vi.runAllTimers());
    expect(screen.getByRole('status').textContent).toBe('');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  } finally {
    vi.useRealTimers();
  }
});

it('moves the numbered cue after a correct selection and keeps an interrupted demonstration separate from practice', async () => {
  const user = userEvent.setup();
  window.history.replaceState(null, '', '/#learn');
  render(<App />);
  const cell = (name: string) => screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') });
  expect(cell('e2').getAttribute('aria-label')).toContain('① e2');
  await user.click(cell('d2'));
  expect(screen.getByRole('status').textContent).toContain('e2');
  await user.click(cell('e2'));
  expect(cell('e4').getAttribute('aria-label')).toContain('② e4');
  await user.click(screen.getByRole('button', { name: '演示这一步' }));
  land();
  await user.click(screen.getByRole('button', { name: '结束演示，自己试走' }));
  expect(cell('e2').getAttribute('aria-label')).toContain('white pawn');
  expect(cell('e7').getAttribute('aria-label')).toContain('black pawn');
  expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  await user.click(cell('e2'));
  await user.click(cell('e4'));
  expect(cell('e2').dataset.animating).toBe('true');
  land();
  expect(cell('e7').dataset.animating).toBe('true');
  land();
  expect(cell('g1').getAttribute('aria-label')).toContain('① g1');
});

it.each(openingIds)('replays every legal move and opponent reply of %s', id => {
  const opening: Opening = openings[id];
  const line = opening.steps.flatMap(step => step.reply ? [step, step.reply] : [step]);
  if (opening.initialWhiteMove) line.unshift(opening.initialWhiteMove);
  let board = ChessEngine.initializeBoard();
  let last: Move | null = null;
  line.forEach(({ from, to }, i) => {
    const start = square(from), end = square(to);
    expect(board[start.row][start.col]?.color).toBe(i % 2 ? 'black' : 'white');
    expect(ChessEngine.getValidMoves(board, start, last).some(p => positionsEqual(p, end)), from + to).toBe(true);
    const result = ChessEngine.makeMove(board, start, end, last);
    board = result.newBoard;
    last = result.move;
  });
});
