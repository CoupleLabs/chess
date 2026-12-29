import { moveSound, type ChessSound } from '../audio/chessSounds';
import { useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type MoveResult, type Position } from '../types';
import { tryMove, type Attempt, type Puzzle } from './matePuzzles';

interface Props {
  title: string;
  puzzle: Puzzle;
  level: number;
  total: number;
  completed: number;
  position?: MoveResult | null;
  objective: string;
  instruction: string;
  hint: string;
  onMove: (attempt: Attempt, result: MoveResult) => string;
  onNext: () => void;
  onRetry: () => void;
}

export function MateChallenge({ title, puzzle, level, total, completed, position,
  objective, instruction, hint, onMove, onNext, onRetry }: Props) {
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [showHint, setShowHint] = useState(false);
  const board = position?.newBoard ?? puzzle.board;
  const lastMove = position?.move ?? null;
  const solved = position?.isCheckmate;
  const legal = selected ? ChessEngine.getValidMoves(board, selected, lastMove) : [];
  const opponent = puzzle.side === 'white' ? 'black' : 'white';
  const last = level === total - 1;

  function clickSquare(to: Position): ChessSound | void {
    if (solved) return;
    if (board[to.row][to.col]?.color === puzzle.side) {
      select(positionsEqual(selected, to) ? null : to);
      return;
    }
    if (!selected) return;
    const attempt = { from: selected, to };
    const result = tryMove({ board, side: puzzle.side }, attempt, lastMove);
    if (!result) {
      setFeedback('这枚棋子不能走到这里，请重新选择落点。');
      return 'invalid';
    }
    select(null);
    const message = onMove(attempt, result);
    setFeedback(message);
    return message ? 'invalid' : moveSound(result);
  }

  return <>
    <div className="section-title">
      <h1>{title}</h1>
      <p>第 {level + 1} 关 · {puzzle.title} · 执{puzzle.side === 'white' ? '白' : '黑'}</p>
    </div>
    <div className="lesson-layout">
      <div className="study-board-slot"><BoardView flipped={puzzle.side === 'black'} onSquareClick={clickSquare} state={{
        board, lastMove, currentTurn: solved ? opponent : puzzle.side, selectedSquare: selected, validMoves: legal,
        isCheck: position?.isCheck ?? false, isCheckmate: !!solved, isStalemate: false, winner: solved ? puzzle.side : null,
      }} /></div>
      <section className="lesson-panel">
        <div className="phase"><strong>{title}挑战</strong><span>已通关 {completed} / {total}</span></div>
        <progress value={completed} max={total} aria-label={title + '通关进度'} />
        <h2>{solved ? (last ? '全部通关' : '将死，本关通过') : objective}</h2>
        <p>{solved ? puzzle.explanation : instruction}</p>
        <div role="status" className="feedback">{feedback}</div>
        {solved ? <button className="action" onClick={onNext}>{last ? '重新闯关' : '下一关'} →</button> :
          <><button className="sky-retry" onClick={onRetry}>重试</button><button className="action secondary" aria-expanded={showHint} onClick={() => setShowHint(!showHint)}>{showHint ? '收起提示' : '看提示'}</button>
            {showHint && <p>{hint}</p>}</>}
      </section>
    </div>
  </>;
}
