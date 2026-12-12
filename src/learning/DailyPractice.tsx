import { useEffect, useState } from 'react';
import { api } from '../account/api';
import { Question } from './Question';
import { dailyRequest, dailyTask, recordDailyPractice } from './dailyTasks';
import { stages } from './curriculum';
import type { RecordBook } from './assessment';
import type { DailyReport, PracticeJournal } from './practiceJournal';

export function DailyPractice({
  learner,
  book,
  change,
  journal,
}: {
  learner: string;
  book: RecordBook;
  change: (book: RecordBook) => void;
  journal: PracticeJournal;
}) {
  const [report, setReport] = useState<DailyReport>();
  const [active, setActive] = useState('');
  const [reload, refresh] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    if (active) return;
    let live = true;
    journal
      .flush()
      .then(() =>
        api<DailyReport>('/me/learners/' + learner + '/daily-plan', dailyRequest(book)),
      )
      .then((r) => {
        if (live) setReport(r);
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [learner, book, journal, reload, active]);
  function reloadReport() {
    setActive('');
    setError('');
    setReport(undefined);
    refresh((n) => n + 1);
  }
  const task = dailyTask(active);
  const resume = <a className="back-home" href="#academy/region">
    {book.draft ? '继续城堡验收' : '回到' + stages[book.stage].region} →
  </a>;
  return (
    <main className="daily-page study-page shell">
      {!task && <header className="daily-heading">
        <h1>今日练习</h1>
        {resume}
      </header>}
      {task ? (
        <>
          <header className="daily-heading">
            <button className="back-home" onClick={reloadReport}>
              ← 今日题单
            </button>
            <h1>{task.topic}</h1>
            {resume}
          </header>
          <Question
            key={active}
            task={task}
            exam={false}
            onAnswer={answer => {
              const next = recordDailyPractice(book, active, answer);
              if (next !== book) change(next);
              journal.record(active, answer.correct, answer.assistance);
            }}
            onNext={reloadReport}
          />
        </>
      ) : error ? (
        <p role="alert">
          {error} <button onClick={reloadReport}>重试</button>
        </p>
      ) : report ? (
        <>
          <p>
            {report.day} · 北京时间 · {report.source === 'magpie' ? 'Magpie 推荐' : '按学习记录推荐'}
          </p>
          <section className="lesson-panel">
            <h2>
              {report.distinct
                ? '今日首次答对率 ' + Math.round((100 * report.firstCorrect) / report.distinct) + '%'
                : '今天还没有作答'}
            </h2>
            <p>
              已练 {report.distinct} 题 · 首次答对 {report.firstCorrect} 题 · 共作答 {report.attempts} 次
            </p>
            <p>
              {report.skills
                .map((s) => (s.module === 'mate' ? '一步杀' : '分级练习') + '：' + s.level)
                .join(' · ')}
              （近 30 天）
            </p>
            <div className="answers daily-list">
              {report.tasks.map(key => {
                const exercise = dailyTask(key);
                const module = key.startsWith('mate/') ? '一步杀' : '分级练习';
                return (
                  <button key={key} disabled={!exercise} onClick={() => setActive(key)}>
                    <span>
                      <small>{report.reasons?.[key] ?? module}</small>
                      <strong>{exercise?.topic ?? '题目已更新'}</strong>
                    </span>
                    {exercise && <b>{report.completed.includes(key) ? '✓ 复习' : '开始 →'}</b>}
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <p role="status">正在读取学习记录…</p>
      )}
    </main>
  );
}
