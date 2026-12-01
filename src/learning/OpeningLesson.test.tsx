import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';

beforeEach(() => {
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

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
    }
    const firstVisit = render(<App />);
    await user.click(screen.getByRole('button', { name: /学习模式/ }));
    await user.click(screen.getByRole('button', { name: '开局训练' }));
    await user.click(screen.getByRole('button', { name: title }));
    await user.click(screen.getByRole('button', { name: '在棋盘上提示' }));
    await move('d2', 'd4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    expect(screen.getByRole('gridcell', { name: /d2, white pawn/ })).toBeDefined();
    await move('e2', 'e4');
    expect(screen.getByRole('gridcell', { name: /e5, black pawn/ })).toBeDefined();
    firstVisit.unmount();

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
    expect(screen.queryByText('在棋盘上提示')).toBeNull();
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
  });

  it('keeps existing Italian progress when switching to Spanish and back', async () => {
    localStorage.setItem('chess.italian.v1', JSON.stringify({ phase: 'challenge', step: 2, mastered: false }));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习/ }));
    await user.click(screen.getByRole('button', { name: '西班牙开局' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await user.click(screen.getByRole('gridcell', { name: /^e2,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^e4,/ }));
    await user.click(screen.getByRole('button', { name: '意大利开局' }));
    expect(screen.getByText('独立挑战')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('2');
    await user.click(screen.getByRole('button', { name: '西班牙开局' }));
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
    await user.click(screen.getByRole('button', { name: '后翼弃兵' }));
    await move('d2', 'd4');
    expect(screen.getByRole('gridcell', { name: /^d5, black pawn/ })).toBeDefined();
    await move('c2', 'c3');
    expect(screen.getByRole('status').textContent).toContain('保护 d4');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    await move('c2', 'c4');
    firstVisit.unmount();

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
    await user.click(screen.getByRole('button', { name: '西班牙开局' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
    await user.click(screen.getByRole('button', { name: '后翼弃兵' }));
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
    await user.click(screen.getByRole('button', { name: '西西里防御' }));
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
    await user.click(screen.getByRole('button', { name: '后翼弃兵' }));
    expect(screen.getAllByRole('gridcell')[0]).toBe(cell('a8'));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });

  it('starts a fresh lesson if the local save is unreadable', async () => {
    localStorage.setItem('chess.italian.v1', '{');
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /开始第一课/ }));
    await userEvent.click(screen.getByRole('button', { name: '开局训练' }));
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });
});
