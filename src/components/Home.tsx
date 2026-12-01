import knight from '../assets/chess-pieces/white-knight.svg';
import blackKnight from '../assets/chess-pieces/black-knight.svg';
import rook from '../assets/chess-pieces/black-rook.svg';

interface HomeProps {
  action: string;
  onLearn: () => void;
  onPlay: () => void;
  onDuel: () => void;
}

export function Home({ action, onLearn, onPlay, onDuel }: HomeProps) {
  return (
    <main className="home shell">
      <section className="home-hero illustrated">
        <div className="hero-copy">
          <span className="tag">✦ 开局冒险</span>
          <h1>国际象棋<br />冒险手册</h1>
          <p>跟着小骑士学开局、练杀棋，挑战五级课程验收。</p>
          <button className="action" onClick={onLearn}>{action} <span aria-hidden="true">→</span></button>
        </div>
      </section>
      <h2 className="mode-heading">选择游戏模式</h2>
      <div className="mode-cards">
        <button className="mode-card study" onClick={onLearn}>
          <span className="mode-emblem"><img src={knight} alt="" /></span>
          <span><strong>学习模式</strong><small>分级验收、错题重练与开局故事</small></span>
          <b aria-hidden="true">→</b>
        </button>
        <button className="mode-card match" onClick={onPlay}>
          <span className="mode-emblem"><img src={rook} alt="" /></span>
          <span><strong>人机对战</strong><small>选好棋色，挑战电脑</small></span>
          <b aria-hidden="true">→</b>
        </button>
        <button className="mode-card duel" onClick={onDuel}>
          <span className="mode-emblem"><img src={blackKnight} alt="" /></span>
          <span><strong>双人对战</strong><small>和朋友同屏轮流落子</small></span><b aria-hidden="true">→</b>
        </button>
      </div>
    </main>
  );
}
