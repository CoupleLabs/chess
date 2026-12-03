import { expect, it } from 'vitest';
import { decodeBook, encodeBook } from './cloudFormat';
import { accessibleStage, readBook, saveBook, startExam, type RecordBook } from './assessment';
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

it('retains cloud region IDs and submitted attempts when upgrading from five grades to eleven', () => {
  const draft = startExam(2, []);
  const result = { ...startExam(0, []), date: '2026-11-01', answers: Array(4).fill({ correct: true, text: '已答' }) };
  const earlier = encodeBook({ stage: 2, chapter: 'orchard', learned: ['2-0'], results: [result], draft, mistakes: ['2/practice/0'] });
  let raw = JSON.stringify(earlier);
  const storage = { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; } };
  const restored = readBook('default', storage);
  expect(restored).toMatchObject({ stage: 2, chapter: 'orchard', learned: ['2-0'], draft, results: [result], mistakes: ['2/practice/0'] });
  expect(accessibleStage(restored)).toBe(2);
  saveBook('default', restored, storage);
  expect(JSON.parse(raw).results).toEqual(earlier.results);
  expect(readBook('default', storage)).toEqual(restored);
});
