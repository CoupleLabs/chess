import { useState } from 'react';
import { useGame } from '../context';
import type { MoveReview } from '../engine/AIEngine';
import { useMoveReviews } from '../match/useMoveReviews';
import type { Move, PieceColor, Position } from '../types';
import whiteKing from '../assets/chess-pieces/white-king.svg';
import blackKing from '../assets/chess-pieces/black-king.svg';
import ChessBoard from './ChessBoard';
import './MatchArena.css';

const names = { king: '王', queen: '后', rook: '车', bishop: '象', knight: '马', pawn: '兵' };

function squareName(p: Position) { return String.fromCharCode(97 + p.col) + (8 - p.row); }

function notation(move: Move) {
  const promotion = move.promotionType ? '=' + names[move.promotionType] : '';
  return `${names[move.piece.type]} ${squareName(move.from)}→${squareName(move.to)}${promotion}`;
}

function verdict(review: MoveReview) {
  if (review.mate === 'missed') return '错过将死';
  if (review.mate === 'allowed') return '对手可将死';
  if (!review.loss) return '引擎最佳';
  if (review.loss <= 25) return '接近最佳';
  return review.loss < 100 ? '可以改进' : '值得复盘';
}

function PlayerCard({ color, reviews }: { color: PieceColor; reviews: Map<Move, MoveReview> }) {
  const { state } = useGame();
  const [selected, setSelected] = useState<Move | null>(null);
  const history = state.moveHistory.filter(move => move.piece.color === color);
  const current = selected && history.includes(selected) ? selected : history.at(-1);
  const review = current && reviews.get(current);
  const white = color === 'white';
  const side = white ? '白方' : '黑方';
  const owner = state.gameMode === 'ai' ? (state.playerColor === color ? '你' : '电脑') : '棋手';
  const turn = !state.isCheckmate && !state.isStalemate && state.currentTurn === color;
  return <section className={`player-card ${color}`} data-turn={turn} aria-label={side + '棋谱'}>
    <header className="player-head">
      <img src={white ? whiteKing : blackKing} alt="" />
      <div><h2>{side}</h2><span>{owner}</span></div>
      {turn && <i aria-label="行棋方" title="行棋方" />}
    </header>
    <div className="player-notes">
      {current ? <>
        <select aria-label={side + '落子记录'} value={history.indexOf(current)}
          onChange={event => setSelected(history[Number(event.target.value)])}>
          {history.map((move, index) => <option key={index} value={index}>{index + 1}{white ? '.' : '…'} {notation(move)}</option>)}
        </select>
        <div className="move-result" aria-live="polite">
          <strong>{review ? verdict(review) : '评估中…'}</strong>
          {review && !review.mate && <span>差 {(review.loss / 100).toFixed(2)} 兵</span>}
        </div>
        {review && <p className="best-line">推荐 <b>{notation(review.best)}</b></p>}
        {review?.reply && <p className="reply-line">留意对手 <b>{notation(review.reply)}</b>
          {review.reply.capturedPiece && `，可吃你的${names[review.reply.capturedPiece.type]}`}。</p>}
        {history.length > 1 && <ol className="recent-plies" aria-label={side + '最近走法'}>
          {history.slice(-3).map((move, i, recent) => {
            const number = history.length - recent.length + i + 1;
            const grade = reviews.get(move);
            return <li key={number}><button aria-pressed={current === move} onClick={() => setSelected(move)}>
              <span>{number}{white ? '.' : '…'} {notation(move)}</span><small>{grade ? verdict(grade) : '评估中'}</small>
            </button></li>;
          })}
        </ol>}
      </> : <p className="waiting-move">等待{side}第一步</p>}
    </div>
  </section>;
}

export function MatchArena() {
  const { state } = useGame();
  const reviews = useMoveReviews(state.moveHistory);
  return <main className="match-room">
    <div className="arena-space"><div className="arena-grid">
      <PlayerCard color="white" reviews={reviews} />
      <div className="board-stage"><ChessBoard /></div>
      <PlayerCard color="black" reviews={reviews} />
    </div></div>
    <p className="review-key">每步比较本手和对方应招，共 2 层。分差以兵为单位，0 表示并列或单独最佳。</p>
  </main>;
}
