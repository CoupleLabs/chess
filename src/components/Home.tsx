import knight from '../assets/chess-pieces/white-knight.svg';
import blackKnight from '../assets/chess-pieces/black-knight.svg';
import rook from '../assets/chess-pieces/black-rook.svg';
import type { Progress } from '../learning/openings';

interface HomeProps {
  title: string;
  progress: Progress;
  onLearn: () => void;
  onPlay: () => void;
  onDuel: () => void;
}

export function Home({ title, progress, onLearn, onPlay, onDuel }: HomeProps) {
  const continued = progress.step > 0 || progress.phase === 'challenge';
  const action = progress.mastered ? `复习${title}` : continued ? `继续学习 · ${title}` : '开始第一课';
  return (
    <main className="home shell">
      <section className="home-hero illustrated">
        <div className="hero-copy">
          <span className="tag">✦ 开局冒险</span>
          <h1>国际象棋<br />冒险手册</h1>
          <p>跟着小骑士，走出你的第一套开局。</p>
          <button className="action" onClick={onLearn}>{action} <span aria-hidden="true">→</span></button>
        </div>
      </section>
      <h2 className="mode-heading">选择游戏模式</h2>
      <div className="mode-cards">
        <button className="mode-card study" onClick={onLearn}>
          <span className="mode-emblem"><img src={knight} alt="" /></span>
          <span><strong>学习模式</strong><small>开局故事、落子演示与独立挑战</small></span>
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
