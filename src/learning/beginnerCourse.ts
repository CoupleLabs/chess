import type { Board, MoveResult, Piece, PieceColor, PieceType } from '../types';
import type { SaveStorage } from '../account/contracts';
import { ChessEngine } from '../engine';
import { boardTask, choice, coordinates, type ChoiceTask, type MoveTask } from './courseTasks';
import type { Attempt } from './matePuzzles';
import { square } from './openings';
import { learnerKey } from './profiles';

export type PromotionPiece = 'queen' | 'rook' | 'bishop' | 'knight';

export interface BeginnerDemo {
  from: string;
  to: string;
  via?: string;
}

export interface SpotStation {
  kind: 'spot';
  id: string;
  topic: string;
  intro: string;
  prompt: string;
  why: string;
  board: Board;
  side?: PieceColor;
  targets: string[];
  wrongHints?: Record<string, string>;
}

export interface BoardStation extends MoveTask {
  id: string;
  intro: string;
  demo: BeginnerDemo;
  promotionChoices?: PromotionPiece[];
  expectedPromotion?: PromotionPiece;
  feedbackFor?: (attempt: Attempt, result: MoveResult) => string | undefined;
}

export type BeginnerStation = SpotStation | BoardStation | (ChoiceTask & { id: string; intro: string });

export interface BeginnerUnit {
  id: string;
  name: string;
  region: string;
  emblem: PieceType;
  terrain: string;
  goal: string;
  stations: BeginnerStation[];
  trail: [number, number][];
}

export interface BeginnerGuidePage {
  title: string;
  badge: string;
  summary: string;
  detail: string;
  unitId: string;
}

export interface BeginnerProgress {
  completed: string[];
  mistakes: string[];
  unit: string;
}

const pieceTypeNames: Record<PieceType, string> = {
  king: '王',
  queen: '后',
  rook: '车',
  bishop: '象',
  knight: '马',
  pawn: '兵',
};

export function pieceLabel(piece: Piece): string {
  return (piece.color === 'white' ? '白' : '黑') + pieceTypeNames[piece.type];
}

export const promotionNames: Record<PromotionPiece, string> = {
  queen: '后',
  rook: '车',
  bishop: '象',
  knight: '马',
};

function unmovedBoardTask(
  topic: string,
  prompt: string,
  pieces: Parameters<typeof boardTask>[2],
  side: Parameters<typeof boardTask>[3],
  move: string,
  why: string,
  unmovedSquares: string[],
): MoveTask {
  const task = boardTask(topic, prompt, pieces, side, move, why);
  for (const name of unmovedSquares) {
    const pos = square(name);
    const piece = task.board[pos.row][pos.col];
    if (piece) piece.hasMoved = false;
  }
  return task;
}

export const beginnerWorldTrail: [number, number][] = [
  [14, 72],
  [30, 28],
  [48, 70],
  [64, 28],
  [80, 70],
  [88, 26],
];

const initialBoard = ChessEngine.initializeBoard();

export const beginnerUnits: BeginnerUnit[] = [
  {
    id: 'setup',
    name: '第一课',
    region: '棋盘广场',
    emblem: 'king',
    terrain: 'pawn',
    goal: '从零认识 64 格棋盘、完整开局摆布与六种棋子各自的角色',
    trail: [
      [12, 68],
      [27, 36],
      [43, 66],
      [58, 34],
      [73, 66],
      [87, 32],
    ],
    stations: [
      {
        kind: 'spot',
        id: 'board-corner',
        topic: '摆正棋盘',
        intro: '国际象棋棋盘共有 8 列（a–h 纵线）× 8 排（1–8 横线）共 64 格，黑白深浅交替。摆棋第一步口诀：“白格在右下”，自己右手边最底角一定要是浅色格！',
        prompt: '请点击棋盘右下角的浅色角落格（H1），把棋盘放正。',
        why: '找到 H1 啦！每次对局前先确认右下角是浅色格，竖列从左到右标为 a–h，横排从近到远标为 1–8，这样所有棋子都不会放错排。',
        board: initialBoard,
        targets: ['h1'],
      },
      {
        kind: 'spot',
        id: 'meet-pawns',
        topic: '前排小兵军团',
        intro: '站好 64 格后先认第一线士兵！双方第二排（白第 2 排、黑第 7 排）站着整整一排共 8 位“兵”，负责抢占中心、筑起防线，冲到对方底线还能大变身。',
        prompt: '请在棋盘上点击任意一枚站在第二排的白方“兵”。',
        why: '点对啦！整条第 2 横线都站着白兵（价值 1 分），对面第 7 横线是黑兵。别小看小兵，它是开局打开道路的先锋。',
        board: initialBoard,
        targets: ['a2', 'b2', 'c2', 'd2', 'e2', 'f2', 'g2', 'h2'],
      },
      {
        kind: 'spot',
        id: 'meet-rooks',
        topic: '角落城堡（车）',
        intro: '把目光移到最底下一排（第 1 横线）的左右两个角落，那里矗立着两座城堡——“车”（价值 5 分），擅长沿着横线与纵线长驱直入。',
        prompt: '请在第一排的左右两个角落中，点击任意一辆白方“车”。',
        why: '没错，A1 和 H1 就是两辆白车！记住摆棋从外往里数：最外侧两角永远先放城堡“车”。',
        board: initialBoard,
        targets: ['a1', 'h1'],
      },
      {
        kind: 'spot',
        id: 'meet-knights-bishops',
        topic: '骑士（马）与主教（象）',
        intro: '紧挨着车的内侧，是并肩作战的两对“轻子”（各值 3 分）：马站在 B1/G1，能跃过障碍；象站在 C1/F1，负责斜线突击（一边白格象、一边黑格象）。',
        prompt: '请在车和象之间，点击任意一匹白方“马”（B1 或 G1）。',
        why: '认准位置了！底线从外往里记住顺序：“车 → 马 → 象”。马是近战跳跃奇兵，象是斜线远程狙击手。',
        board: initialBoard,
        targets: ['b1', 'g1'],
      },
      {
        kind: 'spot',
        id: 'meet-queen-king',
        topic: '皇后与国王',
        intro: '底线正中间两格留给最高指挥官。“皇后站本色”是摆棋铁口诀：白后站在浅色格 D1，黑后站在深色格 D8；国王站在旁边的 E 线（E1、E8），整盘棋都要全力保护国王安全！',
        prompt: '请点击第一排中央站在浅色格上的全能主将——白方“后”（D1）。',
        why: '完全记住啦！白后（9 分）站在自己颜色的 D1 浅色格上，威力最大；旁边的 E1 是国王（无价），谁把对方国王将死谁就赢。',
        board: initialBoard,
        targets: ['d1'],
      },
      {
        id: 'first-turn',
        intro: '32 颗棋子摆好后，国际象棋永远由白方走第一步，之后黑白双方轮流各走一手。开局通常先动国王前或皇后前的小兵来抢占中心、让后面的大子出门。',
        demo: { from: 'e2', to: 'e4' },
        ...boardTask(
          '白先黑后走出第一步',
          '轮到白方开局！请把 E2 的白兵向前推进两格到 E4，正式开始第一手。',
          [],
          'white',
          'e2–e4',
          '开局第一步走成了！e4 兵站稳中心，还顺便把身后的白后与白象斜线都打开了。',
        ),
        board: ChessEngine.initializeBoard(),
      },
    ],
  },
  {
    id: 'sliders',
    name: '第二课',
    region: '纵横林屋',
    emblem: 'rook',
    terrain: 'windmill',
    goal: '把车、象、后的每一种方向走法与路障吃子拆开练透',
    trail: [
      [12, 66],
      [27, 34],
      [43, 64],
      [58, 34],
      [73, 64],
      [87, 30],
    ],
    stations: [
      {
        id: 'rook-horizontal',
        intro: '先学“车”的横向移动：车可以沿着同一排横线向左或向右走任意格数，但不能跳过中途的棋子。',
        demo: { from: 'a4', to: 'g4' },
        ...boardTask(
          '车的横线平移',
          '第 4 横线一路畅通。把 A4 白车沿着横线向右走到 G4。',
          [
            ['b1', 'white', 'king'],
            ['a4', 'white', 'rook'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'a4–g4',
          '只要路上没有棋子阻挡，车沿横线一滑就能横跨大半个棋盘。',
        ),
      },
      {
        id: 'rook-vertical-capture',
        intro: '“车”也可以沿竖列纵线上下移动；吃子时，车直接飞过去占领对方棋子的格子即可（不能越过前面的障碍）。',
        demo: { from: 'c3', to: 'c7' },
        ...boardTask(
          '车的纵线直吃',
          '横线被自己的 F3 白兵挡住了！改用 C3 白车沿纵线直上，吃掉 C7 的黑马。',
          [
            ['b1', 'white', 'king'],
            ['c3', 'white', 'rook'],
            ['f3', 'white', 'pawn'],
            ['h3', 'black', 'pawn'],
            ['c7', 'black', 'knight'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'c3–c7',
          '车穿不过己方的 f3 兵，所以吃不到 h3；沿着空旷的 C 线直上，一步拿下 C7 黑马！',
        ),
      },
      {
        id: 'bishop-light',
        intro: '再学“象”的斜线走法：象只能斜着走任意格数，不能直走。站在浅色格的“白格象”，一辈子只会走在浅色斜线上。',
        demo: { from: 'f1', to: 'b5' },
        ...boardTask(
          '浅色格象走斜线',
          'F1 白象站在浅色格上。让它沿着左上方斜线滑到 B5 格。',
          [
            ['e1', 'white', 'king'],
            ['f1', 'white', 'bishop'],
            ['e8', 'black', 'king'],
          ],
          'white',
          'f1–b5',
          'f1、e2、d3、c4、b5 全部是浅色格。每方开局一黑一白两只象正好分工看管两种颜色的斜线。',
        ),
      },
      {
        id: 'bishop-dark-capture',
        intro: '站在深色格上的“黑格象”同样沿斜线行动与吃子，中间有己方或敌方棋子挡路时一样穿不过去。',
        demo: { from: 'd2', to: 'a5' },
        ...boardTask(
          '深色格象的斜线吃子',
          '向右上的斜线被 E3 白兵堵住了。改用 D2 黑格象向左上方滑过去，吃掉 A5 黑车！',
          [
            ['g1', 'white', 'king'],
            ['d2', 'white', 'bishop'],
            ['e3', 'white', 'pawn'],
            ['f4', 'black', 'pawn'],
            ['a5', 'black', 'rook'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'd2–a5',
          'd2、c3、b4、a5 连成一条无阻挡的深色斜线，白象稳稳吃掉了高价值的黑车。',
        ),
      },
      {
        id: 'queen-straight',
        intro: '“后”拥有车和象的双重本领，既能横竖走直线，又能走斜线，同样不能跳子。先练习用后像车一样走直线吃子！',
        demo: { from: 'd1', to: 'd6' },
        ...boardTask(
          '后的直线威力',
          '把 D1 的白后沿 D 纵线直着推上去，吃掉 D6 上没有保护的黑车。',
          [
            ['g1', 'white', 'king'],
            ['d1', 'white', 'queen'],
            ['d6', 'black', 'rook'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'd1–d6',
          '学会车就会用后的直线走法——d1 到 d6 纵线全空，白后轻松得车。',
        ),
      },
      {
        id: 'queen-diagonal-capture',
        intro: '现在换用“后”的斜线走法！对局中遇到多个可吃目标时，优先挑价值高的子（后 9 > 车 5 > 象/马 3 > 兵 1）。',
        demo: { from: 'd2', to: 'h6' },
        ...boardTask(
          '后的斜线奇袭',
          'D2 白后直走只能吃黑兵，沿斜线能吃更值钱的黑象。请走斜线吃掉 H6 黑象！',
          [
            ['a1', 'white', 'king'],
            ['d2', 'white', 'queen'],
            ['d5', 'black', 'pawn'],
            ['h6', 'black', 'bishop'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'd2–h6',
          'd2–e3–f4–g5–h6 是一条长斜线，白后兼顾直线与斜线，因此被称为全盘最强的主力。',
        ),
      },
    ],
  },
  {
    id: 'royals',
    name: '第三课',
    region: '跃马木桥',
    emblem: 'knight',
    terrain: 'orchard',
    goal: '单独掌握国王的八方一步与安全禁区、马的日字与越障跳跃',
    trail: [
      [14, 65],
      [38, 35],
      [63, 63],
      [85, 28],
    ],
    stations: [
      {
        id: 'king-one-step',
        intro: '“国王”每次只能向周围上、下、左、右及四个斜角（共 8 个方向）迈出 1 格。虽然步子小，但在残局里也能四处出击。',
        demo: { from: 'e2', to: 'd3' },
        ...boardTask(
          '国王八方走一步',
          '练习国王的斜向步法：把 E2 的白王向左上走 1 格到 D3。',
          [
            ['e2', 'white', 'king'],
            ['d4', 'white', 'pawn'],
            ['e8', 'black', 'king'],
          ],
          'white',
          'e2–d3',
          '对啦，国王可以向周围任意邻格走一步，不过每次永远只能走 1 格（易位除外）。',
        ),
      },
      {
        id: 'king-safe-capture',
        intro: '国王也可以近身吃子，但记住两条铁规：① 不能主动走到被对方棋子攻击的格子；② 两只国王不能紧贴在一起（因为会互相攻击）。',
        demo: { from: 'e2', to: 'f2' },
        ...boardTask(
          '国王吃子与安全禁区',
          'D2 黑兵被旁边的 C3 黑王保护着（点击它不合法）。用白王吃掉没人保护的 F2 黑兵！',
          [
            ['e2', 'white', 'king'],
            ['d2', 'black', 'pawn'],
            ['f2', 'black', 'pawn'],
            ['c3', 'black', 'king'],
          ],
          'white',
          'e2–f2',
          'c3 黑王正守护着 d2，白王吃 d2 会直接走进攻击范围并且紧贴黑王；f2 无人保护，可以安全拿下。',
        ),
      },
      {
        id: 'knight-l-shape',
        intro: '“马”（骑士）走独特的“日”字：先直走 2 格再侧拐 1 格（或先走 1 格再直拐 2 格）。有个小规律：马每跳一次，落点颜色必然与起点相反！',
        demo: { from: 'd4', to: 'f5', via: 'd5' },
        ...boardTask(
          '马跳“日”字',
          'D4 白马站在浅色格上。走出一个“日”字跳到深色格 F5，吃掉那里的黑兵！',
          [
            ['a1', 'white', 'king'],
            ['d4', 'white', 'knight'],
            ['f5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'd4–f5',
          '从 d4 到 f5 横着差 2 格、竖着差 1 格，正好是个标准的日字！在空旷的棋盘中央，一匹马能同时瞄准周围 8 个格子。',
        ),
      },
      {
        id: 'knight-jump-capture',
        intro: '国际象棋的马没有“别马腿”！它是全盘唯一能直接飞越自己和对方棋子的兵种，所以四周站满棋子也挡不住它。',
        demo: { from: 'b1', to: 'c3', via: 'b3' },
        ...boardTask(
          '骑士无视障碍越过兵墙',
          '面前排了一整排自己的小兵。用 B1 的白马直接飞跃兵墙，吃掉 C3 的黑兵！',
          [
            ['g1', 'white', 'king'],
            ['b1', 'white', 'knight'],
            ['a2', 'white', 'pawn'],
            ['b2', 'white', 'pawn'],
            ['c2', 'white', 'pawn'],
            ['c3', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'b1–c3',
          'b2 白兵一点也别不住白马的腿！只要终点格没有己方棋子，马就能稳稳跳过去。',
        ),
      },
    ],
  },
  {
    id: 'pawns',
    name: '第四课',
    region: '步兵营地',
    emblem: 'pawn',
    terrain: 'canyon',
    goal: '全面掌握小兵一步推进、首次两格起步、专属斜吃与黑白方向',
    trail: [
      [15, 64],
      [38, 34],
      [62, 66],
      [85, 30],
    ],
    stations: [
      {
        id: 'pawn-one-step',
        intro: '小兵是唯一永远不能后退的单行道兵种：平常每次只能直着向前迈进 1 格。',
        demo: { from: 'e4', to: 'e5' },
        ...boardTask(
          '小兵日常向前走一步',
          'E4 的白兵已经离开第 2 排起跑线了。把它继续向前推进 1 格到 E5。',
          [
            ['g1', 'white', 'king'],
            ['e4', 'white', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e4–e5',
          '离开了起跑线的兵每回合最多走 1 格，只能一步一个脚印向前推进。',
        ),
      },
      {
        id: 'pawn-first-double',
        intro: '但小兵有个“特殊起步”权利：当它还停留在各自起跑线（白第 2 排、黑第 7 排）从未移动时，第一次可以选择走 1 格，也可以一次向前走 2 格！',
        demo: { from: 'd2', to: 'd4' },
        ...boardTask(
          '兵的首次两格推进',
          'D2 的白兵还站在第 2 排起跑线上，前方全空。试着一次向前推进 2 格到 D4！',
          [
            ['e1', 'white', 'king'],
            ['d2', 'white', 'pawn'],
            ['e8', 'black', 'king'],
          ],
          'white',
          'd2–d4',
          '太棒了！每个小兵只有“站在起跑线上的第一回行动”才允许走 2 格（中途有子挡住也不能跳）。',
        ),
      },
      {
        id: 'pawn-diagonal-capture',
        intro: '小兵有一套独特的“专属吃子方案”：它“直着走、斜着吃”！如果正前方一格被任何棋子挡住，它就无法前进；但斜前方 1 格有敌人时，它就能斜走上去吃掉敌人。',
        demo: { from: 'e4', to: 'd5' },
        ...boardTask(
          '兵的专属斜吃方案',
          'E4 白兵正前方被 E5 黑兵挡住了，不能向前吃它。请向斜前方一格吃掉 D5 的黑兵！',
          [
            ['g1', 'white', 'king'],
            ['e4', 'white', 'pawn'],
            ['e5', 'black', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e4–d5',
          '牢记口诀：“兵走直线不吃子，斜进一格才吃子”。没有敌人在斜前方时，兵是不能斜走的。',
        ),
      },
      {
        id: 'black-pawn-march',
        intro: '换成执黑方看看方向：白兵从第 2 排向第 8 排前进，黑兵则是从第 7 排向第 1 排前进，永远朝对方底线方向斜前方吃子。',
        demo: { from: 'd5', to: 'c4' },
        ...boardTask(
          '黑兵的前进与斜吃方向',
          '现在换你走黑棋（棋盘已自动翻转成黑方视角）。用 D5 黑兵向斜前方吃掉白兵！',
          [
            ['a1', 'white', 'king'],
            ['c4', 'white', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'black',
          'd5–c4',
          '分清黑白双方的前进方向！黑兵往第 1 横线走，因此对黑兵来说 C4 和 E4 才是斜前方。',
        ),
      },
    ],
  },
  {
    id: 'specials',
    name: '第五课',
    region: '秘法哨塔',
    emblem: 'queen',
    terrain: 'harbor',
    goal: '把长短王车易位、过路兵时效、底线升变与低升变奇招全部练会',
    trail: [
      [10, 66],
      [23, 34],
      [37, 68],
      [51, 34],
      [65, 68],
      [78, 34],
      [90, 62],
    ],
    stations: [
      {
        id: 'short-castle',
        intro: '第一大特殊规则——“王车易位”（先练短易位）：唯一能一步同时移动两枚棋子的走法！操作时只需要点击国王向车移动两格，车会自动越过国王站在王身边。',
        demo: { from: 'e1', to: 'g1' },
        ...unmovedBoardTask(
          '短易位（王翼易位）',
          '白王与 H1 车都没动过，中间两格也已腾空。移动 E1 白王向右走两格到 G1，完成短易位！',
          [
            ['e1', 'white', 'king'],
            ['h1', 'white', 'rook'],
            ['f2', 'white', 'pawn'],
            ['g2', 'white', 'pawn'],
            ['h2', 'white', 'pawn'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'e1–g1',
          '看！白王一步躲进了 G1 的兵墙后面，H1 车也顺势跳到 F1 投入战斗。记住操作时永远是移动“王”走两格。',
          ['e1', 'h1'],
        ),
      },
      {
        id: 'long-castle',
        intro: '往皇后一侧（A1 车）的叫“长易位”：虽然那侧车离王隔了 3 格，但规则一样——国王向左走 2 格到 C1，A1 车自动跃过王停在 D1！',
        demo: { from: 'e1', to: 'c1' },
        ...unmovedBoardTask(
          '长易位（后翼易位）',
          'D1、C1、B1 都已清空。请移动 E1 白王向左走两格到 C1，完成长易位！',
          [
            ['e1', 'white', 'king'],
            ['a1', 'white', 'rook'],
            ['a2', 'white', 'pawn'],
            ['b2', 'white', 'pawn'],
            ['c2', 'white', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e1–c1',
          '长易位成功！王落在 C1、车跃到 D1，一下子就把角落里的车调动到了中路。',
          ['e1', 'a1'],
        ),
      },
      {
        id: 'castle-rules',
        intro: '易位必须同时满足四条件：① 王与参与易位的车都从未移动过；② 王与车之间全空；③ 王当前没被将军；④ 王经过的格和终点格都不被对方棋子攻击。',
        demo: { from: 'e1', to: 'c1' },
        ...unmovedBoardTask(
          '判断哪一侧能合法易位',
          '白王与双车均未移动，但 C4 的黑象正攻击 F1 格！移动白王选择合法的一侧完成易位。',
          [
            ['e1', 'white', 'king'],
            ['a1', 'white', 'rook'],
            ['h1', 'white', 'rook'],
            ['c4', 'black', 'bishop'],
            ['b8', 'black', 'king'],
          ],
          'white',
          'e1–c1',
          'C4 黑象看住了 F1，短易位时王要经过 F1 因此非法；后翼 D1 和 C1 都安全，白王走 E1→C1 完成长易位！',
          ['e1', 'a1', 'h1'],
        ),
      },
      {
        id: 'en-passant-capture',
        intro: '第二大特殊规则——“吃过路兵”（俗称抓过河卒）：当你的兵已深入第 5 排，敌兵刚从起点一次冲两格并排停在你身边时，你可以立刻斜走 1 格到敌兵身后的空格，把它拿掉！',
        demo: { from: 'e5', to: 'd6' },
        lastMove: {
          from: square('d7'),
          to: square('d5'),
          piece: { type: 'pawn', color: 'black', hasMoved: true },
        },
        ...boardTask(
          '实战吃过路兵',
          '黑兵刚从 D7 走两格溜到 D5 并排站立。用 E5 白兵斜走到 D6，把过路黑兵吃掉！',
          [
            ['g1', 'white', 'king'],
            ['e5', 'white', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e5–d6',
          '漂亮！白兵落在空的 D6 格上，刚才想一步逃过截击的 D5 黑兵随即被吃出棋盘。',
        ),
      },
      {
        id: 'en-passant-timing',
        intro: '吃过路兵有个严格的时间限制：只有当敌兵双步冲到你旁边并排站好后的“紧接着这一手”有效！',
        ...choice(
          '过路兵的时效规则',
          '黑兵刚走两格停在你的兵旁边。如果你这回合先走了别的棋，下一回合还能反悔去吃那个过路兵吗？',
          [
            '可以，只要那枚黑兵还在旁边就可以吃',
            '不可以，吃过路兵只能在紧接着的那一手立即使用',
            '只要对方没有将军就能补吃',
          ],
          1,
          '记住这个“过时不候”规则：错过紧接着那一手没有吃，这名黑兵就安全扎根了，以后再也不能对它使用吃过路兵。',
        ),
      },
      {
        id: 'pawn-promotion-queen',
        intro: '第三大特殊规则——“兵的升变”：只要兵一路冲到对方底线（白兵到第 8 排、黑兵到第 1 排），必须立刻变成同色的后、车、象或马（不能不变，也不能变王），即使原本的后还在也能再变！',
        demo: { from: 'e7', to: 'e8' },
        promotionChoices: ['queen', 'rook', 'bishop', 'knight'],
        expectedPromotion: 'queen',
        ...boardTask(
          '小兵到底线升变（选变后）',
          '把 E7 的白兵推到 E8 底线，在弹出的升变面板中选择最强棋子“变后”！',
          [
            ['g2', 'white', 'king'],
            ['e7', 'white', 'pawn'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'e7–e8',
          '这就是小兵最激动人心的时刻：1 分小兵瞬间变身 9 分白后，还直接沿着底线把黑王将军了！',
        ),
        accepts: (attempt, result) =>
          coordinates(attempt) === 'e7–e8' && result.move.promotionType === 'queen',
        feedbackFor: (attempt, result) =>
          coordinates(attempt) === 'e7–e8' && result.move.promotionType !== 'queen'
            ? '你成功走到 E8 底线了！本关请先体验选择威力最大的“后”。'
            : undefined,
      },
      {
        id: 'capture-underpromotion',
        intro: '升变不一定要每次都变后！不仅斜吃也能冲上底线升变，有时特意“变马”（低升变）反而能立即走出日字将军！',
        demo: { from: 'f7', to: 'g8' },
        promotionChoices: ['queen', 'rook', 'bishop', 'knight'],
        expectedPromotion: 'knight',
        ...boardTask(
          '斜吃升变与“变马”奇招',
          '用 F7 白兵斜吃掉 G8 黑车冲上底线，然后选择“变马”，直接用马步将军 F6 的黑王！',
          [
            ['a1', 'white', 'king'],
            ['f7', 'white', 'pawn'],
            ['f8', 'black', 'bishop'],
            ['g8', 'black', 'rook'],
            ['f6', 'black', 'king'],
          ],
          'white',
          'f7–g8',
          '太妙了！如果变后，对 F6 黑王连将军都没有；偏偏选“变马”一落地就日字将军黑王，同时白吃一辆黑车！',
        ),
        accepts: (attempt, result) =>
          coordinates(attempt) === 'f7–g8' && result.move.promotionType === 'knight',
        feedbackFor: (attempt, result) =>
          coordinates(attempt) === 'f7–g8' && result.move.promotionType !== 'knight'
            ? '吃掉 G8 黑车就到底线啦！但这回变别的子将不到黑王，试试选择“变马”！'
            : undefined,
      },
    ],
  },
  {
    id: 'victory',
    name: '第六课',
    region: '初战城堡',
    emblem: 'bishop',
    terrain: 'king',
    goal: '学全“将军必应”的三种解围法，分清最终“将死获胜”与“逼和平局”',
    trail: [
      [13, 68],
      [31, 36],
      [50, 66],
      [69, 34],
      [86, 62],
    ],
    stations: [
      {
        id: 'evade-by-moving',
        intro: '对方棋子直接瞄准你的国王就叫“将军”！被将军时你必须第一时间解围，共有三种招数。第一招：移动国王躲进没有被攻击的安全格。',
        demo: { from: 'h1', to: 'g1' },
        ...boardTask(
          '应将第一招：移王躲避',
          '白王正被 H8 黑车将军，G2 格也被黑象控制着。请把白王移到唯一的安全格！',
          [
            ['h1', 'white', 'king'],
            ['h8', 'black', 'rook'],
            ['f1', 'black', 'bishop'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'h1–g1',
          'H 线被车封锁、G2 被象瞄准，只有 G1 是完全安全的逃生格。',
        ),
      },
      {
        id: 'evade-by-capturing',
        intro: '应将第二招：直接派棋子吃掉正在将军的敌子！被将军时一定要先救王，不能置之不理去别处贪吃大子。',
        demo: { from: 'e2', to: 'g2' },
        ...boardTask(
          '应将第二招：吃掉进攻子',
          '白车虽然能吃远处的黑后，但白王正在被 G2 黑车将军！快用白车消灭将军的棋子。',
          [
            ['g1', 'white', 'king'],
            ['e2', 'white', 'rook'],
            ['g2', 'black', 'rook'],
            ['e7', 'black', 'queen'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'e2–g2',
          '去吃 E7 黑后会让白王留在将军里（规则不允许）。先吃掉 G2 攻击子，立刻化险为夷！',
        ),
      },
      {
        id: 'evade-by-blocking',
        intro: '应将第三招：如果攻击你的是车、象或后这种远程棋子，可以派一枚己方棋子插到它和国王中间“垫子”挡住！（注意：马跳过棋子，所以马将军时没法垫子挡）。',
        demo: { from: 'c1', to: 'a3' },
        ...boardTask(
          '应将第三招：垫子挡住进攻线',
          'A8 黑车沿 A 线将军白王，白王无路可躲。快把 C1 的白象移到 A3 挡在国王前面！',
          [
            ['a1', 'white', 'king'],
            ['b1', 'white', 'pawn'],
            ['c1', 'white', 'bishop'],
            ['c3', 'black', 'pawn'],
            ['a8', 'black', 'rook'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'c1–a3',
          '漂亮！白象站在 A3 把黑车和白王隔开了，这步“垫子”就稳稳解除了将军。',
        ),
      },
      {
        id: 'deliver-checkmate',
        intro: '当对方的国王被将军，而且既“躲不开”、又“吃不掉”、还“挡不住”（找不到任何合法解围步），这就是“将死”，你立刻赢得对局！',
        demo: { from: 'e1', to: 'e8' },
        ...boardTask(
          '亲手走出“将死”获胜',
          '黑王被自己的三个黑兵关在底线。用白车走一步，直接把黑王将死！',
          [
            ['g1', 'white', 'king'],
            ['e1', 'white', 'rook'],
            ['g8', 'black', 'king'],
            ['f7', 'black', 'pawn'],
            ['g7', 'black', 'pawn'],
            ['h7', 'black', 'pawn'],
          ],
          'white',
          'e1–e8',
          '这就是经典的“底线将杀”！E8 白车沿第 8 排将军，三个黑兵正好把黑王向前的去路全堵死了。',
        ),
      },
      {
        id: 'avoid-stalemate',
        intro: '大优将杀前一定要防“逼和”！如果轮到对方走棋时，对方没有任何合法走法、但国王并没被将军，规则会直接判成“逼和”平局——到手的胜利就飞了！',
        demo: { from: 'c7', to: 'g7' },
        ...boardTask(
          '防“逼和”完成真正将死',
          '只差最后一步！黑王被关在角落里。用 C7 白后走出既受白王保护又“直接将军”的将死步（小心别走 F7 变成逼和）。',
          [
            ['f6', 'white', 'king'],
            ['c7', 'white', 'queen'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'c7–g7',
          '完美毕业！G7 白后既受白王保护又直接将军封死全部逃格（将死）。若错走成 F7，没被将军的黑王无路可走就会变成“逼和”平局。现在可以前往「成长路线」挑战十级啦！',
        ),
        accepts: (_, result) => result.isCheckmate,
        feedbackFor: (_, result) =>
          result.isStalemate
            ? '糟糕，变成“逼和”平局啦！F7 后把没被将军的黑王全部退路封死了，对手无棋可走只算平局。再试一次，改走既将军又受白王保护的 G7！'
            : undefined,
      },
    ],
  },
];

export const beginnerGuides: BeginnerGuidePage[] = [
  {
    unitId: 'setup',
    title: '棋盘放法与摆棋口诀',
    badge: '第 1 课 · 棋盘广场',
    summary: '右下角放浅色格（H1），“皇后站本色”：白后站 D1 浅格，黑后站 D8 深格。',
    detail: '竖列从左到右标为 a–h，横排从白方近端向上标为 1–8。第 2 排和第 7 排各摆 8 个兵；底线从左右两角往中间依次对称摆放“车 → 马 → 象”，中央留给“后”和“王”。',
  },
  {
    unitId: 'setup',
    title: '六大兵种与子力参考分',
    badge: '第 1 课 · 棋盘广场',
    summary: '先认清每个子值多少分，换子才不吃亏：后 9、车 5、象和马 3、兵 1。',
    detail: '国王不能用分数衡量，因为只要国王被将死整盘棋就结束了。开局永远由白方先走，之后黑白双方轮流各走一步，开局优先推中心兵并出动马和象。',
  },
  {
    unitId: 'sliders',
    title: '直线重炮：车走横竖',
    badge: '第 2 课 · 纵横林屋',
    summary: '车可以沿着横线（左右）或纵线（上下）走任意格数，不能跳过途中的棋子。',
    detail: '无论是己方棋子还是对方棋子，挡在路上时车都穿不过去；遇到对方棋子时，车可以走过去停在它的格子里把它吃掉。',
  },
  {
    unitId: 'sliders',
    title: '斜线刺客：象与全能后',
    badge: '第 2 课 · 纵横林屋',
    summary: '象只走斜线且终生不换色；后等于“车 + 象”合体，横竖斜八方通行。',
    detail: '每方都有一只浅色格象和一只深色格象，它们各自在同色斜线上驰骋。后是全盘威力最强的攻击主将，同样不能越过路径上的棋子。',
  },
  {
    unitId: 'royals',
    title: '核心领袖：国王走法与禁区',
    badge: '第 3 课 · 跃马木桥',
    summary: '王向周围 8 个邻格每次走 1 格，绝不能走进受敌方棋子攻击的格子。',
    detail: '因此双方国王之间永远至少要隔开一个空格；国王吃子时也必须先看对方那枚棋子有没有被其它敌子保护。',
  },
  {
    unitId: 'royals',
    title: '跳跃精灵：骑士（马）',
    badge: '第 3 课 · 跃马木桥',
    summary: '马走“日”字（两直一横），无视“别马腿”，全盘唯一能越过其他棋子的兵种。',
    detail: '马每次起跳后落点颜色必定翻转（白格跳到黑格，或黑格跳到白格）。在空旷中心一匹马最多可控制周围 8 个点位。',
  },
  {
    unitId: 'pawns',
    title: '冲锋小兵：步法与斜吃',
    badge: '第 4 课 · 步兵营地',
    summary: '小兵永不后退，平时直进 1 格（首步可选进 2 格），只能斜前方 1 格吃子。',
    detail: '正前方若有任意棋子顶住，小兵就不能前进；也不能跳过敌兵。白兵从第 2 排向第 8 排前进，黑兵从第 7 排向第 1 排前进。',
  },
  {
    unitId: 'specials',
    title: '王车易位（长/短易位）',
    badge: '第 5 课 · 秘法哨塔',
    summary: '唯一一步能同时走王和车的特殊着法：操作时移动王走两格，车自动跃过。',
    detail: '四条铁律缺一不可：① 参与的王和车从未动过；② 两者之间全空；③ 王当前未被将军；④ 王途经的格和落点都不被攻击。',
  },
  {
    unitId: 'specials',
    title: '吃过路兵与底线升变',
    badge: '第 5 课 · 秘法哨塔',
    summary: '抓过河卒仅限紧接着的那一手；小兵冲到底线必选变后、车、象或马。',
    detail: '吃过路兵时你的兵斜走进敌兵身后的空格并拿掉并排的敌兵，错过那一手就失效。小兵升变即使变后后场上已有后也能再变，特殊局面还能选择“变马”直接将军。',
  },
  {
    unitId: 'victory',
    title: '将军应将、将死与防逼和',
    badge: '第 6 课 · 初战城堡',
    summary: '被将军必用“移王 / 吃子 / 垫子”三法之一解围；无棋可走且未将军叫逼和。',
    detail: '只有马将军时不能垫子阻挡。当对方被将军且毫无合法解围手段就是“将死”获胜；优势大时千万记得要么将军要么留活路，别把对方封成“逼和”平局。',
  },
];

export const totalBeginnerStations = beginnerUnits.reduce((sum, unit) => sum + unit.stations.length, 0);

const validUnitIds = new Set(beginnerUnits.map((u) => u.id));
const stationMap = new Map<string, { unit: BeginnerUnit; station: BeginnerStation; index: number }>();
for (const unit of beginnerUnits) {
  unit.stations.forEach((station, index) => {
    stationMap.set(`${unit.id}/${station.id}`, { unit, station, index });
  });
}

export function findBeginnerStation(key: string) {
  return stationMap.get(key);
}

export function beginnerEventKey(unitId: string, stationId: string) {
  return `academy/beginner/${unitId}-${stationId}`;
}

export function recommendedBeginnerUnit(progress: BeginnerProgress): BeginnerUnit {
  const saved = beginnerUnits.find((u) => u.id === progress.unit);
  if (saved && saved.stations.some((s) => !progress.completed.includes(`${saved.id}/${s.id}`))) return saved;
  return (
    beginnerUnits.find((u) => u.stations.some((s) => !progress.completed.includes(`${u.id}/${s.id}`))) ??
    saved ??
    beginnerUnits[0]
  );
}

export function nextBeginnerStationKey(unit: BeginnerUnit, progress: BeginnerProgress): string | null {
  const inUnit = unit.stations.find((s) => !progress.completed.includes(`${unit.id}/${s.id}`));
  if (inUnit) return `${unit.id}/${inUnit.id}`;
  return null;
}

const storageSlot = 'chess.beginner.v1';

export function readBeginnerProgress(learner = 'default', storage?: SaveStorage): BeginnerProgress {
  try {
    const raw = (storage ?? localStorage).getItem(learnerKey(learner, storageSlot));
    const parsed = JSON.parse(raw ?? '{}');
    const clean = (xs: unknown) =>
      Array.isArray(xs) ? [...new Set(xs.filter((x): x is string => typeof x === 'string' && stationMap.has(x)))] : [];
    return {
      completed: clean(parsed.completed),
      mistakes: clean(parsed.mistakes),
      unit: typeof parsed.unit === 'string' && validUnitIds.has(parsed.unit) ? parsed.unit : beginnerUnits[0].id,
    };
  } catch {
    return { completed: [], mistakes: [], unit: beginnerUnits[0].id };
  }
}

export function saveBeginnerProgress(progress: BeginnerProgress, learner = 'default', storage?: SaveStorage) {
  try {
    (storage ?? localStorage).setItem(learnerKey(learner, storageSlot), JSON.stringify(progress));
  } catch {
    /* Keep progress in memory when storage is unavailable. */
  }
}

export function recordBeginnerAnswer(progress: BeginnerProgress, key: string, correct: boolean): BeginnerProgress {
  if (!stationMap.has(key)) return progress;
  if (correct) {
    return {
      ...progress,
      completed: progress.completed.includes(key) ? progress.completed : [...progress.completed, key],
      mistakes: progress.mistakes.filter((m) => m !== key),
    };
  }
  return {
    ...progress,
    mistakes: progress.mistakes.includes(key) ? progress.mistakes : [...progress.mistakes, key],
  };
}
