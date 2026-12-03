import type { SaveStorage } from '../../account/contracts';
import { useMemo, useState, type ReactNode } from 'react';
import { BoardView } from '../../components/BoardView';
import { ChessEngine } from '../../engine';
import { positionsEqual, type Position } from '../../types';
import { continuations, explainMate, mateCatalog, matePosition, type CatalogPuzzle } from './mateCatalog';
import { depthLabels, motifs, pieceLabels, type Finisher, type MateDepth } from './mateGroups';
import { readSetting, writeSetting } from './storage';

interface Props { learner: string; storage?: SaveStorage; depth: MateDepth; piece: Finisher; picker?: ReactNode }
interface Entry { history: string[]; done: boolean }
const nameOf = (p: Position) => String.fromCharCode(97 + p.col) + (8 - p.row);
const describe = (uci: string) => uci.slice(0, 2) + ' → ' + uci.slice(2);

export default function CatalogMate({ learner, storage, depth, piece, picker }: Props) {
  const pool = useMemo(() => mateCatalog.filter(p => p.depth === depth && p.piece === piece), [depth, piece]);
  const key = 'chess.mate-bank.' + depth + piece;
  const [savedId, setId] = useState(() => readSetting(learner, key + '.current', '', storage));
  const [entries, setEntries] = useState(() => readSetting<Record<string, Entry>>(learner, key, {}, storage));
  const index = Math.max(0, pool.findIndex(p => p.id === savedId));
  const puzzle = pool[index];
  const saved = entries[puzzle.id];
  const prefix = Array.isArray(saved?.history) ? saved.history : [];
  const history = continuations(puzzle, prefix).length && (prefix.length % 2 === 0 || prefix.length === depth * 2 - 1) ? prefix : [];
  const done = pool.filter(p => entries[p.id]?.done).length;
  function choose(id: string) {
    setId(id);
    writeSetting(learner, key + '.current', id, storage);
  }
  function play(next: string[]) {
    const value = { ...entries, [puzzle.id]: { history: next, done: saved?.done || next.length === depth * 2 - 1 } };
    setEntries(value);
    writeSetting(learner, key, value, storage);
  }
  return <>
    <div className="bank-heading bank-controls">{picker}<label className="course-select">选题
      <select value={puzzle.id} onChange={e => choose(e.target.value)}>
        {pool.map((p, i) => <option key={p.id} value={p.id}>{i + 1} · 执{p.side === 'white' ? '白' : '黑'} · {p.rating}{entries[p.id]?.done ? ' ✓' : ''}</option>)}
      </select></label></div>
    <MateBoard key={puzzle.id} puzzle={puzzle} history={history} count={done} total={pool.length} play={play} next={() => choose(pool[(index + 1) % pool.length].id)} />
  </>;
}

function MateBoard({ puzzle, history, count, total, play, next }: {
  puzzle: CatalogPuzzle; history: string[]; count: number; total: number; play: (moves: string[]) => void; next: () => void;
}) {
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [hint, showHint] = useState(false);
  const { board, result } = useMemo(() => matePosition(puzzle, history), [puzzle, history]);
  const lastMove = result?.move ?? null;
  const legal = selected ? ChessEngine.getValidMoves(board, selected, lastMove) : [];
  const solved = !!result?.isCheckmate;
  const side = puzzle.side, opponent = side === 'white' ? 'black' : 'white';
  const candidates = continuations(puzzle, history);
  const remaining = puzzle.depth - Math.floor(history.length / 2);
  function click(to: Position) {
    if (solved) return;
    if (board[to.row][to.col]?.color === side) { select(positionsEqual(selected, to) ? null : to); return; }
    if (!selected) return;
    if (!legal.some(p => positionsEqual(p, to))) { setFeedback('这个落点不合法。'); return; }
    const move = nameOf(selected) + nameOf(to);
    select(null);
    const line = candidates.find(line => line[history.length] === move);
    if (!line) {
      setFeedback('这步无法保证在剩余 ' + remaining + ' 手内用' + pieceLabels[puzzle.piece] + '完成将死。');
      return;
    }
    const reply = line[history.length + 1];
    play([...history, move, ...(reply ? [reply] : [])]);
    setFeedback('');
    showHint(false);
  }
  return <div className="lesson-layout"><div className="study-board-slot"><BoardView flipped={side === 'black'} onSquareClick={click} state={{
    board, currentTurn: solved ? opponent : side, lastMove, selectedSquare: selected, validMoves: legal,
    isCheck: result?.isCheck ?? ChessEngine.isInCheck(board, side), isCheckmate: solved, isStalemate: false, winner: solved ? side : null,
  }} /></div>
    <section className="lesson-panel">
      <div className="phase"><strong>{pieceLabels[puzzle.piece]} · {depthLabels[puzzle.depth]}</strong><span>执{side === 'white' ? '白' : '黑'}</span></div>
      <small>本组已完成 {count} / {total}</small>
      <h2>{solved ? '将死，本题通过' : '在 ' + remaining + ' 手内用' + pieceLabels[puzzle.piece] + '将死'}</h2>
      <p>{solved ? explainMate(board, side) : motifs[puzzle.piece]}</p>
      {history.length > 0 && <p aria-label="实走记录">{history.map(describe).join('，')}</p>}
      <div role="status" className="feedback">{feedback}</div>
      {solved ? <><button className="action" onClick={next}>下一题 →</button> <button className="hint-button" onClick={() => { play([]); showHint(false); }}>重练本题</button></> :
        <><button className="action secondary" aria-expanded={hint} onClick={() => showHint(!hint)}>{hint ? '收起提示' : '看提示'}</button>
          {hint && <p>试算 {describe(candidates[0][history.length])}。</p>}</>}
    </section>
  </div>;
}
