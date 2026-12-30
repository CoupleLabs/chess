import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { localRecorder, localWeek, summarizeWeek } from './weeklyPractice';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

it('counts each question once per learner and identifies first-try misses on different days', () => {
  const monday = Date.parse('2026-12-07T00:00:00+08:00');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(monday - 1);
  const record = localRecorder('one');
  record('old', false);
  clock.mockReturnValue(monday);
  record('a', false, 'none');
  record('a', false, 'none');
  record('a', true, 'demo');
  record('a', true, 'none');
  record('b', true);
  expect(localWeek('two').rows).toEqual([]);
  const report = () => summarizeWeek(localWeek('one'), key => key);
  expect(report()).toMatchObject({ total: 2, helped: 1, unknown: 1, independent: 0 });
  expect(report().ranked[0].missedAgain).toBe(0);
  clock.mockReturnValue(monday + 86400000);
  record('a', false, 'none');
  record('c', true, 'none');
  expect(report()).toMatchObject({ total: 3, helped: 0, unknown: 1, independent: 1, unfinished: 1 });
  expect(report().ranked[0]).toMatchObject({ target: 'a', missedAgain: 1 });
});

it('opens the weekly recommendation from the bag and updates its result after a retry', async () => {
  window.history.replaceState(null, '', '/#academy');
  localRecorder('default')('academy/meadow/mate-or-stalemate', false, 'none');
  render(<App />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  click('冒险背包');
  click('家长周报');
  await screen.findByText(/下次练习 · 将死与逼和/);
  click(/重练这题/);
  click(/对方王正在被将军/);
  click(/完成练习/);
  expect((await screen.findByText('独立完成')).nextElementSibling?.textContent).toBe('1');
  click(/返回地图/);
  expect(screen.getByRole('region', { name: '闯关地图' })).toBeDefined();
});

it('returns to the weekly report after solving a catalog retry, without changing the current course', async () => {
  window.history.replaceState(null, '', '/#week');
  const record=localRecorder('default');
  record('mate/catalog-00eiu',false,'none');
  render(<App/>);
  const item=await screen.findByRole('link',{name:/重练这题/});
  expect(item.getAttribute('href')).toBe('#mate/retry/00eiu');
  fireEvent.click(item);
  await screen.findByText('在 1 手内用后将死');
  for (const sq of ['b5','f1']) fireEvent.click(screen.getByRole('gridcell',{name:new RegExp('^'+sq+',')}));
  fireEvent.click(screen.getByText('完成并返回周报'));
  expect((await screen.findByText('独立完成')).nextElementSibling?.textContent).toBe('1');
  expect(location.hash).toBe('#week');
  expect(localStorage.getItem('chess.study-section')).toBeNull();
});
