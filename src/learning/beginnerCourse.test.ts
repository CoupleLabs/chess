import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChessEngine } from '../engine';
import {
  beginnerEventKey,
  beginnerGuides,
  beginnerUnits,
  beginnerWorldTrail,
  findBeginnerStation,
  pieceLabel,
  readBeginnerProgress,
  recordBeginnerAnswer,
  saveBeginnerProgress,
  totalBeginnerStations,
} from './beginnerCourse';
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
  it('defines six open units with 32 valid, solvable stations and matching trails', () => {
    expect(beginnerUnits).toHaveLength(6);
    expect(beginnerWorldTrail).toHaveLength(beginnerUnits.length);
    expect(totalBeginnerStations).toBe(32);
    expect(new Set(beginnerUnits.map((u) => u.id)).size).toBe(beginnerUnits.length);
    expect(beginnerGuides.length).toBeGreaterThanOrEqual(8);

    const seenKeys = new Set<string>();
    const checkSet = new Set(['victory/evade-by-moving', 'victory/evade-by-capturing', 'victory/evade-by-blocking']);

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

        if (station.kind === 'spot') {
          expect(station.targets.length).toBeGreaterThan(0);
          for (const target of station.targets) {
            const pos = square(target);
            expect(pos.row).toBeGreaterThanOrEqual(0);
            expect(pos.row).toBeLessThan(8);
            expect(pos.col).toBeGreaterThanOrEqual(0);
            expect(pos.col).toBeLessThan(8);
          }
          continue;
        }

        const other = station.side === 'white' ? 'black' : 'white';
        expect(ChessEngine.isInCheck(station.board, other), key).toBe(false);
        expect(ChessEngine.isInCheck(station.board, station.side), key).toBe(checkSet.has(key));

        const from = square(station.demo.from);
        const to = square(station.demo.to);
        const legal = ChessEngine.getValidMoves(station.board, from, station.lastMove);
        expect(legal.some((p) => p.row === to.row && p.col === to.col), key + ' demo move must be legal').toBe(true);

        const demoResult = ChessEngine.makeMove(
          station.board,
          from,
          to,
          station.lastMove,
          station.expectedPromotion,
        );
        expect(station.accepts({ from, to }, demoResult), key + ' demo move must satisfy accepts').toBe(true);

        if (key === 'specials/short-castle' || key === 'specials/long-castle' || key === 'specials/castle-rules') {
          expect(demoResult.move.isCastling, key).toBe(true);
        }
        if (key === 'specials/en-passant-capture') {
          expect(demoResult.move.isEnPassant, key).toBe(true);
        }
        if (key === 'specials/pawn-promotion-queen') {
          expect(demoResult.move.promotionType, key).toBe('queen');
          expect(demoResult.isCheck, key).toBe(true);
        }
        if (key === 'specials/capture-underpromotion') {
          expect(demoResult.move.promotionType, key).toBe('knight');
          expect(demoResult.isCheck, key).toBe(true);
          const queenResult = ChessEngine.makeMove(station.board, from, to, station.lastMove, 'queen');
          expect(station.accepts({ from, to }, queenResult), key + ' queen promo should be rejected').toBe(false);
          expect(station.feedbackFor?.({ from, to }, queenResult)).toContain('变马');
        }
        if (key === 'victory/deliver-checkmate' || key === 'victory/avoid-stalemate') {
          expect(demoResult.isCheckmate, key).toBe(true);
        }
        if (key === 'victory/avoid-stalemate') {
          const stalemateMove = { from: square('c7'), to: square('f7') };
          const stalemateResult = ChessEngine.makeMove(station.board, stalemateMove.from, stalemateMove.to);
          expect(stalemateResult.isStalemate).toBe(true);
          expect(station.accepts(stalemateMove, stalemateResult)).toBe(false);
          expect(station.feedbackFor?.(stalemateMove, stalemateResult)).toContain('逼和');
        }
      }
    }

    expect(pieceLabel({ type: 'queen', color: 'white', hasMoved: false })).toBe('白后');
    expect(pieceLabel({ type: 'knight', color: 'black', hasMoved: true })).toBe('黑马');
  });

  it('persists, deduplicates, and cleans mistakes per learner in chess.beginner.v1', () => {
    const empty = readBeginnerProgress('default');
    expect(empty).toEqual({ completed: [], mistakes: [], unit: 'setup' });

    let next = recordBeginnerAnswer(empty, 'specials/en-passant-capture', false);
    next = recordBeginnerAnswer(next, 'specials/en-passant-capture', false);
    expect(next.mistakes).toEqual(['specials/en-passant-capture']);
    expect(next.completed).toEqual([]);

    next = recordBeginnerAnswer({ ...next, unit: 'specials' }, 'specials/en-passant-capture', true);
    expect(next.mistakes).toEqual([]);
    expect(next.completed).toEqual(['specials/en-passant-capture']);

    saveBeginnerProgress(next, 'default');
    expect(readBeginnerProgress('default')).toEqual(next);
    expect(readBeginnerProgress('other-learner').completed).toEqual([]);

    localStorage.setItem(
      'chess.beginner.v1',
      JSON.stringify({
        completed: ['setup/board-corner', 'invalid/key'],
        mistakes: ['bad'],
        unit: 'missing',
      }),
    );
    expect(readBeginnerProgress('default')).toEqual({
      completed: ['setup/board-corner'],
      mistakes: [],
      unit: 'setup',
    });
  });
});
