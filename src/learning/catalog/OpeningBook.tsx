import type { SaveStorage } from '../../account/contracts';
import { useMemo, useState } from 'react';
import { OpeningLesson } from '../OpeningLesson';
import type { Progress } from '../openings';
import type { PieceColor } from '../../types';
import { makeOpening, filterOpenings, openingFamilies, courseKey, currentKey, openingCatalog, validProgress } from './openingCatalog';
import { practiceKey, practiceLists, readPractice, reviewAt, reviewThreshold, sideNames, stepCount, validReview,
  type PracticeBook, type PracticeList, type PracticeSelection } from './openingPractice';
import { readSetting, writeSetting } from './storage';
import './openingPractice.css';

const perPage = 12;
const listNames = { all: '全部', favorites: '常练清单', reviews: '分支复习' };
type Props = { learner: string; storage?: SaveStorage; close: () => void };

export default function OpeningBook(props: Props) {
  return <LearnerBook key={props.learner} {...props} />;
}

function LearnerBook({ learner, storage, close }: Props) {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('');
  const [color, setColor] = useState<PieceColor | ''>('');
  const [list, setList] = useState<PracticeList>('all');
  const [pageIndex, setPage] = useState(0);
  const [selected, setSelected] = useState(() => readSetting<PracticeSelection | null>(learner, currentKey, null, storage));
  const [records, setRecords] = useState(() => readSetting<Record<string, Progress>>(learner, courseKey, {}, storage));
  const [book, setBook] = useState(() => readPractice(readSetting(learner, practiceKey, {}, storage)));
  const row = openingCatalog.find(row => row.id === selected?.id);
  const side = selected?.side === 'black' && row && stepCount(row, 'black') ? 'black' : 'white';
  const opening = useMemo(() => row && makeOpening(row, side), [row, side]);
  function select(value: PracticeSelection | null) {
    setSelected(value);
    writeSetting(learner, currentKey, value, storage);
  }
  function updatePractice(key: string, value: PracticeBook[string]) {
    const next = { ...book, [key]: value };
    if (!value.favorite && !Object.keys(value.deviations ?? {}).length) delete next[key];
    setBook(next);
    writeSetting(learner, practiceKey, next, storage);
  }
  function favoriteButton(key: string, label: string, compact = false) {
    const saved = !!book[key]?.favorite;
    const action = saved ? '取消收藏' : '收藏';
    return <button className="back-home opening-star" aria-pressed={saved} aria-label={action + label}
      title={action + label} onClick={() => updatePractice(key, { ...book[key], favorite: !saved })}>
      {saved ? '★' : '☆'}{!compact && (saved ? ' 已收藏' : ' 收藏')}
    </button>;
  }

  if (row && opening) {
    const key = row.id + '/' + side;
    const route: PracticeSelection = { id: row.id, side };
    const deviations = book[key]?.deviations ?? {};
    const review = validReview(selected?.review, opening.steps.length);
    const progress: Progress = review ? { phase: 'challenge', step: review.step, mastered: false } :
      validProgress(records[key], opening.steps.length);
    const step = progress.step;
    const canReview = !review && step < opening.steps.length && deviations[step] >= reviewThreshold;
    function advance(value: Progress) {
      if (review) {
        // A short review never advances or awards mastery for the full route.
        if (value.step > review.target) {
          const remaining = { ...deviations };
          delete remaining[review.target];
          updatePractice(key, { ...book[key], deviations: remaining });
        }
        select({ ...route, review: { ...review, step: value.step } });
        return;
      }
      const next = { ...records, [key]: value };
      setRecords(next);
      writeSetting(learner, courseKey, next, storage);
    }
    return <>
      <div className="bank-heading opening-tools">
        <button className="back-home" onClick={() => select(null)}>← 开局目录</button>
        {review ? <button className="back-home" onClick={() => select(route)}>返回完整路线</button> :
          <select aria-label="跟练棋色" value={side} onChange={e => select({ id: row.id, side: e.target.value as PieceColor })}>
            <option value="white">执白跟练</option><option value="black" disabled={!stepCount(row, 'black')}>执黑跟练</option>
          </select>}
        {favoriteButton(key, sideNames[side] + '路线')}
      </div>
      <OpeningLesson key={key + '/' + (review?.target ?? 'full')} opening={opening} progress={progress}
        reviewTarget={review?.target} onProgress={advance}
        onReview={canReview ? () => select({ ...route, review: reviewAt(step) }) : undefined}
        onDeviation={() => updatePractice(key, { ...book[key], deviations: { ...deviations, [step]: (deviations[step] ?? 0) + 1 } })} />
    </>;
  }

  const lists = practiceLists(filterOpenings(query, family), color, book);
  const filtered = lists[list];
  const pages = Math.ceil(filtered.length / perPage);
  const page = Math.min(pageIndex, Math.max(0, pages - 1));
  const mastered = new Set(Object.keys(records).filter(key => records[key]?.mastered).map(key => key.split('/')[0]));
  return <section className="opening-book">
    <header className="book-title"><div><h1>开局目录</h1><p>ECO A00–E99 · {openingCatalog.length.toLocaleString('zh-CN')} 条命名路线 · 已掌握 {mastered.size} 条</p></div>
      <button className="back-home" onClick={close}>精选开局</button></header>
    <div className="book-filters opening-lists">
      {(['all', 'favorites', 'reviews'] as const).map(value =>
        <button className="back-home" key={value} aria-pressed={list === value} onClick={() => { setList(value); setPage(0); }}>
          {listNames[value]}{value !== 'all' && ' ' + lists[value].length}
        </button>)}
      <select aria-label="筛选执色" value={color} onChange={e => { setColor(e.target.value as PieceColor | ''); setPage(0); }}>
        <option value="">不限执色</option><option value="white">执白</option><option value="black">执黑</option>
      </select>
    </div>
    <div className="book-filters">
      <input type="search" aria-label="搜索开局" placeholder="搜索名称、ECO 编号或棋谱" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
      <select aria-label="开局家族" value={family} onChange={e => { setFamily(e.target.value); setPage(0); }}>
        <option value="">全部开局家族</option>{openingFamilies.map(([name, label]) => <option key={name} value={name}>{label} · {name}</option>)}
      </select></div>
    <div className="book-results" key={[page, query, family, color, list].join('/')} aria-label="开局列表">
      {filtered.slice(page * perPage, (page + 1) * perPage).map(({ row, side, branch }) => {
        const key = row.id + '/' + side;
        const length = stepCount(row, side);
        const progress = validProgress(records[key], length);
        const stage = progress.phase === 'guided' ? '跟练' : '挑战';
        const detail = branch ? `重练第 ${branch.target + 1} 手 · 偏离 ${branch.count} 次` :
          progress.step === length ? stage + '完成' : `${progress.step ? '继续' : ''}${stage} ${progress.step}/${length}`;
        return <div className="opening-card" key={key + '/' + (branch?.target ?? 'full')}>
          <button className="book-line" onClick={() => select({ id: row.id, side, review: branch && reviewAt(branch.target) })}>
            <b>{row.eco}</b><span><strong>{row.label}{progress.mastered && ' ✓'}</strong>
              <small>{sideNames[side]} · {detail}</small><span lang="en">{row.name}</span>
              {!branch && <small>{row.pgn}</small>}</span>
          </button>
          {favoriteButton(key, sideNames[side] + ' · ' + row.name, true)}
        </div>;
      })}
      {!filtered.length && <p role="status">{query || family || color ? '没有匹配的路线。试试清空搜索或更换筛选条件。' :
        list === 'reviews' ? '在同一手偏离本课路线两次后，就能在这里重练。非法落点不计入。' :
          '点路线旁的 ☆ 收藏当前执色，之后可以在这里续练。'}</p>}
    </div>
    <nav className="bag-pages" aria-label="开局目录翻页">
      <button disabled={!page} onClick={() => setPage(page - 1)}>上一页</button>
      <small>{filtered.length} 条 · {pages ? page + 1 : 0} / {pages} 页</small>
      <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>下一页</button>
    </nav>
  </section>;
}
