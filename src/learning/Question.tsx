import type { ChessSound } from '../audio/chessSounds';
import { useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position, type MoveResult } from '../types';
import { coordinates, type Task } from './courseTasks';
import type { Answer } from './assessment';
import { tryMove } from './matePuzzles';

export function Question({ task, exam, onAnswer, onNext }: {
  task: Task; exam: boolean; onAnswer: (answer: Answer) => void; onNext: () => void;
}) {
  const [selected, select] = useState<Position | null>(null);
  const [response, setResponse] = useState<Answer | null>(null);
  const [position, setPosition] = useState<MoveResult | null>(null);
  const [notice, setNotice] = useState('');
  function answer(text: string, correct: boolean) {
    const result = { text, correct };
    setResponse(result);
    setNotice('');
    onAnswer(result);
  }
  function click(to: Position): ChessSound | void {
    if (task.kind !== 'board' || response?.correct) return;
    if (task.board[to.row][to.col]?.color === task.side) {
      select(positionsEqual(selected, to) ? null : to);
      return;
    }
    if (!selected) return;
    const move = { from: selected, to };
    const result = tryMove(task, move, task.lastMove);
    if (!result) { setNotice('这个落点不合法，请重新选择。'); return 'invalid'; }
    select(null);
    const correct = task.accepts(move, result);
    if (correct && !exam) setPosition(result);
    answer(coordinates(move), correct);
    return correct ? 'finish' : 'invalid';
  }
  const panel = <section className="lesson-panel">
    <h2>{task.prompt}</h2>
    {task.kind === 'choice' && <div className="answers">{task.options.map((opt, i) =>
      <button key={opt} disabled={response?.correct} onClick={() => answer(opt, i === task.answer)}>{opt}</button>)}</div>}
    {notice && <p role="status">{notice}</p>}
    {!exam && response && <div role="status" className="feedback"><strong>{response.correct ? '答对了。' : '再试一次。'}</strong>{task.why}</div>}
    {!exam && response?.correct && <button className="action" onClick={onNext}>完成练习 →</button>}
  </section>;
  if (task.kind === 'choice') return panel;
  const opponent = task.side === 'white' ? 'black' : 'white';
  return <div className="lesson-layout"><div className="study-board-slot"><BoardView flipped={task.side === 'black'} onSquareClick={click} state={{
    board: position?.newBoard ?? task.board, currentTurn: position ? opponent : task.side, selectedSquare: selected,
    validMoves: selected ? ChessEngine.getValidMoves(task.board, selected, task.lastMove) : [], lastMove: position?.move ?? task.lastMove ?? null,
    isCheck: position?.isCheck ?? ChessEngine.isInCheck(task.board, task.side), isCheckmate: !!position?.isCheckmate,
    isStalemate: !!position?.isStalemate, winner: position?.isCheckmate ? task.side : null,
  }} /></div>{panel}</div>;
}
