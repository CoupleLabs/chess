import type { PieceColor } from '../../types';
import type { CatalogOpening, OpeningSelection } from './openingCatalog';

// Keep practice data separate from full-course progress, which is shared with the mini game.
export const practiceKey = 'chess.opening-book.practice';
export const reviewThreshold = 2;
export type PracticeBook = Record<string, { favorite?: boolean; deviations?: Record<number, number> }>;
export type PracticeSelection = OpeningSelection & { review?: { target: number; step: number } };
export type PracticeList = 'all' | 'favorites' | 'reviews';
export const sideNames = { white: '执白', black: '执黑' };

export function stepCount(row: CatalogOpening, side: PieceColor) {
  return side === 'white' ? Math.ceil(row.notation.length / 2) : Math.floor(row.notation.length / 2);
}

export function reviewAt(target: number) {
  return { target, step: Math.max(0, target - 1) };
}

export function validReview(saved: PracticeSelection['review'], length: number) {
  if (!saved || !Number.isInteger(saved.target) || saved.target < 0 || saved.target >= length) return;
  if (Number.isInteger(saved.step) && saved.step >= reviewAt(saved.target).step && saved.step <= saved.target + 1) return saved;
}

export function readPractice(value: PracticeBook): PracticeBook {
  const book: PracticeBook = {};
  for (const [key, entry] of Object.entries(value)) {
    if (!/^[a-z0-9]+\/(white|black)$/.test(key)) continue;
    const deviations = Object.fromEntries(Object.entries(entry?.deviations ?? {}).filter(([step, count]) =>
      /^\d+$/.test(step) && Number.isSafeInteger(count) && count > 0));
    if (entry?.favorite === true || Object.keys(deviations).length) {
      book[key] = { favorite: entry.favorite === true, deviations };
    }
  }
  return book;
}

type Item = { row: CatalogOpening; side: PieceColor; branch?: { target: number; count: number } };
export function practiceLists(rows: CatalogOpening[], color: PieceColor | '', book: PracticeBook) {
  const lists: Record<PracticeList, Item[]> = { all: [], favorites: [], reviews: [] };
  for (const row of rows) {
    if (color === 'black' && !stepCount(row, color)) continue;
    // Preserve the catalog's original default: play the side making the last move.
    lists.all.push({ row, side: color || (row.notation.length % 2 ? 'white' : 'black') });
    for (const side of ['white', 'black'] as const) {
      if (color && side !== color) continue;
      const entry = book[row.id + '/' + side];
      if (!entry || !stepCount(row, side)) continue;
      if (entry.favorite) lists.favorites.push({ row, side });
      for (const [step, count] of Object.entries(entry.deviations ?? {})) {
        if (count >= reviewThreshold && Number(step) < stepCount(row, side)) {
          lists.reviews.push({ row, side, branch: { target: Number(step), count } });
        }
      }
    }
  }
  return lists;
}
