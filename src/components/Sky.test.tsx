import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { GameModeSelector } from './GameModeSelector';
import { Steps } from './Sky';
import { MateInTwo } from '../learning/MateInTwo';
import { square } from '../learning/openings';

afterEach(() => vi.restoreAllMocks());

describe('sky navigation', () => {
  it('keeps future steps locked in both pickers and moves focus with arrows', async () => {
    const choose = vi.fn(),
      user = userEvent.setup();
    render(<Steps count={18} limit={2} index={1} choose={choose} />);
    const rail = screen.getByRole('navigation');
    const steps = within(rail).getAllByRole('button');
    steps[1].focus();
    await user.keyboard('{ArrowRight}{Enter}');
    expect(choose).toHaveBeenCalledWith(2);
    await user.click(screen.getByRole('button', { name: '展开全部关卡' }));
    const modal = within(screen.getByRole('dialog'));
    const locked = modal.getByRole('button', { name: /第 18 关/ });
    expect(locked.hasAttribute('disabled')).toBe(true);
    await user.click(locked);
    expect(choose).toHaveBeenCalledTimes(1);
    await user.click(modal.getByRole('button', { name: '第 1 关' }));
    expect(choose).toHaveBeenLastCalledWith(0);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('replays a cleared two-move puzzle without rewinding its saved series', () => {
    const move = (from: string, to: string) => ({ from: square(from), to: square(to) });
    const saved = {
      level: 1,
      lines: [{ first: move('a2', 'a7'), reply: move('h8', 'g8'), finish: move('b1', 'b8') }],
    };
    const write = vi.fn();
    render(<MateInTwo progress={saved} onProgress={write} />);
    fireEvent.click(screen.getByRole('button', { name: /第 1 关 · 双车/ }));
    for (const sq of ['a2', 'a7', 'b1', 'b8'])
      fireEvent.click(screen.getByRole('gridcell', { name: new RegExp('^' + sq + ',') }));
    fireEvent.click(screen.getByRole('button', { name: /下一关/ }));
    expect(screen.getByRole('heading', { name: '王后围猎' })).toBeDefined();
    expect(write).not.toHaveBeenCalled();
  });
  it('passes the chosen strength and seat together', async () => {
    const onSelect = vi.fn();
    render(<GameModeSelector onSelect={onSelect} onCancel={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: '挑战' }));
    await userEvent.click(screen.getByRole('button', { name: /执黑后走/ }));
    expect(onSelect).toHaveBeenCalledWith('black', 3);
  });
});

it('pages large banks without losing the current puzzle or progress label', async () => {
  const choose = vi.fn(),
    user = userEvent.setup();
  render(
    <Steps unit="题" count={100} index={65} choose={choose} done={(i) => i === 65} describe={() => '白 882'} />,
  );
  await user.click(screen.getByRole('button', { name: '展开全部关卡' }));
  const sheet = within(screen.getByRole('dialog'));
  expect(sheet.getByText('4 / 5')).toBeDefined();
  expect(sheet.getByRole('button', { name: /第 66 题 · 白 882 · 已完成/ })).toBeDefined();
  await user.click(sheet.getByText('下一页'));
  expect(sheet.getByText('下一页').hasAttribute('disabled')).toBe(true);
  await user.click(sheet.getByRole('button', { name: /第 100 题/ }));
  expect(choose).toHaveBeenCalledWith(99);
  expect(screen.queryByRole('dialog')).toBeNull();
});
