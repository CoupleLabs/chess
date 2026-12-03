import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ChessEngine, MoveValidator } from '../../engine';
import { positionsEqual, type Move } from '../../types';
import { square } from '../openings';
import { mateCatalog, matePosition } from './mateCatalog';
import { pieceLabels } from './mateGroups';
import { openingCatalog } from './openingCatalog';
import CatalogMate from './CatalogMate';
import OpeningBook from './OpeningBook';

beforeEach(() => {
  const map = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

function play(uci: string) {
  for (const name of [uci.slice(0, 2), uci.slice(2)]) {
    fireEvent.click(screen.getByRole('gridcell', { name: new RegExp('^' + name + ',') }));
  }
}
describe('开局目录与分类杀棋', () => {
  it('covers every ECO code and replays every named variation legally in the app engine', () => {
    expect(new Set(openingCatalog.map(row => row.eco)).size).toBe(500);
    expect(new Set(openingCatalog.map(row => row.id)).size).toBe(openingCatalog.length);
    for (const row of openingCatalog) {
      const moves = row.uci.split(' ');
      expect(moves.length, row.name).toBe(row.notation.length);
      let board = ChessEngine.initializeBoard();
      let last: Move | null = null;
      for (const uci of moves) {
        const from = square(uci.slice(0, 2)), to = square(uci.slice(2));
        if (!ChessEngine.getValidMoves(board, from, last).some(p => positionsEqual(p, to))) {
          throw Error(row.name + ' · ' + uci);
        }
        const next = ChessEngine.makeMove(board, from, to, last);
        last = next.move;
        board = next.newBoard;
      }
    }
  }, 30000);

  it('has 100 distinct positions per group and every scored line mates with the advertised piece', () => {
    expect(new Set(mateCatalog.map(p => p.side + p.placement)).size).toBe(1500);
    for (const depth of [1, 2, 3]) {
      for (const piece of Object.keys(pieceLabels)) {
        const group = mateCatalog.filter(p => p.depth === depth && p.piece === piece);
        expect(group.length).toBe(100);
        expect(group.filter(p => p.side === 'black')).toHaveLength(50);
      }
    }
    const types = { b: 'bishop', n: 'knight', r: 'rook', q: 'queen', p: 'pawn' };
    for (const puzzle of mateCatalog) {
      for (const line of puzzle.lines) {
        expect(line.length).toBe(2 * puzzle.depth - 1);
        let { board } = matePosition(puzzle, []);
        let last: Move | null = null;
        for (const [i, uci] of line.entries()) {
          const from = square(uci.slice(0, 2)), to = square(uci.slice(2));
          expect(ChessEngine.getValidMoves(board, from, last).some(p => positionsEqual(p, to)), puzzle.id + ' ' + uci).toBe(true);
          const next = ChessEngine.makeMove(board, from, to, last);
          expect(next.isCheckmate, puzzle.id).toBe(i === line.length - 1);
          last = next.move;
          board = next.newBoard;
        }
        const king = ChessEngine.findKingPosition(board, puzzle.side === 'white' ? 'black' : 'white')!;
        expect(ChessEngine.getAllPiecesPositions(board, puzzle.side).some(p =>
          board[p.row][p.col]?.type === types[puzzle.piece] && MoveValidator.isValidBasicMove(board, p, king)), puzzle.id).toBe(true);
      }
    }
  });

  it('searches a Chinese opening name or ECO code, switches sides and resumes the course', () => {
    const visit = render(<OpeningBook learner="p1" close={() => {}} />);
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: '西西里 纳道尔夫' } });
    expect(screen.getAllByRole('button', { name: /Najdorf/ }).length).toBeGreaterThan(0);
    fireEvent.change(search, { target: { value: 'B90 Najdorf' } });
    fireEvent.click(screen.getAllByRole('button', { name: /B90/ })[0]);
    fireEvent.change(screen.getByLabelText('跟练棋色'), { target: { value: 'black' } });
    play('c7c5');
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    visit.unmount();
    render(<OpeningBook learner="p1" close={() => {}} />);
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: /开局目录/ }));
    expect(screen.getByRole('searchbox')).toBeDefined();
  });

  it('plays and resumes a three-move knight mate, accepts an alternative finish, and keeps learner progress separate', () => {
    const puzzle = mateCatalog.find(p => p.id === '1tuWh')!;
    const line = puzzle.lines[1];
    const lesson = (learner: string) => <CatalogMate learner={learner} depth={3} piece="n" />;
    const visit = render(lesson('a'));
    fireEvent.change(screen.getByLabelText('选题'), { target: { value: puzzle.id } });
    play(line[0]);
    expect(screen.getByRole('heading', { name: '在 2 手内用马将死' })).toBeDefined();
    visit.unmount();
    const resumed = render(lesson('a'));
    play(line[2]);
    play(line[4]);
    expect(screen.getByText('本组已完成 1 / 100')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: '下一题 →' }));
    expect(screen.getByRole('heading', { name: '在 3 手内用马将死' })).toBeDefined();
    resumed.unmount();
    render(lesson('b'));
    expect(screen.getByText('本组已完成 0 / 100')).toBeDefined();
  });
});
