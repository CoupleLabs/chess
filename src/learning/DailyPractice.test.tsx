import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { api } from '../account/api';
import { Academy } from './Academy';
import { DailyPractice } from './DailyPractice';
import { readBook, recordPractice } from './assessment';
import { dailyRequest, dailyTask, recordDailyPractice } from './dailyTasks';
import { PracticeJournal } from './practiceJournal';

vi.mock('../account/api', () => ({ api: vi.fn() }));

it('offers earlier regions for review without mixing in exams or locked practice', () => {
  const book = { ...readBook('default'), legacyAccess: 2 };
  const { current, candidates, reviewCandidates } = dailyRequest(book);
  expect(current.every(key => candidates.includes(key))).toBe(true);
  expect(reviewCandidates).toContain('academy/meadow/safe-capture');
  expect(reviewCandidates.every(key => key.startsWith('academy/meadow/') && dailyTask(key))).toBe(true);
  expect(reviewCandidates.some(key => candidates.includes(key))).toBe(false);
  const answer = { correct: true, text: '答对' };
  for (const key of ['academy/meadow/knight-capture', 'mate/back-rank', 'academy/removed/task']) {
    expect(recordDailyPractice(book, key, answer)).toBe(book);
  }
  const learned = recordDailyPractice(book, 'academy/meadow/safe-capture', answer);
  expect(learned.learned).toEqual(['0-0']);
  expect(recordPractice(learned, 0, 0, answer).learned).toEqual(['0-0']);
});

it('records a daily mistake once and lights the map station after a backpack retry', async () => {
  const key = 'academy/meadow/safe-capture';
  vi.mocked(api).mockResolvedValue({
    tasks: [key], reasons: { [key]: '昨天用过提示' }, completed: [], skills: [], distinct: 0,
    firstCorrect: 0, attempts: 0, day: '2026-12-12', source: 'rules',
  });
  const send = vi.fn().mockResolvedValue(undefined);
  const journal = new PracticeJournal('test.', {
    keys: () => [], getItem: () => null, setItem: () => {}, removeItem: () => {},
  }, send);
  function Room() {
    const [book, change] = useState(() => readBook('default'));
    const [map, open] = useState(false);
    if (map) return <Academy book={book} change={change} record={journal.record} resumeRegion />;
    return <>
      <DailyPractice learner="p" book={book} change={change} journal={journal} />
      <button onClick={() => open(true)}>打开地图</button>
    </>;
  }
  render(<Room />);
  const user = userEvent.setup();
  const click = (name: string | RegExp) => user.click(screen.getByRole('button', { name }));
  const square = (name: string) => user.click(screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') }));
  await user.click(await screen.findByRole('button', { name: /昨天用过提示/ }));
  for (const dest of ['d5', 'e6']) {
    await square('c4');
    await square(dest);
  }
  expect(api).toHaveBeenCalledTimes(1);
  await click('打开地图');
  await click('冒险背包');
  expect(screen.getByRole('button', { name: /错题本（1）/ })).toBeDefined();
  await click('重练此题');
  await click('看提示');
  await square('c4');
  await square('f7');
  await click(/完成练习/);
  expect(screen.getByText('错题本已清空')).toBeDefined();
  await click(/返回地图/);
  expect(screen.getByText(/已完成 1 \/ 5 个练习/)).toBeDefined();
  await journal.flush();
  expect(send).toHaveBeenCalledTimes(3);
  expect(send).toHaveBeenLastCalledWith(expect.objectContaining({ task: key, correct: true, assistance: 'hint' }));
});
