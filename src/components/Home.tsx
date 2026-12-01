import bishop from '../assets/chess-pieces/white-bishop.svg';
import knight from '../assets/chess-pieces/black-knight.svg';
import pawn from '../assets/chess-pieces/black-pawn.svg';
import whitePawn from '../assets/chess-pieces/white-pawn.svg';

export function Home({ studyAction, onLearn, onPlay }: { studyAction: string; onLearn: () => void; onPlay: () => void }) {
  return (
    <main className="home">
      <div className="section-title">
        <h1>国际象棋</h1>
        <p>沿成长路线练棋，或开始一场对局。</p>
      </div>
      <div className="mode-cards">
        <button className="mode-card study" onClick={onLearn}>
          <span className="card-art" aria-hidden="true">
            <span className="diagram"><i className="diagonal" /><img className="main-piece" src={bishop} alt="" /><img className="other-piece" src={pawn} alt="" /></span>
            <span className="art-caption">Chess Study</span>
          </span>
          <span className="card-body">
            <strong className="card-title">学习模式</strong>
            <span className="card-description">分级课程与验收 · 开局训练 · 一步杀、二步杀</span>
            <span className="card-action">{studyAction} <b>↗</b></span>
          </span>
        </button>
        <button className="mode-card match" onClick={onPlay}>
          <span className="card-art" aria-hidden="true">
            <span className="diagram"><img className="main-piece" src={knight} alt="" /><img className="other-piece" src={whitePawn} alt="" /></span>
            <span className="art-caption">Match Play</span>
          </span>
          <span className="card-body">
            <strong className="card-title">比赛模式</strong>
            <span className="card-description">挑战电脑，或与朋友同屏对弈</span>
            <span className="card-action">选择对手 <b>↗</b></span>
          </span>
        </button>
      </div>
    </main>
  );
}
