import type { SaveStorage } from '../account/contracts';
import { AIEngine } from '../engine/AIEngine';
import { ChessEngine } from '../engine/ChessEngine';
import { square } from '../learning/openings';
import { learnerKey } from '../learning/profiles';
import { includesPosition, type Move, type PromotionPieceType } from '../types';
import { advance, findChallenge, replayGame, squareName, type Challenge } from './replay';

const promotions: Record<string, PromotionPieceType> = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
const maxCards = 20;
const maxPlies = 512;
const dayMs = 86400000;
export const practiceDay = () => Math.floor((Date.now() + 8 * 3600000) / dayMs);
export const dateLabel = (day: number) => new Date(day * dayMs).toISOString().slice(5, 10);

export interface MatchCard {
  line: string;
  goal: Challenge['goal'];
  saved: number;
  due: number;
  streak: number;
}

// Save only the moves through the mistake. Rebuild the position and verify the
// tactic again when opened, without trusting a serialized board or solution.
function encode(move: Move) {
  const suffix = Object.keys(promotions).find(key => promotions[key] === move.promotionType);
  return squareName(move.from) + squareName(move.to) + (suffix ?? '');
}

export function restoreMatch(card: MatchCard) {
  const steps = card.line.split(' ');
  if (steps.length > maxPlies) return null;
  const frames = replayGame([]);
  const moves: Move[] = [];
  for (const step of steps) {
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(step)) return null;
    const before = frames.at(-1)!;
    const from = square(step), to = square(step.slice(2));
    const piece = ChessEngine.getPieceAt(before.board, from);
    if (piece?.color !== before.currentTurn ||
        !includesPosition(ChessEngine.getValidMoves(before.board, from, before.lastMove), to)) return null;
    const promotion = piece.type === 'pawn' && (to.row === 0 || to.row === 7);
    if (promotion !== !!step[4]) return null;
    const after = advance(before, { from, to, promotionType: promotions[step[4]] });
    frames.push(after);
    moves.push(after.lastMove!);
  }
  const played = moves.at(-1)!;
  const before = frames.at(-2)!;
  const reviews = new Map([[played, AIEngine.reviewMove(before.board, played, before.lastMove)]]);
  const challenge = findChallenge(frames, moves, reviews, before.currentTurn);
  if (challenge?.goal !== card.goal) return null;
  return { frames, moves, reviews, challenge, flipped: before.currentTurn === 'black' };
}

export function createMatchDeck(learner: string, storage?: SaveStorage) {
  const slot = learnerKey(learner, 'chess.match-practice.v1');
  function list(): MatchCard[] {
    const cards = JSON.parse((storage ?? localStorage).getItem(slot) ?? '[]');
    if (!Array.isArray(cards) || !cards.every(card =>
      typeof card?.line === 'string' && card.line.length <= maxPlies * 6 &&
      (card.goal === 'missed' || card.goal === 'allowed') &&
      [card.saved, card.due].every(d => Number.isInteger(d) && d > 0 && d < 1000000) &&
      [0, 1, 2, 3].includes(card.streak))) throw new Error('实战记录格式无效');
    return cards.sort((a, b) => a.due - b.due || b.saved - a.saved);
  }
  function write(cards: MatchCard[]) {
    (storage ?? localStorage).setItem(slot, JSON.stringify(cards));
  }
  function save(moves: Move[], challenge: Challenge) {
    if (challenge.index >= maxPlies) return '对局过长，无法收藏这一手。';
    const cards = list();
    const line = moves.slice(0, challenge.index + 1).map(encode).join(' ');
    if (cards.some(card => card.line === line)) return '已经在背包的实战页了。';
    if (cards.length >= maxCards) return '已存满 20 题，请先从背包移除旧题。';
    const today = practiceDay();
    write([...cards, { line, goal: challenge.goal, saved: today, due: today + 1, streak: 0 }]);
    return '已收进冒险背包，明天到「实战」重练。';
  }
  function grade(line: string, independent: boolean) {
    const cards = list();
    const card = cards.find(item => item.line === line);
    const today = practiceDay();
    if (!card || card.due > today) return '提前练习，复习日期不变。';
    card.streak = independent ? Math.min(3, card.streak + 1) : 0;
    const days = [1, 3, 7, 7][card.streak];
    card.due = today + days;
    write(cards);
    return independent ? '独立答对，' + days + ' 天后再练。' : '明天再独立试一次。';
  }
  return { list, save, grade, remove: (line: string) => write(list().filter(card => card.line !== line)) };
}

export type MatchDeck = ReturnType<typeof createMatchDeck>;
