import type { PieceType } from '../types';
import type { SaveStorage } from '../account/contracts';
import { boardTask, choice, type ChoiceTask, type MoveTask } from './courseTasks';
import { square } from './openings';
import { learnerKey } from './profiles';

export interface BeginnerDemo {
  from: string;
  to: string;
  via?: string;
}

export type BeginnerStation =
  | (ChoiceTask & { id: string; intro: string })
  | (MoveTask & { id: string; intro: string; demo: BeginnerDemo });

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
  [16, 70],
  [35, 28],
  [55, 68],
  [75, 28],
  [86, 66],
];

export const beginnerUnits: BeginnerUnit[] = [
  {
    id: 'board',
    name: '第一课',
    region: '棋盘广场',
    emblem: 'king',
    terrain: 'pawn',
    goal: '认识 8×8 棋盘坐标、摆棋位置、子力价值与对局目标',
    trail: [
      [16, 68],
      [38, 38],
      [62, 64],
      [84, 32],
    ],
    stations: [
      {
        id: 'center-square',
        intro: '棋盘竖列叫“纵线”（a–h），横排叫“横线”（1–8）。正中央的 d4、e4、d5、e5 是兵家必争的中心四格，小兵第一手可以走 1 格或 2 格。',
        demo: { from: 'e2', to: 'e4' },
        ...boardTask(
          '棋盘坐标与中心',
          '把 E2 的白兵向前推进两格，直接占领中心 E4 格。',
          [
            ['e1', 'white', 'king'],
            ['d2', 'white', 'pawn'],
            ['e2', 'white', 'pawn'],
            ['e8', 'black', 'king'],
          ],
          'white',
          'e2–e4',
          'e2 兵一步跨到 e4，既控制了中心，又为后面的白象打开了斜线。',
        ),
      },
      {
        id: 'queen-color',
        intro: '开局摆棋记住八字口诀：“白格在右下，皇后站本色”。双方摆棋后，面对面刚好对称。',
        ...choice(
          '摆棋与王后位置',
          '摆好棋盘（右下角 H1 是浅色格）时，白方的“后”应该站在哪一格？',
          ['站在自己的浅色格 D1 上', '站在右下角 H1 格', '固定站在 E1 格'],
          0,
          '白后站在浅色的 d1，黑后站在深色的 d8，两位国王分别站在旁边的 e1 和 e8。',
        ),
      },
      {
        id: 'piece-value',
        intro: '对局换子要心中有数。常用子力参考分值：后 9 分、车 5 分、象和马 3 分、兵 1 分，国王无价。',
        demo: { from: 'c4', to: 'f7' },
        ...boardTask(
          '军团与子力价值',
          'C4 白象可以吃 A6 的黑兵或 F7 的黑车。按子力价值选更有价值的吃子目标。',
          [
            ['g1', 'white', 'king'],
            ['c4', 'white', 'bishop'],
            ['a6', 'black', 'pawn'],
            ['f7', 'black', 'rook'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'c4–f7',
          '吃掉 f7 无人保护的黑车可得 5 分，远胜过吃 a6 的黑兵（1 分）。',
        ),
      },
      {
        id: 'turn-and-goal',
        intro: '每盘棋由双方轮流走一步。分清谁先开动、以及最终的胜负判定，才算正式踏上棋盘。',
        ...choice(
          '先后手与获胜目标',
          '一盘国际象棋由哪一方先走？最终获胜的目标是什么？',
          [
            '白方先走，吃光对方所有兵即获胜',
            '白方先走，把对方的国王“将死”',
            '黑方先走，先把兵走到对方底线即获胜',
          ],
          1,
          '总是白方先走、黑方后走。只要对方国王被将军且没有任何合法走法可以解围，就构成“将死”并立即获胜。',
        ),
      },
    ],
  },
  {
    id: 'lines',
    name: '第二课',
    region: '纵横林屋',
    emblem: 'rook',
    terrain: 'windmill',
    goal: '掌握车、象、后沿直线与斜线移动，以及国王的安全步法',
    trail: [
      [15, 66],
      [37, 36],
      [62, 62],
      [85, 30],
    ],
    stations: [
      {
        id: 'rook-road',
        intro: '车（城堡）可以沿横线或纵线走任意格数，但不能越过途中的任何棋子；吃子时直接停在对方棋子格上。',
        demo: { from: 'a2', to: 'f2' },
        ...boardTask(
          '车走直线',
          'A 线被己方兵挡住，无法去吃 A6 的马。请沿横线移动白车吃掉黑象。',
          [
            ['b1', 'white', 'king'],
            ['a2', 'white', 'rook'],
            ['a4', 'white', 'pawn'],
            ['a6', 'black', 'knight'],
            ['f2', 'black', 'bishop'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'a2–f2',
          '车不能穿过 a4 的白兵，但第二横线一路畅通，可以横扫过去吃掉 f2 的黑象。',
        ),
      },
      {
        id: 'bishop-diagonal',
        intro: '象只能沿斜线走任意格数，且同样不能越过障碍。浅色格的象一辈子只会走在浅色格上。',
        demo: { from: 'c1', to: 'f4' },
        ...boardTask(
          '象走斜线',
          '白象在 C1。沿斜线移动白象，吃掉 F4 上的黑兵。',
          [
            ['a1', 'white', 'king'],
            ['c1', 'white', 'bishop'],
            ['f4', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'c1–f4',
          'c1、d2、e3、f4 连成同一条斜线，白象可以一次滑过去吃子。',
        ),
      },
      {
        id: 'queen-power',
        intro: '后是最强大的子力，相当于“车 + 象”合体——横线、纵线、斜线都能任意驰骋，但同样不能跳子。',
        demo: { from: 'd2', to: 'g5' },
        ...boardTask(
          '后走八方',
          '白后能走直线或斜线。这次请沿斜线移动白后，吃掉 G5 的黑象。',
          [
            ['a1', 'white', 'king'],
            ['d2', 'white', 'queen'],
            ['d5', 'black', 'pawn'],
            ['g5', 'black', 'bishop'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'd2–g5',
          'd2 到 g5 是一条畅通的斜线；d5 的黑兵在纵线上，只有直走才能吃到。',
        ),
      },
      {
        id: 'king-step',
        intro: '国王每次只能向周围 8 个方向走 1 格。记住两条铁律：国王不能走入被敌子攻击的格子，两王也不能紧挨着。',
        demo: { from: 'e2', to: 'f2' },
        ...boardTask(
          '国王与安全格',
          '白王在 E2，左右各有一枚黑兵。D2 的黑兵被黑王保护着，用白王吃掉没人保护的那枚黑兵。',
          [
            ['e2', 'white', 'king'],
            ['d2', 'black', 'pawn'],
            ['f2', 'black', 'pawn'],
            ['c3', 'black', 'king'],
          ],
          'white',
          'e2–f2',
          'c3 黑王保护着 d2 的黑兵，白王吃 d2 会紧贴黑王并落入攻击范围；f2 黑兵无人保护，可以安全吃掉。',
        ),
      },
    ],
  },
  {
    id: 'leapers',
    name: '第三课',
    region: '跃马木桥',
    emblem: 'knight',
    terrain: 'orchard',
    goal: '学会马跳“日”字越障，以及兵“直走斜吃”的走法方向',
    trail: [
      [14, 65],
      [38, 35],
      [63, 63],
      [85, 28],
    ],
    stations: [
      {
        id: 'knight-hop',
        intro: '马走“日”字（先直走两格、再拐弯一格），而且是棋盘上唯一能直接越过其他棋子的精灵！',
        demo: { from: 'b1', to: 'c3', via: 'b3' },
        ...boardTask(
          '马跳日字',
          '白马在 B1，面前站着两枚自己的兵。跳过它们吃掉 C3 的黑兵。',
          [
            ['g1', 'white', 'king'],
            ['b1', 'white', 'knight'],
            ['a2', 'white', 'pawn'],
            ['b2', 'white', 'pawn'],
            ['c3', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'b1–c3',
          'b1 到 c3 纵向差 2 格、横向差 1 格，正好是个日字，中间的己兵完全挡不住它。',
        ),
      },
      {
        id: 'knight-targets',
        intro: '马每次跳完颜色格都会翻转（从白格一定跳到黑格，反之亦然）。有多个吃子目标时，记得优先挑大子吃。',
        demo: { from: 'd5', to: 'e7', via: 'd7' },
        ...boardTask(
          '骑士选目标',
          '轮到黑方。D5 的黑马可以吃到 E3 白车或 E7 白后，吃掉价值更大的一方。',
          [
            ['a1', 'white', 'king'],
            ['e3', 'white', 'rook'],
            ['e7', 'white', 'queen'],
            ['d5', 'black', 'knight'],
            ['h8', 'black', 'king'],
          ],
          'black',
          'd5–e7',
          '两个方向都是合法马步，但白后（9 分）比白车（5 分）贵得多，先吃白后赚得更多。',
        ),
      },
      {
        id: 'pawn-capture',
        intro: '兵是唯一“直着走、斜着吃”的棋子：正前方被任何棋子顶住就动弹不得，只能吃斜前方 1 格的敌子。',
        demo: { from: 'e4', to: 'd5' },
        ...boardTask(
          '兵直走斜吃',
          'E4 白兵正前方被 E5 黑兵挡住了。用白兵斜着吃掉另一枚黑兵。',
          [
            ['g1', 'white', 'king'],
            ['e4', 'white', 'pawn'],
            ['e5', 'black', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e4–d5',
          '兵不能吃正前方的子，也不能后退。d5 在斜前方一格，白兵可以吃掉它。',
        ),
      },
      {
        id: 'black-pawn-direction',
        intro: '兵永远只能朝对方底线方向前进：白兵从第 2 排往第 8 排走，黑兵则从第 7 排往第 1 排走。',
        demo: { from: 'd5', to: 'c4' },
        ...boardTask(
          '黑兵的前进方向',
          '换执黑方，棋盘已切换为黑方视角。用 D5 的黑兵吃掉斜前方的白兵。',
          [
            ['a1', 'white', 'king'],
            ['c4', 'white', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'black',
          'd5–c4',
          '黑兵总是朝第一横线推进，所以它的斜前方是 c4 和 e4。',
        ),
      },
    ],
  },
  {
    id: 'specials',
    name: '第四课',
    region: '秘法哨塔',
    emblem: 'queen',
    terrain: 'harbor',
    goal: '掌握三大特殊规则：王车易位、兵到底线升变与吃过路兵',
    trail: [
      [14, 62],
      [36, 72],
      [59, 36],
      [84, 48],
    ],
    stations: [
      {
        id: 'short-castle',
        intro: '王车易位是唯一一步能同时移动王和车的特殊走法。操作时只需移动国王两格朝向车，车会自动跳过来站在王身边。',
        demo: { from: 'e1', to: 'g1' },
        ...unmovedBoardTask(
          '短易位护王',
          '白王与 H1 车都从未移动，F1、G1 也已清空。移动白王走两格完成短易位。',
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
          '白王从 e1 走到 g1，h1 的车自动跳到 f1，白王安全地躲进了王翼兵阵后面。',
          ['e1', 'h1'],
        ),
      },
      {
        id: 'long-castle-safety',
        intro: '易位有三条铁规：王和车从未动过、中间无子、且王“起点、经过格、终点”都不能被攻击（车被攻击不影响）。',
        demo: { from: 'e1', to: 'c1' },
        ...unmovedBoardTask(
          '易位的安全检查',
          '白王与双车都未移动，但 C4 黑象封锁了 F1 格。移动白王选择合法的一侧易位。',
          [
            ['e1', 'white', 'king'],
            ['a1', 'white', 'rook'],
            ['h1', 'white', 'rook'],
            ['c4', 'black', 'bishop'],
            ['b8', 'black', 'king'],
          ],
          'white',
          'e1–c1',
          'c4 象攻击 f1，所以短易位非法。后翼 d1 和 c1 均安全，王到 c1、车跃到 d1 完成长易位！',
          ['e1', 'a1', 'h1'],
        ),
      },
      {
        id: 'pawn-promotion',
        intro: '任何一方的兵只要抵达对方底线，就必须立刻“升变”为同色的后、车、象或马（不能不变，也不能变王），通常直接升为后。',
        demo: { from: 'f7', to: 'f8' },
        ...boardTask(
          '小兵底线升变',
          '白方两枚兵都能到底线升后。推哪一枚升变能立刻将军黑王？',
          [
            ['g2', 'white', 'king'],
            ['a7', 'white', 'pawn'],
            ['f7', 'white', 'pawn'],
            ['h6', 'black', 'king'],
          ],
          'white',
          'f7–f8',
          'f7 兵升变为后落在 f8，立即沿 f8–g7–h6 斜线将军！a8 的新后够不到 h6。',
        ),
      },
      {
        id: 'en-passant',
        intro: '当敌兵首次走两格、刚好与你的兵并排站在一起时，你可以紧接着这一手斜走一步到敌兵身后的空格，把它“吃过路兵”。',
        demo: { from: 'e5', to: 'd6' },
        lastMove: {
          from: square('d7'),
          to: square('d5'),
          piece: { type: 'pawn', color: 'black', hasMoved: true },
        },
        ...boardTask(
          '吃过路兵',
          '黑兵刚从 D7 走两格来到 D5。请立即把握这一手的机会，用 E5 白兵吃过路兵。',
          [
            ['g1', 'white', 'king'],
            ['e5', 'white', 'pawn'],
            ['d5', 'black', 'pawn'],
            ['h8', 'black', 'king'],
          ],
          'white',
          'e5–d6',
          '白兵斜走到空的 d6，d5 的黑兵随之被拿掉。注意：如果这一手不吃，下一手就失去吃过路兵的权利。',
        ),
      },
    ],
  },
  {
    id: 'finale',
    name: '第五课',
    region: '初战城堡',
    emblem: 'bishop',
    terrain: 'king',
    goal: '学会应将解围、亲手走出将死、识别逼和，养成开局好习惯',
    trail: [
      [14, 70],
      [37, 40],
      [62, 65],
      [85, 28],
    ],
    stations: [
      {
        id: 'defend-check',
        intro: '国王被“将军”时，必须立刻解除将军，否则其他走法都非法。应将只有三种办法：吃掉攻击子、用子挡在中间（马除外）、安全移王。',
        demo: { from: 'e2', to: 'g2' },
        ...boardTask(
          '应将三法',
          '白车虽然能吃远处的黑后，但白王正在被 G2 黑车将军！先解除这次将军。',
          [
            ['g1', 'white', 'king'],
            ['e2', 'white', 'rook'],
            ['g2', 'black', 'rook'],
            ['e7', 'black', 'queen'],
            ['a8', 'black', 'king'],
          ],
          'white',
          'e2–g2',
          '被将军时不能置王的安全于不顾去贪吃 e7 的后。先沿第二横线吃掉 g2 的黑车，立刻解除了将军。',
        ),
      },
      {
        id: 'first-checkmate',
        intro: '“将死”等于将军 + 对手没有任何合法走法能解除将军（既吃不掉、挡不住，也无安全格可逃）。',
        demo: { from: 'e1', to: 'e8' },
        ...boardTask(
          '亲手走出将死',
          '黑王被自己的三个兵挡在底线。用白车走一步，直接将死黑王。',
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
          'e8 白车沿第八横线将军，三个黑兵正好把黑王向上的退路堵死，黑方没有棋子能挡车或吃车，形成“底线将杀”！',
        ),
      },
      {
        id: 'stalemate-trap',
        intro: '千万分清“将死”和“逼和”！两者都是轮到对方时没有任何合法着法，区别就在国王当时有没有被将军。',
        ...choice(
          '小心逼和陷阱',
          '你多了一个后，优势很大。但轮到对手走时，对方没有任何合法着法，且国王并没有被将军，结果是什么？',
          ['你立即获胜', '逼和，双方算平局', '跳过对方回合让你连走两步'],
          1,
          '这就是“逼和”！优势极大时落子前先看两眼：如果没将军，一定要给对方留至少一个合法可走的格子。',
        ),
      },
      {
        id: 'opening-habit',
        intro: '第一盘实战开局牢记三句话：兵占中心、先出马和象（轻子）、尽早王车易位护王。',
        demo: { from: 'g1', to: 'f3', via: 'g3' },
        ...boardTask(
          '第一盘棋的开局好习惯',
          '白方已经用 e4 占住中心。按“先出轻子”原则，跳出王翼的白马同时攻击 E5 黑兵。',
          [
            ['e1', 'white', 'king'],
            ['d1', 'white', 'queen'],
            ['f1', 'white', 'bishop'],
            ['g1', 'white', 'knight'],
            ['d2', 'white', 'pawn'],
            ['e4', 'white', 'pawn'],
            ['f2', 'white', 'pawn'],
            ['g2', 'white', 'pawn'],
            ['h2', 'white', 'pawn'],
            ['e8', 'black', 'king'],
            ['b8', 'black', 'knight'],
            ['f8', 'black', 'bishop'],
            ['d7', 'black', 'pawn'],
            ['e5', 'black', 'pawn'],
          ],
          'white',
          'g1–f3',
          '马跳 f3 既支援中心又攻击 e5 黑兵，同时帮白方清空了 f1–g1 的格子，下一步出象后就能顺利短易位！现在你已经准备好挑战「十级 · 新芽草原」啦。',
        ),
      },
    ],
  },
];

export const beginnerGuides: BeginnerGuidePage[] = [
  {
    unitId: 'board',
    title: '棋盘坐标与摆棋口诀',
    badge: '第 1 课 · 棋盘广场',
    summary: '右下角放浅色格（h1），白后站浅色格 d1，黑后站深色格 d8。',
    detail: '竖线从左到右标为 a–h，横线从白方底线往上标为 1–8。子力参考价值：后 9 分、车 5 分、象/马 3 分、兵 1 分。白方先走，目标是把对方国王将死。',
  },
  {
    unitId: 'lines',
    title: '长程伙伴：车、象与后',
    badge: '第 2 课 · 纵横林屋',
    summary: '车走横竖直线，象走同色斜线，后兼具车与象的全部走法。',
    detail: '车、象、后都可以一次走任意格数，但都不能跃过路径上的己方或敌方棋子；吃子时只能停在第一个遇到的敌方棋子所在格。',
  },
  {
    unitId: 'lines',
    title: '核心领袖：国王走法',
    badge: '第 2 课 · 纵横林屋',
    summary: '王每次向周围八个方向走 1 格，绝不能走进受攻击的格子。',
    detail: '因为国王不能自投罗网，两位国王之间永远至少隔开一格；王也不能吃掉被对方其它棋子保护的敌子。',
  },
  {
    unitId: 'leapers',
    title: '跳跃精灵：骑士（马）',
    badge: '第 3 课 · 跃马木桥',
    summary: '走“日”字（两直一横），棋盘上唯一可以越过其他棋子的子力。',
    detail: '马每次移动都会从浅色格跳到深色格，或从深色格跳到浅色格。计算马步时可以先数两格直线，再向侧面数一格。',
  },
  {
    unitId: 'leapers',
    title: '向前推进：小兵规则',
    badge: '第 3 课 · 跃马木桥',
    summary: '兵直着走、斜前方吃，且永远不能后退；首次可走 1 或 2 格。',
    detail: '正前方若有任意棋子就会挡住兵的前进。白兵从第 2 排向第 8 排前进，黑兵从第 7 排向第 1 排前进。',
  },
  {
    unitId: 'specials',
    title: '特殊走法：王车易位',
    badge: '第 4 课 · 秘法哨塔',
    summary: '操作时移动王两格，车跳过王站到另一侧，一步完成护王与出车。',
    detail: '合法条件：① 参与的王和车整局从未动过；② 王与车之间全空；③ 王当前未被将军，且途经格与终点格都不被敌子攻击。',
  },
  {
    unitId: 'specials',
    title: '特殊走法：升变与吃过路兵',
    badge: '第 4 课 · 秘法哨塔',
    summary: '兵到底线必须升变；敌兵刚走两格并排时可紧接着斜吃过路兵。',
    detail: '底线升变可换成同色的后、车、象或马（即使场上已有后也能再升后）。吃过路兵只能在对方兵双步推到你身旁的下一手立即使用，错过即失效。',
  },
  {
    unitId: 'finale',
    title: '胜负判决与开局三原则',
    badge: '第 5 课 · 初战城堡',
    summary: '被将军必须立即应将（吃子/垫子/移王）；无棋可走且未将军为逼和。',
    detail: '应将时马的攻击无法用垫子挡住。优势巨大时注意留给对手至少一个合法落点以防逼和。实战开局牢记：占中心、先出马象、早做易位。',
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
