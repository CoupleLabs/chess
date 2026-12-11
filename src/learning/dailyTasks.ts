import { accessibleStage, type RecordBook } from './assessment';
import { stages, type Task } from './curriculum';
import { puzzles } from './matePuzzles';

export const academyKey = (stage: number, index: number) =>
  'academy/' + stages[stage].id + '/' + stages[stage].practice[index].id;

export function dailyCandidates(book: RecordBook) {
  const level = accessibleStage(book);
  // Include recent prerequisite material alongside the current unlocked level.
  const candidates = stages[level].practice.map((_, i) => academyKey(level, i));
  if (level > 0) candidates.push(...stages[level - 1].practice.map((_, i) => academyKey(level - 1, i)));
  return [...candidates, ...puzzles.slice(0, 32).map((p) => 'mate/' + p.id)];
}

export function dailyTask(key: string): Task | undefined {
  const [module, stage, id] = key.split('/');
  if (module === 'academy') return stages.find((s) => s.id === stage)?.practice.find((t) => t.id === id);
  const puzzle = puzzles.find((p) => module === 'mate' && p.id === stage);
  if (puzzle)
    return {
      kind: 'board',
      board: puzzle.board,
      side: puzzle.side,
      topic: puzzle.title,
      prompt: '执' + (puzzle.side === 'white' ? '白' : '黑') + '棋，一步将死对手。',
      why: puzzle.explanation,
      accepts: (_, result) => result.isCheckmate,
    };
}
