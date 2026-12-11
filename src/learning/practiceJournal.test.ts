import { expect, it } from 'vitest';
import { PracticeJournal, type PracticeEvent } from './practiceJournal';

it('restores failed submissions for the selected learner and retries with the same event ID', async () => {
  const rows = new Map<string, string>();
  const disk = {
    keys: () => [...rows.keys()],
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => { rows.set(key,value); },
    removeItem: (key: string) => { rows.delete(key); },
  };
  const offline = async () => { throw new Error('offline'); };
  const first = new PracticeJournal('a.',disk,offline);
  first.record('mate/back-rank',false);
  await expect(first.flush()).rejects.toThrow('offline');
  const submitted: PracticeEvent[] = [];
  const send = async (event: PracticeEvent) => { submitted.push(event); };
  await new PracticeJournal('b.',disk,send).flush();
  expect(submitted).toHaveLength(0);
  const [key] = rows.keys();
  await new PracticeJournal('a.',disk,send).flush();
  expect(key).toBe('a.' + submitted[0].id);
  expect(rows.size).toBe(0);
});
