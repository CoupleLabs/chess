import { useState, type ReactNode } from 'react';
import { Steps, Sheet } from '../components/Sky';
import type { Puzzle } from './matePuzzles';

// Earlier puzzles are replayed in memory. Only the frontier can write to the saved series.
export function IntroTrail({
  puzzles,
  level,
  completed,
  reset,
  children,
}: {
  puzzles: Puzzle[];
  level: number;
  completed: number;
  reset: () => void;
  children: (active: number, replay: boolean, advance: () => void, restart: () => void) => ReactNode;
}) {
  const [selected, select] = useState(level);
  const [confirm, ask] = useState(false);
  const [attempt, retry] = useState(0);
  const current = Math.min(level, selected);
  const replay = current < level;
  return (
    <>
      <Steps
        count={puzzles.length}
        index={current}
        limit={level}
        choose={select}
        describe={(i) => puzzles[i].title}
        done={(i) => i < completed}
      />
      <div className="sky-question">
        <h1>{puzzles[current].title}</h1>
        <strong>{puzzles[current].side === 'white' ? '白' : '黑'}方走</strong>
      </div>
      <div className="sky-attempt" key={current + ':' + attempt}>
        {children(
          current,
          replay,
          () => (current === puzzles.length - 1 ? ask(true) : select(current + 1)),
          () => retry((v) => v + 1),
        )}
      </div>

      {confirm && (
        <Sheet title="重新闯关？" close={() => ask(false)}>
          <p>将从第一关开始，清空这一组精选题的闯关进度。其他练习和成绩会保留。</p>
          <button onClick={() => ask(false)}>保留进度</button>
          <button
            className="sky-primary"
            onClick={() => {
              ask(false);
              reset();
            }}
          >
            确认重新闯关
          </button>
        </Sheet>
      )}
    </>
  );
}
