import { useEffect, useMemo, useRef, useState } from 'react';
import { PracticeBoard } from '../Question';
import { coordinates } from '../courseTasks';
import { mateCatalog, matePosition, type CatalogPuzzle } from './mateCatalog';
import type { useMateProgress } from './mateProgress';

const bands = [400, 600, 800, 1000, 1200, 1400];
function shuffle(min: number) {
  const pool = mateCatalog.filter(p => p.depth === 1 && p.rating >= min && p.rating < min + 200);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

interface Round {
  deck: CatalogPuzzle[];
  deadline: number;
  answered: number;
  correct: number;
  last?: boolean;
  end?: string;
}

export function MateChallenge({ attempt }: Pick<ReturnType<typeof useMateProgress>, 'attempt'>) {
  const [min, setMin] = useState(bands[0]);
  const [round, setRound] = useState<Round>();
  const [seconds, setSeconds] = useState(180);
  const panel = useRef<HTMLDivElement>(null);
  const deadline = round && !round.end ? round.deadline : undefined;
  const puzzle = round && !round.end ? round.deck[round.answered] : undefined;
  const board = useMemo(() => puzzle && matePosition(puzzle, []).board, [puzzle]);
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      if (left <= 0) {
        setRound(current => current && !current.end ? { ...current, end: '时间到' } : current);
      } else setSeconds(left);
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);
  useEffect(() => {
    if (puzzle) panel.current?.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')?.focus();
  }, [puzzle]);

  function start() {
    setSeconds(180);
    setRound({ deck: shuffle(min), deadline: Date.now() + 180_000, answered: 0, correct: 0 });
  }
  const score = round && <div className="mate-score">
    <strong>答对 {round.correct} / {round.answered} 题</strong>
    <strong>准确率 {round.answered ? Math.round(100 * round.correct / round.answered) + '%' : '—'}</strong>
  </div>;
  if (!round || !puzzle || !board) return <section className="lesson-panel mate-brief">
    <div className="phase"><strong>一步杀 · 3 分钟挑战</strong></div>
    <h2 role="status">{round?.end ?? '准备好了吗？'}</h2>
    {score}
    <p>每题只走一次，合法落子后自动换题。没有提示，答对会点亮题库进度，成绩不影响地图晋级。</p>
    <label className="course-select">题目难度
      <select value={min} onChange={e => setMin(Number(e.target.value))}>
        {bands.map(b => <option key={b} value={b}>{b}–{b + 199}</option>)}
      </select>
    </label>
    <button className="action" onClick={start}>{round ? '再来一轮' : '开始挑战'}</button>
  </section>;
  return <div className="mate-round" ref={panel}>
    <PracticeBoard key={puzzle.id} exam task={{
      kind: 'board', board, side: puzzle.side, topic: '一步杀', prompt: '一手将死对方', why: '',
      accepts: (_, result) => result.isCheckmate,
    }} onAttempt={({ move }, correct) => {
      // A throttled background tab may deliver a move before the timer ticks.
      if (Date.now() >= round.deadline) {
        setRound({ ...round, end: '时间到' });
        return;
      }
      attempt(puzzle, correct ? [coordinates(move).replace('–', '')] : null, 'none');
      const answered = round.answered + 1;
      setRound({ ...round, answered, correct: round.correct + Number(correct), last: correct,
        end: answered === round.deck.length ? '本组全部完成' : undefined });
    }}>
      <div className="phase"><strong>第 {round.answered + 1} 题 · 执{puzzle.side === 'white' ? '白' : '黑'}</strong>
        <span role="timer" aria-label="剩余时间">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
      </div>
      <h2>一手将死对方</h2>
      {score}
      <div role="status">{round.last === undefined ? '只算第一次合法落子' : round.last ? '上一题答对了！' : '上一题没有将死，继续加油！'}</div>
      <button className="hint-button" onClick={() => setRound({ ...round, end: '本轮结束' })}>结束挑战</button>
    </PracticeBoard>
  </div>;
}
