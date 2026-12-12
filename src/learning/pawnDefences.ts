import type { MoveTask } from './courseTasks';
import { setup, tryMove } from './matePuzzles';
import { square } from './openings';

// After dxc7+ the black king must leave b8. Keep the fork intact for replays.
export const pawnFork = setup([
  ['b6', 'white', 'king'], ['c7', 'white', 'pawn'],
  ['b8', 'black', 'king'], ['c6', 'black', 'pawn'],
]);
export const checkedKing = square('b8');

function defence(destination: string, lesson: Pick<MoveTask, 'topic' | 'prompt' | 'hint' | 'why' | 'accepts'>) {
  const reply = tryMove({ board: pawnFork, side: 'black' }, { from: checkedKing, to: square(destination) });
  if (!reply) throw new Error(`Invalid pawn endgame defence: ${destination}`);
  return {
    ...lesson, kind: 'board', side: 'white', board: reply.newBoard, lastMove: reply.move,
  } satisfies MoveTask;
}

export const pawnDefences = [
  defence('a8', {
    topic: '求胜', prompt: '执白，怎样一步将死？',
    hint: '白王已经封住了第七横线上的退路。',
    why: '升后沿第八横线将军，白王守住 a7 和 b7。这里升车也能将死。',
    accepts: (_, result) => result.isCheckmate,
  }),
  defence('c8', {
    topic: '守和', prompt: '执白，怎样一步逼和？',
    hint: '怎样让黑方所有棋子都无棋可走？',
    why: '白王吃掉黑兵并封住 b7、d7，保护 c7 的白兵。白兵控制 b8 和 d8，黑王没被将军却无棋可走。',
    accepts: (_, result) => result.isStalemate,
  }),
];
