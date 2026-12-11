import data from './openings.json';
import names from './families.json';
import { ChessEngine, MoveValidator } from '../../engine';
import { square, type Opening, type Progress, initialProgress } from '../openings';
import type { MoveResult, Move, PieceColor } from '../../types';

const families: Record<string, string> = names;
const keywords: Record<string, string> = {
  Najdorf: '纳道尔夫 纳伊多夫', Dragon: '龙式', Sveshnikov: '斯韦什尼科夫',
  Scheveningen: '舍维宁根', Rossolimo: '罗索利莫', Alapin: '阿拉平',
  Berlin: '柏林', Marshall: '马歇尔', Exchange: '兑换 交换', Advance: '推进',
  Tarrasch: '塔拉什', Classical: '古典', 'Two Knights': '双马', Winawer: '维纳韦尔',
  'King\'s Indian': '古印度 王印', Petrov: '彼得罗夫', English: '英国', Caro: '卡罗康 卡罗·康',
};
// Android WeChat builds the index at startup and cannot parse Unicode property escapes.
export const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
type Row = [string, string, string, number, string, string];
function unpackOpenings(rows: Row[]) {
  let notation: string[] = [], moves: string[] = [];
  return rows.map(([id, eco, name, shared, sanTail, uciTail]) => {
    notation = notation.slice(0, shared).concat(sanTail.split(' ').filter(Boolean));
    moves = moves.slice(0, shared).concat(uciTail.split(' ').filter(Boolean));
    const pgn = notation.map((san, i) => i % 2 ? san : (i / 2 + 1) + '. ' + san).join(' ');
    return { id, eco, name, notation, pgn, uci: moves.join(' ') };
  });
}
export const openingCatalog = unpackOpenings(data as Row[]).map(row => {
  const { name, eco, pgn } = row;
  const family = name.split(/[:,]/, 1)[0];
  const label = families[family] ?? family;
  const aliases = Object.entries(keywords).filter(([word]) => name.includes(word)).map(([, alias]) => alias);
  return { ...row, family, label, search: normalize([eco, name, label, ...aliases, pgn].join(' ')) };
});
export type CatalogOpening = typeof openingCatalog[number];

const pieceNames: Record<string, string> = { N: '马', B: '象', R: '车', Q: '后', K: '王' };
const familyPlans: Record<string, string> = {
  'Italian Game': '白方用王象向 f7 施压。比较立即走 d4 打开中心与先走 d3、c3 准备推进的时机。',
  'Ruy Lopez': '白象从 b5 攻击 c6 马，间接向 e5 兵施压。黑方要决定怎样解钉、护兵和完成出子。',
  'Sicilian Defense': '黑方用 c 兵争夺 d4。观察 c 兵是否换掉白 d 兵，以及双方能否利用由此打开的线路。',
  'French Defense': '黑方用 e6 支援 d5。中心若形成兵链，留意 c5 冲击 d4 或 f6 冲击 e5 的时机。',
  'Caro-Kann Defense': '黑方先走 c6 支援 d5。留意 c8 象能否在 e 兵推进前出动。',
  'London System': '白方尽早发展 c1 象，然后稳固 d4。观察象在兵链外能控制哪条斜线。',
  'English Opening': '白方从侧翼用 c 兵争 d5。比较黑方占中心和从侧翼对抗的办法。',
  "Queen's Gambit Declined": '白方以 c4 挑战 d5。留意中心兑换怎样改变 c 线和双方后翼象的出路。',
  "King's Indian Defense": '黑方发展 g7 象，让白方先占中心，再寻找 e5 或 c5 的突破。',
  'Slav Defense': '黑方以 c6 保护 d5，并为 c8 象保留出路。计算中心交换后的兵形。',
};
const labels = { king: '王', queen: '后', rook: '车', bishop: '象', knight: '马', pawn: '兵' };
function moveGuide(from: string, to: string, san: string, result: MoveResult) {
  const piece = pieceNames[san[0]] ?? '兵';
  const action = san.startsWith('O-O') ? (san.startsWith('O-O-O') ? '长易位' : '短易位') :
    san.includes('x') ? piece + '吃子' : piece + '到 ' + to;
  const idea = san.endsWith('#') ? '这一步封死了对王的逃格，无法吃子或挡将。' :
    san.endsWith('+') ? '这一步带将，先找对方可以怎样解除将军。' :
    san.startsWith('O-O') ? '王车同时移动。观察易位后王的位置，以及车新控制的纵线。' :
    san.includes('x') ? '落子前先看谁能吃回，以及交换后哪条线会打开。' :
    ['d4','d5','e4','e5'].includes(to) ? '这一步直接占据中心格，观察哪些敌子可以挑战它。' :
    piece === '马' || piece === '象' ? '比较出发格和落点，找出这枚轻子新攻击或保护的格子。' :
    '对照落子前后的局面，找出这一步改变的线路和保护关系。';
  const enemy = result.move.piece.color === 'white' ? 'black' : 'white';
  const targets = ChessEngine.getAllPiecesPositions(result.newBoard, enemy)
    .filter(p => MoveValidator.isValidBasicMove(result.newBoard, result.move.to, p))
    .map(p => String.fromCharCode(97 + p.col) + (8 - p.row) + ' 的' + labels[result.newBoard[p.row][p.col]!.type]);
  const capture = result.move.capturedPiece ? '吃掉对方的' + labels[result.move.capturedPiece.type] + '。' : '';
  const observation = targets.length ? '在 ' + to + ' 上，' + piece + '正攻击 ' + targets.join('、') + '。' : '';
  return { title: action + ' · ' + san, guide: from + ' → ' + to + '。' + capture + observation + idea };
}

export function makeOpening(row: CatalogOpening, side: PieceColor): Opening {
  const notation = row.notation;
  const moves = row.uci.split(' ').map((move, i) => ({ from: move.slice(0, 2), to: move.slice(2), notation: notation[i] }));
  const start = side === 'black' ? 1 : 0;
  const steps: Opening['steps'] = [];
  let board = ChessEngine.initializeBoard();
  let previous: Move | null = null;
  moves.forEach((move, i) => {
    const result = ChessEngine.makeMove(board, square(move.from), square(move.to), previous);
    if (i % 2 === start) {
      steps.push({ ...move, ...moveGuide(move.from, move.to, move.notation, result), reply: moves[i + 1] });
    }
    board = result.newBoard;
    previous = result.move;
  });
  const last = moves[moves.length - 1];
  return { title: row.label, variation: row.eco + ' · ' + row.name,
    initialWhiteMove: start ? moves[0] : undefined, steps, targets: [last.from, last.to],
    summary: familyPlans[row.family] ?? '这条变化最后走了 ' + last.notation + '。回看双方的中心兵、已经出动的轻子和王的位置，再从初始局面独立走一遍。',
  };
}

export function validProgress(value: Progress | undefined, length: number): Progress {
  return value && (value.phase === 'guided' || value.phase === 'challenge') && Number.isInteger(value.step) &&
    value.step >= 0 && value.step <= length && typeof value.mastered === 'boolean' ? value : initialProgress;
}

export const openingFamilies = [...new Map(openingCatalog.map(row => [row.family, row.label])).entries()]
  .sort((a, b) => a[1].localeCompare(b[1], 'zh-CN'));
export const courseKey = 'chess.opening-book.courses';
export const currentKey = 'chess.opening-book.current';
export type OpeningSelection = { id: string; side: PieceColor };

export function filterOpenings(query: string, family: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return openingCatalog.filter(row => (!family || row.family === family) && words.every(word => row.search.includes(word)));
}
