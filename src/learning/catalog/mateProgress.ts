import { useState } from 'react';
import type { SaveStorage } from '../../account/contracts';
import type { Assistance, PracticeJournal } from '../practiceJournal';
import { continuations, type CatalogPuzzle, type MateEntry } from './mateCatalog';
import { mateBankKey, pieceLabels, type Finisher, type MateDepth } from './mateGroups';
import { partnerId } from './mateThemes';
import { readSetting, writeSetting } from './storage';

interface FirstTry {
  transfer: boolean;
  result: 'playing' | 'independent' | 'missed';
}
interface Entry extends MateEntry { first?: FirstTry }
type Bank = Record<string, Entry>;

export function useMateProgress(learner: string, depth: MateDepth, storage?: SaveStorage, record?: PracticeJournal['record']) {
  // A theme can span several banks. Always write back to the original piece
  // slot so existing saves, the piece picker and the mini game see the win.
  const [banks, setBanks] = useState(() => Object.fromEntries(
    (Object.keys(pieceLabels) as Finisher[]).map(piece =>
      [piece, readSetting<Bank>(learner, mateBankKey(depth, piece), {}, storage)]),
  ));
  function entry(puzzle: CatalogPuzzle) {
    return banks[puzzle.piece][puzzle.id];
  }
  function save(puzzle: CatalogPuzzle, value: Entry) {
    const bank = { ...banks[puzzle.piece], [puzzle.id]: value };
    setBanks({ ...banks, [puzzle.piece]: bank });
    writeSetting(learner, mateBankKey(depth, puzzle.piece), bank, storage);
  }
  function attempt(puzzle: CatalogPuzzle, next: string[] | null, assistance: Assistance) {
    const saved = entry(puzzle);
    if (depth === 1) record?.('mate/catalog-' + puzzle.id, !!next, assistance);
    const solved = next?.length === depth * 2 - 1;
    let first = saved?.first;
    const partner = partnerId(puzzle.id);
    // An older save without first-attempt data must remain unknown.
    if (partner && !saved) {
      first = { transfer: Object.values(banks).some(bank => bank[partner]?.done), result: 'playing' };
    }
    if (first?.result === 'playing') {
      const result = !next || assistance !== 'none' ? 'missed' : solved ? 'independent' : 'playing';
      first = { ...first, result };
    }
    if (next || first !== saved?.first) {
      // A timed puzzle accepts any legal mate. A different finishing piece
      // can earn the win without replacing the original bank's replay line.
      const history = next && continuations(puzzle, next).length ? next : saved?.history ?? [];
      save(puzzle, { history, done: solved || !!saved?.done, first });
    }
  }
  function retry(puzzle: CatalogPuzzle) {
    save(puzzle, { ...entry(puzzle), history: [] });
  }
  return { entry, attempt, retry };
}

export function firstScore(pool: CatalogPuzzle[], entry: (puzzle: CatalogPuzzle) => Entry | undefined, transferOnly = false) {
  let correct = 0, total = 0;
  for (const puzzle of pool) {
    const first = entry(puzzle)?.first;
    if (!first || first.result === 'playing' || (transferOnly && !first.transfer)) continue;
    total++;
    if (first.result === 'independent') correct++;
  }
  return total ? `${correct}/${total}（${Math.round(100 * correct / total)}%）` : '暂无作答';
}
