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
  onDeviation?: () => void;
  onReview?: () => void;
  reviewTarget?: number;
}

export function OpeningLesson({ opening, progress, onProgress, onDeviation, onReview, reviewTarget }: Props) {
  const { phase, step } = progress;
  const { steps, title } = opening;
  const player = opening.initialWhiteMove ? 'black' : 'white';
  const opponent = player === 'white' ? 'black' : 'white';
  const sideLabel = player === 'white' ? '执白' : '执黑';
  const current = steps[step];
  const reviewing = reviewTarget !== undefined;
  const end = reviewing ? reviewTarget + 1 : steps.length;
  const start = reviewing ? Math.max(0, reviewTarget - 1) : 0;
  const done = step === end;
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
      setFeedback('这个落点不合法。这枚棋子不能走到这里，请重新选择落点。');
      return 'invalid';
    }
    select(null);
    if (!positionsEqual(selected, square(current.from)) || !positionsEqual(target, square(current.to))) {
      const alternative = current.alternative;
      const playedAlternative = alternative && positionsEqual(selected, square(current.from))
        && positionsEqual(target, square(alternative.to));
      onDeviation?.();
      setFeedback('这步合法，但偏离了本课路线。' + (playedAlternative ? alternative.feedback : '再试一次。'));
      return;
    }
    setHint(false);
    setFeedback(current.reply ? `走对了！${opponent === 'white' ? '白方' : '黑方'}应 ${current.reply.notation}。` : '');
    const next = step + 1;
    onProgress({ ...progress, step: next, mastered: progress.mastered || (!reviewing && !guided && next === end) });
    return next === end ? 'finish' : legalMoveSound(board, selected, target);
  }

  const marks = done ? (reviewing ? [] : opening.targets.map(square)) :
    hint ? [square(current.from), square(current.to)] : [];
  const phaseName = reviewing ? '分支重练' : guided ? '引导跟练' : '独立挑战';
  const completion = reviewing ? '分支重练完成' : guided ? '跟练完成' : '开局成功';
  const prompt = done ? completion : guided ? current.title : `轮到你${sideLabel}`;
  let instruction = done ? opening.summary : guided ? current.guide : `凭记忆走出${title}。对手会按本课路线应招。`;
  if (reviewing) {
    instruction = done ? `第 ${end} 手走对了！返回完整路线后可以接着上次的进度练习。` :
      step === reviewTarget ? `请走出第 ${end} 手，回到本课路线。` : `先走第 ${step + 1} 手，再重练第 ${end} 手。`;
  }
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
          <div className="phase"><strong>{phaseName}</strong><span>{step - start} / {end - start} 手</span></div>
          <progress value={step - start} max={end - start} aria-label="本轮进度" />
          <h2>{prompt}</h2>
          <div role="status" className="feedback">{feedback}</div>
          {onReview && <button className="back-home" onClick={onReview}>重练第 {step + 1} 手分支</button>}
          <p>{instruction}</p>
          {turns.length > 0 && <ol className="moves" aria-label="已走棋谱">
            {turns.map((turn, index) => <li key={index}>{index + 1}. {turn}</li>)}
          </ol>}
          {done && !reviewing && <button className="action" onClick={() => restart('challenge')}>{guided ? '开始独立挑战' : '再挑战一次'} →</button>}
          {!done && (guided || reviewing) && <button className="action secondary" aria-pressed={hint} onClick={() => setHint(!hint)}>{hint ? '收起棋盘提示' : '在棋盘上提示'}</button>}
          {!guided && !reviewing && <button className="text-action" onClick={() => restart('guided')}>重新跟练</button>}
        </section>
      </div>
    </>
  );
}
