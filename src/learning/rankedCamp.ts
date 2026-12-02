import { boardTask, choice, type Task } from './curriculum';
import type { SaveStorage } from '../account/contracts';

// Original practice positions. The rank names describe the game's courses.
export interface CampCourse {
  id: string;
  rank: string;
  skill: string;
  art: string;
  piece: string;
  drills: Record<string, Task>;
}
export const campCourses: CampCourse[] = [
  {
    id: 'basics',
    rank: '新手',
    skill: '棋子走法与吃子',
    art: 'quest-map.jpg',
    piece: 'pawn',
    drills: {
      'rook-road': boardTask(
        '车走直线',
        '白车在 A2。沿同一列到 A5，吃掉那里的黑兵。',
        [
          ['g1', 'white', 'king'],
          ['a2', 'white', 'rook'],
          ['a5', 'black', 'pawn'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'a2–a5',
        '车沿横线或竖线走，中间有棋子就不能穿过去。',
      ),
      'knight-hop': boardTask(
        '马跳日字',
        '白马在 B1。跳过自己的兵，吃掉 C3 的黑兵。',
        [
          ['g1', 'white', 'king'],
          ['b1', 'white', 'knight'],
          ['b2', 'white', 'pawn'],
          ['c3', 'black', 'pawn'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'b1–c3',
        '马先数两格，再向侧面数一格，能越过中间的棋子。',
      ),
      'pawn-diagonal': boardTask(
        '兵斜着吃',
        '白兵在 E4，黑兵在 D5。用兵吃兵。',
        [
          ['a1', 'white', 'king'],
          ['e4', 'white', 'pawn'],
          ['d5', 'black', 'pawn'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'e4–d5',
        '兵向前走，向斜前方吃子。',
      ),
      'safe-square': choice(
        '国王的安全格',
        '国王想走到相邻的格子，先检查什么？',
        ['这格是否被敌子攻击', '这格是什么颜色', '这格离角落多近'],
        0,
        '国王不能主动走进将军。',
      ),
    },
  },
  {
    id: 'tactics',
    rank: '初级',
    skill: '保护、双击与应将',
    art: 'quest-forest.jpg',
    piece: 'knight',
    drills: {
      'save-the-king': boardTask(
        '挡住将军',
        '黑车沿 A 线将军。把白象移到 A3 挡住它。',
        [
          ['a1', 'white', 'king'],
          ['c1', 'white', 'bishop'],
          ['a8', 'black', 'rook'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'c1–a3',
        '垫子把长程棋子和国王隔开。',
      ),
      'royal-fork': boardTask(
        '一马双击',
        '白马从 E5 跳到能同时攻击黑王和黑车的格子。',
        [
          ['a1', 'white', 'king'],
          ['e5', 'white', 'knight'],
          ['h8', 'black', 'king'],
          ['d8', 'black', 'rook'],
        ],
        'white',
        'e5–f7',
        'F7 马同时攻击 H8 和 D8，黑方必须先应将。',
      ),
      'defended-piece': choice(
        '吃子前数一数',
        '你的后能吃一辆车，但对方的兵马上能吃回后。这次交换如何？',
        ['赢了一辆车', '通常亏子', '双方一定和棋'],
        1,
        '要把对手的回吃也算进去。',
      ),
      'escape-knight': choice(
        '马将军怎么办',
        '黑马将军，以下哪种办法能用？',
        ['在马的路上垫一个兵', '安全地移王', '推无关的边兵'],
        1,
        '马可以跳过棋子，应寻找安全逃格或吃掉将军的马。',
      ),
    },
  },
  {
    id: 'lines',
    rank: '中级',
    skill: '牵制、串击与清线',
    art: 'quest-bridge.jpg',
    piece: 'bishop',
    drills: {
      'file-pin': boardTask(
        '沿线牵制',
        '黑马在 E6，黑王在 E8。白车移到哪条线能牵制马？',
        [
          ['h2', 'white', 'king'],
          ['a1', 'white', 'rook'],
          ['e6', 'black', 'knight'],
          ['e8', 'black', 'king'],
        ],
        'white',
        'a1–e1',
        'E1 车穿过 E6 马瞄准 E8 王。马离线会让王被将军。',
      ),
      'skewer-line': boardTask(
        '穿过国王看车',
        '黑王在 D6，黑车在 F8。把 B2 白象走到 A3，将军并瞄准后面的车。',
        [
          ['h1', 'white', 'king'],
          ['b2', 'white', 'bishop'],
          ['d6', 'black', 'king'],
          ['f8', 'black', 'rook'],
        ],
        'white',
        'b2–a3',
        'A3 到 F8 是一条斜线。黑王一旦离线，后面的车就暴露了。',
      ),
      'remove-guard': choice(
        '引开守卫',
        '直接进攻失败，因为对手有守子。先算哪种准备着？',
        ['走开自己的攻击子', '强迫守子离开防守格', '重复上一手'],
        1,
        '先引离或消除防守，再检查目标是否真的能吃。',
      ),
      countercheck: choice(
        '防守方的反击',
        '你算到一步牵制后准备吃子。最该再看一遍什么？',
        ['棋盘朝向', '自己棋子的颜色', '对手是否能将军抢先手'],
        2,
        '战术能否兑现，取决于对手最强的应对。',
      ),
    },
  },
  {
    id: 'endings',
    rank: '高级',
    skill: '通路兵与王兵残局',
    art: 'quest-valley.jpg',
    piece: 'rook',
    drills: {
      'support-passer': boardTask(
        '王来护送兵',
        '白王在 D5。移到 E6，保护 F7 这个兵即将经过的格子。',
        [
          ['d5', 'white', 'king'],
          ['f6', 'white', 'pawn'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'd5–e6',
        '先用王保护兵的前进路线，再决定是否推进。',
      ),
      'rook-behind': boardTask(
        '车站兵后',
        '白方有 A6 通路兵，把 D1 的车调到它后面。',
        [
          ['g2', 'white', 'king'],
          ['d1', 'white', 'rook'],
          ['a6', 'white', 'pawn'],
          ['h8', 'black', 'king'],
        ],
        'white',
        'd1–a1',
        '兵向前推进时，后方的车仍沿 A 线保护它。',
      ),
      opposition: choice(
        '隔一格对王',
        '两王在同一列，中间隔一格。轮到对方走，且它只能移王，你可争取什么？',
        ['迫使它让出路线', '立即将死', '让自己的兵后退'],
        0,
        '用对王争取关键格；有兵可走时还要算等待着。',
      ),
      race: choice(
        '计算升变赛跑',
        '双方的通路兵都快升变了，除了数步数还应检查什么？',
        ['兵从哪条边出发', '升变时是否带将军', '棋盘上的格子总数'],
        1,
        '带将升变可能迫使对方先应将，改变先后手。',
      ),
    },
  },
  {
    id: 'analysis',
    rank: '大师研习',
    skill: '候选着、反驳与计划',
    art: 'quest-observatory.jpg',
    piece: 'queen',
    drills: {
      'check-first': boardTask(
        '强制着候选',
        '黑王在 G8，前方三个黑兵封住退路。先用 A1 的白车在第八横线将军。',
        [
          ['h1', 'white', 'king'],
          ['a1', 'white', 'rook'],
          ['g8', 'black', 'king'],
          ['f7', 'black', 'pawn'],
          ['g7', 'black', 'pawn'],
          ['h7', 'black', 'pawn'],
          ['b6', 'black', 'bishop'],
        ],
        'white',
        'a1–a8',
        '不要只数逃格：黑象还可以从 B6 走到 D8 挡将。',
      ),
      'find-refutation': boardTask(
        '替对手找反驳',
        '换执黑方：白车已到 A8。三枚黑兵堵住王，怎样用 B6 象救王？',
        [
          ['h1', 'white', 'king'],
          ['a8', 'white', 'rook'],
          ['g8', 'black', 'king'],
          ['f7', 'black', 'pawn'],
          ['g7', 'black', 'pawn'],
          ['h7', 'black', 'pawn'],
          ['b6', 'black', 'bishop'],
        ],
        'black',
        'b6–d8',
        '找到这一步垫子，就推翻了“白车一步将死”的判断。',
      ),
      'choose-plan': choice(
        '比较两个计划',
        '一条变化赢兵却要丢后，另一条改善最差的子且保住材料。先怎么判断？',
        ['只看第一手能吃什么', '比较最佳防守后的局面', '只选最长的变化'],
        1,
        '计算到局面稳定，再比较材料、王的安全和棋子活跃度。',
      ),
      review: choice(
        '复盘关键转折',
        '对局里漏算了对手的挡将，怎样复盘最有帮助？',
        ['只记最后输赢', '把同一招重复十遍', '摆回局面，为双方各找候选着'],
        2,
        '主动寻找能推翻自己计划的防守，然后比较替代走法。',
      ),
    },
  },
];
export interface CampBook {
  cleared: string[];
  mistakes: string[];
}
const key = 'chess.ranked-camp.v1';
export function readCamp(storage: SaveStorage): CampBook {
  const valid = new Set(campCourses.flatMap((c) => Object.keys(c.drills).map((id) => c.id + '/' + id)));
  try {
    const book = JSON.parse(storage.getItem(key) ?? '{}');
    const ids = (xs: unknown) =>
      Array.isArray(xs)
        ? [...new Set(xs.filter((x): x is string => typeof x === 'string' && valid.has(x)))]
        : [];
    return { cleared: ids(book.cleared), mistakes: ids(book.mistakes) };
  } catch {
    return { cleared: [], mistakes: [] };
  }
}
export function recordDrill(storage: SaveStorage, id: string, correct: boolean) {
  const book = readCamp(storage);
  if (correct) {
    if (!book.cleared.includes(id)) book.cleared.push(id);
    book.mistakes = book.mistakes.filter((k) => k !== id);
  } else if (!book.mistakes.includes(id)) book.mistakes.push(id);
  storage.setItem(key, JSON.stringify(book));
}
