import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChessEngine } from '../engine';
import {
  beginnerEventKey,
  beginnerGuides,
  beginnerUnits,
  beginnerWorldTrail,
  findBeginnerStation,
  readBeginnerProgress,
  recordBeginnerAnswer,
  saveBeginnerProgress,
  totalBeginnerStations,
} from './beginnerCourse';
import { tryMove } from './matePuzzles';
import { square } from './openings';

beforeEach(() => {
  const entries = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => entries.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('beginnerCourse', () => {
  it('defines five open units with 20 valid, solvable stations and matching trails', () => {
    expect(beginnerUnits).toHaveLength(5);
    expect(beginnerWorldTrail).toHaveLength(beginnerUnits.length);
    expect(totalBeginnerStations).toBe(20);
    expect(new Set(beginnerUnits.map((u) => u.id)).size).toBe(beginnerUnits.length);
    expect(beginnerGuides.length).toBeGreaterThanOrEqual(5);

    const seenKeys = new Set<string>();
    for (const unit of beginnerUnits) {
      expect(unit.trail).toHaveLength(unit.stations.length);
      for (const station of unit.stations) {
        const key = `${unit.id}/${station.id}`;
        expect(seenKeys.has(key)).toBe(false);
        seenKeys.add(key);
        expect(findBeginnerStation(key)?.station).toBe(station);
        expect(beginnerEventKey(unit.id, station.id)).toMatch(/^academy\/[\w-]+\/[\w-]+$/);

        if (station.kind === 'choice') {
          expect(station.options[station.answer]).toBeTruthy();
          continue;
        }

        const other = station.side === 'white' ? 'black' : 'white';
        expect(ChessEngine.isInCheck(station.board, other), key).toBe(false);
        expect(ChessEngine.isInCheck(station.board, station.side), key).toBe(key === 'finale/defend-check');

        const demoMove = { from: square(station.demo.from), to: square(station.demo.to) };
        const demoResult = tryMove(station, demoMove, station.lastMove);
        expect(demoResult, key + ' demo move must be legal').not.toBeNull();
        expect(station.accepts(demoMove, demoResult!), key + ' demo move must satisfy accepts').toBe(true);
        if (key === 'specials/short-castle' || key === 'specials/long-castle-safety') {
          expect(demoResult!.move.isCastling, key).toBe(true);
        }
        if (key === 'specials/en-passant') {
          expect(demoResult!.move.isEnPassant, key).toBe(true);
        }
        if (key === 'specials/pawn-promotion') {
          expect(demoResult!.move.promotionType, key).toBe('queen');
          expect(demoResult!.isCheck, key).toBe(true);
        }
        if (key === 'finale/first-checkmate') {
          expect(demoResult!.isCheckmate, key).toBe(true);
        }
      }
    }
  });

  it('persists, deduplicates, and cleans mistakes per learner in chess.beginner.v1', () => {
    const empty = readBeginnerProgress('default');
    expect(empty).toEqual({ completed: [], mistakes: [], unit: 'board' });

    let next = recordBeginnerAnswer(empty, 'specials/en-passant', false);
    next = recordBeginnerAnswer(next, 'specials/en-passant', false);
    expect(next.mistakes).toEqual(['specials/en-passant']);
    expect(next.completed).toEqual([]);

    next = recordBeginnerAnswer({ ...next, unit: 'specials' }, 'specials/en-passant', true);
    expect(next.mistakes).toEqual([]);
    expect(next.completed).toEqual(['specials/en-passant']);

    saveBeginnerProgress(next, 'default');
    expect(readBeginnerProgress('default')).toEqual(next);
    expect(readBeginnerProgress('other-learner').completed).toEqual([]);

    localStorage.setItem(
      'chess.beginner.v1',
      JSON.stringify({ completed: ['board/center-square', 'invalid/key'], mistakes: ['bad'], unit: 'missing' }),
    );
    expect(readBeginnerProgress('default')).toEqual({
      completed: ['board/center-square'],
      mistakes: [],
      unit: 'board',
    });
  });
});
