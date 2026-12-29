import { Strip, Badge, Guide } from './Sky';
import { useState } from 'react';
import { Button, Text, View } from '@tarojs/components';
import { type SaveStorage } from '../../../../src/account/contracts';
import { stages, worldTrail, coordinates, type Task } from '../../../../src/learning/curriculum';
import {
  readBook,
  saveBook,
  recordExamAnswer,
  startExam,
  accessibleStage,
  retryTask,
  score,
  passed,
  addMistakes,
  type Answer,
} from '../../../../src/learning/assessment';
import { Board } from './Board';
import { MapView } from './Map';

function Question({
  task,
  answer,
  disabled,
}: {
  task: Task;
  answer: (a: Answer) => void;
  disabled: boolean;
}) {
  return (
    <>
      <Text className="title">{task.topic}</Text>
      <Guide text={task.prompt}/>
      {task.kind === 'choice' ? (
        task.options.map((text, i) => (
          <Button key={i} disabled={disabled} onClick={() => answer({ text, correct: i === task.answer })}>
            {text}
          </Button>
        ))
      ) : (
        <Board
          board={task.board}
          side={task.side}
          disabled={disabled}
          onMove={(move, result) => {
            const correct = task.accepts(move, result);
            answer({ text: coordinates(move), correct });
            return { sound: correct ? 'finish' : 'invalid' };
          }}
        />
      )}
    </>
  );
}
export function Academy({ storage }: { storage: SaveStorage }) {
  const book = readBook('default', storage),
    reached = accessibleStage(book);
  const save = (next: typeof book) => saveBook('default', next, storage);
  const [world, setWorld] = useState(true),
    [taskKey, pick] = useState(''),
    [feedback, setFeedback] = useState('');
  const [bag, setBag] = useState<'mistakes' | 'scores' | null>(null),
    [page, turn] = useState(0);
  const [finished, finish] = useState(false);
  function practice(key: string) {
    pick(key);
    setFeedback('');
    finish(false);
  }
  const draft = book.draft,
    stage = stages[book.stage],
    chapter = stage.chapters.find((c) => c.id === book.chapter) ?? stage.chapters[0];
  if (draft) {
    const index = draft.answers.length,
      task = stages[draft.stage].exam[draft.questions[index]];
    return (
      <>
        <Text>
          城堡验收 · 第 {index + 1} / {draft.questions.length} 题
        </Text>
        <Question
          key={draft.attemptId + ':' + index}
          task={task}
          disabled={false}
          answer={(answer) => {
            const next = recordExamAnswer(book, answer);
            save(next);
            if (!next.draft) {
              turn(next.results.length - 1);
              setBag('scores');
            }
          }}
        />
      </>
    );
  }
  if (taskKey) {
    const task = retryTask(taskKey);
    if (task)
      return (
        <>
          <Question
            key={taskKey}
            task={task}
            disabled={finished}
            answer={(answer) => {
              setFeedback((answer.correct ? '答对了。' : '再试一次。') + task.why);
              finish(answer.correct);
              if (bag === 'mistakes') {
                if (answer.correct) save({ ...book, mistakes: book.mistakes.filter((k) => k !== taskKey) });
              } else if (answer.correct) {
                const [stage, , id] = taskKey.split('/');
                save({ ...book, learned: [...new Set([...book.learned, stage + '-' + id])] });
              } else save({ ...book, mistakes: addMistakes(book.mistakes, [taskKey]) });
            }}
          />
          <Text>{feedback}</Text>
          <Button onClick={() => pick('')}>{bag ? '返回背包' : '返回地图'}</Button>
        </>
      );
  }
  if (bag) {
    const count = bag === 'scores' ? book.results.length : book.mistakes.length;
    const i = Math.min(page, Math.max(0, count - 1)),
      result = book.results[i],
      mistake = book.mistakes[i];
    return (
      <>
        <View className="courses">
          <Button
            onClick={() => {
              setBag('mistakes');
              turn(0);
            }}
          >
            错题
          </Button>
          <Button
            onClick={() => {
              setBag('scores');
              turn(0);
            }}
          >
            成绩
          </Button>
        </View>
        {count === 0 ? (
          <Guide text={bag==='scores'?'完成一次城堡验收后，就能查看分数。':'错题本已经清空啦！'}/>
        ) : bag === 'scores' ? (
          <>
            <Text className="title">
              {stages[result.stage].name} · {score(result)} 分
            </Text>
            <Text>{passed(result) ? '已通过' : '待巩固'}</Text>
            {result.questions.map((id, n) => (
              <Text key={id}>
                {result.answers[n].correct ? '✓' : '×'} {stages[result.stage].exam[id].topic} ·{' '}
                {result.answers[n].text}
              </Text>
            ))}
          </>
        ) : (
          <>
            <Text>{retryTask(mistake)?.prompt}</Text>
            <Button onClick={() => practice(mistake)}>重练此题</Button>
          </>
        )}
        {count > 1 && (
          <View className="courses">
            <Button disabled={!i} onClick={() => turn(i - 1)}>
              上一页
            </Button>
            <Button disabled={i === count - 1} onClick={() => turn(i + 1)}>
              下一页
            </Button>
          </View>
        )}
        <Button onClick={() => setBag(null)}>返回地图</Button>
      </>
    );
  }
  function enter(i: number) {
    save({ ...book, stage: i, chapter: i === book.stage ? chapter.id : stages[i].chapters[0].id });
    setWorld(false);
  }
  const pins = world
    ? stages.map((s, i) => ({
        name: s.region,
        point: worldTrail[i],
        locked: i > reached,
        enter: () => enter(i),
      }))
    : [
        ...chapter.stations.map((id, i) => ({
          name: stage.practice[id].topic,
          point: chapter.trail[i],
          enter: () => practice(book.stage + '/practice/' + id),
        })),
        {
          name: '城堡验收',
          point: chapter.trail[chapter.stations.length],
          enter: () => save({ ...book, draft: startExam(book.stage, book.results) }),
        },
      ];
  return (
    <>
      <View className="bar">
        <Text>{world ? '世界地图' : chapter.title}</Text>
        <Button
          onClick={() => {
            turn(0);
            setBag('mistakes');
          }}
        >
          <Badge icon={3}/> 背包
        </Button>
      </View>
      {world && <Strip items={stages.map(s=>s.name)} active={book.stage} limit={reached} choose={enter}/>}
      <MapView key={world ? 'world' : chapter.id + stage.name} pins={pins} />
      {world && <Button className="primary" onClick={()=>enter(book.stage)}>继续冒险 · {stage.region}</Button>}
      {!world && (
        <View className="courses">
          {stage.chapters.map((c) => (
            <Button key={c.id} onClick={() => save({ ...book, chapter: c.id })}>
              {c.title}
            </Button>
          ))}
          <Button onClick={() => setWorld(true)}>世界地图</Button>
        </View>
      )}
    </>
  );
}
