import { useState } from 'react';
import { GameProvider, useGame } from './context';
import { GameModeSelector, ChessBoard, GameControls } from './components';
import { Home } from './components/Home';
import { MateInTwo } from './learning/MateInTwo';
import { readTwoMoveProgress, saveTwoMoveProgress, twoMovePuzzles, type TwoMoveProgress } from './learning/twoMovePuzzles';
import { MateInOne } from './learning/MateInOne';
import { puzzles, readMateProgress, saveMateProgress, type MateProgress } from './learning/matePuzzles';
import { OpeningLesson } from './learning/OpeningLesson';
import { openingIds, openings, readActiveOpening, readProgress, saveActiveOpening, saveProgress, type OpeningId, type Progress } from './learning/openings';
import { Academy } from './learning/Academy';
import { readBook, saveBook, type RecordBook } from './learning/assessment';
import { LearnerPicker } from './learning/LearnerPicker';
import { currentLearner, learnerKey, readLearners, type Learner } from './learning/profiles';
import rook from './assets/chess-pieces/white-rook.svg';
import './App.css';

function Competition() {
  const { state, dispatch } = useGame();
  if (!state.gameMode) return <GameModeSelector onSelectMode={(mode, playerColor) =>
    dispatch({ type: 'SELECT_MODE', payload: { mode, playerColor } })} />;
  return <main className="game-content"><ChessBoard /><GameControls /></main>;
}

function ChessRoom({ learner, switchLearner }: { learner: Learner; switchLearner: (p: Learner) => void }) {
  const id = learner.id;
  const [book, setBook] = useState(() => readBook(id));
  const [page, setPage] = useState<'home' | 'learn' | 'play'>('home');
  const [active, setActive] = useState(() => readActiveOpening(id));
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(openingIds.map(opening => [opening, readProgress(opening, id)]))
  );

  const [mateProgress, setMateProgress] = useState(() => readMateProgress(id));
  const [twoMoveProgress, setTwoMoveProgress] = useState(() => readTwoMoveProgress(id));
  const [section, setSection] = useState<'academy' | 'openings' | 'mate' | 'mateInTwo'>(() => {
    try {
      const saved = localStorage.getItem(learnerKey(id, 'chess.study-section'));
      if (saved === 'mate' || saved === 'mateInTwo' || saved === 'openings' || saved === 'academy') return saved;
      return progress[active].step || progress[active].phase === 'challenge' ? 'openings' : 'academy';
    }
    catch { return 'academy'; }
  });

  function chooseSection(next: typeof section) {
    setSection(next);
    try { localStorage.setItem(learnerKey(id, 'chess.study-section'), next); }
    catch { /* Keep the current section in memory. */ }
  }

  function updateMateProgress(next: MateProgress) {
    saveMateProgress(next, id);
    setMateProgress(next);
  }

  function updateTwoMoveProgress(next: TwoMoveProgress) {
    saveTwoMoveProgress(next, id);
    setTwoMoveProgress(next);
  }

  function chooseOpening(id: OpeningId) {
    saveActiveOpening(id, learner.id);
    setActive(id);
  }

  function updateProgress(next: Progress) {
    saveProgress(active, next, id);
    setProgress(previous => ({ ...previous, [active]: next }));
  }

  const openingProgress = progress[active];
  let studyAction = '开始第一课';
  if (section === 'academy') {
    if (book.draft) studyAction = '继续阶段验收';
    else if (book.learned.length || book.results.length) studyAction = '继续学习 · 成长路线';
  } else if (section === 'mate') {
    studyAction = mateProgress.wins.length === puzzles.length ? '复习一步杀' : '继续学习 · 一步杀';
  } else if (section === 'mateInTwo') {
    studyAction = twoMoveProgress.lines[twoMovePuzzles.length - 1]?.finish ? '复习二步杀' : '继续学习 · 二步杀';
  } else if (openingProgress.mastered) {
    studyAction = `复习${openings[active].title}`;
  } else if (openingProgress.step > 0 || openingProgress.phase === 'challenge') {
    studyAction = `继续学习 · ${openings[active].title}`;
  }

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-inner">
          <button className="wordmark" onClick={() => setPage('home')} aria-label="棋室首页">
            <span><img src={rook} alt="" /></span> 棋室
          </button>
          {page === 'home' && <LearnerPicker current={learner} change={switchLearner} />}
          {page !== 'home' && <button className="back-home" onClick={() => setPage('home')}>← 返回首页</button>}
        </div>
      </header>
      {page === 'home' && <Home studyAction={studyAction} onLearn={() => setPage('learn')} onPlay={() => setPage('play')} />}
      {page === 'learn' && <main className="lesson">
        <nav className="study-sections" aria-label="学习板块">
          <button aria-pressed={section === 'academy'} onClick={() => chooseSection('academy')}>成长路线</button>
          <button aria-pressed={section === 'openings'} onClick={() => chooseSection('openings')}>开局训练</button>
          <button aria-pressed={section === 'mate'} onClick={() => chooseSection('mate')}>一步杀</button>
          <button aria-pressed={section === 'mateInTwo'} onClick={() => chooseSection('mateInTwo')}>二步杀</button>
        </nav>
        {section === 'academy' && <Academy book={book} change={(next: RecordBook) => { saveBook(id, next); setBook(next); }} />}
        {section === 'mate' && <MateInOne key={mateProgress.level} progress={mateProgress} onProgress={updateMateProgress} />}
        {section === 'mateInTwo' && <MateInTwo key={twoMoveProgress.level} progress={twoMoveProgress} onProgress={updateTwoMoveProgress} />}
        {section === 'openings' && <>
          <nav className="opening-picker" aria-label="选择开局">
            {openingIds.map(id => (
              <button key={id} aria-pressed={active === id} onClick={() => chooseOpening(id)}>
                {openings[id].title}
              </button>
            ))}
          </nav>
          <OpeningLesson key={active} opening={openings[active]} progress={progress[active]} onProgress={updateProgress} />
        </>}
      </main>}
      {page === 'play' && <GameProvider><Competition /></GameProvider>}
    </div>
  );
}

export default function App() {
  const [learner, switchLearner] = useState(() => currentLearner(readLearners()));
  return <ChessRoom key={learner.id} learner={learner} switchLearner={switchLearner} />;
}
