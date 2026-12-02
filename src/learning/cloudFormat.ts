import { stages } from './curriculum';
import type { RecordBook, Exam } from './assessment';

// The training UI uses array indices. Persist curriculum references by permanent content IDs.
export function encodeBook(book: RecordBook) {
  function practice(key: string) {
    const [s, p] = key.split('-').map(Number);
    return [stages[s].id, stages[s].practice[p].id];
  }
  const exam = <T extends Exam>(e: T) => ({ ...e, stage: stages[e.stage].id });
  return {
    ...book,
    stage: stages[book.stage].id,
    learned: book.learned.map(practice),
    draft: book.draft && exam(book.draft),
    results: book.results.map(exam),
    mistakes: book.mistakes.map((key) => {
      const [s, kind, id] = key.split('/'),
        stage = stages[Number(s)];
      return [stage.id, kind, kind === 'exam' ? id : stage.practice[Number(id)].id];
    }),
  };
}
export function decodeBook(book: ReturnType<typeof encodeBook>) {
  const stage = (id: string) => stages.findIndex((s) => s.id === id);
  const practice = (s: number, id: string) => stages[s]?.practice.findIndex((task) => task.id === id) ?? -1;
  const exam = <T extends { stage: string }>(e: T) => ({ ...e, stage: stage(e.stage) });
  return {
    ...book,
    stage: stage(book.stage),
    draft: book.draft && exam(book.draft),
    results: book.results.map(exam),
    learned: book.learned.flatMap(([s, id]) => {
      const n = stage(s),
        p = practice(n, id);
      return p < 0 ? [] : [n + '-' + p];
    }),
    mistakes: book.mistakes.map(([s, kind, id]) =>
      [stage(s), kind, kind === 'exam' ? id : practice(stage(s), id)].join('/'),
    ),
  };
}
