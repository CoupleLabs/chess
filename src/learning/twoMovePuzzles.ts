import { gameMatesInTwo } from './gamePuzzles';
import { readPuzzleSeries, encodePuzzleSeries } from './puzzleFormat';
import type { SaveStorage } from '../account/contracts';
import { learnerKey } from './profiles';
import { ChessEngine } from '../engine';
import type { Board, Move, MoveResult, PieceColor } from '../types';
import { positionsEqual } from '../types';
import { setup, tryMove, type Attempt, type Puzzle } from './matePuzzles';

export const twoMovePuzzles: Puzzle[] = [
  {
    id: 'ladder', title: '双车搭梯', side: 'white',
    hint: '一辆车先封住黑王旁边的一整排或一整列，另一辆车就能从相邻的线上将军。',
    explanation: '一车封住退路，另一车沿棋盘边线将军。两车各管一条线，黑王无处可逃。',
    board: setup([['a1', 'white', 'king'], ['b1', 'white', 'rook'], ['a2', 'white', 'rook'],
      ['h8', 'black', 'king']]),
  },
  {
    id: 'queen-net', title: '王后围猎', side: 'black',
    hint: '留意白王旁边的 g2 格。黑王可以保护落在这里的黑后。别忘了白方还可以走兵。',
    explanation: '黑王与黑后互相配合，封住了白王逃离角落的格子。',
    board: setup([['h1', 'white', 'king'], ['a2', 'white', 'pawn'], ['f3', 'black', 'king'],
      ['d5', 'black', 'queen']]),
  },
  {
    id: 'queen-sacrifice', title: '弃后闷杀', side: 'white',
    hint: '黑车守着 f7。能否用一次将军迫使黑车离开，同时让它堵住黑王的退路？',
    explanation: '白后在 g8 弃身引走黑车。黑车吃后堵住 g8，白马跳到 f7 将军，黑王被自己的棋子围住。',
    board: setup([['a1', 'white', 'king'], ['d5', 'white', 'queen'], ['h6', 'white', 'knight'],
      ['h8', 'black', 'king'], ['f8', 'black', 'rook'], ['g7', 'black', 'pawn'], ['h7', 'black', 'pawn']]),
  },
  ...gameMatesInTwo,
];

function* legalResults(board: Board, side: PieceColor, lastMove: Move) {
  for (const from of ChessEngine.getAllPiecesPositions(board, side)) {
    for (const to of ChessEngine.getValidMoves(board, from, lastMove)) {
      yield ChessEngine.makeMove(board, from, to, lastMove);
    }
  }
}

type Analysis = { forced: true; replies: Attempt[] } | { forced: false; escape?: Attempt };

// All defenses must allow at least one mating continuation. No replies means
// the first move already ended the game and cannot start a two-move solution.
export function analyzeFirst(first: MoveResult): Analysis {
  const side = first.move.piece.color;
  const opponent = side === 'white' ? 'black' : 'white';
  const replies: Attempt[] = [];
  for (const defense of legalResults(first.newBoard, opponent, first.move)) {
    let hasMate = false;
    for (const finish of legalResults(defense.newBoard, side, defense.move)) {
      if (finish.isCheckmate) {
        hasMate = true;
        break;
      }
    }
    const reply = { from: defense.move.from, to: defense.move.to };
    if (!hasMate) return { forced: false, escape: reply };
    replies.push(reply);
  }
  return replies.length ? { forced: true, replies } : { forced: false };
}

interface Line {
  first: Attempt;
  reply: Attempt;
  finish?: Attempt;
}
export interface TwoMoveProgress {
  level: number;
  lines: Line[];
}

export function afterReply(puzzle: Puzzle, line: Line) {
  const first = ChessEngine.makeMove(puzzle.board, line.first.from, line.first.to);
  return ChessEngine.makeMove(first.newBoard, line.reply.from, line.reply.to, first.move);
}

function validLine(puzzle: Puzzle, line: Line): boolean {
  const first = tryMove(puzzle, line.first);
  if (!first) return false;
  const analysis = analyzeFirst(first);
  if (!analysis.forced || !analysis.replies.some(reply => positionsEqual(reply.from, line.reply.from)
    && positionsEqual(reply.to, line.reply.to))) return false;
  if (!line.finish) return true;
  const defense = afterReply(puzzle, line);
  return !!tryMove({ side: puzzle.side, board: defense.newBoard }, line.finish, defense.move)?.isCheckmate;
}

const key = 'chess.mate-in-two.v1';
export function readTwoMoveProgress(learner = 'default', storage?: SaveStorage): TwoMoveProgress {
  try {
    const decoded=storage && readPuzzleSeries<Line>(storage,key,twoMovePuzzles);
    const saved = decoded ? {level:decoded.level,lines:decoded.rows} : JSON.parse((storage ?? localStorage).getItem(learnerKey(learner, key)) ?? 'null');
    if (saved && Array.isArray(saved.lines) && Number.isInteger(saved.level) &&
      saved.level >= 0 && saved.level < twoMovePuzzles.length &&
      (saved.lines.length === saved.level || saved.lines.length === saved.level + 1) &&
      saved.lines.every((line: Line, i: number) => (i === saved.level || line.finish) && validLine(twoMovePuzzles[i], line))) {
      return { level: saved.level, lines: saved.lines };
    }
  } catch { /* Ignore unreadable saves. */ }
  return { level: 0, lines: [] };
}

export function saveTwoMoveProgress(progress: TwoMoveProgress, learner = 'default', storage?: SaveStorage) {
  try { (storage ?? localStorage).setItem(learnerKey(learner, key), JSON.stringify(storage ? encodePuzzleSeries(twoMovePuzzles,progress.level,progress.lines) : progress)); }
  catch { /* Keep playing with the in-memory progress. */ }
}
