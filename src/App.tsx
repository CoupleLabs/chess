import { useState, useSyncExternalStore, type CSSProperties } from 'react';
import { GameProvider, useGame } from './context';
import { GameModeSelector, ChessBoard, GameControls } from './components';
import { Home } from './components/Home';
import { OpeningLesson } from './learning/OpeningLesson';
import { openings, readActiveOpening, readProgress, saveActiveOpening, saveProgress, type OpeningId, type Progress } from './learning/openings';
import knight from './assets/chess-pieces/white-knight.svg';
import landscape from './assets/chess-quest.webp';
import './App.css';

function Competition() {
  const { state, dispatch } = useGame();
  if (!state.gameMode) return <GameModeSelector onSelectMode={(mode, playerColor) =>
    dispatch({ type: 'SELECT_MODE', payload: { mode, playerColor } })} />;
  return <main className="game-content"><div className="board-stage"><ChessBoard /></div><GameControls /></main>;
}

type Page = 'home' | 'learn' | 'play';

function subscribePage(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function readPage(): Page {
  if (location.hash === '#learn') return 'learn';
  if (location.hash === '#play') return 'play';
  return 'home';
}

function setPage(page: Page) {
  location.hash = page;
}

function App() {
  const page = useSyncExternalStore(subscribePage, readPage);
  const [active, setActive] = useState(readActiveOpening);
  const [progress, setProgress] = useState(() => ({
    italian: readProgress('italian'),
    spanish: readProgress('spanish'),
  }));

  function chooseOpening(id: OpeningId) {
    saveActiveOpening(id);
    setActive(id);
  }

  function updateProgress(next: Progress) {
    saveProgress(active, next);
    setProgress(previous => ({ ...previous, [active]: next }));
  }

  const masteredCount = Object.values(progress).filter(course => course.mastered).length;

  return (
    <div className="app" style={{ '--landscape': `url("${landscape}")` } as CSSProperties}>
      <header className="masthead">
        <div className="masthead-inner">
          <button className="wordmark" onClick={() => setPage('home')} aria-label="棋境冒险首页">
            <span className="brand-icon"><img src={knight} alt="" /></span><span>棋境冒险<small>CHESS QUEST</small></span>
          </button>
          <div className="header-actions">
            <span className="stars" title="已掌握的开局" aria-label={`已掌握 ${masteredCount} 个开局`}><b aria-hidden="true">★</b> {masteredCount} / 2</span>
            {page !== 'home' && <button className="back-home" onClick={() => setPage('home')}>← 返回首页</button>}
          </div>
        </div>
      </header>
      {page === 'home' && <Home title={openings[active].title} progress={progress[active]} onLearn={() => setPage('learn')} onPlay={() => setPage('play')} />}
      {page === 'learn' && <main className="lesson shell">
        <header className="course-nav">
          <button className="compact-home" aria-label="回到棋境冒险首页" onClick={() => setPage('home')}>
            <img src={knight} alt="" /> 首页
          </button>
          <div>
            <span className="crumb">学习模式 <b>›</b> 开局闯关</span>
            <div className="lesson-title"><h1>{openings[active].title}</h1><span className="level">入门</span></div>
          </div>
        <nav className="opening-picker" aria-label="选择开局">
          {(['italian', 'spanish'] as const).map(id => (
            <button key={id} aria-pressed={active === id} onClick={() => chooseOpening(id)}>
              {openings[id].title}
            </button>
          ))}
        </nav></header>
        <OpeningLesson key={active} opening={openings[active]} progress={progress[active]} onProgress={updateProgress} />
      </main>}
      {page === 'play' && <GameProvider><Competition /></GameProvider>}
    </div>
  );
}

export default App;
