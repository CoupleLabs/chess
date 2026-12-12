import { useState } from 'react';
import { stages } from './curriculum';
import type { Specialty } from './courseTasks';
import { recordPractice, type RecordBook } from './assessment';
import { academyKey } from './dailyTasks';
import { Question } from './Question';
import { PawnEndgame } from './PawnEndgame';
import type { PracticeJournal } from './practiceJournal';

function lessons(subject: Specialty) {
  return stages.flatMap((stage, level) => stage.practice.flatMap((task, index) =>
    (task.specialty ?? stage.specialty) === subject ? [{ task, level, index, key: level + '-' + index }] : []));
}

export function SpecialtyLesson({ book, change, record }: { record?: PracticeJournal['record']; book: RecordBook; change: (book: RecordBook) => void }) {
  const [subject, setSubject] = useState<Specialty>(() =>
    lessons('残局').some(entry => entry.key === book.specialtyStation) ? '残局' : '中局');
  const items = lessons(subject);
  const [initialKey] = useState(() => items.find(entry => !book.learned.includes(entry.key))?.key);
  const [playing, setPlaying] = useState(false);
  if (playing) return <PawnEndgame onClose={() => setPlaying(false)} />;
  const current = items.find(entry => entry.key === (book.specialtyStation ?? initialKey)) ?? items[0];
  function choose(key: string) {
    change({ ...book, specialtyStation: key });
  }
  const done = items.filter(entry => book.learned.includes(entry.key)).length;
  return <section className="academy specialty">
    <header className="specialty-tools">
      <select aria-label="训练专题" value={subject} onChange={e => {
        const next = e.target.value as Specialty;
        setSubject(next);
        const candidates = lessons(next);
        choose((candidates.find(entry => !book.learned.includes(entry.key)) ?? candidates[0]).key);
      }}>
        <option value="中局">中局训练</option><option value="残局">残局训练</option>
      </select>
      <select aria-label="选择专题练习" value={current.key} onChange={e => choose(e.target.value)}>
        {items.map(entry => <option key={entry.key} value={entry.key}>
          {stages[entry.level].name} · {entry.task.topic}{book.learned.includes(entry.key) ? ' ✓' : ''}
        </option>)}
      </select>
      <small>已完成 {done} / {items.length}</small>
      <button className="back-home pawn-entry" onClick={() => setPlaying(true)}>王兵残局实战</button>
    </header>
    <Question key={current.key} task={current.task} exam={false}
      onAnswer={answer => {
        record?.(academyKey(current.level, current.index), answer.correct, answer.assistance);
        change(recordPractice({ ...book, specialtyStation: current.key }, current.level, current.index, answer));
      }}
      onNext={() => choose(items[(items.indexOf(current) + 1) % items.length].key)} />
  </section>;
}
