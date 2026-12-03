import type { SaveStorage } from '../../account/contracts';
import { useMemo, useState } from 'react';
import { OpeningLesson } from '../OpeningLesson';
import type { Progress } from '../openings';
import type { PieceColor } from '../../types';
import { makeOpening, filterOpenings, openingFamilies, courseKey, currentKey, type OpeningSelection, openingCatalog, validProgress, type CatalogOpening } from './openingCatalog';
import { readSetting, writeSetting } from './storage';

const perPage = 12;
export default function OpeningBook({ learner, storage, close }: { learner: string; storage?: SaveStorage; close: () => void }) {
  const [query, setQuery] = useState('');
  const [family, setFamily] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState(() => readSetting<OpeningSelection | null>(learner, currentKey, null, storage));
  const [records, setRecords] = useState(() => readSetting<Record<string, Progress>>(learner, courseKey, {}, storage));
  const row = openingCatalog.find(row => row.id === selected?.id);
  const side = selected?.side === 'black' && row?.uci.includes(' ') ? 'black' : 'white';
  const opening = useMemo(() => row && makeOpening(row, side), [row, side]);
  const filtered = useMemo(() => filterOpenings(query, family), [query, family]);
  const pages = Math.ceil(filtered.length / perPage);
  function select(value: OpeningSelection | null) {
    setSelected(value);
    writeSetting(learner, currentKey, value, storage);
  }
  function practice(row: CatalogOpening) {
    const side = row.uci.split(' ').length % 2 ? 'white' : 'black';
    select({ id: row.id, side });
  }
  if (row && opening) {
    const key = row.id + '/' + side;
    return <>
      <div className="bank-heading"><button className="back-home" onClick={() => select(null)}>← 开局目录</button>
        <select aria-label="跟练棋色" value={side} onChange={e => select({ id: row.id, side: e.target.value as PieceColor })}>
          <option value="white">执白跟练</option><option value="black" disabled={!row.uci.includes(' ')}>执黑跟练</option>
        </select></div>
      <OpeningLesson key={key} opening={opening} progress={validProgress(records[key], opening.steps.length)} onProgress={value => {
        const next = { ...records, [key]: value };
        setRecords(next);
        writeSetting(learner, courseKey, next, storage);
      }} />
    </>;
  }
  const mastered = new Set(Object.keys(records).filter(key => records[key]?.mastered).map(key => key.split('/')[0]));
  return <section className="opening-book">
    <header className="book-title"><div><h1>开局目录</h1><p>ECO A00–E99 · {openingCatalog.length.toLocaleString('zh-CN')} 条命名路线 · 已掌握 {mastered.size} 条</p></div>
      <button className="back-home" onClick={close}>精选开局</button></header>
    <div className="book-filters">
      <input type="search" aria-label="搜索开局" placeholder="搜索名称、ECO 编号或棋谱" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} />
      <select aria-label="开局家族" value={family} onChange={e => { setFamily(e.target.value); setPage(0); }}>
        <option value="">全部开局家族</option>{openingFamilies.map(([name, label]) => <option key={name} value={name}>{label} · {name}</option>)}
      </select></div>
    <div className="book-results" key={page + '/' + query + '/' + family} aria-label="开局列表">
      {filtered.slice(page * perPage, (page + 1) * perPage).map(row =>
        <button className="book-line" key={row.id} onClick={() => practice(row)}>
          <b>{row.eco}</b><span><strong>{row.label}{mastered.has(row.id) && ' ✓'}</strong><span lang="en">{row.name}</span><small>{row.pgn}</small></span>
        </button>)}
      {!filtered.length && <p role="status">没有找到匹配的路线。可以清空搜索或更换开局家族。</p>}
    </div>
    <nav className="bag-pages" aria-label="开局目录翻页">
      <button disabled={!page} onClick={() => setPage(page - 1)}>上一页</button>
      <small>{filtered.length} 条 · {pages ? page + 1 : 0} / {pages} 页</small>
      <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>下一页</button>
    </nav>
  </section>;
}
