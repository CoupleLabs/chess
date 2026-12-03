export type MateDepth = 1 | 2 | 3;
export const pieceLabels = { r: '车', n: '马', b: '象', q: '后', p: '兵' } as const;
export type Finisher = keyof typeof pieceLabels;
export const depthLabels = { 1: '一步杀', 2: '二步杀', 3: '三步杀' };
export const motifs: Record<Finisher, string> = {
  r: '车沿横线或纵线将军。先数敌王能离开这条线的格，再看谁封住它们、谁能挡车。',
  n: '马的将军无法垫子。找出能跳将的格，检查马是否会被吃，以及敌王还能逃到哪里。',
  b: '象只能沿一种颜色的斜线将军。先找通往敌王的斜线，再找控制异色逃格的子。',
  q: '后可以贴身将军，也可以远距离封线。贴身时要有人护后，远攻时要防垫子。',
  p: '兵向斜前方将军。先从敌王的位置反推兵的攻击格，再计算直推或斜吃能否到达。',
};

export const mateGroupKey = (depth: MateDepth) => 'chess.mate-bank.group.' + depth;
export const mateBankKey = (depth: MateDepth, piece: Finisher) => 'chess.mate-bank.' + depth + piece;

export function selectedGroup(saved: string, depth: MateDepth): Finisher | 'intro' {
  return Object.prototype.hasOwnProperty.call(pieceLabels, saved) ? saved as Finisher : depth === 3 ? 'r' : 'intro';
}
