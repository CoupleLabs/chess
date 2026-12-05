import { boardTask, choice, coordinates } from './courseTasks';
import { conversion, development, matingNets, pawnBreaks, pieceActivity, rookEndings } from './gradedCourses';
import { puzzles } from './matePuzzles';
import { originalCamp } from './originalCamp';
import { twoMovePuzzles } from './twoMovePuzzles';
import { campChallenges } from './campChallenges';
import { line, practice, type CampDrill } from './campDrills';
import type { SaveStorage } from '../account/contracts';

export interface CampLevel {
  grade: string;
  title: string;
  goal: string;
  practiceCount: number;
  stations: [string, CampDrill][];
}

function level(
  grade: string, title: string, goal: string, drills: Record<string, CampDrill>, checkpoint: CampDrill,
): CampLevel {
  const extra = campChallenges[grade];
  const exercises = Object.entries({ ...drills, ...extra.drills });
  return {
    grade, title, goal, practiceCount: exercises.length,
    stations: [...exercises, ['checkpoint-' + grade, checkpoint], ...Object.entries(extra.checkpoints)],
  };
}

const { basics, tactics, lines, endings, analysis } = originalCamp;

const castle = boardTask(
  '亲手走一次短易位', '白王与 H1 车都从未移动。白方走，移动王完成短易位。',
  [['e1', 'white', 'king'], ['h1', 'white', 'rook'], ['a8', 'black', 'king']],
  'white', 'e1–g1', '白王从 E1 到 G1，车从 H1 到 F1。一次易位算一手。',
);
for (const piece of castle.board[7]) {
  if (piece) piece.hasMoved = false;
}
const fork = boardTask(
  '双击后兑现', '白方走。用马同时将军并攻击 A8 的黑车。',
  [['b1', 'white', 'king'], ['d5', 'white', 'knight'], ['e8', 'black', 'king'], ['a8', 'black', 'rook']],
  'white', 'd5–c7', '马到 C7 叉王车。黑王退到 D7 后，白马可以吃掉 A8 的车。',
);
const breakthrough = boardTask(
  '走出三兵突破', '白方走。白方两翼的兵都被挡住。先推进中间的兵，迫使黑方改变兵形。',
  [['h1', 'white', 'king'], ['a5', 'white', 'pawn'], ['b5', 'white', 'pawn'], ['c5', 'white', 'pawn'],
   ['h7', 'black', 'king'], ['a7', 'black', 'pawn'], ['b7', 'black', 'pawn'], ['c7', 'black', 'pawn']],
  'white', 'b5–b6', '黑方 A 兵吃到 B6 后，白方走 C6。若 B7 兵再吃 C6，A 兵便能一路前进。',
);
const smother = twoMovePuzzles[2];
export const campCourses = [
  {
    id: 'basics', rank: '新手', skill: '走子、吃子与特殊规则', art: 'quest-map.jpg',
    levels: [
      level('十二级', '棋子的走法', '先辨认走法与攻击方向，再检查落点。',
        {
          'rook-road': basics['rook-road'],
          'knight-hop': basics['knight-hop'],
          'pawn-diagonal': basics['pawn-diagonal'],
          'bishop-diagonal': boardTask('象走斜线', '白象在 C1。沿斜线吃掉黑兵。',
            [['a1', 'white', 'king'], ['c1', 'white', 'bishop'], ['f4', 'black', 'pawn'], ['h8', 'black', 'king']],
            'white', 'c1–f4', 'C1、D2、E3、F4 在同一条斜线上。'),
        },
        boardTask('黑兵也会斜吃', '换执黑方。用 D5 的黑兵吃掉白兵。',
          [['a1', 'white', 'king'], ['c4', 'white', 'pawn'], ['d5', 'black', 'pawn'], ['h8', 'black', 'king']],
          'black', 'd5–c4', '黑兵朝第一横线前进，所以能向 C4 斜吃。'),
      ),
      level('十一级', '国王与特殊走法', '记住易位的安全条件，以及吃过路兵的时机。',
        {
          'safe-square': basics['safe-square'],
          'passing-pawn': choice('吃过路兵的时机', '白兵在 E5，黑兵刚从 D7 双步走到 D5。白方何时能走 E5×D6 吃过路兵？',
            ['下一手以后随时可吃', '现在这一手', '等黑兵推进到 D4'], 1, '白兵到 D6，移除 D5 的黑兵。错过这一手，吃过路兵的权利就消失。'),
          promotion: choice('兵到了底线', '白兵到第八横线时，必须立即换成哪一类棋子？',
            ['王或后', '任意一枚已经被吃掉的子', '同色的后、车、象或马'], 2, '兵必须升变。即使原来的后还在棋盘上，也可以再升一个后。'),
          'castle-path': development.exam['castle-path'],
        }, castle),
    ],
  },
  {
    id: 'tactics', rank: '初级', skill: '应将、开局与基础杀法', art: 'quest-forest.jpg',
    levels: [
      level('十级', '应将与安全吃子', '被将军时先看能否吃掉攻击子、挡住线路或安全移王。',
        {
          'save-the-king': tactics['save-the-king'],
          'escape-knight': tactics['escape-knight'],
          'defended-piece': tactics['defended-piece'],
          'capture-checker': boardTask('吃掉将军子', '白王正在被将军。用白车吃掉攻击子。',
            [['g1', 'white', 'king'], ['a2', 'white', 'rook'], ['g2', 'black', 'rook'], ['h8', 'black', 'king']],
            'white', 'a2–g2', '吃掉 G2 的黑车，白王就解除了将军。'),
        },
        boardTask('找到安全逃格', '白王被黑车将军。找一个黑车和黑象都攻击不到的逃格。',
          [['h1', 'white', 'king'], ['h8', 'black', 'rook'], ['f1', 'black', 'bishop'], ['a8', 'black', 'king']],
          'white', 'h1–g1', '黑车控制 H 线，黑象控制 G2。白王可以逃到 G1。'),
      ),
      level('九级', '开局三件事', '争中心、发展轻子，再把王安顿好。优先寻找一步能完成两件事的走法。',
        {
          'develop-knight': practice(development, 'develop-knight'),
          'open-bishop': development.exam['blocked-bishop'],
          'center-squares': development.exam['center-squares'],
          'castle-prep': practice(development, 'castle-prep'),
        }, practice(development, 'center-defense')),
      level('八级', '双击与一步杀', '将军后还要检查对手能否移王、挡将或吃掉攻击子。',
        {
          'royal-fork': tactics['royal-fork'],
          'fork-follow-up': line(fork, 'e8–d7', '黑王已退到 D7。现在兑现双击。',
            'c7–a8'),
          'rook-ladder': practice(matingNets, 'rook-ladder'),
          'stalemate-check': choice('将死还是逼和', '轮到黑方，黑王没被将军，黑方也没有任何合法着法。结果是什么？',
            ['白方获胜', '逼和', '换白方继续走'], 1, '将死和逼和都没有合法着法。将死时王正被将军。'),
        },
        { kind: 'board', topic: '黑方一步将死', board: puzzles[2].board, side: 'black',
          prompt: '白王退路被自己的棋子堵住。黑方走，找一步将死。',
          accepts: (_, result) => result.isCheckmate, why: puzzles[2].explanation }),
    ],
  },
  {
    id: 'lines', rank: '中级', skill: '线路战术与子力布局', art: 'quest-bridge.jpg',
    levels: [
      level('七级', '牵制、串击与闪击', '先看同一条线上的目标顺序，再判断挪开挡路棋子会发生什么。',
        {
          'file-pin': lines['file-pin'],
          'skewer-line': lines['skewer-line'],
          discovery: boardTask('移马打开攻击线', '白方走。把挡在 D4 的马移开，同时将军，让 B2 白象攻击 H8 的黑车。',
            [['a1', 'white', 'king'], ['b2', 'white', 'bishop'], ['d4', 'white', 'knight'], ['h8', 'black', 'rook'],
             ['h6', 'black', 'king']],
            'white', 'd4–f5', 'F5 马攻击 H6 的黑王，D4 腾空后，白象沿斜线攻击 H8 的车。'),
          'relative-pin': choice('王和后在后面有何区别', '黑象牵制白马，白马身后是白后。移马后白王仍安全，移马合法吗？',
            ['合法，但要计算丢后的代价', '非法，所有牵制都不能解', '合法，对方也不能吃后'], 0, '被牵制在后前面仍可移马。若移马后己王被将军，则这步非法。'),
        },
        boardTask('用象牵制黑马', '白方走。用象把 C6 的黑马牵制在黑王前方。',
          [['g1', 'white', 'king'], ['e2', 'white', 'bishop'], ['c6', 'black', 'knight'], ['e8', 'black', 'king']],
          'white', 'e2–b5', 'B5、C6、D7、E8 连成一线，黑马跳开就会暴露黑王。'),
      ),
      level('六级', '准备着与组合杀', '直接进攻前，先找守卫、清线手段和对方的强制反击。',
        {
          'remove-guard': lines['remove-guard'],
          countercheck: lines.countercheck,
          overload: choice('一个子守两处', '黑车同时防白后闯入和底线被杀。若能用将军迫使它离开底线，接下来先检查什么？',
            ['白后能否回到原位', '底线杀是否真的成立', '黑车换了什么颜色的格'], 1, '守子被引开以后，再检查是否还有其它棋子或逃格能救王。'),
          'back-rank-defense': matingNets.exam['back-rank'],
        },
        line(
          { kind: 'board', topic: '弃后闷杀', board: smother.board, side: 'white',
            prompt: '黑车守着 F7。白方两步杀，先找能引走黑车的将军。',
            accepts: (move) => coordinates(move) === 'd5–g8',
            why: smother.explanation },
          'f8–g8', '黑车吃后堵住 G8。找最后一步将死。', 'mate',
        ),
      ),
      level('五级', '前哨、开放线与弱点', '给马找稳定据点，给车找可侵入的线路，让受困的棋子参与战斗。',
        {
          outpost: practice(pieceActivity, 'protected-outpost'),
          'open-file': practice(pieceActivity, 'open-file'),
          'improve-bishop': practice(pieceActivity, 'improve-bishop'),
          'second-weakness': pieceActivity.exam['two-targets'],
        }, pieceActivity.exam['file-entry']),
    ],
  },
  {
    id: 'endings', rank: '高级', skill: '王兵、兵形与车残局', art: 'quest-valley.jpg',
    levels: [
      level('四级', '王兵与关键格', '先数兵到升变格的步数，再用对王和关键格判断王能否护送或拦截。',
        {
          'support-passer': endings['support-passer'],
          opposition: endings.opposition,
          'square-rule': boardTask('进入兵的方格', '黑兵正从 A5 向 A1 前进。白方走，让王沿第三横线进入兵的方格。',
            [['f3', 'white', 'king'], ['a5', 'black', 'pawn'], ['h8', 'black', 'king']],
            'white', 'f3–e3', '方格的四角是 A5、E5、E1、A1。白王走到 E3 就赶得上。'),
          'key-square': choice('内线兵的关键格', '白兵在 E4。这是单兵对单王残局。白王如果能安全占住哪一排的关键格，就能在正确走法下保送升变？',
            ['D4、E4、F4', 'D5、E5、F5', 'D6、E6、F6'], 2, '内线兵在第四横线时，正前方两排距离的三个格是关键格。王先进入，便能引导兵继续推进。'),
        },
        boardTask('黑王抢对王', '黑方走。让黑王与 E4 的白王在同一纵线上，隔一格取得对王。',
          [['f6', 'black', 'king'], ['a7', 'black', 'pawn'], ['e4', 'white', 'king'], ['h2', 'white', 'pawn']],
          'black', 'f6–e6', '黑王走到 E6，两王中间隔一个 E5，轮到白方行动。还要留意白方有无等着。'),
      ),
      level('三级', '兵链突破与升变竞速', '先算接受弃兵和拒吃，再数双方升变速度，并检查升变是否带将。',
        {
          'chain-base': practice(pawnBreaks, 'chain-base'),
          'outside-passer': pawnBreaks.exam.outside,
          race: endings.race,
          breakthrough: line(breakthrough, 'a7–b6', '黑方选择用 A 兵回吃。白方推进哪枚兵才能打破封锁？',
            'c5–c6'),
        },
        boardTask('升变抢到先手', '双方都差一步升变。白方走，找出带将升变的一步。',
          [['g2', 'white', 'king'], ['e7', 'white', 'pawn'], ['a2', 'black', 'pawn'], ['h8', 'black', 'king']],
          'white', 'e7–e8', 'E8 升后沿底线将军。黑方必须先解除将军，不能立即推进 A 兵。'),
      ),
      level('二级', '车残局攻防', '进攻方用车切王、护兵或筑桥。防守方留出足够的将军距离。',
        {
          'rook-behind': endings['rook-behind'],
          'sixth-rank': practice(rookEndings, 'sixth-rank'),
          'build-bridge': practice(rookEndings, 'build-bridge'),
          'side-distance': rookEndings.exam['side-distance'],
        }, rookEndings.exam['rear-check']),
    ],
  },
  {
    id: 'analysis', rank: '大师研习', skill: '候选着、反驳与复盘', art: 'quest-observatory.jpg',
    levels: [
      level('一级', '计算与复盘', '比较强制着和安静着，算清连续将军、兑换和升变。终试包含三步将死与残局。',
        analysis,
        line(practice(conversion, 'deflect-rook'), 'g8–f8', '黑王已经吃后。兑现交换次序带来的好处。',
          'b1–b5')),
    ],
  },
];

export function drillCleared(book: CampBook, courseId: string, drillId: string) {
  return book.cleared.includes(courseId + '/' + drillId);
}
const valid = new Set(campCourses.flatMap((course) =>
  course.levels.flatMap((level) => level.stations.map(([id]) => course.id + '/' + id)),
));

export interface CampBook {
  cleared: string[];
  mistakes: string[];
  current?: string;
}
const key = 'chess.ranked-camp.v1';
export function readCamp(storage: SaveStorage): CampBook {
  try {
    const book = JSON.parse(storage.getItem(key) ?? '{}');
    const ids = (xs: unknown) =>
      Array.isArray(xs)
        ? [...new Set(xs.filter((x): x is string => typeof x === 'string' && valid.has(x)))]
        : [];
    return { cleared: ids(book.cleared), mistakes: ids(book.mistakes),
      ...(campCourses.some((course) => course.levels.some((level) => level.grade === book.current))
        ? { current: book.current } : {}) };
  } catch {
    return { cleared: [], mistakes: [] };
  }
}
export function enterCampLevel(storage: SaveStorage, grade: string) {
  const book = readCamp(storage);
  if (book.current !== grade) storage.setItem(key, JSON.stringify({ ...book, current: grade }));
}
export function recordDrill(storage: SaveStorage, id: string, correct: boolean) {
  const book = readCamp(storage);
  if (correct) {
    if (!book.cleared.includes(id)) book.cleared.push(id);
    book.mistakes = book.mistakes.filter((k) => k !== id);
  } else if (!book.mistakes.includes(id)) book.mistakes.push(id);
  storage.setItem(key, JSON.stringify(book));
}
