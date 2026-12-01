import { useState } from 'react';
import { passed, retryTask, score, type RecordBook, type Result } from './assessment';
import { stages } from './curriculum';

export type Pocket = 'mistakes' | 'results' | 'guide';
interface Props {
  book: RecordBook; pocket: Pocket; choose: (page: Pocket) => void; close: () => void;
  retry: (key: string, sequence: boolean) => void; review: (result: Result) => void;
}
export function AdventureBag({ book, pocket, choose, close, retry, review }: Props) {
  const [index, setIndex] = useState(0);
  const tabs = [
    { id: 'mistakes', icon: '📕', title: `错题本（${book.mistakes.length}）` },
    { id: 'results', icon: '🏅', title: `验收记录（${book.results.length}）` },
    { id: 'guide', icon: '🧭', title: '冒险指南' },
  ] as const;
  const guides = [
    <><h2>{stages[book.stage].region}的行动提示</h2><p>{stages[book.stage].lesson}</p></>,
    <><h2>怎样点亮城堡？</h2><p>四题各 25 分。拿到 75 分，而且棋盘题走对，就可以进入下一个地区。</p></>,
    <><h2>星星记在哪里？</h2><p>五级验收各取最高分，共 500 分。重练错题只练本领，原来的成绩会保留。</p><p>「大师研习」是棋境的课程阶段。正式头衔由国际棋联按赛事规则评定。</p></>,
    <><h2>小骑士的书架</h2><p>这里的棋题参考了分步教学、分级残局和局面评估方法。</p><div className="bag-books">
      <a href="https://www.stappenmethode.nl/en">分步棋课 ↗</a><a href="https://www.silmanjamespress.com/shop/chess/silmans-complete-endgame-course/">Silman 残局 ↗</a>
      <a href="https://www.qualitychess.co.uk/ebooks/StrategicPlay-excerpt.pdf">Aagaard 战略 ↗</a><a href="https://handbook.fide.com/">FIDE 规则 ↗</a></div></>,
  ];
  const entries = pocket === 'mistakes' ? book.mistakes.length : pocket === 'results' ? book.results.length : guides.length;
  const page = Math.min(index, Math.max(0, entries - 1));
  const key = book.mistakes[page];
  const result = book.results[book.results.length - 1 - page];
  return <section className="bag-screen" aria-label="冒险背包">
    <header className="atlas-heading"><h1>🎒 冒险背包</h1><button className="back-home" onClick={close}>← 返回地图</button></header>
    <nav className="bag-pockets" aria-label="背包口袋">{tabs.map(tab => <button key={tab.id} aria-pressed={tab.id === pocket}
      onClick={() => { setIndex(0); choose(tab.id); }}><b aria-hidden="true">{tab.icon}</b><span>{tab.title}</span></button>)}</nav>
    <article className="bag-card"><span className="bag-stamp" aria-hidden="true">{tabs.find(t => t.id === pocket)?.icon}</span>
      <div className="bag-copy">
        {pocket === 'mistakes' && (key ? <><small>{stages[Number(key.split('/')[0])].name} · {retryTask(key)?.topic}</small>
          <h2>{retryTask(key)?.prompt}</h2><button className="action" onClick={() => retry(key, false)}>重练此题</button>
          <button className="hint-button" onClick={() => retry(book.mistakes[0], true)}>依次重练</button></> :
          <><h2>错题本已清空</h2><p>练习或验收中答错的题会收进这个口袋。</p></>)}
        {pocket === 'results' && (result ? <><small>{new Date(result.date).toLocaleDateString('zh-CN')}</small>
          <h2>{stages[result.stage].name} · {score(result)} 分</h2><p>{passed(result) ? '已通过城堡验收' : '还有题目可以再练练'}</p>
          <button className="action" onClick={() => review(result)}>打开成绩单</button></> : <><h2>奖章册等你来点亮</h2><p>完成一次城堡验收，就能在这里看到成绩单。</p></>)}
        {pocket === 'guide' && guides[page]}
      </div>
    </article>
    {entries > 1 && <nav className="bag-pages" aria-label="背包翻页"><button disabled={page === 0} onClick={() => setIndex(page-1)}>← 上一页</button>
      <span>{page+1} / {entries}</span><button disabled={page === entries-1} onClick={() => setIndex(page+1)}>下一页 →</button></nav>}
  </section>;
}
