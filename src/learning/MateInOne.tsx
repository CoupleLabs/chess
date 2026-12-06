import { MateChallenge } from './MateChallenge';
import { missedMate, puzzles, tryMove, type MateProgress } from './matePuzzles';

interface Props {
  record?: (task: string, correct: boolean) => void;
  progress: MateProgress;
  onProgress: (next: MateProgress) => void;
}

export function MateInOne({ progress, onProgress, record }: Props) {
  const { level, wins } = progress;
  const puzzle = puzzles[level];
  return <MateChallenge title="一步杀" puzzle={puzzle} level={level} total={puzzles.length} completed={wins.length}
    position={wins[level] && tryMove(puzzle, wins[level])} objective="一手将死对方"
    instruction="选择己方棋子走一步，让对方的王受到攻击，并且无法解围。" hint={puzzle.hint}
    onMove={(attempt, result) => {
      record?.('mate/' + puzzle.id, result.isCheckmate);
      if (!result.isCheckmate) return missedMate(result);
      onProgress({ level, wins: [...wins, attempt] });
      return '';
    }}
    onNext={() => onProgress(level === puzzles.length - 1 ? { level: 0, wins: [] } : { level: level + 1, wins })} />;
}
