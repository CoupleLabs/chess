import { accessibleStage, recordPractice, type Answer, type RecordBook } from './assessment';
import { stages, type Task } from './curriculum';
import { puzzles } from './matePuzzles';

export const academyKey = (stage: number, index: number) =>
  'academy/' + stages[stage].id + '/' + stages[stage].practice[index].id;

const practiceLocations = new Map(stages.flatMap((stage, level) =>
  stage.practice.map((_, index) => [academyKey(level, index), { level, index }] as const)
));

export function dailyRequest(book: RecordBook) {
  const level = accessibleStage(book);
  const keys = (n: number) => stages[n].practice.map((_, i) => academyKey(n, i));
  const current = keys(level);
  const previous = level > 0 ? keys(level - 1) : [];
  const candidates = [...current, ...previous, ...puzzles.slice(0, 32).map(p => 'mate/' + p.id)];
  const reviewCandidates = stages.slice(0, Math.max(0, level - 1)).flatMap((_, n) => keys(n));
  return { candidates, current, reviewCandidates };
}

export function recordDailyPractice(book: RecordBook, key: string, answer: Answer, retry = false): RecordBook {
  const location = practiceLocations.get(key);
  return location ? recordPractice(book, location.level, location.index, answer, retry) : book;
}

export function dailyTask(key: string): Task | undefined {
  const location = practiceLocations.get(key);
  if (location) return stages[location.level].practice[location.index];
  const puzzle = puzzles.find(p => key === 'mate/' + p.id);
  if (puzzle)
    return {
      kind: 'board',
      board: puzzle.board,
      side: puzzle.side,
      topic: puzzle.title,
      prompt: '执' + (puzzle.side === 'white' ? '白' : '黑') + '棋，一步将死对手。',
      hint: puzzle.hint,
      why: puzzle.explanation,
      accepts: (_, result) => result.isCheckmate,
    };
}
