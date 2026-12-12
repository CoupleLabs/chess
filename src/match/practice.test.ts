import { afterEach, expect, it, vi } from 'vitest';
import { createMatchDeck, practiceDay, restoreMatch, type MatchCard } from './practice';

afterEach(() => { vi.restoreAllMocks(); });

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

const card: MatchCard = {
  line: 'f2f3 e7e5 g2g4 a7a6', goal: 'missed', saved: 20000, due: 20001, streak: 0,
};

it('rebuilds a missed mate with Black at the bottom and rejects invalid or unrelated records', () => {
  const restored = restoreMatch(card)!;
  expect(restored.flipped).toBe(true);
  expect(restored.challenge).toMatchObject({ index: 3, goal: 'missed' });
  for (const line of ['', 'xx', 'e2e4', 'a7a6', 'e2e4q', 'f2f3 e7e5 g2g4 a7a4']) {
    expect(restoreMatch({ ...card, line })).toBeNull();
  }
  expect(restoreMatch({ ...card, goal: 'allowed' })).toBeNull();
});

it('keeps duplicate saves and early attempts from changing the schedule, isolated by learner', () => {
  const store = storage();
  const deck = createMatchDeck('first', store);
  const { moves, challenge } = restoreMatch(card)!;
  const midnight = Date.parse('2026-12-13T00:00:00+08:00');
  const clock = vi.spyOn(Date, 'now').mockReturnValue(midnight - 1);
  deck.save(moves, challenge);
  expect(createMatchDeck('other', store).list()).toEqual([]);
  deck.grade(card.line, true);
  expect(deck.list()[0]).toMatchObject({ due: practiceDay() + 1, streak: 0 });
  clock.mockReturnValue(midnight);
  deck.grade(card.line, true);
  deck.save(moves, challenge);
  deck.grade(card.line, false);
  expect(deck.list()).toMatchObject([{ due: practiceDay() + 3, streak: 1 }]);
  clock.mockReturnValue(midnight + 3 * 86400000);
  deck.grade(card.line, true);
  expect(deck.list()[0]).toMatchObject({ due: practiceDay() + 7, streak: 2 });
  clock.mockReturnValue(midnight + 10 * 86400000);
  deck.grade(card.line, false);
  expect(deck.list()[0]).toMatchObject({ due: practiceDay() + 1, streak: 0 });
});

it('preserves unreadable storage and refuses to evict older cards at capacity', () => {
  const store = storage();
  const key = 'chess.match-practice.v1';
  const deck = createMatchDeck('default', store);
  const { moves, challenge } = restoreMatch(card)!;
  store.setItem(key, '[null]');
  expect(() => deck.save(moves, challenge)).toThrow();
  expect(store.getItem(key)).toBe('[null]');
  const full = JSON.stringify(Array(20).fill({ ...card, line: 'f2f3 e7e5 g2g4', goal: 'allowed' }));
  store.setItem(key, full);
  expect(deck.save(moves, challenge)).toContain('存满');
  expect(store.getItem(key)).toBe(full);
});
