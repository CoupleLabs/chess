import { useEffect, useState } from 'react';
import { api } from '../account/api';
import { mateCatalog } from './catalog/mateCatalog';
import { mateTheme } from './catalog/mateThemes';
import { pieceLabels } from './catalog/mateGroups';
import { dailyTask } from './dailyTasks';
import type { PracticeJournal } from './practiceJournal';
import type { Learner } from './profiles';
import { localWeek, summarizeWeek, type Week } from './weeklyPractice';
import './weeklyReport.css';

const catalogPrefix = 'mate/catalog-';
const catalogTopics = new Map(mateCatalog.filter(p => p.depth === 1)
  .map(p => [p.id, mateTheme(p.id) ?? pieceLabels[p.piece] + '将死']));

function topicFor(key: string) {
  return key.startsWith(catalogPrefix) ? catalogTopics.get(key.slice(catalogPrefix.length)) : dailyTask(key)?.topic;
}

interface Props {
  learner: Learner;
  journal?: PracticeJournal;
  practice: (key: string) => void;
}

export default function WeeklyReport({ learner, journal, practice }: Props) {
  const [week, setWeek] = useState(() => journal ? undefined : localWeek(learner.id));
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!journal) return;
    let live = true;
    journal.flush()
      .then(() => api<Week>('/me/learners/' + learner.id + '/weekly-practice'))
      .then(data => { if (live) setWeek(data); })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [journal, learner.id, retry]);

  if (error) return <p role="alert">周报同步失败，请检查网络。{' '}
    <button className="back-home" onClick={() => { setError(false); setRetry(retry + 1); }}>重试</button>
  </p>;
  if (!week) return <p role="status">正在汇总本周练习…</p>;
  const { total, independent, helped, unfinished, unknown, ranked } = summarizeWeek(week, topicFor);
  const [focus] = ranked;
  const repeated = ranked.filter(t => t.missedAgain);
  return <article className="bag-card weekly-report" aria-label="本周学习记录" tabIndex={0}>
    <header>
      <h2>{learner.name} · 本周 {total} 题</h2>
      <small>{week.start.slice(5)} 至 {week.today.slice(5)} · 北京时间</small>
    </header>
    {total > 0 ? <>
      <dl>
        <div><dt>独立完成</dt><dd>{independent}</dd></div>
        <div><dt>提示或示范后完成</dt><dd>{helped}</dd></div>
        <div><dt>待完成</dt><dd>{unfinished}</dd></div>
      </dl>
      {unknown > 0 && <p>另有 {unknown} 道已完成的旧题缺少提示记录。</p>}
      {repeated.length > 0 && <p><strong>隔天又答错</strong> {repeated.map(t => t.topic + ' ' + t.missedAgain + ' 题').join('、')}</p>}
      <div className="weekly-focus">
        <div>
          <h3>下次练习 · {focus.topic}</h3>
          <p>共 {focus.samples} 题，{focus.helped} 题借助提示。
            {focus.priority > 0 ? '先让孩子自己试一次。' : '隔天再试一次。'}</p>
        </div>
        {focus.target.startsWith(catalogPrefix)
          ? <a className="action" href={'#mate/retry/' + focus.target.slice(catalogPrefix.length)}>重练这题 →</a>
          : <button className="action" onClick={() => practice(focus.target)}>重练这题 →</button>}
      </div>
      <details>
        <summary>统计说明</summary>
        <p>统计本周一以来的分级练习与一步杀。同题取最近练习日的首次完成情况。当天首次答错后自行订正也算独立完成。不同日期首次作答都出错的题会单独列出。</p>
      </details>
    </> : <p>在成长地图走一题，或试试一步杀。完成后可在这里查看孩子用过哪些提示。</p>}
  </article>;
}
