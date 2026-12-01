import { ChessEngine } from '../engine';
import type { Board, Move, Position } from '../types';

const sharedSteps: Step[] = [
  { from: 'e2', to: 'e4', notation: 'e4', title: '占据中心',
    guide: '先点 e2 的白兵，再点 e4，让它向前走两格。',
    idea: '白兵在 e4 控制 d5 和 f5。原来被它挡住的 f1 白象，现在也有路可走了。',
    demo: { durationMs: 1500 },
    reply: { from: 'e7', to: 'e5', notation: 'e5' } },
  { from: 'g1', to: 'f3', notation: 'Nf3', title: '出马攻兵',
    guide: '选中 g1 的白马，跳到 f3。马走日字，可以越过挡在面前的兵。',
    idea: '从 f3 数一个日字就到了 e5。白马一边出动，一边攻击黑兵，黑方用 c6 马来保护它。',
    demo: { durationMs: 1800, via: 'g3' },
    reply: { from: 'b8', to: 'c6', notation: 'Nc6' } },
];

interface Step {
  from: string;
  to: string;
  notation: string;
  title: string;
  guide: string;
  idea: string;
  demo: { durationMs: number; via?: string; image?: { src: string; alt: string } };
  reply?: { from: string; to: string; notation: string };
  alternative?: { to: string; feedback: string };
}

export interface Opening {
  title: string;
  story: { heading: string; text: string; connection: string; source: string };
  steps: Step[];
  targets: string[];
  summary: string;
}

export const openings = {
  italian: {
    title: '意大利开局',
    story: { heading: '从意大利棋手的手稿说起', text: '早在 16 世纪，意大利棋手波莱里奥就把这套走法写进了手稿。后来格雷科也研究了它。', connection: '把白象摆到 c4，你就能看到他们关注的那条斜线：它一直通向黑王身旁的 f7。', source: 'https://www.chess.com/openings/Italian-Game' },
    steps: [...sharedSteps, {
      from: 'f1', to: 'c4', notation: 'Bc4', title: '出象瞄准 f7',
      guide: '把 f1 的白格象走到 c4，沿斜线瞄准只有黑王保护的 f7 兵。',
      idea: '找找还有哪枚黑子保护 f7？此时只有黑王。白象瞄准了一个弱点，但单靠它还不能安全吃兵。',
      demo: { durationMs: 1600 },
      alternative: { to: 'b5', feedback: '象到 b5 是西班牙开局。这一关，试着用象瞄准 f7。' },
    }],
    targets: ['c4', 'f7'],
    summary: '白格象从 c4 瞄准 f7。看看标出的两格，它们在同一条斜线上。',
  },
  spanish: {
    title: '西班牙开局',
    story: { heading: '一位西班牙神父的棋书', text: '1561 年，西班牙神父鲁伊·洛佩斯在棋书中分析了这套开局，后人便用他的名字称呼它。', connection: '白象走上 b5，盯着守护中心兵的黑马。你也可以沿着这条线索，找到白方施压的对象。', source: 'https://www.chess.com/openings/Ruy-Lopez-Opening' },
    steps: [...sharedSteps, {
      from: 'f1', to: 'b5', notation: 'Bb5', title: '用象攻击护兵的马',
      guide: '把 f1 的白格象走到 b5。它攻击 c6 的黑马，而这匹马正保护着 e5 兵。',
      idea: '黑马守着 e5 兵。白象从 b5 攻击它，给黑方中心制造压力，也为白王短易位腾出空间。',
      demo: { durationMs: 1700 },
      alternative: { to: 'c4', feedback: '象到 c4 是意大利开局。这一关，用象攻击守护 e5 的马。' },
    }],
    targets: ['b5', 'c6'],
    summary: 'b5 的白象攻击 c6 的黑马。这匹马保护着 e5 兵，白方由此向黑方中心施加压力。',
  },
} satisfies Record<string, Opening>;

export type OpeningId = keyof typeof openings;

export function square(name: string): Position {
  return { row: 8 - Number(name[1]), col: name.charCodeAt(0) - 97 };
}

// The lesson has one fixed line. Replaying its accepted prefix also restores the
// scripted replies, so a reload can never leave the learner playing Black.
export function positionAfter(steps: Step[], count: number): { board: Board; lastMove: Move | null } {
  let board = ChessEngine.initializeBoard();
  let lastMove: Move | null = null;
  function play(from: string, to: string) {
    const result = ChessEngine.makeMove(board, square(from), square(to), lastMove);
    board = result.newBoard;
    lastMove = result.move;
  }
  for (const step of steps.slice(0, count)) {
    play(step.from, step.to);
    if (step.reply) play(step.reply.from, step.reply.to);
  }
  return { board, lastMove };
}

export type Phase = 'guided' | 'challenge';
export interface Progress {
  phase: Phase;
  step: number;
  mastered: boolean;
}

const activeKey = 'chess.active-opening';

export function readActiveOpening(): OpeningId {
  try {
    return localStorage.getItem(activeKey) === 'spanish' ? 'spanish' : 'italian';
  } catch { return 'italian'; }
}

export function saveActiveOpening(id: OpeningId) {
  try { localStorage.setItem(activeKey, id); }
  catch { /* The selection is still held in memory. */ }
}
export const initialProgress: Progress = { phase: 'guided', step: 0, mastered: false };

export function readProgress(id: OpeningId): Progress {
  try {
    const value = JSON.parse(localStorage.getItem(`chess.${id}.v1`) ?? 'null');
    if (value && ['guided', 'challenge'].includes(value.phase) &&
      Number.isInteger(value.step) && value.step >= 0 && value.step <= openings[id].steps.length &&
      typeof value.mastered === 'boolean') {
      return { phase: value.phase, step: value.step, mastered: value.mastered };
    }
  } catch { /* Storage can be unavailable in private browsing. */ }
  return initialProgress;
}

export function saveProgress(id: OpeningId, progress: Progress) {
  try { localStorage.setItem(`chess.${id}.v1`, JSON.stringify(progress)); }
  catch { /* Keep the lesson playable for the current session. */ }
}
