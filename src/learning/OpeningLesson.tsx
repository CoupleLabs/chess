import { legalMoveSound, type ChessSound } from '../audio/chessSounds';
import { useMemo, useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position } from '../types';
import { positionAfter, square, type Opening, type Phase, type Progress } from './openings';

interface Props {
  opening: Opening;
  progress: Progress;
  onProgress: (next: Progress) => void;
}

export function OpeningLesson({ opening, progress, onProgress }: Props) {
  const { phase, step } = progress;
  const { steps, title } = opening;
  const player = opening.initialWhiteMove ? 'black' : 'white';
  const opponent = player === 'white' ? 'black' : 'white';
  const sideLabel = player === 'white' ? '执白' : '执黑';
  const current = steps[step];
  const done = step === steps.length;
  const guided = phase === 'guided';
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [hint, setHint] = useState(false);
  const { board, lastMove, turns, isCheck, isCheckmate, currentTurn } = useMemo(() => positionAfter(opening, step), [opening, step]);
  const validMoves = useMemo(() => selected ? ChessEngine.getValidMoves(board, selected, lastMove) : [],
    [board, selected, lastMove]);

  function restart(nextPhase: Phase) {
    select(null);
    setHint(false);
    setFeedback('');
    onProgress({ ...progress, phase: nextPhase, step: 0 });
  }

  function clickSquare(target: Position): ChessSound | void {
    if (done) return;
    if (board[target.row][target.col]?.color === player) {
      select(positionsEqual(selected, target) ? null : target);
      return;
    }
    if (!selected) return;
    if (!validMoves.some(move => positionsEqual(move, target))) {
      setFeedback('这枚棋子不能走到这里，请重新选择落点。');
      return 'invalid';
    }
    select(null);
    if (!positionsEqual(selected, square(current.from)) || !positionsEqual(target, square(current.to))) {
      const alternative = current.alternative;
      const playedAlternative = alternative && positionsEqual(selected, square(current.from))
        && positionsEqual(target, square(alternative.to));
      setFeedback(playedAlternative ? alternative.feedback : `这是合法走法，但偏离了本关的${title}路线。再试一次。`);
      return 'invalid';
    }
    setHint(false);
    setFeedback(current.reply ? `走对了！${opponent === 'white' ? '白方' : '黑方'}应 ${current.reply.notation}。` : '');
    const next = step + 1;
    onProgress({ ...progress, step: next, mastered: progress.mastered || (!guided && next === steps.length) });
    return next === steps.length ? 'finish' : legalMoveSound(board, selected, target);
  }

  const marks = done ? opening.targets.map(square) :
    guided && hint ? [square(current.from), square(current.to)] : [];
  return (
    <>
      <div className="section-title">
        <h1>{title}</h1>
        <p>{sideLabel} · 共 {steps.length} 手</p>
      </div>
      <div className="lesson-layout">
        <div className="study-board-slot"><BoardView flipped={player === 'black'} state={{ board, lastMove, selectedSquare: selected, validMoves, currentTurn,
          isCheck, isCheckmate, isStalemate: false, winner: isCheckmate ? (currentTurn === 'white' ? 'black' : 'white') : null }}
          onSquareClick={clickSquare} markedSquares={marks} /></div>
        <section className="lesson-panel">
          {opening.variation && <p className="variation-name">{opening.variation}</p>}
          <div className="phase"><strong>{guided ? '引导跟练' : '独立挑战'}</strong><span>{step} / {steps.length} 手</span></div>
          <progress value={step} max={steps.length} aria-label="本轮进度" />
          <h2>{done ? (guided ? '跟练完成' : '开局成功') : guided ? current.title : `轮到你${sideLabel}`}</h2>
          <p>{done ? opening.summary :
            guided ? current.guide : `凭记忆走出${title}。对手会按本课路线应招。`}</p>
          {turns.length > 0 && <ol className="moves" aria-label="已走棋谱">
            {turns.map((turn, index) => <li key={index}>{index + 1}. {turn}</li>)}
          </ol>}
          <div role="status" className="feedback">{feedback}</div>
          {done ? <button className="action" onClick={() => restart('challenge')}>{guided ? '开始独立挑战' : '再挑战一次'} →</button> :
            guided && <button className="action secondary" aria-pressed={hint} onClick={() => setHint(!hint)}>{hint ? '收起棋盘提示' : '在棋盘上提示'}</button>}
          {!guided && <button className="text-action" onClick={() => restart('guided')}>重新跟练</button>}
        </section>
      </div>
    </>
  );
}
