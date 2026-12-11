import { boardTask, choice } from './courseTasks';
import { campMate, line, practice, type CampBoard, type CampDrill } from './campDrills';
import { stages } from './curriculum';
import { conversion, development, matingNets, pawnBreaks, pieceActivity, rookEndings } from './gradedCourses';
import { square } from './openings';

function region(id: string) {
  const stage = stages.find((stage) => stage.id === id);
  if (!stage) throw new Error('Unknown region ' + id);
  return stage;
}
const meadow = region('meadow'), forest = region('forest'), canyon = region('canyon'),
  valley = region('valley'), castle = region('castle');

const passant: CampBoard = {
  ...boardTask('抢在窗口关闭前', '黑方刚走 D7–D5。白方走，利用这一步消灭 D5 的黑兵。',
    [['g1', 'white', 'king'], ['e5', 'white', 'pawn'], ['d5', 'black', 'pawn'], ['h8', 'black', 'king']],
    'white', 'e5–d6', '白兵落在空的 D6，黑兵从 D5 移除。只有紧接双步推进的一手可以这样吃。'),
  lastMove: { from: square('d7'), to: square('d5'), piece: { type: 'pawn', color: 'black', hasMoved: true } },
};

const longCastle = boardTask(
  '选安全的一侧易位', '白王与双车均未动。黑象封住一侧，白方走，选择合法的易位方向。',
  [['e1', 'white', 'king'], ['a1', 'white', 'rook'], ['h1', 'white', 'rook'], ['c4', 'black', 'bishop'], ['b8', 'black', 'king']],
  'white', 'e1–c1', 'C4 象攻击 F1，短易位非法。D1 和 C1 均安全，长易位后王在 C1、车在 D1。',
);
for (const piece of longCastle.board[7]) {
  if (piece) piece.hasMoved = false;
}
const catchPawn = boardTask('沿斜线追兵', '黑兵一路畅通。白方走，让王沿第三横线朝兵靠近。',
  [['f3', 'white', 'king'], ['b5', 'black', 'pawn'], ['h8', 'black', 'king']],
  'white', 'f3–e3', '白王到 E3。黑兵走 B4 后，白王到 D3；若黑兵再到 B3，白王到 C2 便能接住它。');

export const campChallenges: Record<string, { drills: Record<string, CampDrill>; checkpoints: Record<string, CampDrill> }> = {
  十二级: {
    drills: {
      'queen-cross': boardTask('后的两种走法', '白后可以走直线或斜线。这次只用斜线吃子。',
        [['a1', 'white', 'king'], ['d2', 'white', 'queen'], ['d5', 'black', 'pawn'], ['g5', 'black', 'bishop'], ['a8', 'black', 'king']],
        'white', 'd2–g5', 'D2 到 G5 是斜线。D5 的兵也在射程内，但要沿直线才能吃到。'),
      'rook-obstacle': boardTask('车前有路障', '白方走。A 线被己兵挡住，用 A2 的车找到另一方向的吃子。',
        [['g1', 'white', 'king'], ['a2', 'white', 'rook'], ['a4', 'white', 'pawn'], ['a6', 'black', 'knight'],
         ['f2', 'black', 'bishop'], ['h8', 'black', 'king']],
        'white', 'a2–f2', '车无法越过 A4。第二横线畅通，可以横着吃象。'),
      'black-bishop': practice(meadow, 'bishop-capture'),
      'king-capture': boardTask('王也能安全吃子', '白王和两枚黑兵相邻。吃掉没人保护的那枚兵。',
        [['e2', 'white', 'king'], ['d3', 'black', 'pawn'], ['f2', 'black', 'pawn'], ['c4', 'black', 'king']],
        'white', 'e2–f2', '黑王保护 D3；F2 的兵无人保护。'),
    },
    checkpoints: {
      'knight-two-targets': boardTask('选对吃子目标', '黑方走。黑马有两个吃子目标，只按子力价值选获利更多的一手。',
        [['a1', 'white', 'king'], ['e3', 'white', 'rook'], ['e7', 'white', 'queen'], ['d5', 'black', 'knight'], ['h8', 'black', 'king']],
        'black', 'd5–e7', '两个落点都是合法马步。后通常比车更值钱。'),
    },
  },
  十一级: {
    drills: {
      passant,
      'check-by-promotion': boardTask('升变要看王的位置', '白方两枚兵都可以升后。哪一枚升后会立刻将军？',
        [['g2', 'white', 'king'], ['a7', 'white', 'pawn'], ['f7', 'white', 'pawn'], ['h6', 'black', 'king']],
        'white', 'f7–f8', 'F8 的后沿 G7、H6 将军，A8 的后攻击不到 H6。'),
      'rights-after-return': choice('车回原位还能易位吗', '白王没动，H1 的车曾走到 H2 又回到 H1，途中安全且空着。白方还能短易位吗？',
        ['可以，车回到了原位', '不可以，那辆车已经移动过', '只要黑王已经易位就可以'], 1, '易位权取决于整盘的走子历史。车返回原位也不会恢复易位权。'),
      'king-distance': practice(meadow, 'king-distance'),
    },
    checkpoints: { 'long-castle': longCastle },
  },
  十级: {
    drills: {
      'diagonal-block': practice(meadow, 'block-check'),
      'check-or-capture': boardTask('先处理王的危险', '白车能吃远处的黑后，但白王已经被将军。哪一步能用白车消除将军？',
        [['g1', 'white', 'king'], ['e2', 'white', 'rook'], ['g2', 'black', 'rook'], ['e7', 'black', 'queen'], ['a8', 'black', 'king']],
        'white', 'e2–g2', '吃 E7 的后会把王留在将军里。必须先沿第二横线吃掉 G2 的车。'),
      'trade-material': meadow.exam.material,
      'double-check-rule': meadow.exam['double-check'],
    },
    checkpoints: {
      'double-check-exit': boardTask('两条攻击线同时打开', '白方走。王同时受到车和象攻击，找出安全的应将着。',
        [['g1', 'white', 'king'], ['a2', 'white', 'rook'], ['g8', 'black', 'rook'], ['c5', 'black', 'bishop'],
         ['f1', 'black', 'knight'], ['h3', 'black', 'bishop'], ['b8', 'black', 'king']],
        'white', 'g1–h1', 'G 线受黑车控制，F2 被 C5 象控制，H2 和 F1 也受保护。H1 安全。'),
    },
  },
  九级: {
    drills: {
      'center-side': development.exam['center-challenge'],
      'tempo-development': practice(development, 'gain-tempo'),
      'king-in-center': development.exam['open-center'],
      'win-tempo': development.exam.tempo,
    },
    checkpoints: {
      'open-and-attack': { ...development.exam['free-bishop'], prompt: '黑方走。找一手兵棋，既攻击白方的中心兵，又给没出动的象打开斜线。' },
    },
  },
  八级: {
    drills: {
      'queen-fork': practice(forest, 'royal-fork'),
      'pawn-fork': practice(forest, 'black-pawn-fork'),
      'fork-defense': forest.exam['safe-fork'],
      'black-queen-mate': matingNets.exam['protected-queen'],
    },
    checkpoints: { 'fork-in-match': forest.exam['rook-fork'] },
  },
  七级: {
    drills: {
      'black-pin': practice(canyon, 'pin-knight'),
      'break-the-line': practice(canyon, 'leave-pin'),
      'skewer-bishop': canyon.exam['bishop-skewer'],
      'uncover-queen': practice(canyon, 'discovered-attack'),
    },
    checkpoints: { 'queen-behind-king': conversion.exam.skewer },
  },
  六级: {
    drills: {
      'guard-removal': canyon.exam.deflect,
      'protected-contact': practice(matingNets, 'contact-check'),
      'sacrifice-on-edge': campMate('00LNB', '破开王前兵墙', '弃车引开 B 兵，另一辆车沿第七横线收网。'),
      'opened-diagonal': campMate('00Vdx', '清出长斜线', '黑车先到 G2。白王躲到 H1 后，黑车让开 G2，F3 象完成闪将将死。'),
    },
    checkpoints: {
      'quiet-preparation': campMate('00k2Z', '独立计算', '象到 C3 限制白王，黑车从底线完成将杀。'),
    },
  },
  五级: {
    drills: {
      'black-entry': practice(pieceActivity, 'invade-rank'),
      'half-open-file': pieceActivity.exam['half-file'],
      'bishop-center': pieceActivity.exam['bishop-pair'],
      'stable-knight': pieceActivity.exam['weak-square'],
    },
    checkpoints: {
      'knight-anchor': { ...pieceActivity.exam['knight-post'],
        prompt: '黑方走。为马找到一个由己方兵保护的落点，同时攻击白方的一枚重子。' },
    },
  },
  四级: {
    drills: {
      'lateral-opposition': practice(valley, 'lateral-opposition'),
      'catch-pawn': line(catchPawn, 'b5–b4', '黑兵继续推进。保持在第三横线上，让王贴近前进路线。', 'e3–d3'),
      'reserve-step': valley.exam['reserve-tempo'],
      'rook-pawn-corner': choice('边兵没有赢路', '白王 B6、白兵 A7，黑王 A8。白方走，且场上没有其他棋子。怎么判断？',
        ['能用王把黑王赶出角落', '和棋，白王无法赶走黑王', '白兵可以直接走到 A8 升变'], 1,
        '黑王占住升变格并控制 B7，白王的 B5、C5、C6、C7 虽然还可走，但无法驱逐黑王。'),
    },
    checkpoints: { 'king-catch': valley.exam['king-catch'] },
  },
  三级: {
    drills: {
      'opposite-capture': line(practice(pawnBreaks, 'pawn-break'), 'c7–b6',
        '这次黑方用 C 兵回吃。马上重新找出突破方向。', 'a5–a6'),
      'press-base': pawnBreaks.exam.lever,
      'make-passer': pawnBreaks.exam['create-passer'],
      'check-declining': practice(pawnBreaks, 'decline-sacrifice'),
    },
    checkpoints: {
      'only-with-check': boardTask('两枚兵怎么选', '白方有两枚兵都能立即升后。黑 d 兵也只差一步。找出带将且升变后不会马上被吃的一手。',
        [['h2', 'white', 'king'], ['b7', 'white', 'pawn'], ['g7', 'white', 'pawn'], ['d7', 'white', 'knight'],
         ['a7', 'black', 'king'], ['d2', 'black', 'pawn']], 'white', 'b7–b8',
        'B8 的后斜向将军，D7 马守住 B8。升在 G8 不将军，黑方有时间升变。'),
    },
  },
  二级: {
    drills: {
      'cut-the-king': rookEndings.exam['cut-off'],
      'hold-then-check': practice(rookEndings, 'rear-check'),
      'exchange-to-pawns': practice(rookEndings, 'rook-exchange'),
      'rear-check-again': line({ ...rookEndings.exam['rear-check'], topic: '车跟住逃王' }, 'd6–c6',
        '白王躲到 C6。沿新的纵线维持后方将军。', 'd1–c1'),
    },
    checkpoints: {
      'bridge-and-trade': line(
        boardTask('挡将后的兑换', '白方被底线的车将军。用车挡将，并确保对手换车时己王能回吃。',
          [['b5', 'white', 'king'], ['f4', 'white', 'rook'], ['b7', 'white', 'pawn'], ['b1', 'black', 'rook'], ['e7', 'black', 'king']],
          'white', 'f4–b4', '第四横线上的车挡住将军。黑车吃车后，白王回吃，仍保有通路兵。'),
        'b1–b4', '黑方用车换掉了你的车。白方接着怎么走？', 'b5–b4'),
    },
  },
  一级: {
    drills: {
      'intermediate-capture': line(practice(conversion, 'intermezzo'), 'd8–e8',
        '黑车从 D8 吃到 E8。用带将的吃子兑现先手。', 'f3–d5'),
      'pawn-check': line(conversion.exam['tempo-check'], 'g6–f5',
        '黑王走到 F5。哪辆白车现在能安全吃掉黑车？', 'b7–b4'),
      'reti-race': line(practice(castle, 'reti-dual-threat'), 'h5–h4',
        '黑兵抢先推进。继续用一手王棋保留追兵和护兵两条路线。', 'g7–f6'),
      'saavedra-promotion': practice(castle, 'saavedra-promotion'),
      'perpetual-checks': line(
        boardTask('劣势中的连续将军', '黑方少两兵。找到一步将军，让白王只能在角上两格往返。',
          [['h1', 'white', 'king'], ['g3', 'white', 'pawn'], ['h3', 'white', 'pawn'], ['a5', 'white', 'queen'],
           ['c8', 'black', 'king'], ['f2', 'black', 'queen']], 'black', 'f2–f1',
          '后在 F1 和 F2 往返将军，白王只能在 H1 和 H2 往返。相同局面重复三次时可以申请和棋。'),
        'h1–h2', '白王被迫到 H2。找出继续限制它的将军。', 'f1–f2'),
      'quiet-mate': campMate('1TRyE', '安静着封锁退路', '黑王先到 B8，让白兵继续前进也救不了白王。黑象随后沿斜线将军两次。'),
      'minor-piece-mate': campMate('0RKHa', '把进攻算到第三手', '先用兵吃到 D5，引马离位，再用象吃马；黑方推兵挡将，白象最后吃掉挡路兵。'),
    },
    checkpoints: {
      'endgame-double-threat': { ...practice(castle, 'saavedra-finish'),
        prompt: '白方走。找一步王棋，同时威胁吃车和一步将死。' },
      'three-ply-white': campMate('0zRhL', '终试 · 白方计算', '白车用安静着缩小黑王的活动范围，白兵进一步限制退路，白象最后收网。'),
      'three-ply-black': campMate('00fxc', '终试 · 黑方计算', '黑车第一手将军限制白王，黑马补上第二次将军，黑车接力收网。'),
      'three-ply-mixed': campMate('02YEp', '终试 · 多子配合', '黑马先将军，接着弃车引离 G2 兵，黑后才有贴近白王的通道。'),
    },
  },
};
