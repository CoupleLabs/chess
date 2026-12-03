import type { SaveStorage } from '../account/contracts';

export function readPuzzleSeries<T>(storage: SaveStorage, slot: string, bank: { id: string }[]) {
  const raw = storage.getItem(slot);
  if (!raw) return { level: 0, rows: [] as T[] };
  const { active, solutions } = JSON.parse(raw) as {
    active: string;
    solutions: Record<string, T>;
  };
  const rows: T[] = [];
  for (const puzzle of bank) {
    if (!solutions[puzzle.id]) break;
    rows.push(solutions[puzzle.id]);
  }
  return {
    level: Math.min(
      rows.length,
      Math.max(
        0,
        bank.findIndex((p) => p.id === active),
      ),
    ),
    rows,
  };
}
export function encodePuzzleSeries<T>(bank: { id: string }[], level: number, rows: T[]) {
  return { active: bank[level].id, solutions: Object.fromEntries(rows.map((row, i) => [bank[i].id, row])) };
}
