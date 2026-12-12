import { useState } from 'react';
import { MatchReplay } from './MatchReplay';
import { dateLabel, practiceDay, restoreMatch, type MatchDeck } from './practice';

export function MatchPocket({ deck }: { deck: MatchDeck }) {
  const [index, setIndex] = useState(0);
  const [session, setSession] = useState<{ line: string; replay: NonNullable<ReturnType<typeof restoreMatch>> } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  let cards;
  try { cards = deck.list(); }
  catch { return <p role="alert">实战记录读取失败，请检查存储设置。</p>; }
  const page = Math.min(index, cards.length - 1);
  const card = cards[page];
  const today = practiceDay();
  const due = cards.filter(item => item.due <= today).length;

  function turn(next: number) {
    setIndex(next);
    setConfirm(false);
    setError('');
  }

  function open() {
    const restored = restoreMatch(card);
    if (!restored) return setError('无法还原这道题，可以移除后重新收藏。');
    setSession({ line: card.line, replay: restored });
  }

  function remove() {
    try {
      deck.remove(card.line);
      turn(Math.max(0, Math.min(page, cards.length - 2)));
    } catch { setError('移除失败，请检查存储设置。'); }
  }

  const ply = card?.line.split(' ').length;
  return <>
    <article className="bag-card match-pocket" tabIndex={0} aria-label="实战复习">
      <span className="bag-stamp" aria-hidden="true">♞</span>
      <div className="bag-copy">
        {card ? <>
          <div>
            <small>{dateLabel(card.saved)} 收藏 · 第 {ply} 手 · 执{ply % 2 ? '白' : '黑'}</small>
            <h2>{card.goal === 'missed' ? '抓住一步将死的机会' : '防住对手的一步杀'}</h2>
            <p>{card.due <= today ? '今天待练 ' + due + ' 题' : dateLabel(card.due) + ' 再练'} · 北京时间</p>
          </div>
          {confirm ? <>
            <button className="action" onClick={remove}>确认移除</button>
            <button className="hint-button" onClick={() => setConfirm(false)}>取消</button>
          </> : <>
            <button className="action" onClick={open}>{card.due <= today ? '开始复习' : '提前练习'}</button>
            <button className="hint-button" onClick={() => setConfirm(true)}>移除</button>
          </>}
          {error && <p role="alert">{error}</p>}
        </> : <>
          <h2>把自己的对局变成练习</h2>
          <p>人机对局结束后，打开「重走关键一步」，点「收进背包」。第二天来这里，看看还能不能独立走对。</p>
          <a className="action" href="#play">开始人机对局</a>
        </>}
      </div>
    </article>
    {cards.length > 1 && <nav className="bag-pages" aria-label="实战翻页">
      <button disabled={page === 0} onClick={() => turn(page - 1)}>← 上一题</button>
      <span>{page + 1} / {cards.length}</span>
      <button disabled={page === cards.length - 1} onClick={() => turn(page + 1)}>下一题 →</button>
    </nav>}
    {session && <MatchReplay {...session.replay} onGrade={independent => deck.grade(session.line, independent)}
      close={() => { setSession(null); turn(0); }} />}
  </>;
}
