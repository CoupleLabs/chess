import { ChessEngine } from '../engine';
import type { Position } from '../types';
import type { MoveTask, Task } from './courseTasks';

const pieceNames = { king: '王', queen: '后', rook: '车', bishop: '象', knight: '马', pawn: '兵' };
const squareName = (p: Position) => String.fromCharCode(97 + p.col) + (8 - p.row);

function observation(task: MoveTask, mate: boolean) {
  // Some older hints name the destination or the moving piece in the first sentence.
  const opening = task.hint?.match(/^[^。！？]+[。！？]?/)?.[0];
  if (opening && !/[a-h][1-8]|车|象|马|后|兵从/i.test(opening)) return opening;
  if (ChessEngine.isInCheck(task.board, task.side)) return '先找出谁在将军。能吃掉它、挡住攻击，还是要移王？';
  if (mate || /将死|杀棋/.test(task.prompt)) return '看看对方王的周围，哪些退路已经被堵住了？';
  if (/叉|双击|同时攻击/.test(task.prompt)) return '先找出两个目标。哪些格子能同时攻击它们？';
  if (/吃掉|吃子|吃下/.test(task.prompt)) return '先找出要吃的棋子。谁能保护它，谁能吃回来？';
  if (/牵制|串击/.test(task.prompt)) return '把两个目标连成一条线，看看谁挡在谁的前面。';
  if (/升变|通路兵/.test(task.prompt)) return '数一数兵离底线还有几步，谁能挡住它？';
  if (/中心/.test(task.topic)) return '看看棋盘中间的四格，双方各控制了哪些格？';
  return '先找出题目里的目标，看看哪些棋子能影响它。';
}

// Use the same acceptance rule as a real attempt, including alternative mates
// and moves that depend on the previous turn. Never infer a move from the prose.
export function practiceGuidance(task: MoveTask) {
  const { board, side, lastMove } = task;
  for (const from of ChessEngine.getAllPiecesPositions(board, side)) {
    for (const to of ChessEngine.getValidMoves(board, from, lastMove)) {
      const result = ChessEngine.makeMove(board, from, to, lastMove);
      if (!task.accepts({ from, to }, result)) continue;
      const piece = (side === 'white' ? '白' : '黑') + pieceNames[result.move.piece.type];
      const hints = [
        observation(task, result.isCheckmate),
        `看看 ${squareName(from)} 的${piece}，它能走到哪里？`,
        `试着把${piece}从 ${squareName(from)} 走到 ${squareName(to)}。`,
      ];
      return { from, to, hints };
    }
  }
}

export function practiceHints(task: Task): string[] {
  return task.kind === 'board' ? practiceGuidance(task)?.hints ?? [] : [];
}
