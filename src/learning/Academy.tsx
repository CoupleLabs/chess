import { useEffect, useRef, useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position, type MoveResult } from '../types';
import { coordinates, stages, type Task } from './curriculum';
import { addMistakes, examMistakes, retryTask, startExam, levelReached, passed, score, type Answer, type RecordBook, type Result } from './assessment';
import { AdventureBag, type Pocket } from './AdventureBag';
import type { MapView } from './mapCamera';
import { QuestMap } from './QuestMap';
import { tryMove } from './matePuzzles';

function Question({ task, exam, onAnswer, onNext }: {
  task: Task; exam: boolean; onAnswer: (answer: Answer) => void; onNext: () => void;
}) {
  const [selected, select] = useState<Position | null>(null);
  const [response, setResponse] = useState<Answer | null>(null);
  const [position, setPosition] = useState<MoveResult | null>(null);
  const [notice, setNotice] = useState('');
  function answer(text: string, correct: boolean) {
    const result = { text, correct };
    setResponse(result);
    setNotice('');
    onAnswer(result);
  }
  function click(to: Position) {
    if (task.kind !== 'board' || response?.correct) return;
    if (task.board[to.row][to.col]?.color === task.side) {
      select(positionsEqual(selected, to) ? null : to);
      return;
    }
    if (!selected) return;
    const move = { from: selected, to };
    const result = tryMove(task, move);
    if (!result) { setNotice('这个落点不合法，请重新选择。'); return; }
    select(null);
    const correct = task.accepts(move, result);
    if (correct && !exam) setPosition(result);
    answer(coordinates(move), correct);
  }
  const panel = <section className="lesson-panel">
    <h2>{task.prompt}</h2>
    {task.kind === 'choice' && <div className="answers">{task.options.map((opt, i) =>
      <button key={opt} disabled={response?.correct} onClick={() => answer(opt, i === task.answer)}>{opt}</button>)}</div>}
    {notice && <p role="status">{notice}</p>}
    {!exam && response && <div role="status" className="feedback"><strong>{response.correct ? '答对了。' : '再试一次。'}</strong>{task.why}</div>}
    {!exam && response?.correct && <button className="action" onClick={onNext}>完成练习 →</button>}
  </section>;
  if (task.kind === 'choice') return panel;
  const opponent = task.side === 'white' ? 'black' : 'white';
  return <div className="lesson-layout"><div className="study-board-slot"><BoardView flipped={task.side === 'black'} onSquareClick={click} state={{
    board: position?.newBoard ?? task.board, currentTurn: position ? opponent : task.side, selectedSquare: selected,
    validMoves: selected ? ChessEngine.getValidMoves(task.board, selected) : [], lastMove: position?.move ?? null,
    isCheck: position?.isCheck ?? ChessEngine.isInCheck(task.board, task.side), isCheckmate: !!position?.isCheckmate,
    isStalemate: !!position?.isStalemate, winner: position?.isCheckmate ? task.side : null,
  }} /></div>{panel}</div>;
}

interface Props { book: RecordBook; change: (book: RecordBook) => void }
export function Academy({ book, change }: Props) {
  const [pocket, setPocket] = useState<Pocket | null>(null);
  const [views] = useState(() => new Map<string, MapView>());
  const [world, setWorld] = useState(true);
  const anchor = useRef<HTMLDivElement>(null);
  const [practice, setPractice] = useState<number | null>(null);
  const [reviewPage, setReviewPage] = useState(0);
  const [review, setReview] = useState<Result | null>(null);
  const [retry, setRetry] = useState<{ key: string; sequence: boolean } | null>(null);
  const unlocked = levelReached(book);
  const active = book.draft?.stage ?? book.stage;
  const stage = stages[active];
  const draft = book.draft;
  const chapter = stage.chapters.find(c => c.id === book.chapter) ?? stage.chapters[0];
  useEffect(() => {
    const viewport = anchor.current?.closest('.study-page');
    if (viewport) viewport.scrollTop = 0;
  }, [world, active, practice, draft?.answers.length, retry?.key, review]);
  function finishAnswer(answer: Answer) {
    if (!draft) return;
    const answers = [...draft.answers, answer];
    if (answers.length < draft.questions.length) { change({ ...book, draft: { ...draft, answers } }); return; }
    const result = { ...draft, answers, date: new Date().toISOString() };
    change({ ...book, draft: null, results: [...book.results, result], mistakes: addMistakes(book.mistakes, examMistakes(result)) });
    openReview(result);
  }
  function openReview(result: Result) {
    setReviewPage(Math.max(0, result.answers.findIndex(a => !a.correct)));
    setReview(result);
  }

  if (draft) {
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
        if (a.correct) change({ ...book, mistakes: book.mistakes.filter(k => k !== retry.key) });
      }} onNext={() => {
        const next = book.mistakes[0];
        setRetry(retry.sequence && next ? { key: next, sequence: true } : null);
      }} />
    </div>;
  }

  if (review) return <div ref={anchor} className="academy report-screen">
    <p className="quest-breadcrumb">{stages[review.stage].region} · {passed(review) ? '城堡旗帜已点亮' : '再来挑战'}</p>
    <h1>{stages[review.stage].name}验收 · {score(review)} 分</h1>
    <p>{passed(review) ? (review.stage + 1 < stages.length ? '通过验收！现在可以前往' + stages[review.stage + 1].region + '。' : '五座城堡全部通关！你可以返回地图，重游喜欢的地区。') : '本次未通过。先复习下面标出的错题，再重新验收。'}</p>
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
      onAnswer={a => {
        const id = active + '-' + practice;
        if (!a.correct) change({ ...book, mistakes: addMistakes(book.mistakes, [active + '/practice/' + practice]) });
        else if (!book.learned.includes(id)) change({ ...book, learned: [...book.learned, id] });
      }} onNext={() => setPractice(null)} />
  </div>;

  if (pocket) return <AdventureBag book={book} pocket={pocket} choose={setPocket} close={() => setPocket(null)}
    review={openReview} retry={(key, sequence) => setRetry({ key, sequence })} />;

  return <div ref={anchor} className="academy map-screen">
    <QuestMap views={views} book={book} openBag={() => setPocket('mistakes')} showRating={() => setPocket('rating')} world={world} showWorld={() => setWorld(true)}
      chooseChapter={id => change({ ...book, chapter: id })}
      enter={i => { change({ ...book, stage: i, chapter: i === book.stage ? book.chapter : stages[i].chapters[0].id }); setWorld(false); }}
      practice={setPractice} exam={() => change({ ...book, draft: startExam(active, book.results) })} />
  </div>;
}
