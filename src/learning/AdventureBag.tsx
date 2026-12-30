import { Icon, Rail, Sheet } from '../components/Sky';
import { useState, type ReactNode } from 'react';
import { bestScore, mastery, passed, retryTask, score, type RecordBook, type Result } from './assessment';
import { stages } from './curriculum';

export type Pocket = 'mistakes' | 'results' | 'guide' | 'rating' | 'week' | 'matches';
interface Props {
  children?: ReactNode; embedded?:boolean;
  book: RecordBook; pocket: Pocket; choose: (page: Pocket) => void; close: () => void;
  retry: (key: string, sequence: boolean) => void; review: (result: Result) => void;
}
export function AdventureBag({ book, pocket, choose, close, retry, review, children, embedded }: Props) {
  const [menu,showMenu]=useState(false);
  const [index, setIndex] = useState(pocket === 'rating' ? book.stage : 0);
  const tabs = [
    { id: 'mistakes', icon: 'book', short: '错题', title: `错题本（${book.mistakes.length}）` },
    { id: 'results', icon: 'cup', short: '验收', title: `验收记录（${book.results.length}）` },
    { id: 'rating', icon: 'star', short: '星册', title: '掌握星册' },
    { id: 'week', icon: 'report', short: '周报', title: '家长周报' },
    { id: 'matches', icon: 'duel', short: '实战', title: '实战复习' },
    { id: 'guide', icon: 'compass', short: '指南', title: '冒险指南' },
  ] as const;
  const guides = [
    <><h2>{stages[book.stage].region}的行动提示</h2><p>{stages[book.stage].lesson}</p></>,
    <><h2>怎样点亮城堡？</h2><p>四题各 25 分。拿到 75 分，而且棋盘题走对，就可以进入下一个地区。</p></>,
    <><h2>星星记在哪里？</h2><p>每级验收各取最高分，共 {stages.length * 100} 分。重练错题只练本领，原来的成绩会保留。</p><p>十级到大师级表示棋境课程的学习进度。</p></>,
    <><h2>小骑士的书架</h2><p>这里的棋题参考了分步教学、分级残局和局面评估方法。</p><div className="bag-books">
      <a href="https://www.stappenmethode.nl/en">分步棋课 ↗</a><a href="https://www.silmanjamespress.com/shop/chess/silmans-complete-endgame-course/">Silman 残局 ↗</a>
      <a href="https://www.qualitychess.co.uk/ebooks/StrategicPlay-excerpt.pdf">Aagaard 战略 ↗</a><a href="https://handbook.fide.com/">FIDE 规则 ↗</a></div></>,
  ];
  for (const stage of stages) {
    guides.push(<><h2>{stage.name} · {stage.region}</h2><strong>{stage.goal}</strong>
      <p>{stage.lesson}</p><p>练习包括{stage.practice.map(task => task.topic).join('、')}。</p></>);
  }
  const entries = { mistakes: book.mistakes.length, results: book.results.length, rating: stages.length, guide: guides.length, week: 1, matches: 1 }[pocket];
  const page = Math.min(index, Math.max(0, entries - 1));
  const key = book.mistakes[page];
  const result = book.results[book.results.length - 1 - page];
  const stars = pocket === 'rating' ? mastery(book, page) : null;
  return <section className="bag-screen" aria-label="冒险背包">
    <header className="atlas-heading">{embedded&&<div className="pocket-caption"><Icon name="bag"/><strong>{tabs.find(t=>t.id===pocket)?.title}</strong></div>}{!embedded&&<><button className="back-home" onClick={close}>← 返回地图</button><h1><Icon name="bag"/> 冒险背包</h1></>}<button className="back-home" onClick={()=>showMenu(true)}>{embedded?'全部口袋':'全部'}</button></header>
    {menu&&<Sheet title="背包口袋" close={()=>showMenu(false)}>
      <div className="bag-tiles">{tabs.map(tab=><button key={tab.id} onClick={()=>{
        setIndex(tab.id==='rating'?book.stage:0);choose(tab.id);showMenu(false)
      }}><Icon name={tab.icon}/>{tab.short}</button>)}</div>
    </Sheet>}
    <Rail className="bag-pockets" label="背包口袋" active={pocket}>{tabs.map(tab => <button key={tab.id} aria-pressed={tab.id === pocket}
      aria-label={tab.title} onClick={() => { setIndex(tab.id === 'rating' ? book.stage : 0); choose(tab.id); }}>
      <Icon name={tab.icon}/><span>{tab.title}</span><span className="bag-short">{tab.short}</span>
    </button>)}</Rail>
    {pocket === 'week' || pocket === 'matches' ? children : <article className="bag-card"><span className="bag-stamp" aria-hidden="true"><Icon name={tabs.find(t => t.id === pocket)!.icon}/></span>
      <div className="bag-copy">
        {pocket === 'mistakes' && (key ? <><small>{stages[Number(key.split('/')[0])].name} · {retryTask(key)?.topic}</small>
          <h2>{retryTask(key)?.prompt}</h2><button className="action" onClick={() => retry(key, false)}>重练此题</button>
          <button className="hint-button" onClick={() => retry(book.mistakes[0], true)}>依次重练</button></> :
          <><h2>错题本已清空</h2><p>练习或验收中答错的题会收进这个口袋。</p></>)}
        {pocket === 'results' && (result ? <><small>{new Date(result.date).toLocaleDateString('zh-CN')}</small>
          <h2>{stages[result.stage].name} · {score(result)} 分</h2><p>{passed(result) ? '已通过城堡验收' : '还有题目可以再练练'}</p>
          <button className="action" onClick={() => review(result)}>打开成绩单</button></> : <><h2>奖章册等你来点亮</h2><p>完成一次城堡验收，就能在这里看到成绩单。</p></>)}
        {stars && <><small>{stages[page].name} · 已测 {stars.seen} / {stars.count} 题</small>
          <h2>掌握星 {stars.stars} / {stars.possible}</h2>
          <p>同一题在验收里答对一次点亮一星，连续两次点亮两星。答错只熄灭这道题的星星，重考可以再点亮。</p>
          <strong>本级最高验收分 {bestScore(book, page)} / 100</strong></>}
        {pocket === 'guide' && guides[page]}
      </div>
    </article>}
    {entries > 1 && <nav className="bag-pages" aria-label="背包翻页"><button disabled={page === 0} onClick={() => setIndex(page-1)}>← 上一页</button>
      <span>{page+1} / {entries}</span><button disabled={page === entries-1} onClick={() => setIndex(page+1)}>下一页 →</button></nav>}
  </section>;
}
