import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import App from '../App';
import { beginnerUnits, readBeginnerProgress, saveBeginnerProgress } from './beginnerCourse';

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
});

afterEach(() => vi.unstubAllGlobals());

describe('新手入门', () => {
  it('opens all five camps from Home, teaches en passant with demo and cues, and fixes mistakes via handbook', async () => {
    const user = userEvent.setup();
    const visit = render(<App />);

    await user.click(screen.getByRole('button', { name: /新手入门/ }));
    expect(location.hash).toBe('#beginner');
    expect(screen.getByRole('heading', { name: '新手村启蒙地图' })).toBeDefined();

    // All 5 unit camps are open without prerequisites: jump straight to unit 4.
    const campPins = screen.getAllByRole('button', { name: /第.课 · / });
    expect(campPins).toHaveLength(5);
    for (const pin of campPins) {
      expect(pin.hasAttribute('disabled')).toBe(false);
    }

    await user.click(screen.getByRole('button', { name: /第四课 · 秘法哨塔/ }));
    expect(screen.getByRole('heading', { name: '第四课 · 秘法哨塔' })).toBeDefined();
    expect(screen.getByText('本课已完成 0 / 4 站')).toBeDefined();

    await user.click(screen.getByRole('button', { name: /吃过路兵 · 棋盘微课/ }));

    // Demo animation moves e5 pawn and restores practice after landing / ending demo.
    await user.click(screen.getByRole('button', { name: '示范这一步' }));
    const e5 = screen.getByRole('gridcell', { name: /^e5,/ });
    expect(e5.dataset.animating).toBe('true');
    fireEvent.animationEnd(e5.querySelector('span')!);
    await user.click(screen.getByRole('button', { name: '结束示范，自己试走' }));

    // Hint shows numbered cues and validMoves includes en passant d6!
    await user.click(screen.getByRole('button', { name: '在棋盘上提示' }));
    expect(screen.getByRole('gridcell', { name: /^e5,/ }).getAttribute('aria-label')).toContain('① e5');
    await user.click(screen.getByRole('gridcell', { name: /^e5,/ }));
    const d6 = screen.getByRole('gridcell', { name: /^d6,/ });
    expect(d6.getAttribute('aria-label')).toContain('valid move');
    expect(d6.getAttribute('aria-label')).toContain('② d6');

    // Quick guide dialog opens, pages, and closes cleanly.
    await user.click(screen.getByRole('button', { name: /棋规速查/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.hasAttribute('open')).toBe(true);
    await user.click(screen.getByRole('button', { name: '下一页 →' }));
    await user.click(screen.getByRole('button', { name: '关闭棋规速查' }));
    expect(dialog.hasAttribute('open')).toBe(false);

    // A wrong move records a mistake and allows immediate retry.
    await user.click(screen.getByRole('gridcell', { name: /^e6,/ }));
    expect(screen.getByRole('status').textContent).toContain('再试一次');
    expect(readBeginnerProgress('default').mistakes).toEqual(['specials/en-passant']);

    // Navigate back to map -> open handbook -> retry from 待巩固 and solve en passant.
    await user.click(screen.getByRole('button', { name: '← 秘法哨塔' }));
    await user.click(screen.getByRole('button', { name: '棋规手册' }));
    await user.click(screen.getByRole('button', { name: '下一页 →' }));
    expect(screen.getByRole('heading', { name: '长程伙伴：车、象与后' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: /待巩固（1）/ }));
    await user.click(screen.getByRole('button', { name: '重练此题' }));

    await user.click(screen.getByRole('gridcell', { name: /^e5,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^d6,/ }));
    expect(screen.getByRole('status').textContent).toContain('答对了');
    expect(screen.getByRole('gridcell', { name: /^d5,/ }).getAttribute('aria-label')).toContain('empty square');
    expect(screen.getByRole('gridcell', { name: /^d6,/ }).getAttribute('aria-label')).toContain('white pawn');

    const saved = readBeginnerProgress('default');
    expect(saved.completed).toEqual(['specials/en-passant']);
    expect(saved.mistakes).toEqual([]);

    await user.click(screen.getByRole('button', { name: '完成重练 →' }));
    await user.click(screen.getByRole('button', { name: '← 返回地图' }));
    expect(screen.getByText('本课已完成 1 / 4 站')).toBeDefined();

    // Home resume action persists for beginner section.
    visit.unmount();
    window.history.replaceState(null, '', '/');
    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 新手入门/ }));
    expect(screen.getByRole('heading', { name: '新手村启蒙地图' })).toBeDefined();
  });

  it('supports castling moves and graduates to the graded world map once all 20 stations are complete', async () => {
    const user = userEvent.setup();
    const almostAll = beginnerUnits.flatMap((unit) =>
      unit.stations
        .map((station) => `${unit.id}/${station.id}`)
        .filter((key) => key !== 'specials/short-castle'),
    );
    saveBeginnerProgress({ completed: almostAll, mistakes: [], unit: 'specials' }, 'default');
    window.history.replaceState(null, '', '/#beginner');

    render(<App />);
    await user.click(screen.getByRole('button', { name: '进入秘法哨塔 →' }));
    await user.click(screen.getByRole('button', { name: '开始：短易位护王 →' }));
    await user.click(screen.getByRole('gridcell', { name: /^e1,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^g1,/ }));

    expect(screen.getByRole('gridcell', { name: /^g1,/ }).getAttribute('aria-label')).toContain('white king');
    expect(screen.getByRole('gridcell', { name: /^f1,/ }).getAttribute('aria-label')).toContain('white rook');
    expect(readBeginnerProgress('default').completed).toHaveLength(20);

    await user.click(screen.getByRole('button', { name: '前往成长路线（十级）→' }));
    expect(screen.getByRole('heading', { name: '棋境冒险地图' })).toBeDefined();
  });
});
