import { Steps } from '../../components/Sky';
import { legalMoveSound, type ChessSound } from '../../audio/chessSounds';
import type { SaveStorage } from '../../account/contracts';
import { useMemo, useState, type ReactNode } from 'react';
import { BoardView } from '../../components/BoardView';
import { ChessEngine } from '../../engine';
import { positionsEqual, type Position } from '../../types';
import { PracticeBoard } from '../Question';
import type { Assistance, PracticeJournal } from '../practiceJournal';
import { advanceMate, savedHistory, continuations, explainMate, mateCatalog, matePosition, type CatalogPuzzle } from './mateCatalog';
import { mateBankKey, depthLabels, motifs, pieceLabels, type Finisher, type MateDepth } from './mateGroups';
import { isTheme, mateThemes, type Theme } from './mateThemes';
import { useMateProgress, firstScore } from './mateProgress';
import { MateChallenge } from './MateChallenge';
import { readSetting, writeSetting } from './storage';

type Group = Finisher | Theme | 'challenge';
interface Props {
  learner: string; storage?: SaveStorage; depth: MateDepth; piece: Group;
  picker?: (group: Group) => ReactNode; record?: PracticeJournal['record']; targetId?: string;
}
const nameOf = (p: Position) => String.fromCharCode(97 + p.col) + (8 - p.row);
const describe = (uci: string) => uci.slice(0, 2) + ' → ' + uci.slice(2);

export default function CatalogMate({ learner, storage, depth, piece, picker, record, targetId }: Props) {
  const progress = useMateProgress(learner, depth, storage, record);
  const target = targetId && depth === 1 ? mateCatalog.find(p => p.depth === 1 && p.id === targetId) : undefined;
  const group = target?.piece ?? piece;
  if (group === 'challenge') return <>
    {picker?.(group)}
    <MateChallenge attempt={progress.attempt} />
  </>;
  return <Practice key={group} learner={learner} storage={storage} depth={depth} group={group}
    picker={picker?.(group)} target={target} progress={progress} />;
}

function Practice({ learner, storage, depth, group, picker, target, progress }: {
  learner: string; storage?: SaveStorage; depth: MateDepth; group: Exclude<Group, 'challenge'>;
  picker: ReactNode; target?: CatalogPuzzle; progress: ReturnType<typeof useMateProgress>;
}) {
  const { entry, attempt, retry } = progress;
  const theme = isTheme(group) ? mateThemes[group] : undefined;
  const pool = useMemo(() => theme
    ? theme.pairs[depth].flat().map(id => mateCatalog.find(p => p.id === id)!)
    : mateCatalog.filter(p => p.depth === depth && p.piece === group), [depth, group, theme]);
  const key = (isTheme(group) ? 'chess.mate-bank.' + depth + '.' + group : mateBankKey(depth, group)) + '.current';
  const [savedId, setId] = useState(() => target?.id ?? readSetting(learner, key, '', storage));
  // A report link should offer a fresh board even after a win. Keep the
  // stored solution and completion mark untouched until a new win.
  const [review, setReview] = useState(!!target);
  const index = Math.max(0, pool.findIndex(p => p.id === savedId));
  const puzzle = pool[index];
  const history = review ? [] : savedHistory(puzzle, entry(puzzle));
  const done = pool.filter(p => entry(p)?.done).length;
  function choose(id: string) {
    setReview(false);
    setId(id);
    writeSetting(learner, key, id, storage);
  }
  const stage = (i: number) => i % 2 ? '变式' : '练习';
  return <>
    <div className="bank-heading bank-controls mate-controls">{picker}{target?.id===puzzle.id&&<strong>周报重练</strong>}<label className="course-select">选题
      <select value={puzzle.id} onChange={e => choose(e.target.value)}>
        {pool.map((p, i) => <option key={p.id} value={p.id}>{i + 1}{theme && ' ' + stage(i)} · 执{p.side === 'white' ? '白' : '黑'} · {p.rating}{entry(p)?.done ? ' ✓' : ''}</option>)}
      </select></label></div>
    <Steps count={pool.length} index={index} unit="题" done={i=>!!entry(pool[i])?.done}
      describe={i=>(pool[i].side==='white'?'白':'黑')+' '+pool[i].rating} choose={i=>choose(pool[i].id)}/>
    <MateBoard fromReport={target?.id===puzzle.id} key={puzzle.id} puzzle={puzzle} history={history} count={done} total={pool.length}
      attempt={(next, assistance) => {
        attempt(puzzle, next, assistance);
        if (next) setReview(false);
      }} retry={() => retry(puzzle)} next={() => choose(pool[(index + 1) % pool.length].id)}
      topic={theme && theme.name + ' · ' + stage(index)}
      clue={theme && (index % 2 ? '换个局面，还能用同样的方法将死吗？' : theme.clue)}>
      {theme && <div className="mate-rates">
        <span>首见独立答对 {firstScore(pool, entry)}</span>
        <span>学过同难度配对题后 {firstScore(pool, entry, true)}</span>
      </div>}
    </MateBoard>
  </>;
}

function MateBoard({ puzzle, fromReport, history, count, total, attempt, retry, next, topic, clue, children }: {
  puzzle: CatalogPuzzle; fromReport:boolean; history: string[]; count: number; total: number;
  attempt: (moves: string[] | null, assistance: Assistance) => void; retry: () => void; next: () => void;
  topic?: string; clue?: string; children: ReactNode;
}) {
  const [selected, select] = useState<Position | null>(null);
  const [feedback, setFeedback] = useState('');
  const [hint, showHint] = useState<'unused' | 'shown' | 'hidden'>('unused');
  const { board, result } = useMemo(() => matePosition(puzzle, history), [puzzle, history]);
  const lastMove = result?.move ?? null;
  const legal = selected ? ChessEngine.getValidMoves(board, selected, lastMove) : [];
  const solved = !!result?.isCheckmate;
  const side = puzzle.side, opponent = side === 'white' ? 'black' : 'white';
  const candidates = continuations(puzzle, history);
  const remaining = puzzle.depth - Math.floor(history.length / 2);
  const prompt = '在 ' + remaining + ' 手内' + (topic ? '' : '用' + pieceLabels[puzzle.piece]) + '将死';
  const heading = <>
    <div className="phase mate-phase"><strong>{topic ?? pieceLabels[puzzle.piece] + ' · ' + depthLabels[puzzle.depth]}</strong><span>执{side === 'white' ? '白' : '黑'}</span>
      <small>本组已完成 {count} / {total}</small>
    </div>
    <h2>{solved ? '将死，本题通过' : prompt}</h2>
    <p>{solved ? explainMate(board, side) : clue ?? motifs[puzzle.piece]}</p>
    {children}
  </>;
  if (puzzle.depth === 1 && !solved) {
    return <PracticeBoard task={{
      kind: 'board', board, side, topic: '一步杀', prompt, why: '',
      accepts: ({ from, to }) => !!advanceMate(puzzle, history, nameOf(from) + nameOf(to)),
    }} onAttempt={({ move }, correct, assistance) => {
      attempt(correct ? [nameOf(move.from) + nameOf(move.to)] : null, assistance);
    }}>{heading}</PracticeBoard>;
  }
  function click(to: Position): ChessSound | void {
    if (solved) return;
    if (board[to.row][to.col]?.color === side) { select(positionsEqual(selected, to) ? null : to); return; }
    if (!selected) return;
    if (!legal.some(p => positionsEqual(p, to))) { setFeedback('这个落点不合法。'); return 'invalid'; }
    const move = nameOf(selected) + nameOf(to);
    select(null);
    const next = advanceMate(puzzle, history, move);
    attempt(next, hint === 'unused' ? 'none' : 'hint');
    if (!next) {
      setFeedback('这步无法保证在剩余 ' + remaining + ' 手内用' + pieceLabels[puzzle.piece] + '完成将死。');
      return 'invalid';
    }
    setFeedback('');
    showHint('unused');
    return next.length === 2 * puzzle.depth - 1 ? 'finish' : legalMoveSound(board, selected, to);
  }
  return <div className="lesson-layout"><div className="study-board-slot"><BoardView flipped={side === 'black'} onSquareClick={click} state={{
    board, currentTurn: solved ? opponent : side, lastMove, selectedSquare: selected, validMoves: legal,
    isCheck: result?.isCheck ?? ChessEngine.isInCheck(board, side), isCheckmate: solved, isStalemate: false, winner: solved ? side : null,
  }} /></div>
    <section className="lesson-panel">
      {heading}
      {history.length > 0 && <p aria-label="实走记录">{history.map(describe).join('，')}</p>}
      <div role="status" className="feedback">{feedback}</div>
      {solved ? <div className="mate-actions">{fromReport?<button className="action" onClick={()=>{location.hash='week'}}>完成并返回周报</button>:<button className="action" onClick={next}>下一题 →</button>} <button className="hint-button" onClick={() => { retry(); showHint('unused'); }}>重练本题</button></div> :
        <><button className="action secondary" aria-expanded={hint === 'shown'} onClick={() => showHint(hint === 'shown' ? 'hidden' : 'shown')}>{hint === 'shown' ? '收起提示' : '看提示'}</button>
          {hint === 'shown' && <p>试算 {describe(candidates[0][history.length])}。</p>}</>}
    </section>
  </div>;
}
