import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { learnerKey } from '../profiles';
import OpeningBook from './OpeningBook';
import { courseKey, currentKey, openingCatalog } from './openingCatalog';
import { practiceKey, practiceLists, readPractice } from './openingPractice';

const najdorf = openingCatalog.find(row => row.name === 'Sicilian Defense: Najdorf Variation')!;
const black = { id: najdorf.id, side: 'black' };
const key = najdorf.id + '/black';
function fixture() {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
  return {
    book: (learner = 'default') => <OpeningBook learner={learner} storage={storage} close={() => {}} />,
    save: (slot: string, value: unknown) => storage.setItem(slot, JSON.stringify(value)),
    read: (slot: string) => JSON.parse(storage.getItem(slot) ?? 'null'),
  };
}
const button = (name: RegExp) => screen.getByRole('button', { name });
const click = (name: RegExp) => fireEvent.click(button(name));
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const cell = (name: string) => screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') });
function play(uci: string) {
  fireEvent.click(cell(uci.slice(0, 2)));
  fireEvent.click(cell(uci.slice(2)));
}

describe('开局常练清单', () => {
  it('keeps two sides, progress and favorites separate across learner changes and reloads', () => {
    const { book, read } = fixture();
    const visit = render(book('a'));
    change('搜索开局', 'B90 纳道尔夫');
    change('筛选执色', 'white');
    click(/^收藏执白 · Sicilian Defense: Najdorf Variation$/);
    click(/常练清单 1/);
    click(/B90.*执白/);
    play('e2e4');
    change('跟练棋色', 'black');
    click(/^收藏执黑路线/);
    play('c7c5');
    play('d7d6');
    click(/开局目录/);
    expect(button(/B90.*执白 · 继续跟练 1\/5/)).toBeDefined();
    change('筛选执色', '');
    expect(button(/常练清单 2/)).toBeDefined();
    expect(button(/B90.*执黑 · 继续跟练 2\/5/)).toBeDefined();
    visit.rerender(book('b'));
    expect(button(/常练清单 0/)).toBeDefined();
    visit.rerender(book('a'));
    click(/常练清单 2/);
    change('筛选执色', 'black');
    click(/B90.*执黑/);
    expect(cell('d4').getAttribute('aria-label')).toContain('white pawn');
    click(/取消收藏执黑路线/);
    click(/开局目录/);
    expect(button(/常练清单 0/)).toBeDefined();
    change('筛选执色', '');
    expect(button(/B90.*执白/)).toBeDefined();
    expect(read(learnerKey('a', courseKey))[key].step).toBe(2);
  });

  it('counts only legal deviations, resumes a black drill and preserves the full challenge', () => {
    const { book, read, save } = fixture();
    save(currentKey, black);
    save(courseKey, { [key]: { phase: 'challenge', step: 2, mastered: false } });
    const visit = render(book());
    play('c5c2');
    fireEvent.click(cell('c2'));
    expect(screen.getByRole('status').textContent).toContain('不合法');
    expect(read(practiceKey)).toBeNull();
    fireEvent.click(cell('c4'));
    expect(screen.getByRole('status').textContent).toContain('合法，但偏离');
    expect(screen.queryByText(/重练第/)).toBeNull();
    play('g8f6');
    expect(button(/重练第 3 手分支/)).toBeDefined();
    play('c5d4');
    const original = read(courseKey);
    expect(original[key].step).toBe(3);
    click(/开局目录/);
    click(/分支复习 1/);
    change('筛选执色', 'white');
    expect(button(/分支复习 0/)).toBeDefined();
    change('筛选执色', 'black');
    click(/B90.*执黑 · 重练第 3 手 · 偏离 2 次/);
    expect(cell('d7').getAttribute('aria-label')).toContain('black pawn');
    expect(cell('f3').getAttribute('aria-label')).toContain('white knight');
    play('d7d6');
    visit.unmount();
    render(book());
    expect(screen.getByText('分支重练')).toBeDefined();
    expect(cell('d4').getAttribute('aria-label')).toContain('white pawn');
    play('c5d4');
    expect(screen.getByText('分支重练完成')).toBeDefined();
    expect(read(courseKey)).toEqual(original);
    click(/返回完整路线/);
    expect(screen.getByText('独立挑战')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('3');
    click(/开局目录/);
    expect(button(/分支复习 0/)).toBeDefined();
  });

  it('starts a first-move review at the initial position and never grants mastery for a short drill', () => {
    const { book, read, save } = fixture();
    const row = openingCatalog.find(row => row.uci === 'g1h3')!;
    save(currentKey, { id: row.id, side: 'white' });
    render(book());
    expect(screen.getByRole('option', { name: '执黑跟练' }).hasAttribute('disabled')).toBe(true);
    play('g1f3');
    play('g1f3');
    click(/重练第 1 手分支/);
    click(/返回完整路线/);
    click(/重练第 1 手分支/);
    play('g1h3');
    expect(screen.getByText('分支重练完成')).toBeDefined();
    expect(read(courseKey)).toBeNull();
    click(/返回完整路线/);
    expect(screen.getByText('引导跟练')).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });

  it('ignores stale branch indexes and invalid counters without discarding other branches', () => {
    const data = readPractice({ [key]: { favorite: true, deviations: { 0: 2, 1: 3, 2: -1, 3: 1, 4: 2.5, 5: 4 } } });
    const lists = practiceLists([najdorf], '', data);
    expect(lists.reviews.map(item => item.branch?.target)).toEqual([0, 1]);
    expect(lists.favorites.map(item => item.side)).toEqual(['black']);
  });

  it('falls back to a mastered course for a corrupt review and clears only the practiced branch', () => {
    const { book, read, save } = fixture();
    const mastered = { phase: 'challenge', step: 5, mastered: true };
    save(currentKey, { ...black, review: { target: 9, step: 8 } });
    save(courseKey, { [key]: mastered });
    save(practiceKey, { [key]: { favorite: true, deviations: { 0: 2, 1: 3 } } });
    render(book());
    expect(screen.getByText('开局成功')).toBeDefined();
    click(/开局目录/);
    click(/分支复习 2/);
    click(/重练第 1 手/);
    play('c7c5');
    click(/返回完整路线/);
    expect(screen.getByText('开局成功')).toBeDefined();
    expect(read(courseKey)[key]).toEqual(mastered);
    expect(read(practiceKey)[key]).toEqual({ favorite: true, deviations: { 1: 3 } });
  });
});
