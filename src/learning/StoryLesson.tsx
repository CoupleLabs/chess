import { legalMoveSound, type ChessSound } from '../audio/chessSounds';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BoardView, type BoardAnimation } from '../components/BoardView';
import { pieceIcon } from '../components/pieceIcon';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position } from '../types';
import { positionAfter, square, type Phase, type Progress } from './openings';

import type { StoryOpening } from './openingStories';

interface Props {
  opening: StoryOpening;
  progress: Progress;
  onProgress: (next: Progress) => void;
}

interface Playback {
  step: number;
  mode: 'demo' | 'practice';
  stage: 'white' | 'black' | 'look';
}

export function StoryLesson({ opening, progress, onProgress }: Props) {
  const { steps, title, story } = opening;
  const guided = progress.phase === 'guided';
  const [playback, setPlayback] = useState<Playback | null>(null);
  const step = playback?.step ?? progress.step;
  const current = steps[step];
  const done = step === steps.length;
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [reading, setReading] = useState<'guide' | 'story'>('guide');
  const handbook = useRef<HTMLDialogElement>(null);
  const [hint, setHint] = useState(false);
  const position = useMemo(() => positionAfter(opening, step), [opening, step]);
  const validMoves = useMemo(() => selected ? ChessEngine.getValidMoves(position.board, selected, position.lastMove) : [],
    [position, selected]);
  const afterWhite = playback?.stage === 'black' || playback?.stage === 'look';
  const afterBlack = playback?.stage === 'look' && !!current?.reply;
  const board = useMemo(() => {
    if (!afterWhite) return position.board;
    const white = ChessEngine.makeMove(position.board, square(current.from), square(current.to), position.lastMove);
    if (!afterBlack || !current.reply) return white.newBoard;
    return ChessEngine.makeMove(white.newBoard, square(current.reply.from), square(current.reply.to), white.move).newBoard;
  }, [position, current, afterWhite, afterBlack]);

  function openHandbook(page: typeof reading) {
    setReading(page);
    handbook.current?.showModal();
  }

  // Movement advances on the rendered piece's animationend. Only the final
  // demonstration pose has a reading pause before returning the board to play.
  useEffect(() => {
    if (playback?.stage !== 'look') return;
    const timer = window.setTimeout(() => setPlayback(null), 650);
    return () => window.clearTimeout(timer);
  }, [playback]);

  const showingReply = playback?.stage === 'black';
  const move = showingReply ? current.reply : current;
  let animation: BoardAnimation | undefined;
  if (playback && playback.stage !== 'look' && move) {
    const via = showingReply ? current.reply?.via : current.demo.via;
    animation = {
      from: square(move.from), to: square(move.to), via: via ? square(via) : undefined,
      durationMs: current.demo.durationMs,
      onLand: () => {
        if (playback.stage === 'white' && current.reply) setPlayback({ ...playback, stage: 'black' });
        else if (playback.mode === 'demo') setPlayback({ ...playback, stage: 'look' });
        else setPlayback(null);
      },
    };
  }

  function startPlayback(mode: Playback['mode']) {
    select(null);
    setHint(false);
    setFeedback('');
    setPlayback({ step, mode, stage: 'white' });
  }

  function restart(phase: Phase) {
    select(null);
    setHint(false);
    setFeedback('');
    setPlayback(null);
    onProgress({ ...progress, phase, step: 0 });
  }

  function clickSquare(target: Position): ChessSound | void {
    if (done || playback) return;
    if (board[target.row][target.col]?.color === 'white') {
      const wrongPiece = guided && !positionsEqual(target, square(current.from));
      setFeedback(wrongPiece ? `这次请找 ${current.from} 的${current.pieceName}。` : '');
      select(positionsEqual(selected, target) ? null : target);
      return;
    }
    if (!selected) return;
    if (!validMoves.some(move => positionsEqual(move, target))) {
      setFeedback('这枚棋子走不到这里，再看看它能到哪一格。');
      return 'invalid';
    }
    select(null);
    if (!positionsEqual(selected, square(current.from)) || !positionsEqual(target, square(current.to))) {
      const alternative = current.alternative;
      const playedAlternative = alternative && positionsEqual(selected, square(current.from))
        && positionsEqual(target, square(alternative.to));
      setFeedback(playedAlternative ? alternative.feedback : `换条路试试，本关练的是${title}。`);
      return 'invalid';
    }
    startPlayback('practice');
    const next = step + 1;
    onProgress({ ...progress, step: next, mastered: progress.mastered || (!guided && next === steps.length) });
    return next === steps.length ? 'finish' : legalMoveSound(board, selected, target);
  }

  const picked = !!current && positionsEqual(selected, square(current.from));
  const activeCue = guided && current && !playback
    ? { position: square(picked ? current.to : current.from), label: `${picked ? '②' : '①'} ${picked ? current.to : current.from}` }
    : undefined;
  const marks = done ? opening.targets.map(square) : animation ? [animation.from, animation.to] :
    hint && guided ? [square(current.from), square(current.to)] : activeCue ? [activeCue.position] : [];
  const spokenLine = (showingReply || afterBlack) && current?.reply ? current.reply.line : current?.line;
  const lastReply = steps[step - 1]?.reply;
  const speakerSquare = current && square((showingReply || afterBlack) && current.reply ? current.reply.from : current.from);
  const speaker = speakerSquare && position.board[speakerSquare.row][speakerSquare.col];
  const boardCaption = done ? '本轮完成' : showingReply ? `黑方应招 · ${move?.notation}` :
    playback?.stage === 'look' ? '看好啦，准备试走' : playback ? '白方落子' : lastReply ? `黑应 ${lastReply.notation} · 白方走棋` : '白方走棋';
  const instruction = playback?.stage === 'look' ? '马上回到起点，换你试试。' :
    playback ? spokenLine : guided && current ? (picked ? `选对了！现在点 ${current.to}，${current.action}。` :
    current.line) : `凭记忆走出${title}。黑方会按本课路线应招。`;

  return (
    <>
      <div className="lesson-layout">
        <div className="board-stage">
          <section className="board-area" aria-label="练习棋盘">
            <div className="board-bar">
              <strong><i className="turn-dot" />{boardCaption}</strong>
              <span>{guided ? '跟练' : '挑战'} · {Math.min(step + 1, steps.length)} / {steps.length}</span>
            </div>
            <BoardView state={{ board, lastMove: position.lastMove, selectedSquare: selected, validMoves,
              currentTurn: done || showingReply ? 'black' : 'white', isCheck: false, isCheckmate: false, isStalemate: false, winner: null }}
              onSquareClick={clickSquare} markedSquares={marks} animation={animation} cue={activeCue} />
          </section>
        </div>
        <aside className="lesson-sidebar">
          <section className="tutorial panel">
            <header className="phase"><strong><span aria-hidden="true">⚑</span> {guided ? '引导跟练' : '独立挑战'}</strong><span>{progress.step} / {steps.length} 手</span></header>
            <progress value={progress.step} max={steps.length} aria-label="本轮进度" />
            <div className="step-heading">
              <span className="step-tag">{done ? '★ 通关' : `第 ${step + 1} 手`}</span>
              <h2>{done ? (guided ? '跟练完成' : '开局成功') : guided ? current.title : '轮到你执白'}</h2>
            </div>
            {guided && current && <ol className="move-stops" aria-label="本手任务">
              <li aria-current={!picked && !playback ? 'step' : undefined}><b>{picked || playback ? '✓' : '1'}</b>先点{current.pieceName} <code>{current.from}</code></li>
              <li aria-current={picked || playback ? 'step' : undefined}><b>{afterWhite ? '✓' : '2'}</b>再点 <code>{current.to}</code></li>
            </ol>}
            <div className={speaker && (guided || playback) ? 'move-copy speech' : 'move-copy'} aria-live="polite">
              {speaker && (guided || playback) && <img className="speaker" src={pieceIcon(speaker)} alt="" />}
              <p>{done ? opening.summary : instruction}</p>
              <div role="status" className="feedback">{feedback}</div>
            </div>
            {guided && current && <button className="idea observation" onClick={() => openHandbook('guide')}>
              <strong>找一找</strong><span>{current.question}</span><b aria-hidden="true">›</b>
            </button>}
            {playback?.mode === 'demo' && current.demo.image && <img className="step-media" src={current.demo.image.src} alt={current.demo.image.alt} />}
            <div className="lesson-actions">
              {done ? <button className="action" onClick={() => restart('challenge')}>{guided ? '开始独立挑战' : '再挑战一次'} →</button> :
                guided && <>
                  <button className="action" disabled={playback?.mode === 'practice'} aria-label={playback?.mode === 'demo' ? '结束演示，自己试走' : '演示这一步'}
                    onClick={() => playback ? setPlayback(null) : startPlayback('demo')}>{playback?.mode === 'demo' ? '我来试试' : '▶ 看一遍'}</button>
                  <button className="hint-button" disabled={!!playback} aria-label={hint ? '收起棋盘提示' : '在棋盘上提示'} aria-pressed={hint}
                    onClick={() => { setHint(!hint); setFeedback(''); }}>{hint ? '收起提示' : '提示'}</button>
                </>}
              {!guided && <button className="text-action" disabled={!!playback} onClick={() => restart('guided')}>重新跟练</button>}
              <button className="handbook-button" onClick={() => openHandbook(guided || done ? 'guide' : 'story')}>课程手册</button>
            </div>
          </section>
          <button className="story panel" onClick={() => openHandbook('story')}>
            <span className="story-art illustrated"><span className="story-label">原创棋盘童话</span></span>
            <span className="story-copy"><strong>{story.heading}</strong><span aria-hidden="true">↗</span></span>
          </button>
        </aside>
      </div>
      <dialog ref={handbook} className="handbook" aria-labelledby="handbook-title">
        <header><h2 id="handbook-title">{title} · 课程手册</h2>
          <button className="close-book" autoFocus onClick={() => handbook.current?.close()} aria-label="关闭课程手册"><i aria-hidden="true" className="nav-glyph close-icon"/></button>
        </header>
        <nav aria-label="手册内容">
          <button aria-pressed={reading === 'guide'} onClick={() => setReading('guide')}>走法讲解</button>
          <button aria-pressed={reading === 'story'} onClick={() => setReading('story')}>开局故事</button>
        </nav>
        <div className="book-page">
          {reading === 'story' ? <>
            <div className="book-art illustrated" /><small>原创棋盘童话</small>
            <h3>{story.heading}</h3><p>{story.text}</p>{(guided || done) && <p>{story.ending}</p>}
          </> : <>
            <h3>{done ? '本课回顾' : guided ? current.question : '回顾棋谱'}</h3>
            {guided && !done ? <>
              <details key={current.from}><summary>想好了，看答案</summary><p>{current.idea}</p></details>
              <div className="book-dialogue"><p><b>{current.pieceName}</b>「{current.line}」</p>
                {current.reply && <p><b>黑方应招</b>「{current.reply.line}」</p>}
              </div>
            </> :
              <p>{done ? opening.summary : '看看已经走过的棋，再想想下一步。'}</p>}
            {step > 0 && <ol className="moves" aria-label="已走棋谱">
              {steps.slice(0, step).map((move, index) => <li key={move.notation}>{index + 1}. {move.notation} {move.reply?.notation}</li>)}
            </ol>}
          </>}
        </div>
      </dialog>
    </>
  );
}
