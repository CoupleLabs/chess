import { useState } from 'react';
import { BoardView } from '../components/BoardView';
import { ChessEngine } from '../engine';
import { positionsEqual, type Position, type MoveResult } from '../types';
import { coordinates, stages, type Task } from './curriculum';
import { addMistakes, examMistakes, retryTask, startExam, bestScore, levelReached, passed, score, type Answer, type RecordBook, type Result } from './assessment';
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
  return <div className="lesson-layout"><BoardView flipped={task.side === 'black'} onSquareClick={click} state={{
    board: position?.newBoard ?? task.board, currentTurn: position ? opponent : task.side, selectedSquare: selected,
    validMoves: selected ? ChessEngine.getValidMoves(task.board, selected) : [], lastMove: position?.move ?? null,
    isCheck: position?.isCheck ?? ChessEngine.isInCheck(task.board, task.side), isCheckmate: !!position?.isCheckmate,
    isStalemate: !!position?.isStalemate, winner: position?.isCheckmate ? task.side : null,
  }} />{panel}</div>;
}

interface Props { book: RecordBook; change: (book: RecordBook) => void }
export function Academy({ book, change }: Props) {
  const [practice, setPractice] = useState<number | null>(null);
  const [review, setReview] = useState<Result | null>(null);
  const [retry, setRetry] = useState<{ key: string; sequence: boolean } | null>(null);
  const unlocked = levelReached(book);
  const active = book.draft?.stage ?? book.stage;
  const stage = stages[active];
  const draft = book.draft;
  const total = stages.reduce((sum, _, i) => sum + bestScore(book, i), 0);
  function finishAnswer(answer: Answer) {
    if (!draft) return;
    const answers = [...draft.answers, answer];
    if (answers.length < draft.questions.length) { change({ ...book, draft: { ...draft, answers } }); return; }
    const result = { ...draft, answers, date: new Date().toISOString() };
    change({ ...book, draft: null, results: [...book.results, result], mistakes: addMistakes(book.mistakes, examMistakes(result)) });
    setReview(result);
  }

  if (draft) {
    const i = draft.answers.length;
    return <div className="academy">
      <p className="eyebrow">{stage.name}验收 · 第 {i + 1} / {draft.questions.length} 题</p>
      <p>每题首次作答即提交，完成四题后统一查看解析。离开后可以续考。</p>
      <Question key={active + ':exam:' + i} task={stage.exam[draft.questions[i]]} exam onAnswer={finishAnswer} onNext={() => {}} />
    </div>;
  }
  if (retry) {
    const task = retryTask(retry.key)!;
    return <div className="academy">
      <button className="back-home" onClick={() => setRetry(null)}>← {review ? '验收解析' : '成长路线'}</button>
      <p>错题重练 · {stages[Number(retry.key.split('/')[0])].name} · {task.topic}</p>
      <Question key={retry.key} task={task} exam={false} onAnswer={a => {
        if (a.correct) change({ ...book, mistakes: book.mistakes.filter(k => k !== retry.key) });
      }} onNext={() => {
        const next = book.mistakes[0];
        setRetry(retry.sequence && next ? { key: next, sequence: true } : null);
      }} />
    </div>;
  }

  if (review) return <div className="academy">
    <h1>{stages[review.stage].name}验收 · {score(review)} 分</h1>
    <p>{passed(review) ? '已通过本级验收。' : '本次未通过。先复习下面标出的错题，再重新验收。'}</p>
    <ol className="report">{review.answers.map((a,i) => {
      const id = review.questions[i];
      const t = stages[review.stage].exam[id];
      return <li key={i}><strong>{a.correct ? '✓' : '✗'} {t.topic}</strong><p>{t.prompt}</p><p>你的作答：{a.text}</p><p>{t.why}</p>
        {!a.correct && <button className="action secondary" onClick={() => setRetry({ key: review.stage + '/exam/' + id, sequence: false })}>重练此题</button>}</li>;
    })}</ol>
    <button className="action" onClick={() => { setReview(null); change({ ...book, stage: Math.min(unlocked, review.stage + (passed(review) ? 1 : 0), stages.length - 1) }); }}>返回成长路线</button>
  </div>;
  if (practice !== null) return <div className="academy">
    <button className="back-home" onClick={() => setPractice(null)}>← 成长路线</button>
    <p>{stage.name} · {stage.practice[practice].topic}</p>
    <Question key={active + ':practice:' + practice} task={stage.practice[practice]} exam={false}
      onAnswer={a => {
        const id = active + '-' + practice;
        if (!a.correct) change({ ...book, mistakes: addMistakes(book.mistakes, [active + '/practice/' + practice]) });
        else if (!book.learned.includes(id)) change({ ...book, learned: [...book.learned, id] });
      }} onNext={() => setPractice(practice + 1 < stage.practice.length ? practice + 1 : null)} />
  </div>;

  return <div className="academy">
    <div className="section-title"><h1>成长路线</h1>
      <p>棋室训练分 <strong>{total} / 500</strong> · {unlocked ? '已通过「' + stages[unlocked - 1].name + '」验收' : '待完成入门验收'}</p>
    </div>
    <div className="academy-layout">
      <nav className="stage-list" aria-label="课程阶段">{stages.map((s,i) =>
        <button key={s.name} aria-pressed={i === active} disabled={i > unlocked} onClick={() => change({ ...book, stage: i })}>
          <strong>{s.name}</strong><span>{s.goal}</span><small>{i > unlocked ? '通过上一级后解锁' : i < unlocked ? '已通过' : '可学习'}</small>
        </button>)}</nav>
      <section className="lesson-panel"><p className="eyebrow">{stage.name}</p><h2>{stage.goal}</h2>
        <p>{stage.lesson}</p>
        <div className="answers">{stage.practice.map((t,i) => <button key={t.topic} onClick={() => setPractice(i)}>
          {book.learned.includes(active + '-' + i) ? '✓ ' : ''}{t.topic} · {t.kind === 'board' ? '棋盘练习' : '局面判断'} →</button>)}</div>
        <h3>阶段验收</h3>{book.results.some(r => r.stage === active) && <p>本级最高 {bestScore(book, active)} 分</p>}<p>从本级 {Object.keys(stage.exam).length} 道题中随机抽 1 道棋盘题和 3 道判断题，每题 25 分，优先抽取较少考到的题。达到 75 分且棋盘操作正确，即可晋级。训练分取五级验收各自的最高分，仅衡量本站课程掌握度。</p>
        <button className="action" onClick={() => change({ ...book, draft: startExam(active, book.results) })}>开始{stage.name}验收</button>
      </section>
    </div>
    <details className="records"><summary>错题本（{book.mistakes.length}）</summary>
      {book.mistakes.length === 0 ? <p>当前没有待重练的错题。</p> : <>
        <p>练习和验收中答错的题会收在这里。重练答对后移出，原验收成绩保留。</p>
        <button className="action" onClick={() => setRetry({ key: book.mistakes[0], sequence: true })}>依次重练</button>
        {book.mistakes.map(k => {
          const [level, source] = k.split('/');
          const task = retryTask(k)!;
          return <button key={k} onClick={() => setRetry({ key: k, sequence: false })}>
            {stages[Number(level)].name} · {source === 'exam' ? '验收' : '练习'} · {task.topic}<br />{task.prompt}</button>;
        })}
      </>}
    </details>
    {book.results.length > 0 && <details className="records"><summary>验收记录（{book.results.length}）</summary>
      {[...book.results].reverse().map((r,i) => <button key={i} onClick={() => setReview(r)}>
        {new Date(r.date).toLocaleDateString('zh-CN')} · {stages[r.stage].name} · {score(r)} 分 · {passed(r) ? '通过' : '待复习'} →</button>)}
    </details>}
    <details className="records"><summary>课程参考与等级说明</summary>
      <p>阶段顺序参考 Steps Method 的分步教学、Silman 的分级残局课程及 Aagaard 的局面评估方法。练习与验收局面由本站编排。</p>
      <p>「大师研习」是本站的课程阶段。FIDE 等级分和头衔按正式比赛成绩与相应规则评定。</p>
      <a href="https://www.stappenmethode.nl/en">Steps Method</a> · <a href="https://www.silmanjamespress.com/shop/chess/silmans-complete-endgame-course/">Silman 残局课程</a> · <a href="https://www.qualitychess.co.uk/ebooks/StrategicPlay-excerpt.pdf">Aagaard 战略训练</a> · <a href="https://handbook.fide.com/">FIDE Handbook</a>
    </details>
  </div>;
}
