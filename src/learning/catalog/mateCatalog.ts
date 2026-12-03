import data from './mates.json';
import { ChessEngine, MoveValidator } from '../../engine';
import { square } from '../openings';
import { placementBoard } from '../gamePuzzles';
import type { Board, MoveResult, PieceColor, Position } from '../../types';

import type { MateDepth, Finisher } from './mateGroups';

export interface CatalogPuzzle {
  id: string; depth: MateDepth; piece: Finisher; side: PieceColor; rating: number; placement: string; lines: string[][];
}
type Row = [string, MateDepth, Finisher, 'w' | 'b', number, string, string[]];
export const mateCatalog: CatalogPuzzle[] = (data as Row[]).map(([id, depth, piece, side, rating, placement, lines]) => ({
  id, depth, piece, side: side === 'w' ? 'white' : 'black', rating, placement, lines: lines.map(line => line.split(' ')),
}));

export function matePosition(puzzle: CatalogPuzzle, history: string[]) {
  let board = placementBoard(puzzle.placement);
  let result: MoveResult | undefined;
  for (const move of history) {
    result = ChessEngine.makeMove(board, square(move.slice(0, 2)), square(move.slice(2)), result?.move);
    board = result.newBoard;
  }
  return { board, result };
}

export function continuations(puzzle: CatalogPuzzle, history: string[]) {
  return puzzle.lines.filter(line => history.every((move, i) => line[i] === move));
}

export interface MateEntry { history: string[]; done: boolean }

export function savedHistory(puzzle: CatalogPuzzle, entry?: MateEntry) {
  const prefix = Array.isArray(entry?.history) ? entry.history : [];
  return continuations(puzzle, prefix).length && (prefix.length % 2 === 0 || prefix.length === puzzle.depth * 2 - 1) ? prefix : [];
}

export function advanceMate(puzzle: CatalogPuzzle, history: string[], move: string) {
  const line = continuations(puzzle, history).find(line => line[history.length] === move);
  return line ? line.slice(0, history.length + 2) : null;
}

const pieceName = { king: '王', queen: '后', rook: '车', bishop: '象', knight: '马', pawn: '兵' };
const coordinate = (p: Position) => String.fromCharCode(97 + p.col) + (8 - p.row);

// Moving the defending king can uncover a ray or capture a checking piece.
// Evaluate coverage on the king's hypothetical destination in each case.
export function explainMate(board: Board, attacker: PieceColor) {
  const defender = attacker === 'white' ? 'black' : 'white';
  const king = ChessEngine.findKingPosition(board, defender)!;
  const attacks = ChessEngine.getAllPiecesPositions(board, attacker);
  const label = (p: Position) => coordinate(p) + pieceName[board[p.row][p.col]!.type];
  const checkers = attacks.filter(p => MoveValidator.isValidBasicMove(board, p, king)).map(label);
  const blocked: string[] = [];
  const guards = new Map<string, string[]>();
  for (let row = Math.max(0, king.row - 1); row <= Math.min(7, king.row + 1); row++) {
    for (let col = Math.max(0, king.col - 1); col <= Math.min(7, king.col + 1); col++) {
      if (row === king.row && col === king.col) continue;
      const to = { row, col }, tile = coordinate(to);
      if (board[row][col]?.color === defender) { blocked.push(tile); continue; }
      const escaped = board.map(rank => [...rank]);
      escaped[king.row][king.col] = null;
      escaped[row][col] = board[king.row][king.col];
      const guard = attacks.find(p => (p.row !== row || p.col !== col) && MoveValidator.isValidBasicMove(escaped, p, to));
      if (guard) {
        const key = label(guard);
        guards.set(key, [...guards.get(key) ?? [], tile]);
      }
    }
  }
  const summary = [checkers.join('和') + '向 ' + coordinate(king) + ' 的王将军。'];
  if (blocked.length) summary.push(blocked.join('、') + ' 被守方自己的棋子堵住。');
  for (const [piece, squares] of guards) summary.push(piece + '守住 ' + squares.join('、') + '。');
  return summary.join('');
}
