import { useMemo, useState } from 'react';
import { useGame } from '../context';
import {Sheet} from './Sky';
import { ChessEngine } from '../engine/ChessEngine';
import { AIEngine,type MoveReview } from '../engine/AIEngine';
import { useMoveReviews } from '../match/useMoveReviews';
import { findChallenge, names, notation, replayGame } from '../match/replay';
import type { MatchDeck } from '../match/practice';
import { MatchReplay } from '../match/MatchReplay';
import type { Move, PieceColor } from '../types';
import whiteKing from '../assets/chess-pieces/white-king.svg';
import blackKing from '../assets/chess-pieces/black-king.svg';
import ChessBoard from './ChessBoard';
import './MatchArena.css';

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
  const hideHint = (state.depth===3&&!state.isCheckmate&&!state.isStalemate)||state.gameMode === 'ai' && state.playerColor === color &&
    (state.isCheckmate || state.isStalemate) && review?.mate;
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
        {review && !hideHint && <p className="best-line">推荐 <b>{notation(review.best)}</b></p>}
        {review?.reply && !hideHint && <p className="reply-line">留意对手 <b>{notation(review.reply)}</b>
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

// Offer a position-specific question first. Reveal squares only on explicit request.
function observation(move: Move, board: import('../types').Board, last: Move|null) {
  const line=ChessEngine.makeMove(board,move.from,move.to,last,move.promotionType);
  if(ChessEngine.isInCheck(board,move.piece.color))return '先解将，看看能否吃子、挡将或移王。';
  if(line.isCheckmate)return '对方的王退路有限，找一手将死。';
  if(move.promotionType)return '有兵接近底线，能安全升变吗？';
  if(line.isCheck)return '找一次将军，想想对方能怎么躲。';
  if(line.move.capturedPiece)return '有机会吃子，先检查对方能否吃回。';
  if(Math.abs(move.to.col-move.from.col)===2&&move.piece.type==='king')return '看看王车易位能不能保护国王。';
  if([2,3,4,5].includes(move.to.col)&&[2,3,4,5].includes(move.to.row))return '哪一步能加强你对中心的控制？';
  return '找一枚活动受限的棋子，看看能否改善位置。';
}

export function MatchArena({ deck }: { deck?: MatchDeck }) {
  const { state } = useGame();
  const { moveHistory, gameMode, playerColor } = state;
  const reviews = useMoveReviews(moveHistory);
  const finished = state.isCheckmate || state.isStalemate;
  const [notes,setNotes]=useState(false);
  const [tip,setTip]=useState<{history: Move[];move:Move;stage:1|2|3;idea:string}>();
  const canAsk=gameMode==='ai'&&state.depth!==3&&playerColor===state.currentTurn&&!finished;
  const hint=canAsk && tip?.history===moveHistory ? tip:undefined;
  const ask=()=>{
    if(hint){
      setTip(hint.stage===3?undefined:{...hint,stage:hint.stage===1?2:3});
      return;
    }
    const move=AIEngine.calculateBestMove(state.board,state.currentTurn,2,state.lastMove);
    if(move)setTip({history:moveHistory,move,stage:1,idea:observation(move,state.board,state.lastMove)});
  };
  const [session, setSession] = useState<{ moves: Move[]; mode: 'challenge' | 'replay' } | null>(null);
  const mode = session?.moves === moveHistory ? session.mode : null;
  const frames = useMemo(() => finished && moveHistory.length ? replayGame(moveHistory) : null,
    [finished, moveHistory]);
  // Wait for this history's final review so a late worker reply can't change an open challenge.
  const challenge = useMemo(() => frames && gameMode === 'ai' && playerColor && reviews.has(moveHistory.at(-1)!)
    ? findChallenge(frames, moveHistory, reviews, playerColor) : null,
    [frames, gameMode, playerColor, moveHistory, reviews]);

  return <main className="match-room">
    <div className="arena-space" hidden={!!mode}><div className="arena-grid" data-ended={finished}>
      <PlayerCard color="white" reviews={reviews} />
      <div className="board-stage">{!mode && <ChessBoard hint={hint&&hint.stage>1?hint.move:undefined} showMove={hint?.stage===3}/>}</div>
      <PlayerCard color="black" reviews={reviews} />
    </div></div>
    {notes&&<Sheet title="双方棋谱" close={()=>setNotes(false)}>
      <PlayerCard color="white" reviews={reviews}/>
      <PlayerCard color="black" reviews={reviews}/>
      <p className="review-key">比较本手和对手应招，共 2 层。分差以兵为单位，0 表示最佳或并列最佳。</p>
    </Sheet>}
    {frames ? <div className="arena-actions">
      {challenge && <button className="action" onClick={() => setSession({ moves: moveHistory, mode: 'challenge' })}>重走关键一步</button>}
      <button className="back-home" onClick={() => setSession({ moves: moveHistory, mode: 'replay' })}>整盘回放</button>
    </div> : <div className="match-console">
      <span aria-live="polite">{gameMode==='ai'&&!hint?['入门','进阶','挑战'][(state.depth??2)-1]+' · ':''}{hint?(hint.stage===1?hint.idea:hint.stage===3?notation(hint.move):'看看标出的'+names[hint.move.piece.type]):gameMode==='ai'&&playerColor!==state.currentTurn?'电脑思考中…':'第 '+(Math.floor(moveHistory.length/2)+1)+' 回合'}</span>
      <button className="back-home" onClick={()=>setNotes(true)}>棋谱</button>
      {canAsk&&<button className="action" onClick={ask}>{hint?(hint.stage===1?'提示棋子':hint.stage===2?'看走法':'隐藏提示'):'看提示'}</button>}
    </div>}
    {frames && mode && <MatchReplay frames={frames} moves={moveHistory} reviews={reviews}
      challenge={mode === 'challenge' ? challenge : null} flipped={gameMode === 'ai' && playerColor === 'black'}
      save={deck && challenge && mode === 'challenge' ? () => deck.save(moveHistory, challenge) : undefined}
      close={() => setSession(null)} />}
  </main>;
}
