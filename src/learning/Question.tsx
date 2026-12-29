import { useState, type ReactNode } from 'react';
import type { ChessSound } from '../audio/chessSounds';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position, type MoveResult } from '../types';
import { coordinates, type MoveTask, type Task } from './courseTasks';
import type { Answer } from './assessment';
import { tryMove } from './matePuzzles';
import { practiceGuidance } from './practiceHints';
import type { Assistance } from './practiceJournal';

interface BoardProps {
  onRetry?:()=>void;
  task: MoveTask;
  exam?: boolean;
  position?: MoveResult | null;
  onAttempt: (result: MoveResult, correct: boolean, assistance: Assistance) => void;
  wrongMove?: (result: MoveResult) => string;
  children: ReactNode;
}

export function PracticeBoard({ onRetry, task, exam, position, onAttempt, wrongMove, children }: BoardProps) {
  const [selected, select] = useState<Position | null>(null);
  const [notice, setNotice] = useState('');
  const [guide, setGuide] = useState<ReturnType<typeof practiceGuidance>>();
  const [level, setLevel] = useState(0);
  const [moving, setMoving] = useState(false);
  const [assistance, setAssistance] = useState<Assistance>('none');

  function reveal() {
    const solution = guide ?? practiceGuidance(task);
    if (!solution) { setNotice('再检查一下题目目标，试试别的走法。'); return; }
    const next = Math.min(level + 1, 3);
    setGuide(solution);
    setLevel(next);
    setAssistance(next === 3 ? 'demo' : 'hint');
    setNotice('');
    select(null);
    if (next === 3) setMoving(true);
  }

  function click(to: Position): ChessSound | void {
    if (position) return;
    setMoving(false);
    if (task.board[to.row][to.col]?.color === task.side) {
      select(positionsEqual(selected, to) ? null : to);
      setNotice('');
      return;
    }
    if (!selected) return;
    const move = { from: selected, to };
    const result = tryMove(task, move, task.lastMove);
    if (!result) { setNotice('这个落点不合法，请重新选择。'); return 'invalid'; }
    select(null);
    const correct = task.accepts(move, result);
    if (!correct && !exam) {
      setNotice(wrongMove?.(result) ?? '再试一次。');
      // A wrong move reveals the observation without a request for help.
      if (!guide) {
        const solution = practiceGuidance(task);
        if (solution) { setGuide(solution); setLevel(1); }
      }
    } else setNotice('');
    onAttempt(result, correct, assistance);
    return correct ? 'finish' : 'invalid';
  }

  const opponent = task.side === 'white' ? 'black' : 'white';
  const hint = !exam && !position ? guide : undefined;
  const marked = hint && level >= 2 ? (level === 3 ? [hint.from, hint.to] : [hint.from]) : [];
  return <div className="lesson-layout">
    <div className="study-board-slot">
      <BoardView flipped={task.side === 'black'} onSquareClick={click}
        markedSquares={marked}
        cue={hint && level === 2 ? { position: hint.from, label: '试试我' } : undefined}
        animation={hint && moving ? {
          from: hint.from, to: hint.to, durationMs: 680, onLand: () => setMoving(false),
        } : undefined}
        state={{
          board: position?.newBoard ?? task.board, currentTurn: position ? opponent : task.side, selectedSquare: selected,
          validMoves: selected ? ChessEngine.getValidMoves(task.board, selected, task.lastMove) : [], lastMove: position?.move ?? task.lastMove ?? null,
          isCheck: position?.isCheck ?? ChessEngine.isInCheck(task.board, task.side), isCheckmate: !!position?.isCheckmate,
          isStalemate: !!position?.isStalemate, winner: position?.isCheckmate ? task.side : null,
        }} />
    </div>
    <section className="lesson-panel">
      {children}
      {!position && <>
        <div role="status" className="feedback">{notice}{hint?.hints[level - 1]}</div>
        {onRetry&&<button className="sky-retry" onClick={onRetry}>重试</button>}
        {!exam && <button className="action secondary" onClick={reveal}>
          {['看提示', '提示棋子', '看示范', '再看示范'][level]}
        </button>}
      </>}
    </section>
  </div>;
}

export function Question({ task, exam, onAnswer, onNext }: {
  task: Task; exam: boolean; onAnswer: (answer: Answer) => void; onNext: () => void;
}) {
  const [response, setResponse] = useState<Answer | null>(null);
  const [position, setPosition] = useState<MoveResult | null>(null);
  function answer(text: string, correct: boolean, assistance: Assistance) {
    const result = exam ? { text, correct } : { text, correct, assistance };
    setResponse(result);
    onAnswer(result);
  }
  const complete = !exam && response?.correct && <>
    <div role="status" className="feedback"><strong>答对了。</strong>{task.why}</div>
    <button className="action" onClick={onNext}>完成练习 →</button>
  </>;
  if (task.kind === 'choice') return <section className="lesson-panel">
    <h2>{task.prompt}</h2>
    <div className="answers">{task.options.map((opt, i) =>
      <button key={opt} disabled={response?.correct} onClick={() => answer(opt, i === task.answer, 'none')}>{opt}</button>)}</div>
    {!exam && response && !response.correct && <div role="status" className="feedback">再试一次。</div>}
    {complete}
  </section>;
  return <PracticeBoard task={task} exam={exam} position={position} onAttempt={(result, correct, assistance) => {
    if (correct && !exam) setPosition(result);
    answer(coordinates(result.move), correct, assistance);
  }}>
    <h2>{task.prompt}</h2>
    {complete}
  </PracticeBoard>;
}
