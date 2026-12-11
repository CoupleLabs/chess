import knight from '../assets/chess-pieces/white-knight.svg';
import blackKnight from '../assets/chess-pieces/black-knight.svg';
import rook from '../assets/chess-pieces/black-rook.svg';

interface HomeProps {
  action: string;
  onResume: () => void;
  onBeginner: () => void;
  onLearn: () => void;
  onPlay: () => void;
  onDuel: () => void;
}

export function Home({ action, onResume, onBeginner, onLearn, onPlay, onDuel }: HomeProps) {
  return (
    <main className="home shell">
      <section className="home-hero illustrated">
        <div className="hero-copy">
          <span className="tag">✦ 棋境冒险</span>
          <h1>国际象棋<br />冒险手册</h1>
          <p>跟着小骑士从十级一路学到大师级，练好棋艺，挑战城堡。</p>
          <div className="hero-actions">
            <button className="action" onClick={onResume}>{action} <span aria-hidden="true">→</span></button>
            <button className="back-home beginner-entry" onClick={onBeginner}>🧭 新手入门</button>
          </div>
        </div>
      </section>
      <h2 className="mode-heading">选择游戏模式</h2>
      <div className="mode-cards">
        <button className="mode-card study" onClick={onLearn}>
          <span className="mode-emblem"><img src={knight} alt="" /></span>
          <span><strong>学习模式</strong><small>冒险地图、开局故事与杀棋挑战</small></span>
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
