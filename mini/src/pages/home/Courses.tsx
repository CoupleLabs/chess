import { Strip, Guide } from './Sky';
import Taro from '@tarojs/taro';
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
  const [review, select] = useState<number | null>(null);
  const [hint, showHint] = useState(false);
  const [grid, showGrid] = useState(false);
  const frontier = two ? pair.level : one.level;
  const level = review ?? frontier,
    bank = two ? twoMovePuzzles : puzzles,
    puzzle = bank[level];
  const line = pair.lines[level],
    defense = two && line ? afterReply(puzzle, line) : null;
  const attempt = two ? line?.finish : one.wins[level];
  const start = { board: defense?.newBoard ?? puzzle.board, side: puzzle.side };
  const won = attempt && tryMove(start, attempt, defense?.move);
  return (
    <>
      <View className="section-top">
        <Strip
          items={bank.map((_, i) => String(i + 1))}
          steps
          active={level}
          limit={frontier}
          choose={(i) => {
            select(i === frontier ? null : i);
            showHint(false);
          }}
        />
        <Button onClick={() => showGrid(!grid)}>{grid ? '收起' : '全部'}</Button>
      </View>
      {grid && (
        <View className="step-grid">
          {bank.map((item, i) => (
            <Button
              key={item.id}
              className={level === i ? 'primary' : ''}
              disabled={i > frontier}
              onClick={() => {
                select(i === frontier ? null : i);
                showHint(false);
                showGrid(false);
              }}
            >
              {i + 1}
            </Button>
          ))}
        </View>
      )}
      <View className="bar">
        <Text className="title">{puzzle.title}</Text>
        <Text>{puzzle.side === 'white' ? '白方走' : '黑方走'}</Text>
      </View>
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
      {!won && (
        <>
          <Guide text={hint ? puzzle.hint : two && !line ? '两步内将死对方' : '一步将死对方'} />
          <Button className="primary" onClick={() => showHint(!hint)}>
            {hint ? '收起提示' : '看提示'}
          </Button>
        </>
      )}
      {won && (
        <>
          <Text>{puzzle.explanation}</Text>
          <Button
            className="primary"
            onClick={async () => {
              if (review !== null) {
                select(null);
                return;
              }
              const last = level + 1 === bank.length;
              if (
                last &&
                !(
                  await Taro.showModal({
                    title: '重新闯关？',
                    content: '将清空这组精选关卡的进度，回到第一关。',
                  })
                ).confirm
              )
                return;
              showHint(false);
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
            {review !== null ? '回到当前关' : level + 1 === bank.length ? '重新闯关' : '下一关'}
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
      <Strip
        items={openingIds.map((key) => openings[key].title)}
        active={openingIds.indexOf(id)}
        choose={(i) => {
          saveActiveOpening(openingIds[i], 'default', storage);
          choose(openingIds[i]);
        }}
      />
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
