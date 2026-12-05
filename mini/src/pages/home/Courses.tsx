import { useState } from 'react';
import { Button, Text, View } from '@tarojs/components';
import { Board } from './Board';
import { type SaveStorage } from '../../../../src/account/contracts';
import {
  openingIds,
  openings,
  positionAfter,
  readActiveOpening,
  readProgress,
  saveActiveOpening,
  saveProgress,
  square,
  type Opening,
} from '../../../../src/learning/openings';
import { positionsEqual } from '../../../../src/types';
import {
  puzzles,
  readMateProgress,
  saveMateProgress,
  tryMove,
  missedMate,
} from '../../../../src/learning/matePuzzles';
import {
  afterReply,
  analyzeFirst,
  twoMovePuzzles,
  readTwoMoveProgress,
  saveTwoMoveProgress,
} from '../../../../src/learning/twoMovePuzzles';

export function Tactics({ storage, two }: { storage: SaveStorage; two: boolean }) {
  const one = readMateProgress('default', storage),
    pair = readTwoMoveProgress('default', storage);
  const level = two ? pair.level : one.level,
    bank = two ? twoMovePuzzles : puzzles,
    puzzle = bank[level];
  const line = pair.lines[level],
    defense = two && line ? afterReply(puzzle, line) : null;
  const attempt = two ? line?.finish : one.wins[level];
  const start = { board: defense?.newBoard ?? puzzle.board, side: puzzle.side };
  const won = attempt && tryMove(start, attempt, defense?.move);
  return (
    <>
      <Text className="title">{puzzle.title}</Text>
      <Text>{puzzle.hint}</Text>
      <Board
        key={puzzle.title + String(!!defense)}
        board={won?.newBoard || start.board}
        side={puzzle.side}
        lastMove={defense?.move}
        disabled={!!won}
        onMove={(move, result) => {
          if (two && !line) {
            const analysis = analyzeFirst(result);
            if (!analysis.forced) return { sound: 'invalid', message: '对手仍有解法，请再试一步。' };
            saveTwoMoveProgress(
              { level, lines: [...pair.lines, { first: move, reply: analysis.replies[0] }] },
              'default',
              storage,
            );
            return;
          }
          if (!result.isCheckmate) return { sound: 'invalid', message: missedMate(result) };
          if (two)
            saveTwoMoveProgress(
              { level, lines: [...pair.lines.slice(0, level), { ...line, finish: move }] },
              'default',
              storage,
            );
          else saveMateProgress({ level, wins: [...one.wins, move] }, 'default', storage);
        }}
      />
      {won && (
        <>
          <Text>{puzzle.explanation}</Text>
          <Button
            onClick={() => {
              const last = level + 1 === bank.length;
              if (two)
                saveTwoMoveProgress(
                  { level: last ? 0 : level + 1, lines: last ? [] : pair.lines },
                  'default',
                  storage,
                );
              else
                saveMateProgress(
                  { level: last ? 0 : level + 1, wins: last ? [] : one.wins },
                  'default',
                  storage,
                );
            }}
          >
            {level + 1 === bank.length ? '重新闯关' : '下一关'}
          </Button>
        </>
      )}
    </>
  );
}

export function Openings({ storage }: { storage: SaveStorage }) {
  const [id, choose] = useState(() => readActiveOpening('default', storage));
  const course: Opening = openings[id],
    p = readProgress(id, 'default', storage),
    step = course.steps[p.step];
  const position = positionAfter(course, p.step),
    side = course.initialWhiteMove ? 'black' : 'white';
  return (
    <>
      <View className="courses">
        {openingIds.map((key) => (
          <Button
            key={key}
            onClick={() => {
              saveActiveOpening(key, 'default', storage);
              choose(key);
            }}
          >
            {openings[key].title}
          </Button>
        ))}
      </View>
      <Text className="title">{course.title}</Text>
      <Text>
        {step
          ? p.phase === 'guided'
            ? step.title + ' · ' + step.from + ' → ' + step.to
            : '独立挑战 · 走出下一手'
          : course.summary}
      </Text>
      <Board
        key={id + p.phase + p.step}
        board={position.board}
        side={side}
        lastMove={position.lastMove}
        disabled={!step}
        onMove={(move) => {
          if (!positionsEqual(move.from, square(step.from)) || !positionsEqual(move.to, square(step.to)))
            return { sound: 'invalid', message: '换条路试试。' };
          const next = p.step + 1;
          saveProgress(
            id,
            {
              ...p,
              step: next,
              mastered: p.mastered || (p.phase === 'challenge' && next === course.steps.length),
            },
            'default',
            storage,
          );
          if (next === course.steps.length) return { sound: 'finish' };
        }}
      />
      {!step && (
        <Button
          onClick={() =>
            saveProgress(
              id,
              { ...p, phase: p.phase === 'guided' ? 'challenge' : 'guided', step: 0 },
              'default',
              storage,
            )
          }
        >
          {p.phase === 'guided' ? '开始独立挑战' : '重新跟练'}
        </Button>
      )}
    </>
  );
}
