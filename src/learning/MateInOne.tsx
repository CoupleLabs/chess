import { PracticeBoard } from './Question';
import { missedMate, puzzles, tryMove, type MateProgress } from './matePuzzles';
import type { PracticeJournal } from './practiceJournal';

interface Props {
  record?: PracticeJournal['record'];
  progress: MateProgress;
  onProgress: (next: MateProgress) => void;
}

export function MateInOne({ progress, onProgress, record }: Props) {
  const { level, wins } = progress;
  const puzzle = puzzles[level];
  const position = wins[level] && tryMove(puzzle, wins[level]);
  const last = level === puzzles.length - 1;
  const objective = '一手将死对方';
  return <>
    <div className="section-title">
      <h1>一步杀</h1>
      <p>第 {level + 1} 关 · {puzzle.title} · 执{puzzle.side === 'white' ? '白' : '黑'}</p>
    </div>
    <PracticeBoard key={puzzle.id} position={position} wrongMove={missedMate}
      task={{ ...puzzle, kind: 'board', topic: puzzle.title, prompt: objective, why: puzzle.explanation,
        accepts: (_, result) => result.isCheckmate }}
      onAttempt={({ move }, correct, assistance) => {
        record?.('mate/' + puzzle.id, correct, assistance);
        if (correct) onProgress({ level, wins: [...wins, { from: move.from, to: move.to }] });
      }}>
      <div className="phase"><strong>一步杀挑战</strong><span>已通关 {wins.length} / {puzzles.length}</span></div>
      <progress value={wins.length} max={puzzles.length} aria-label="一步杀通关进度" />
      <h2>{position ? (last ? '全部通关' : '将死，本关通过') : objective}</h2>
      <p>{position ? puzzle.explanation : '选择己方棋子走一步，让对方的王受到攻击，并且无法解围。'}</p>
      {position && <button className="action" onClick={() => onProgress(last ? { level: 0, wins: [] } : { level: level + 1, wins })}>
        {last ? '重新闯关' : '下一关'} →
      </button>}
    </PracticeBoard>
  </>;
}
