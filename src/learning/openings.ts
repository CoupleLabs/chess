import { learnerKey } from './profiles';
import { ChessEngine } from '../engine';
import type { Move, Position } from '../types';

const sharedSteps = [
  { from: 'e2', to: 'e4', notation: 'e4', title: '占据中心',
    guide: '把王前兵从 e2 推到 e4，控制 d5，也为白格象打开斜线。',
    reply: { from: 'e7', to: 'e5', notation: 'e5' } },
  { from: 'g1', to: 'f3', notation: 'Nf3', title: '出马攻兵',
    guide: '把 g1 的马跳到 f3，攻击黑方 e5 兵，同时发展王翼子力。',
    reply: { from: 'b8', to: 'c6', notation: 'Nc6' } },
];

interface LessonMove {
  from: string;
  to: string;
  notation: string;
}

interface Step extends LessonMove {
  title: string;
  guide: string;
  reply?: LessonMove;
  alternative?: { to: string; feedback: string };
}

export interface Opening {
  title: string;
  initialWhiteMove?: LessonMove;
  steps: Step[];
  targets: string[];
  summary: string;
}

export const openings = {
  italian: {
    title: '意大利开局',
    steps: [...sharedSteps, {
      from: 'f1', to: 'c4', notation: 'Bc4', title: '出象瞄准 f7',
      guide: '把 f1 的白格象走到 c4，沿斜线瞄准只有黑王保护的 f7 兵。',
      alternative: { to: 'b5', feedback: '象到 b5 会进入西班牙开局。再想一想，意大利开局的象瞄准哪枚兵？' },
    }],
    targets: ['c4', 'f7'],
    summary: '白格象从 c4 瞄准 f7。看看标出的两格，它们在同一条斜线上。',
  },
  spanish: {
    title: '西班牙开局',
    steps: [...sharedSteps, {
      from: 'f1', to: 'b5', notation: 'Bb5', title: '用象攻击护兵的马',
      guide: '把 f1 的白格象走到 b5。它攻击 c6 的黑马，而这匹马正保护着 e5 兵。',
      alternative: { to: 'c4', feedback: '象到 c4 瞄准 f7，会进入意大利开局。本关要用象攻击保护 e5 兵的那匹马，再试一次。' },
    }],
    targets: ['b5', 'c6'],
    summary: 'b5 的白象攻击 c6 的黑马。这匹马保护着 e5 兵，白方由此向黑方中心施加压力。',
  },
  queensGambit: {
    title: '后翼弃兵',
    steps: [
      { from: 'd2', to: 'd4', notation: 'd4', title: '以后兵占据中心',
        guide: '把 d2 兵推到 d4，占住中心并控制 e5 格。黑方会用自己的后兵争夺中心。',
        reply: { from: 'd7', to: 'd5', notation: 'd5' } },
      { from: 'c2', to: 'c4', notation: 'c4', title: '用 c 兵挑战 d5',
        guide: '把 c2 兵推到 c4，攻击 d5 兵。如果黑方吃下它，黑兵就会离开中心的 d5 格。本关练习黑方接受弃兵的变化。',
        alternative: { to: 'c3', feedback: 'c3 兵保护 d4，但还没有攻击 d5 兵。想想从哪一格能向斜前方的 d5 发起攻击。' },
        reply: { from: 'd5', to: 'c4', notation: 'dxc4' } },
      { from: 'e2', to: 'e3', notation: 'e3', title: '为白格象打开斜线',
        guide: '黑方刚用 d5 兵吃到了 c4。把 e2 兵推到 e3，为 f1 象让路，准备吃回 c4 兵。',
        alternative: { to: 'e4', feedback: 'e4 也是接受后翼弃兵的一种下法。本关练习用 e 兵支援 d4，同时为白格象让路。' } },
    ],
    targets: ['f1', 'c4'],
    summary: '黑方接受了弃兵。沿 f1、e2、d3 看向 c4：白象现在攻击刚才吃子的黑兵，而你的 d4 兵仍占着中心。',
  },
  sicilian: {
    title: '西西里防御',
    initialWhiteMove: { from: 'e2', to: 'e4', notation: 'e4' },
    steps: [
      { from: 'c7', to: 'c5', notation: 'c5', title: '用 c 兵控制 d4',
        guide: '白方已走 e4。把 c7 兵推到 c5，从侧面控制 d4 格，为争夺中心做准备。',
        alternative: { to: 'c6', feedback: '走 c6 会进入卡罗康防御。本关要让 c 兵直接控制 d4 格。' },
        reply: { from: 'g1', to: 'f3', notation: 'Nf3' } },
      { from: 'd7', to: 'd6', notation: 'd6', title: '让后兵支援 c5',
        guide: '白马已走到 f3。把 d7 兵推到 d6，保护 c5 兵，也为 c8 象打开斜线。',
        reply: { from: 'd2', to: 'd4', notation: 'd4' } },
      { from: 'c5', to: 'd4', notation: 'cxd4', title: '吃掉白方中心兵',
        guide: '白方用 d4 兵挑战你的 c5 兵。用 c5 兵斜吃到 d4，换掉白方的中心兵。' },
    ],
    targets: ['d4', 'f3'],
    summary: '你的 c 兵吃掉了白方 d 兵。白方通常会用 f3 马吃回 d4 兵；此后黑方可以利用半开放的 c 线。',
  },
} satisfies Record<string, Opening>;

export type OpeningId = keyof typeof openings;
export const openingIds = Object.keys(openings) as OpeningId[];

export function square(name: string): Position {
  return { row: 8 - Number(name[1]), col: name.charCodeAt(0) - 97 };
}

// The lesson has one fixed line. Replaying its accepted prefix also restores the
// scripted opponent moves and their place in the scoresheet.
export function positionAfter(opening: Opening, count: number) {
  let board = ChessEngine.initializeBoard();
  let lastMove: Move | null = null;
  const turns: string[] = [];
  function play({ from, to, notation }: LessonMove) {
    const result = ChessEngine.makeMove(board, square(from), square(to), lastMove);
    board = result.newBoard;
    lastMove = result.move;
    if (result.move.piece.color === 'white') turns.push(notation);
    else turns[turns.length - 1] += ' ' + notation;
  }
  if (opening.initialWhiteMove) play(opening.initialWhiteMove);
  for (const step of opening.steps.slice(0, count)) {
    play(step);
    if (step.reply) play(step.reply);
  }
  return { board, lastMove, turns };
}

export type Phase = 'guided' | 'challenge';
export interface Progress {
  phase: Phase;
  step: number;
  mastered: boolean;
}

const activeKey = 'chess.active-opening';

export function readActiveOpening(learner = 'default'): OpeningId {
  try {
    const saved = localStorage.getItem(learnerKey(learner, activeKey));
    return openingIds.find(id => id === saved) ?? 'italian';
  } catch { return 'italian'; }
}

export function saveActiveOpening(id: OpeningId, learner = 'default') {
  try { localStorage.setItem(learnerKey(learner, activeKey), id); }
  catch { /* The selection is still held in memory. */ }
}
export const initialProgress: Progress = { phase: 'guided', step: 0, mastered: false };

export function readProgress(id: OpeningId, learner = 'default'): Progress {
  try {
    const value = JSON.parse(localStorage.getItem(learnerKey(learner, `chess.${id}.v1`)) ?? 'null');
    if (value && ['guided', 'challenge'].includes(value.phase) &&
      Number.isInteger(value.step) && value.step >= 0 && value.step <= openings[id].steps.length &&
      typeof value.mastered === 'boolean') {
      return { phase: value.phase, step: value.step, mastered: value.mastered };
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return initialProgress;
}

export function saveProgress(id: OpeningId, progress: Progress, learner = 'default') {
  try { localStorage.setItem(learnerKey(learner, `chess.${id}.v1`), JSON.stringify(progress)); }
  catch { /* Keep the lesson playable for the current session. */ }
}
