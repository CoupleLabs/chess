import { expect, it } from 'vitest';
import { decodeBook, encodeBook } from './cloudFormat';
import { startExam, type RecordBook } from './assessment';
import { readMateProgress, saveMateProgress } from './matePuzzles';
import { square } from './openings';

it('round-trips practice, mistakes and in-flight exam using stable curriculum IDs', () => {
  const book: RecordBook = {
    stage: 0,
    chapter: 'base',
    learned: ['0-0'],
    mistakes: ['0/practice/0', '0/exam/knight-check'],
    draft: startExam(0, []),
    results: [],
  };
  const data = encodeBook(book);
  expect(data.learned).toEqual([['meadow', 'safe-capture']]);
  expect(data.draft?.attemptId).toBeTruthy();
  expect(decodeBook(data)).toEqual(book);
});
it('shares the same named puzzle solution between independently loaded clients', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (k: string) => values.get(k) ?? null,
    setItem: (k: string, v: string) => {
      values.set(k, v);
    },
  };
  const p = { level: 1, wins: [{ from: square('e1'), to: square('e8') }] };
  saveMateProgress(p, 'default', storage);
  expect(JSON.parse(values.get('chess.mate-in-one.v1')!)).toMatchObject({
    active: 'queen-and-king',
    solutions: { 'back-rank': p.wins[0] },
  });
  expect(readMateProgress('default', storage)).toEqual(p);
});
