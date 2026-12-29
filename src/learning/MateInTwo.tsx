import { IntroTrail } from './IntroTrail';
import { useMemo, useState } from 'react';
import type { Position } from '../types';
import { MateChallenge } from './MateChallenge';
import { missedMate, tryMove, type Attempt } from './matePuzzles';
import { afterReply, analyzeFirst, twoMovePuzzles, type TwoMoveProgress } from './twoMovePuzzles';

function describeMove(move: Attempt) {
  const name = (p: Position) => String.fromCharCode(97 + p.col) + (8 - p.row);
  return `${name(move.from)} → ${name(move.to)}`;
}

interface Props {
  progress: TwoMoveProgress;
  onProgress: (next: TwoMoveProgress) => void;
}

export function MateInTwo(props: Props) {
  const { progress, onProgress } = props;
  return (
    <IntroTrail
      level={progress.level}
      puzzles={twoMovePuzzles}
      completed={progress.lines.filter((x) => x.finish).length}
      reset={() => onProgress({ level: 0, lines: [] })}
    >
      {(level, replay, advance, restart) => (
        <TwoRound {...props} level={level} replay={replay} advance={advance} restart={restart} />
      )}
    </IntroTrail>
  );
}
function TwoRound({
  progress: saved,
  onProgress: save,
  level: active,
  replay,
  advance,
  restart,
}: Props & { level: number; replay: boolean; advance: () => void; restart: () => void }) {
  const [trial, setTrial] = useState({ level: active, lines: saved.lines.slice(0, active) });
  const progress = replay ? trial : saved;
  const onProgress = replay ? setTrial : save;
  const { level, lines } = progress;
  const puzzle = twoMovePuzzles[level];
  const line = lines[level];
  const position = useMemo(() => {
    if (!line) return null;
    const defense = afterReply(puzzle, line);
    return line.finish
      ? tryMove({ side: puzzle.side, board: defense.newBoard }, line.finish, defense.move)
      : defense;
  }, [line, puzzle]);

  return (
    <MateChallenge
      key={line ? 'finish' : 'first'}
      onRetry={() => {
        if (line) onProgress({ level, lines: lines.slice(0, level) });
        restart();
      }}
      title="二步杀"
      puzzle={puzzle}
      level={level}
      total={twoMovePuzzles.length}
      completed={saved.lines.filter((entry) => entry.finish).length}
      position={position}
      objective={line ? '第二手：完成将死' : '第一手：创造必杀'}
      instruction={
        line
          ? `对手已应对（${describeMove(line.reply)}）。现在请走出将死的一手。`
          : '走出第一手，让对手无论怎样应对，都无法逃过你下一手的将死。'
      }
      hint={
        line ? '查看对手刚刚走过的两格。找出能将军的棋子，再检查对方能否逃走、吃子或挡住将军。' : puzzle.hint
      }
      onMove={(attempt, result) => {
        if (line) {
          if (!result.isCheckmate) return missedMate(result);
          onProgress({ level, lines: [...lines.slice(0, level), { ...line, finish: attempt }] });
        } else {
          const analysis = analyzeFirst(result);
          if (!analysis.forced) {
            return analysis.escape
              ? `对手可以走 ${describeMove(analysis.escape)}，这样你下一手就无法将死。请重试第一手。`
              : '这步结束了对局，无法形成二步杀。请重试。';
          }
          const reply = analysis.replies[Math.floor(Math.random() * analysis.replies.length)];
          onProgress({ level, lines: [...lines, { first: attempt, reply }] });
        }
        return '';
      }}
      onNext={() => {
        if (!replay && level < twoMovePuzzles.length - 1) save({ level: level + 1, lines });
        advance();
      }}
    />
  );
}
