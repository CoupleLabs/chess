import { useState } from 'react';
import { BoardView } from '../components/BoardView';
import { positionsEqual, type MoveResult } from '../types';
import { coordinates } from './courseTasks';
import { checkedKing, pawnDefences, pawnFork } from './pawnDefences';
import { PracticeBoard } from './Question';
import './pawn-endgame.css';

type Defence = typeof pawnDefences[number];

export function PawnEndgame({ onClose }: { onClose: () => void }) {
  const [line, setLine] = useState<Defence>();
  const [finish, setFinish] = useState<MoveResult>();
  const [completed, setCompleted] = useState<string[]>([]);

  return <section className="academy pawn-endgame">
    <header className="specialty-tools">
      <button className="back-home" onClick={onClose}>← 返回专题</button>
      <strong>王兵残局</strong>
      <small>本轮 {completed.length} / {pawnDefences.length}</small>
      {line && <button className="back-home" autoFocus onClick={() => {
        setLine(undefined);
        setFinish(undefined);
      }}>回到分歧点</button>}
    </header>
    {line ? <PracticeBoard task={line} position={finish}
      wrongMove={() => '这步合法，尚未达成目标。'}
      onAttempt={(result, correct) => {
        if (!correct) return;
        setFinish(result);
        if (!completed.includes(line.topic)) setCompleted([...completed, line.topic]);
      }}>
      <span className="tag">{line.topic} · 黑王 {coordinates(line.lastMove)}</span>
      {finish ? <div role="status">
        <h2>{line.topic}成功 · {coordinates(finish.move)}</h2>
        <p>{line.why}</p>
      </div> : <h2>{line.prompt}</h2>}
    </PracticeBoard> : <DefenceChoice choose={setLine} completed={completed} />}
  </section>;
}

function DefenceChoice({ choose, completed }: { choose: (line: Defence) => void; completed: string[] }) {
  const [notice, setNotice] = useState('');
  return <div className="lesson-layout">
    <div className="study-board-slot">
      <BoardView state={{
        board: pawnFork, currentTurn: 'black', lastMove: null, selectedSquare: checkedKing,
        validMoves: pawnDefences.map(line => line.lastMove.to),
        isCheck: true, isCheckmate: false, isStalemate: false, winner: null,
      }} onSquareClick={to => {
        const line = pawnDefences.find(item => positionsEqual(item.lastMove.to, to));
        if (line) { choose(line); return 'move'; }
        setNotice('黑王已选中，请点有圆点的格子应将。');
      }} />
    </div>
    <section className="lesson-panel">
      <h2>黑王往哪儿躲？</h2>
      <p role="status">{notice || '白兵正在将军。先选黑王的应手，再执白走一步。'}</p>
      <div className="pawn-choices">
        {pawnDefences.map((line, index) => <button key={line.topic} className="action"
          autoFocus={index === 0} onClick={() => choose(line)}>
          {coordinates(line.lastMove)} · {line.topic}{completed.includes(line.topic) && ' ✓'}
        </button>)}
      </div>
    </section>
  </div>;
}
