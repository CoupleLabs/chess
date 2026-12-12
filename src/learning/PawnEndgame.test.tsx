import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { ChessEngine } from '../engine';
import type { Board, PieceColor } from '../types';
import { coordinates } from './courseTasks';
import { setup, tryMove } from './matePuzzles';
import { square } from './openings';
import { pawnDefences, pawnFork } from './pawnDefences';
import { SpecialtyLesson } from './SpecialtyLesson';

function allMoves(board: Board, side: PieceColor) {
  return ChessEngine.getAllPiecesPositions(board, side).flatMap(from =>
    ChessEngine.getValidMoves(board, from).flatMap(to => {
      if (board[from.row][from.col]?.type !== 'pawn' || (to.row !== 0 && to.row !== 7)) {
        return [ChessEngine.makeMove(board, from, to)];
      }
      return (['queen', 'rook', 'bishop', 'knight'] as const).map(piece =>
        ChessEngine.makeMove(board, from, to, null, piece));
    }));
}

it('reaches the same checked position by dxc7+ and covers every legal black defence', () => {
  const board = setup([['b6', 'white', 'king'], ['d6', 'white', 'pawn'],
    ['b8', 'black', 'king'], ['c7', 'black', 'pawn'], ['c6', 'black', 'pawn']]);
  const check = tryMove({ board, side: 'white' }, { from: square('d6'), to: square('c7') });
  expect(check?.isCheck).toBe(true);
  expect(check?.newBoard).toEqual(pawnFork);
  const replies = allMoves(pawnFork, 'black');
  expect(replies.map(r => coordinates(r.move)).sort()).toEqual(['b8–a8', 'b8–c8']);
  expect(pawnDefences.map(line => ({ board: line.board, move: line.lastMove })))
    .toEqual(replies.map(r => ({ board: r.newBoard, move: r.move })));
});

it('accepts every immediate mate or stalemate for the indicated goal, including rook promotion', () => {
  const solutions = pawnDefences.map(line => {
    const legal = allMoves(line.board, 'white');
    for (const result of legal) {
      expect(line.accepts(result.move, result)).toBe(line.topic === '求胜' ? result.isCheckmate : result.isStalemate);
    }
    return legal.filter(result => line.accepts(result.move, result))
      .map(({ move }) => [coordinates(move), move.promotionType]);
  });
  expect(solutions).toEqual([[['c7–c8', 'queen'], ['c7–c8', 'rook']], [['b6–c6', undefined]]]);
});

it('replays both defences with keyboard and pointer without modifying the graded station or journal', async () => {
  const user = userEvent.setup();
  const book = { stage: 0, chapter: 'base', draft: null, results: [],
    specialtyStation: '7-1', learned: ['7-1'], mistakes: ['7/practice/1'] };
  const change = vi.fn(), record = vi.fn();
  render(<SpecialtyLesson book={book} change={change} record={record} />);
  const button = (name: RegExp) => screen.getByRole('button', { name });
  const cell = (name: RegExp) => screen.getByRole('gridcell', { name });
  await user.click(button(/王兵残局实战/));
  await user.click(button(/a8.*求胜/));
  await user.tab();
  expect(document.activeElement).toBe(cell(/^a8, black king/));
  await user.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}{Enter}{ArrowUp}{Enter}');
  expect(screen.getByText(/求胜成功/)).toBeTruthy();
  expect(cell(/^c8, white queen/)).toBeTruthy();
  await user.click(button(/回到分歧点/));
  expect(cell(/^b8, black king.*in check/)).toBeTruthy();
  expect(cell(/^c7, white pawn/)).toBeTruthy();
  await user.click(cell(/^c8, empty/));
  await user.click(cell(/^b6, white king/));
  await user.click(cell(/^b8, empty/));
  expect(screen.getByText(/落点不合法/)).toBeTruthy();
  await user.click(cell(/^a6, empty/));
  expect(screen.getByText(/这步合法/)).toBeTruthy();
  await user.click(cell(/^b6, white king/));
  await user.click(cell(/^c6, black pawn/));
  expect(screen.getByText(/守和成功/)).toBeTruthy();
  expect(screen.getByText('本轮 2 / 2')).toBeTruthy();
  await user.click(button(/回到分歧点/));
  await user.click(button(/c8.*守和/));
  expect(cell(/^c6, black pawn/)).toBeTruthy();
  expect(button(/看提示/)).toBeTruthy();
  await user.click(cell(/^b6, white king/));
  await user.click(cell(/^c6, black pawn/));
  expect(screen.getByText('本轮 2 / 2')).toBeTruthy();
  await user.click(button(/返回专题/));
  expect(screen.getByDisplayValue('残局训练')).toBeTruthy();
  expect((screen.getByLabelText('选择专题练习') as HTMLSelectElement).value).toBe('7-1');
  expect(change).not.toHaveBeenCalled();
  expect(record).not.toHaveBeenCalled();
  await user.click(button(/^c6$/));
  expect(change).toHaveBeenCalledOnce();
  expect(record).toHaveBeenCalledOnce();
});
