import { ChessEngine } from '../engine';
import type { Board, Move, Position } from '../types';

interface Reply {
  from: string;
  to: string;
  notation: string;
  line: string;
  via?: string;
}

interface Step {
  from: string;
  to: string;
  notation: string;
  pieceName: string;
  action: string;
  title: string;
  line: string;
  question: string;
  idea: string;
  demo: { durationMs: number; via?: string; image?: { src: string; alt: string } };
  reply?: Reply;
  alternative?: { to: string; feedback: string };
}

export interface Opening {
  title: string;
  story: { heading: string; text: string; ending: string };
  steps: Step[];
  targets: string[];
  summary: string;
}

const pawn: Step = {
  from: 'e2', to: 'e4', notation: 'e4', pieceName: '白兵', action: '让白兵向前走两格',
  title: '小兵开门', line: '吱呀！我往前走两格，身后的小象就能出门啦。',
  question: '小兵让开后，谁能从 f1 出门了？',
  idea: '是白象！从 f1 往左上看，原来堵在 e2 的兵让开了。白兵站在 e4，还看住了 d5 和 f5。',
  demo: { durationMs: 620 },
  reply: { from: 'e7', to: 'e5', notation: 'e5', line: '咚咚！黑兵也走了两格，和白兵面对面站好了。' },
};

const knight: Step = {
  from: 'g1', to: 'f3', notation: 'Nf3', pieceName: '白马', action: '让白马跳一个日字',
  title: '小马跳篱笆', line: '嗒、嗒，拐个弯！我能跳过篱笆，够到 e5 的黑兵。',
  question: '白马跳到 f3 后，黑方派谁来看住 e5 兵？',
  idea: '是 b8 的黑马。它跳到 c6，从那里走一个日字就能到 e5，正好保护自己的兵。',
  demo: { durationMs: 760, via: 'g3' },
  reply: { from: 'b8', to: 'c6', notation: 'Nc6', via: 'b6', line: '黑马竖起耳朵，跳到 c6：“小兵，我来照看你！”' },
};

export const openings = {
  italian: {
    title: '意大利开局',
    story: {
      heading: '斜线上的萤火灯',
      text: '天快黑了，小象点点抱着一盏萤火灯，挤在 f1 的门后。远处有谁把窗户眨得一闪一闪？“借过！”小兵顶开门，小马扑通跳过篱笆。点点终于能提灯出发了。',
      ending: '她沿浅色格走到 c4，举起灯。隔着 d5 和 e6，f7 的小窗亮了三下。原来是黑兵在说晚安！明早再来，你还能帮点点找到这条斜线吗？',
    },
    steps: [pawn, knight, {
      from: 'f1', to: 'c4', notation: 'Bc4', pieceName: '白象', action: '让白象沿斜线滑过去', title: '点亮斜线',
      line: '灯举高一点！我站在 c4，沿着浅色格就能看见 f7 的小窗。',
      question: '从 c4 沿斜线数三格，灯光会照到哪里？',
      idea: 'd5、e6、f7！白象在 c4 瞄准 f7 的黑兵。黑王就在旁边护着它，现在先瞄准就好。',
      demo: { durationMs: 680 },
      alternative: { to: 'b5', feedback: 'b5 是西班牙开局的哨岗。这回要照亮 f7，试试 c4。' },
    }],
    targets: ['c4', 'f7'],
    summary: '灯光从 c4 照到了 f7！连起发亮的两格，你就找到了意大利开局的斜线。',
  },
  spanish: {
    title: '西班牙开局',
    story: {
      heading: '谁守着栗子桥？',
      text: '栗子桥上响起一串蹄声。桥头的黑兵捧着一粒栗子，身后明明空荡荡，它怎么一点也不慌？白象卷卷把地图倒过来又转回去：“我要去高处看看！”',
      ending: '卷卷爬上 b5 的哨岗，终于看清了：c6 的黑马正守着 e5 的小兵。卷卷把马蹄印圈在地图上，给今天的发现画了一颗栗子。',
    },
    steps: [
      { ...pawn, title: '推开桥门', line: '嘿哟，桥门开了！我站到 e4，把身后的斜路让给卷卷。' },
      { ...knight, title: '马蹄声响了', line: '我跳到 f3 啦！e5 的黑兵捧紧了栗子，谁会来帮它？' },
      {
        from: 'f1', to: 'b5', notation: 'Bb5', pieceName: '白象', action: '让白象沿斜线滑过去', title: '登上哨岗',
        line: '逮到这串蹄印了！从 b5 探头一看，隔壁就是守桥的黑马。',
        question: '白象盯着 c6 马，这匹马又保护着谁？',
        idea: 'e5 的黑兵。白象从 b5 攻击 c6 马，就给黑方出了个小难题：谁来继续保护中心兵？',
        demo: { durationMs: 740 },
        alternative: { to: 'c4', feedback: 'c4 是意大利开局的灯台。这回要看住 c6 马，试试 b5。' },
      },
    ],
    targets: ['b5', 'c6'],
    summary: '找到守桥的小马了！b5 白象盯着 c6 黑马，黑马保护着 e5 黑兵。',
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
