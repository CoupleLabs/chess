import { Sheet,Icon } from '../components/Sky';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Question } from './Question';
import { stages } from './curriculum';
import { recordPractice, recordExamAnswer, retryTask, startExam, accessibleStage, levelReached, passed, score, type Answer, type RecordBook, type Result } from './assessment';
import { AdventureBag, type Pocket } from './AdventureBag';
import type { MapView } from './mapCamera';
import { MatchPocket } from '../match/MatchPocket';
import type { MatchDeck } from '../match/practice';
import { QuestMap } from './QuestMap';

import { academyKey, dailyTask, recordDailyPractice } from './dailyTasks';
import type { PracticeJournal } from './practiceJournal';
import type { Learner } from './profiles';

const WeeklyReport = lazy(() => import('./WeeklyReport'));

interface Props {
  record?: PracticeJournal['record'];
  learner?: Learner;
  deck?: MatchDeck;
  journal?: PracticeJournal;
  book: RecordBook;
  change: (book: RecordBook) => void;
  resumeRegion?: boolean;
  initialPocket?: Pocket;
  leavePocket?: () => void;
  sharedViews?: Map<string, MapView>;
}
export function Academy({ initialPocket, leavePocket, sharedViews, book, change, record, resumeRegion, learner, journal, deck }: Props) {
  const [examPrompt,askExam]=useState(false);
  const [pocket, setPocket] = useState<Pocket | null>(initialPocket ?? null);
  const [views] = useState(() => sharedViews ?? new Map<string, MapView>());
  const [world, setWorld] = useState(!resumeRegion);
  const anchor = useRef<HTMLDivElement>(null);
  const [practice, setPractice] = useState<number | null>(null);
  const [weeklyKey, setWeeklyKey] = useState('');
  const [reviewPage, setReviewPage] = useState(0);
  const [review, setReview] = useState<Result | null>(null);
  const [retry, setRetry] = useState<{ key: string; sequence: boolean } | null>(null);
  const unlocked = accessibleStage(book);
  const active = book.draft?.stage ?? book.stage;
  const stage = stages[active];
  const draft = book.draft;
  const chapter = stage.chapters.find(c => c.id === book.chapter) ?? stage.chapters[0];
  useEffect(() => {
    const viewport = anchor.current?.closest('.study-page');
    if (viewport) viewport.scrollTop = 0;
  }, [world, active, practice, draft?.answers.length, retry?.key, review, weeklyKey]);
  function finishAnswer(answer: Answer) {
    if (!draft) return;
    const next = recordExamAnswer(book, answer);
    change(next);
    if (!next.draft) openReview(next.results[next.results.length - 1]);
  }
  function openReview(result: Result) {
    setReviewPage(Math.max(0, result.answers.findIndex(a => !a.correct)));
    setReview(result);
  }

  if (draft && !pocket) {
    const i = draft.answers.length;
    return <div ref={anchor} className="academy">
      <p className="quest-breadcrumb">{stage.region} › 城堡验收</p>
      <p className="eyebrow">{stage.name}验收 · 第 {i + 1} / {draft.questions.length} 题</p>
      <p>每题首次作答即提交，完成四题后统一查看解析。离开后可以续考。</p>
      <Question key={active + ':exam:' + i} task={stage.exam[draft.questions[i]]} exam onAnswer={finishAnswer} onNext={() => {}} />
    </div>;
  }
  if (retry) {
    const task = retryTask(retry.key)!;
    return <div ref={anchor} className="academy">
      <button className="back-home" onClick={() => setRetry(null)}>← {review ? '验收解析' : pocket ? '冒险背包' : '成长路线'}</button>
      <p>错题重练 · {stages[Number(retry.key.split('/')[0])].name} · {task.topic}</p>
      <Question key={retry.key} task={task} exam={false} onAnswer={a => {
        const [region, kind, index] = retry.key.split('/');
        if (kind === 'practice') {
          record?.(academyKey(Number(region), Number(index)), a.correct, a.assistance);
          change(recordPractice(book, Number(region), Number(index), a, true));
        } else if (a.correct) {
          change({ ...book, mistakes: book.mistakes.filter(k => k !== retry.key) });
        }
      }} onNext={() => {
        const next = book.mistakes[0];
        setRetry(retry.sequence && next ? { key: next, sequence: true } : null);
      }} />
    </div>;
  }

  if (review) return <div ref={anchor} className="academy report-screen">
    <p className="quest-breadcrumb"><Icon name={passed(review)?"cup":"shield"}/>{stages[review.stage].region} · {passed(review) ? '城堡旗帜已点亮' : '再来挑战'}</p>
    <h1>{stages[review.stage].name}验收 · {score(review)} 分</h1>
    <p>{passed(review) ? (review.stage + 1 < stages.length ? '通过验收！现在可以前往' + stages[review.stage + 1].region + '。' : (levelReached(book) === stages.length ? '全部城堡已通关！' : '大师级验收通过！可以返回地图继续探索。')) : '本次未通过。先复习下面标出的错题，再重新验收。'}</p>
    <ol className="report" start={reviewPage+1}>{review.answers.map((a,i) => {
      if (i !== reviewPage) return null;
      const id = review.questions[i];
      const t = stages[review.stage].exam[id];
      return <li key={i}><strong>{a.correct ? '✓' : '✗'} {t.topic}</strong><p>{t.prompt}</p><p>你的作答：{a.text}</p><p>{t.why}</p>
        {!a.correct && <button className="action secondary" onClick={() => setRetry({ key: review.stage + '/exam/' + id, sequence: false })}>重练此题</button>}</li>;
    })}</ol>
    <nav className="bag-pages" aria-label="成绩单翻页"><button disabled={reviewPage === 0} onClick={() => setReviewPage(reviewPage-1)}>← 上一题</button>
      <span>{reviewPage+1} / {review.answers.length}</span><button disabled={reviewPage === review.answers.length-1} onClick={() => setReviewPage(reviewPage+1)}>下一题 →</button></nav>
    <button className="action" onClick={() => { setReview(null); if (pocket) return; setWorld(false); const target = Math.min(unlocked, review.stage + (passed(review) ? 1 : 0), stages.length - 1); change({ ...book, stage: target, chapter: target === book.stage ? book.chapter : stages[target].chapters[0].id }); }}>{pocket ? '返回背包' : '返回成长路线'}</button>
  </div>;
  if (practice !== null) return <div ref={anchor} className="academy">
    <button className="back-home" onClick={() => setPractice(null)}>← {chapter.title}</button>
    <p className="quest-breadcrumb">{chapter.title} › 第 {chapter.stations.indexOf(practice) + 1} 站 · {stage.practice[practice].topic}</p>
    <Question key={active + ':practice:' + practice} task={stage.practice[practice]} exam={false}
      onAnswer={answer => {
        record?.(academyKey(active, practice), answer.correct, answer.assistance);
        change(recordPractice(book, active, practice, answer));
      }} onNext={() => setPractice(null)} />
  </div>;

  const weeklyTask = dailyTask(weeklyKey);
  if (weeklyTask) return <div ref={anchor} className="academy">
    <button className="back-home" onClick={() => setWeeklyKey('')}>← 家长周报</button>
    <p className="quest-breadcrumb">本周重练 · {weeklyTask.topic}</p>
    <Question task={weeklyTask} exam={false} onAnswer={answer => {
      record?.(weeklyKey, answer.correct, answer.assistance);
      const next = recordDailyPractice(book, weeklyKey, answer, true);
      if (next !== book) change(next);
    }} onNext={() => setWeeklyKey('')} />
  </div>;

  if (pocket) return <AdventureBag embedded={!!leavePocket} book={book} pocket={pocket} choose={setPocket} close={leavePocket ?? (() => setPocket(null))}
    review={openReview} retry={(key, sequence) => setRetry({ key, sequence })}>
    {pocket === 'matches' && deck && <MatchPocket deck={deck} />}
    {pocket === 'week' && learner && <Suspense fallback={<p role="status">正在打开周报…</p>}>
      <WeeklyReport learner={learner} journal={journal} practice={setWeeklyKey} />
    </Suspense>}
  </AdventureBag>;

  return <div ref={anchor} className="academy map-screen">
    <QuestMap views={views} book={book} openBag={() => setPocket('mistakes')} showRating={() => setPocket('rating')} world={world} showWorld={() => setWorld(true)}
      chooseChapter={id => change({ ...book, chapter: id })}
      enter={i => { change({ ...book, stage: i, chapter: i === book.stage ? book.chapter : stages[i].chapters[0].id }); setWorld(false); }}
      practice={setPractice} exam={() => askExam(true)} />
    {examPrompt&&<Sheet title={stage.name+' · 城堡验收'} close={()=>askExam(false)}>
      <div className="sky-intro"><Icon name="castle"/><h2>{stage.region}</h2></div>
      <p>共四题，每题 25 分。至少获得 75 分且答对棋盘题才能通过。</p>
      <p>验收中没有提示，离开后可从已答进度继续。</p>
      <button className="sky-primary" onClick={()=>{askExam(false);change({...book,draft:startExam(active,book.results)})}}>开始验收</button>
    </Sheet>}
  </div>;
}
