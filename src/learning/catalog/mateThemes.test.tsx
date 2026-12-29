import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ChessEngine, MoveValidator } from '../../engine';
import { square } from '../openings';
import { mateCatalog, matePosition } from './mateCatalog';
import { mateTheme, mateThemes } from './mateThemes';
import { MateSection } from './MateSection';
import CatalogMate from './CatalogMate';

function disk() {
  const data = new Map<string, string>();
  return { data, getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); } };
}
function select(label: string, value: string) {
  if(label==='选择杀棋题组'){
    fireEvent.click(screen.getByRole('button',{name:label}));
    fireEvent.click(screen.getByRole('button',{name:value==='r'?'车':/底线杀 · /}));
    return;
  }
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function play(move: string) {
  for (const name of [move.slice(0, 2), move.slice(2)]) {
    fireEvent.click(document.querySelector(`[role="gridcell"][aria-label^="${name},"]`)!);
  }
}
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('verifies every paired study and variation against the board after every scoring line', () => {
  const seen = new Set<string>();
  for (const { name, pairs } of Object.values(mateThemes)) {
    for (const depth of [1, 2, 3] as const) {
      let previous = 0;
      for (const pair of pairs[depth]) {
        const puzzles = pair.map(id => mateCatalog.find(p => p.id === id)!);
        const [a, b] = puzzles;
        expect(a.rating).toBeGreaterThanOrEqual(previous);
        previous = a.rating;
        expect(b.rating - a.rating).toBeGreaterThanOrEqual(0);
        expect(b.rating - a.rating).toBeLessThan(200);
        expect(a.side !== b.side || a.piece !== b.piece).toBe(true);
        for (const puzzle of puzzles) {
          expect(puzzle.depth).toBe(depth);
          expect(mateTheme(puzzle.id)).toBe(name);
          expect(seen.has(puzzle.id)).toBe(false);
          seen.add(puzzle.id);
          for (const line of puzzle.lines) {
            const { board, result } = matePosition(puzzle, line);
            expect(result?.isCheckmate, puzzle.id).toBe(true);
            const defender = puzzle.side === 'white' ? 'black' : 'white';
            const king = ChessEngine.findKingPosition(board, defender)!;
            const checker = square(line.at(-1)!.slice(2));
            expect(MoveValidator.isValidBasicMove(board, checker, king), puzzle.id).toBe(true);
            if (name === '底线杀') {
              expect(['rook', 'queen']).toContain(board[checker.row][checker.col]?.type);
              expect(checker.row).toBe(king.row);
              expect(king.row).toBe(defender === 'white' ? 7 : 0);
            } else expect(board[checker.row][checker.col]?.type).toBe('knight');
            for (const [row, rank] of board.entries()) {
              if (Math.abs(row - king.row) > 1 || (row === king.row && name === '底线杀')) continue;
              for (const [col, piece] of rank.entries()) {
                if (Math.abs(col - king.col) <= 1) expect(piece?.color, puzzle.id).toBe(defender);
              }
            }
          }
        }
      }
    }
  }
  expect(mateTheme('unknown')).toBeUndefined();
});

it('shares original piece slots and first independent scores, excluding retries, illegal moves and hints', async () => {
  const storage = disk(), record = vi.fn();
  const visit = render(<MateSection learner="a" depth={1} storage={storage} record={record}><p>精选</p></MateSection>);
  select('选择杀棋题组', 'backRank');
  await screen.findByText('底线杀 · 练习');
  play('b5f1');
  fireEvent.click(screen.getByText('下一题 →'));
  expect(screen.getByText('底线杀 · 变式')).toBeDefined();
  play('c3d4');
  expect(record).toHaveBeenCalledTimes(1);
  fireEvent.click(document.querySelector('[aria-selected="true"]')!);
  play('c3c4');
  play('c3c1');
  expect(screen.getByText('首见独立答对 1/2（50%）')).toBeDefined();
  expect(screen.getByText('学过同难度配对题后 0/1（0%）')).toBeDefined();
  select('选择杀棋题组', 'r');
  expect(screen.getByText('本组已完成 1 / 100')).toBeDefined();
  select('选题', '008Nz');
  fireEvent.click(screen.getByText('看提示'));
  play('d1d8');
  fireEvent.click(screen.getByText('重练本题'));
  play('d1d8');
  select('选择杀棋题组', 'backRank');
  expect(screen.getByText('首见独立答对 1/3（33%）')).toBeDefined();
  expect(screen.getByText('本组已完成 3 / 12')).toBeDefined();
  expect(record.mock.calls).toEqual([
    ['mate/catalog-00eiu', true, 'none'], ['mate/catalog-01qHx', false, 'none'],
    ['mate/catalog-01qHx', true, 'none'], ['mate/catalog-008Nz', true, 'hint'],
    ['mate/catalog-008Nz', true, 'none'],
  ]);
  visit.rerender(<MateSection learner="b" depth={1} storage={storage} />);
  select('选择杀棋题组', 'backRank');
  expect(screen.getByText('本组已完成 0 / 12')).toBeDefined();
});

it('opens even completed weekly targets unsolved, preserves legacy marks and reacts to new ids', async () => {
  const storage = disk();
  storage.setItem('chess.mate-bank.1q', JSON.stringify({ '00eiu': { done: true, history: ['b5f1'] } }));
  const page = (id: string) => <MateSection learner="default" storage={storage} depth={1} targetId={id}><p>精选</p></MateSection>;
  const visit = render(page('00eiu'));
  await screen.findByText('在 1 手内用后将死');
  expect(screen.getByText('本组已完成 1 / 100')).toBeDefined();
  play('b5f1');
  expect(screen.getByText('将死，本题通过')).toBeDefined();
  select('选择杀棋题组', 'backRank');
  expect(screen.getByText('首见独立答对 暂无作答')).toBeDefined();
  visit.rerender(page('03PJo'));
  play('c4e6');
  expect(screen.getByText('将死，本题通过')).toBeDefined();
});

it('carries a two-move hint through hiding it, the forced reply and a group change', () => {
  const storage = disk();
  const visit = render(<CatalogMate learner="a" depth={2} piece="smothered" storage={storage} />);
  fireEvent.click(screen.getByText('看提示'));
  fireEvent.click(screen.getByText('收起提示'));
  play('e1e8');
  visit.unmount();
  const other = render(<CatalogMate learner="a" depth={2} piece="n" storage={storage} />);
  select('选题', '08zS8');
  play('d6f7');
  other.unmount();
  render(<CatalogMate learner="a" depth={2} piece="smothered" storage={storage} />);
  expect(screen.getByText('首见独立答对 0/1（0%）')).toBeDefined();
});

it('runs a voluntary single-band three-minute round with live accuracy and rejects late moves', () => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.9999);
  const storage = disk(), record = vi.fn();
  render(<CatalogMate learner="a" depth={1} piece="challenge" storage={storage} record={record} />);
  expect(screen.queryByRole('timer')).toBeNull();
  fireEvent.click(screen.getByText('开始挑战'));
  expect(screen.getByRole('timer').textContent).toBe('3:00');
  expect(screen.queryByText('看提示')).toBeNull();
  play('c4e6');
  play('d6e5');
  expect(screen.getByText('答对 1 / 2 题')).toBeDefined();
  expect(screen.getByText('准确率 50%')).toBeDefined();
  act(() => vi.advanceTimersByTime(179000));
  expect(screen.getByRole('timer').textContent).toBe('0:01');
  vi.setSystemTime(Date.now() + 1000);
  play('a6a7');
  expect(screen.getByText('时间到')).toBeDefined();
  expect(screen.getByText('准确率 50%')).toBeDefined();
  expect(record.mock.calls).toEqual([['mate/catalog-03PJo', true, 'none'], ['mate/catalog-0Nhk6', false, 'none']]);
  expect([...storage.data.keys()]).toEqual(['chess.learner.a.chess.mate-bank.1b']);
  select('题目难度', '1000');
  fireEvent.click(screen.getByText('再来一轮'));
  expect(screen.getByText('答对 0 / 0 题')).toBeDefined();
  const next = mateCatalog.find(p => p.depth === 1 && p.rating >= 1000 && p.rating < 1200)!;
  play(next.lines[0][0]);
  expect(record).toHaveBeenLastCalledWith('mate/catalog-' + next.id, true, 'none');
  act(() => vi.advanceTimersByTime(180000));
  expect(screen.getByText('时间到')).toBeDefined();
  expect(screen.queryByRole('grid')).toBeNull();
});

it('scores an alternative legal mate in a timed round without storing an incompatible piece line', () => {
  vi.spyOn(Math, 'random').mockReturnValue(0.9999);
  const storage = disk(), record = vi.fn();
  render(<CatalogMate learner="default" depth={1} piece="challenge" storage={storage} record={record} />);
  fireEvent.click(screen.getByText('开始挑战'));
  play('c4e6');
  play('d6h2');
  play('c5d7'); // 02c59 also has a knight mate outside its pawn solution.
  fireEvent.click(screen.getByText('结束挑战'));
  expect(screen.getByText('答对 3 / 3 题')).toBeDefined();
  expect(record).toHaveBeenLastCalledWith('mate/catalog-02c59', true, 'none');
  expect(JSON.parse(storage.getItem('chess.mate-bank.1p')!)['02c59']).toEqual({ done: true, history: [] });
});
