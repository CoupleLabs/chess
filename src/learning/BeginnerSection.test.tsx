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
  it('teaches the full 32-piece board setup via spot taps and explains wrong piece clicks', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /新手入门/ }));
    expect(location.hash).toBe('#beginner');
    expect(screen.getByRole('heading', { name: '新手村启蒙地图' })).toBeDefined();

    // All 6 beginner islands are open from the start.
    const campPins = screen.getAllByRole('button', { name: /第.课 · / });
    expect(campPins).toHaveLength(6);
    for (const pin of campPins) {
      expect(pin.hasAttribute('disabled')).toBe(false);
    }

    await user.click(screen.getByRole('button', { name: /第一课 · 棋盘广场/ }));
    expect(screen.getByText('本课已完成 0 / 6 站')).toBeDefined();
    await user.click(screen.getByRole('button', { name: /皇后与国王 · 棋盘认子/ }));

    // Clicking a wrong piece on the full 32-piece initial board names that piece for beginners.
    await user.click(screen.getByRole('gridcell', { name: /^c1,/ }));
    expect(screen.getByRole('status').textContent).toContain('白象');
    expect(readBeginnerProgress('default').mistakes).toEqual(['setup/meet-queen-king']);

    // Spot hint highlights D1, and clicking D1 passes and clears the mistake.
    await user.click(screen.getByRole('button', { name: '在棋盘上提示' }));
    expect(screen.getByRole('gridcell', { name: /^d1,/ }).getAttribute('aria-label')).toContain('点 d1');
    await user.click(screen.getByRole('gridcell', { name: /^d1,/ }));
    expect(screen.getByRole('status').textContent).toContain('白后');
    expect(readBeginnerProgress('default').completed).toEqual(['setup/meet-queen-king']);
    expect(readBeginnerProgress('default').mistakes).toEqual([]);
  });

  it('teaches en passant, underpromotion picker, and stalemate avoidance, then graduates at 32/32', async () => {
    const user = userEvent.setup();
    const visit = render(<App />);

    await user.click(screen.getByRole('button', { name: /新手入门/ }));
    await user.click(screen.getByRole('button', { name: /第五课 · 秘法哨塔/ }));
    expect(screen.getByText('本课已完成 0 / 7 站')).toBeDefined();

    await user.click(screen.getByRole('button', { name: /实战吃过路兵 · 棋盘微课/ }));
    await user.click(screen.getByRole('button', { name: '示范这一步' }));
    const e5 = screen.getByRole('gridcell', { name: /^e5,/ });
    expect(e5.dataset.animating).toBe('true');
    fireEvent.animationEnd(e5.querySelector('span')!);
    await user.click(screen.getByRole('button', { name: '结束示范，自己试走' }));

    await user.click(screen.getByRole('button', { name: '在棋盘上提示' }));
    expect(screen.getByRole('gridcell', { name: /^e5,/ }).getAttribute('aria-label')).toContain('① e5');
    await user.click(screen.getByRole('gridcell', { name: /^e5,/ }));
    const d6 = screen.getByRole('gridcell', { name: /^d6,/ });
    expect(d6.getAttribute('aria-label')).toContain('valid move');
    expect(d6.getAttribute('aria-label')).toContain('② d6');

    await user.click(screen.getByRole('button', { name: /棋规速查/ }));
    const dialog = screen.getByRole('dialog');
    expect(dialog.hasAttribute('open')).toBe(true);
    await user.click(screen.getByRole('button', { name: '下一页 →' }));
    await user.click(screen.getByRole('button', { name: '关闭棋规速查' }));
    expect(dialog.hasAttribute('open')).toBe(false);

    // Wrong move -> handbook retry -> solve en passant.
    await user.click(screen.getByRole('gridcell', { name: /^e6,/ }));
    expect(readBeginnerProgress('default').mistakes).toEqual(['specials/en-passant-capture']);
    await user.click(screen.getByRole('button', { name: '← 秘法哨塔' }));
    await user.click(screen.getByRole('button', { name: '棋规手册' }));
    await user.click(screen.getByRole('button', { name: '下一页 →' }));
    await user.click(screen.getByRole('button', { name: /待巩固（1）/ }));
    await user.click(screen.getByRole('button', { name: '重练此题' }));
    await user.click(screen.getByRole('gridcell', { name: /^e5,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^d6,/ }));
    expect(screen.getByRole('gridcell', { name: /^d5,/ }).getAttribute('aria-label')).toContain('empty square');
    expect(readBeginnerProgress('default').mistakes).toEqual([]);

    await user.click(screen.getByRole('button', { name: '完成重练 →' }));
    await user.click(screen.getByRole('button', { name: '← 返回地图' }));

    // Test promotion picker (capture-underpromotion -> pick queen feedback -> pick knight win).
    await user.click(screen.getByRole('button', { name: /斜吃升变与“变马”奇招/ }));
    await user.click(screen.getByRole('gridcell', { name: /^f7,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^g8,/ }));
    expect(screen.getByRole('group', { name: '选择升变棋子' })).toBeDefined();
    await user.click(screen.getByRole('button', { name: '变后' }));
    expect(screen.getByRole('status').textContent).toContain('变马');

    await user.click(screen.getByRole('gridcell', { name: /^f7,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^g8,/ }));
    await user.click(screen.getByRole('button', { name: '变马' }));
    expect(screen.getByRole('gridcell', { name: /^g8,/ }).getAttribute('aria-label')).toContain('white knight');
    expect(screen.getByRole('status').textContent).toContain('日字将军黑王');

    // Resume persists across reload, and completing final 32nd station unlocks graduation.
    visit.unmount();
    window.history.replaceState(null, '', '/');
    const almostAll = beginnerUnits.flatMap((unit) =>
      unit.stations
        .map((station) => `${unit.id}/${station.id}`)
        .filter((key) => key !== 'victory/avoid-stalemate'),
    );
    saveBeginnerProgress({ completed: almostAll, mistakes: [], unit: 'victory' }, 'default');

    render(<App />);
    await user.click(screen.getByRole('button', { name: /继续学习 · 新手入门/ }));
    await user.click(screen.getByRole('button', { name: '进入初战城堡 →' }));
    await user.click(screen.getByRole('button', { name: '开始：防“逼和”完成真正将死 →' }));

    await user.click(screen.getByRole('gridcell', { name: /^c7,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^f7,/ }));
    expect(screen.getByRole('status').textContent).toContain('逼和');

    await user.click(screen.getByRole('gridcell', { name: /^c7,/ }));
    await user.click(screen.getByRole('gridcell', { name: /^g7,/ }));
    expect(readBeginnerProgress('default').completed).toHaveLength(32);

    await user.click(screen.getByRole('button', { name: '前往成长路线（十级）→' }));
    expect(screen.getByRole('heading', { name: '棋境冒险地图' })).toBeDefined();
  });
});
