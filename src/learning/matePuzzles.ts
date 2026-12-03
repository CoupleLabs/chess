import { gameMatesInOne } from './gamePuzzles';
import { readPuzzleSeries, encodePuzzleSeries } from './puzzleFormat';
import type { SaveStorage } from '../account/contracts';
import { learnerKey } from './profiles';
import { ChessEngine } from '../engine';
import type { Board, Move, MoveResult, PieceColor, PieceType, Position } from '../types';
import { positionsEqual } from '../types';
import { square } from './openings';

export function setup(pieces: [string, PieceColor, PieceType][]): Board {
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (const [name, color, type] of pieces) {
    const { row, col } = square(name);
    board[row][col] = { color, type, hasMoved: true };
  }
  return board;
}

export interface Puzzle {
  id: string;
  title: string;
  side: PieceColor;
  hint: string;
  explanation: string;
  board: Board;
}

export const puzzles: Puzzle[] = [
  {
    id: 'back-rank', title: '底线将杀', side: 'white',
    hint: '黑王前面的三个兵堵住了退路。白车能控制整条底线吗？',
    explanation: '白车控制第八横线。黑王前面都是自己的兵，黑方也没有子可以挡车。',
    board: setup([['g1', 'white', 'king'], ['e1', 'white', 'rook'], ['g8', 'black', 'king'],
      ['f7', 'black', 'pawn'], ['g7', 'black', 'pawn'], ['h7', 'black', 'pawn']]),
  },
  {
    id: 'queen-and-king', title: '王后配合', side: 'white',
    hint: '白王已经控制 g7 和 g8。让白后将军，同时封住 h7。',
    explanation: '白王控制黑王身旁的两格，白后将军并封住最后的退路。',
    board: setup([['f7', 'white', 'king'], ['e4', 'white', 'queen'], ['h8', 'black', 'king']]),
  },
  {
    id: 'smothered', title: '闷杀', side: 'black',
    hint: '白王被自己的棋子围住了。找一枚能跳过它们将军的黑子。',
    explanation: '黑马的将军无法用棋子阻挡。白王身旁三个格子都被己方棋子占据，也没有白子能吃掉黑马。',
    board: setup([['g8', 'black', 'king'], ['d3', 'black', 'knight'], ['h1', 'white', 'king'],
      ['g1', 'white', 'rook'], ['g2', 'white', 'pawn'], ['h2', 'white', 'pawn']]),
  },
  ...gameMatesInOne,
];

export interface Attempt {
  from: Position;
  to: Position;
}

export function tryMove(puzzle: Pick<Puzzle, 'board' | 'side'>, { from, to }: Attempt, lastMove?: Move | null) {
  if (puzzle.board[from.row]?.[from.col]?.color !== puzzle.side) return null;
  const legal = ChessEngine.getValidMoves(puzzle.board, from, lastMove);
  if (!legal.some(target => positionsEqual(target, to))) return null;
  return ChessEngine.makeMove(puzzle.board, from, to, lastMove);
}

export interface MateProgress {
  level: number;
  wins: Attempt[];
}

const progressKey = 'chess.mate-in-one.v1';
export function readMateProgress(learner = 'default', storage?: SaveStorage): MateProgress {
  try {
    const decoded=storage && readPuzzleSeries<Attempt>(storage,progressKey,puzzles);
    const value = decoded ? {level:decoded.level,wins:decoded.rows} : JSON.parse((storage ?? localStorage).getItem(learnerKey(learner, progressKey)) ?? 'null');
    if (value && Array.isArray(value.wins) && value.wins.length <= puzzles.length &&
      Number.isInteger(value.level) && value.level >= 0 && value.level < puzzles.length &&
      value.level <= value.wins.length &&
      value.wins.every((win: Attempt, i: number) => tryMove(puzzles[i], win)?.isCheckmate)) {
      return { level: value.level, wins: value.wins };
    }
  } catch { /* An unavailable or invalid save starts a fresh run. */ }
  return { level: 0, wins: [] };
}

export function saveMateProgress(progress: MateProgress, learner = 'default', storage?: SaveStorage) {
  try { (storage ?? localStorage).setItem(learnerKey(learner, progressKey), JSON.stringify(storage ? encodePuzzleSeries(puzzles,progress.level,progress.wins) : progress)); }
  catch { /* The session still holds the progress. */ }
}

export function missedMate(result: MoveResult) {
  if (result.isCheck) return '这步将军了，但对手还能应将。再找一手能封住所有退路的棋。';
  if (result.isStalemate) return '这步会造成逼和：对手无棋可走，但王没有被将军。再试一次。';
  return '这步没有将军。看看哪枚棋子能直接攻击对方的王。';
}
