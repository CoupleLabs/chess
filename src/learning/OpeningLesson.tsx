import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView, type BoardAnimation } from '../components/BoardView';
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
  const { steps, title, story } = opening;
  const current = steps[step];
  const done = step === steps.length;
  const guided = phase === 'guided';
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [reading, setReading] = useState<'guide' | 'story'>('guide');
  const handbook = useRef<HTMLDialogElement>(null);
  function openHandbook(page: typeof reading) {
    setReading(page);
    handbook.current?.showModal();
  }
  const [hint, setHint] = useState(false);
  const [animation, setAnimation] = useState<BoardAnimation>();
  const { board, lastMove } = useMemo(() => positionAfter(steps, step), [steps, step]);
  const validMoves = useMemo(() => selected ? ChessEngine.getValidMoves(board, selected, lastMove) : [],
    [board, selected, lastMove]);

  const showingReply = !!(animation && current?.reply && positionsEqual(animation.from, square(current.reply.from)));
  const previewBoard = useMemo(() => showingReply
    ? ChessEngine.makeMove(board, square(current.from), square(current.to), lastMove).newBoard
    : board, [showingReply, board, current, lastMove]);

  useEffect(() => {
    if (!animation) return;
    const timer = window.setTimeout(() => {
      if (current.reply && !showingReply) {
        setAnimation({ from: square(current.reply.from), to: square(current.reply.to), durationMs: current.demo.durationMs });
        return;
      }
      setAnimation(undefined);
      setFeedback('演示结束，轮到你走这一步了。');
    }, animation.durationMs + 750);
    return () => window.clearTimeout(timer);
  }, [animation, current, showingReply]);

  function demonstrate() {
    select(null);
    setFeedback('');
    setAnimation({ from: square(current.from), to: square(current.to),
      via: current.demo.via ? square(current.demo.via) : undefined, durationMs: current.demo.durationMs });
  }

  function restart(nextPhase: Phase) {
    select(null);
    setHint(false);
    setFeedback('');
    setAnimation(undefined);
    onProgress({ ...progress, phase: nextPhase, step: 0 });
  }

  function clickSquare(target: Position) {
    if (done || animation) return;
    if (board[target.row][target.col]?.color === 'white') {
      setFeedback('');
      select(positionsEqual(selected, target) ? null : target);
      return;
    }
    if (!selected) return;
    if (!validMoves.some(move => positionsEqual(move, target))) {
      setFeedback('这枚棋子不能走到这里，请重新选择落点。');
      return;
    }
    select(null);
    if (!positionsEqual(selected, square(current.from)) || !positionsEqual(target, square(current.to))) {
      const alternative = current.alternative;
      const playedAlternative = alternative && positionsEqual(selected, square(current.from))
        && positionsEqual(target, square(alternative.to));
      setFeedback(playedAlternative ? alternative.feedback : `这步棋可以走。本关练习的是${title}，换一步试试。`);
      return;
    }
    setHint(false);
    setFeedback('');
    const next = step + 1;
    onProgress({ ...progress, step: next, mastered: progress.mastered || (!guided && next === steps.length) });
  }

  const lastReply = steps[step - 1]?.reply;
  const marks = done ? opening.targets.map(square) :
    animation ? [animation.from, animation.to] : guided && hint ? [square(current.from), square(current.to)] : [];
  return (
    <>
      <div className="lesson-layout">
        <div className="board-stage">
          <section className="board-area" aria-label="练习棋盘">
            <div className="board-bar">
              <strong><i className="turn-dot" />{done ? '本轮完成' : showingReply ? `黑方应招 · ${current.reply?.notation}` : animation ? '白方落子演示' : lastReply ? `黑应 ${lastReply.notation} · 白方走棋` : '白方走棋'}</strong>
              <span>{guided ? '跟练' : '挑战'} · {Math.min(step + 1, steps.length)} / {steps.length}</span>
            </div>
            <BoardView state={{ board: previewBoard, lastMove, selectedSquare: selected, validMoves, currentTurn: done || showingReply ? 'black' : 'white',
              isCheck: false, isCheckmate: false, isStalemate: false, winner: null }}
              onSquareClick={clickSquare} markedSquares={marks} animation={animation} />
          </section>
        </div>
        <aside className="lesson-sidebar">
          <section className="tutorial panel">
            <header className="phase"><strong><span aria-hidden="true">⚑</span> {guided ? '引导跟练' : '独立挑战'}</strong><span>{step} / {steps.length} 手</span></header>
            <progress value={step} max={steps.length} aria-label="本轮进度" />
            <div className="step-heading">
              <div className="step-line"><span className="step-tag">{done ? '★ 通关' : `第 ${step + 1} 手`}</span>
              {!done && guided && <code>{current.from} → {current.to}</code>}</div>
              <h2>{done ? (guided ? '跟练完成' : '开局成功') : guided ? current.title : '轮到你执白'}</h2>
            </div>
            <div className="move-copy">
              <p>{done ? opening.summary : guided ? current.guide : `凭记忆走出${title}。黑方会按本课路线应招。`}</p>
              <div role="status" className="feedback">{feedback}</div>
            </div>
            {guided && !done && <div className="idea"><strong>为什么这样走？</strong><p>{current.idea}</p></div>}
            {animation && current.demo.image && <img className="step-media" src={current.demo.image.src} alt={current.demo.image.alt} />}
            <div className="lesson-actions">
              {done ? <button className="action" onClick={() => restart('challenge')}>{guided ? '开始独立挑战' : '再挑战一次'} →</button> :
                guided && <>
                  <button className="action" onClick={demonstrate} disabled={!!animation} aria-label={animation ? '正在演示' : '演示这一步'}><span aria-hidden="true">▶</span> {animation ? '演示中' : '演示落子'}</button>
                  <button className="hint-button" aria-label={hint ? '收起棋盘提示' : '在棋盘上提示'} aria-pressed={hint} onClick={() => { setHint(!hint); setFeedback(''); }}>{hint ? '收起提示' : '提示'}</button>
                </>}
              {!guided && <button className="text-action" onClick={() => restart('guided')}>重新跟练</button>}
              <button className="handbook-button" onClick={() => openHandbook(guided || done ? 'guide' : 'story')}>课程手册</button>
            </div>
          </section>
          <button className="story panel" onClick={() => openHandbook('story')}>
            <span className="story-art illustrated"><span className="story-label">开局故事</span></span>
            <span className="story-copy"><strong>{story.heading}</strong><span aria-hidden="true">↗</span></span>
          </button>
        </aside>
      </div>
      <dialog ref={handbook} className="handbook" aria-labelledby="handbook-title">
        <header><h2 id="handbook-title">{title} · 课程手册</h2>
          <button className="close-book" autoFocus onClick={() => handbook.current?.close()} aria-label="关闭课程手册">×</button>
        </header>
        <nav aria-label="手册内容">
          <button aria-pressed={reading === 'guide'} onClick={() => setReading('guide')}>走法讲解</button>
          <button aria-pressed={reading === 'story'} onClick={() => setReading('story')}>开局故事</button>
        </nav>
        <div className="book-page">
          {reading === 'story' ? <>
            <div className="book-art illustrated" />
            <h3>{story.heading}</h3><p>{story.text}{(guided || done) && story.connection}</p>
            <a href={story.source} target="_blank" rel="noreferrer">阅读来源 · Chess.com ↗</a>
          </> : <>
            <h3>{done ? '本课回顾' : guided ? current.title : '回顾棋谱'}</h3>
            <p>{done ? opening.summary : guided ? current.idea : '根据已走棋谱回忆下一步。想再看一遍讲解，可以回到棋盘选择「重新跟练」。'}</p>
            {step > 0 && <ol className="moves" aria-label="已走棋谱">
              {steps.slice(0, step).map((move, index) => <li key={move.notation}>{index + 1}. {move.notation} {move.reply?.notation}</li>)}
            </ol>}
          </>}
        </div>
      </dialog>
    </>
  );
}
