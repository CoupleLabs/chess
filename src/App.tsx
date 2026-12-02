import { type ReactNode, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { GameProvider, useGame } from './context';
import { GameModeSelector, GameControls } from './components';
import { MatchArena } from './components/MatchArena';
import { Home } from './components/Home';
import { OpeningLesson } from './learning/OpeningLesson';
import { openingIds, openings, readActiveOpening, readProgress, saveActiveOpening, saveProgress, type OpeningId, type Progress } from './learning/openings';
import knight from './assets/chess-pieces/white-knight.svg';
import landscape from './assets/chess-quest.webp';
import './App.css';

import { MateInTwo } from './learning/MateInTwo';
import { readTwoMoveProgress, saveTwoMoveProgress, twoMovePuzzles, type TwoMoveProgress } from './learning/twoMovePuzzles';
import { MateInOne } from './learning/MateInOne';
import { puzzles, readMateProgress, saveMateProgress, type MateProgress } from './learning/matePuzzles';
import { Academy } from './learning/Academy';
import { readBook, saveBook, type RecordBook } from './learning/assessment';
import { LearnerPicker } from './learning/LearnerPicker';
import { currentLearner, learnerKey, readLearners, type Learner } from './learning/profiles';
import { StoryLesson } from './learning/StoryLesson';
import { openingStories } from './learning/openingStories';
import './learning/study.css';
import './learning/quest-map.css';

function Masthead({ children, match = false, away = false }: { children: ReactNode; match?: boolean; away?: boolean }) {
  return (
    <header className={match ? 'masthead match-head' : 'masthead'}>
      <div className="masthead-inner">
        {away || match ? <button className="back-home leading-home" onClick={() => setPage('home')}>
          <span aria-hidden="true">←</span> {match ? '返回菜单' : '返回首页'}
        </button> : <button className="wordmark" onClick={() => setPage('home')} aria-label="棋境冒险首页">
          <span className="brand-icon"><img src={knight} alt="" /></span><span>棋境冒险<small>CHESS QUEST</small></span>
        </button>}
        {children}
      </div>
    </header>
  );
}

function Competition({ lobby, header }: { lobby: ReactNode; header: ReactNode }) {
  const { state, dispatch } = useGame();
  if (!state.gameMode) return <>{header}{lobby}<GameModeSelector onSelect={playerColor =>
    dispatch({ type: 'SELECT_MODE', payload: { mode: 'ai', playerColor } })} onCancel={() => setPage('home')} /></>;
  return <><Masthead match><GameControls showMenu={false} /></Masthead><MatchArena /></>;
}

type Page = 'home' | 'learn' | 'play' | 'pvp' | 'academy' | 'mate' | 'mateInTwo';

function subscribePage(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function readPage(): Page {
  if (location.hash === '#academy') return 'academy';
  if (location.hash === '#mate') return 'mate';
  if (location.hash === '#mateInTwo') return 'mateInTwo';
  if (location.hash === '#learn') return 'learn';
  if (location.hash === '#pvp') return 'pvp';
  if (location.hash === '#play') return 'play';
  return 'home';
}

function setPage(page: Page) {
  location.hash = page;
}

export function ChessRoom({ learner, switchLearner, storage, accountButton }: {
  learner: Learner; switchLearner?: (p: Learner) => void; storage?: import('./account/contracts').SaveStorage; accountButton?: ReactNode
}) {
  const id = storage ? 'default' : learner.id;
  const [book, setBook] = useState(() => readBook(id, storage));
  const page = useSyncExternalStore(subscribePage, readPage);
  const [active, setActive] = useState(() => readActiveOpening(id, storage));
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(openingIds.map(opening => [opening, readProgress(opening, id, storage)]))
  );

  const [mateProgress, setMateProgress] = useState(() => readMateProgress(id, storage));
  const [twoMoveProgress, setTwoMoveProgress] = useState(() => readTwoMoveProgress(id, storage));
  const [section, setSection] = useState<'academy' | 'openings' | 'mate' | 'mateInTwo'>(() => {
    try {
      const saved = (storage ?? localStorage).getItem(learnerKey(id, 'chess.study-section'));
      if (saved === 'mate' || saved === 'mateInTwo' || saved === 'openings' || saved === 'academy') return saved;
      return progress[active].step || progress[active].phase === 'challenge' ? 'openings' : 'academy';
    }
    catch { return 'academy'; }
  });

  function chooseSection(next: typeof section) {
    setSection(next);
    setPage(next === 'openings' ? 'learn' : next);
    try { (storage ?? localStorage).setItem(learnerKey(id, 'chess.study-section'), next); }
    catch { /* Keep the current section in memory. */ }
  }

  function updateMateProgress(next: MateProgress) {
    saveMateProgress(next, id, storage);
    setMateProgress(next);
  }

  function updateTwoMoveProgress(next: TwoMoveProgress) {
    saveTwoMoveProgress(next, id, storage);
    setTwoMoveProgress(next);
  }

  function chooseOpening(id: OpeningId) {
    saveActiveOpening(id, storage ? 'default' : learner.id, storage);
    setActive(id);
  }

  function updateProgress(next: Progress) {
    saveProgress(active, next, id, storage);
    setProgress(previous => ({ ...previous, [active]: next }));
  }

  const openingProgress = progress[active];
  let studyAction = '开始第一课';
  if (section === 'academy') {
    studyAction = '打开冒险地图';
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

  const masteredCount = Object.values(progress).filter(course => course.mastered).length;

  const matchRoute = page === 'play' || page === 'pvp';
  const header = <Masthead away={page !== 'home'}>
    <div className="header-actions">
      {page === 'home' && accountButton}
      {page === 'home' && switchLearner && <LearnerPicker current={learner} change={switchLearner} />}
      <span className="stars" title="已掌握的开局" aria-label={`已掌握 ${masteredCount} 个开局`}><b aria-hidden="true">★</b> {masteredCount} / {openingIds.length}</span>
    </div>
  </Masthead>;
  const lobby = <Home action={studyAction} onLearn={() => chooseSection('academy')} onResume={() => chooseSection(section)}
    onPlay={() => setPage('play')} onDuel={() => setPage('pvp')} />;

  const inStudy = page === 'academy' || page === 'mate' || page === 'mateInTwo' || page === 'learn';
  const story = page === 'learn' && (active === 'italian' || active === 'spanish') ? openingStories[active] : null;
  return (
    <div className="app" style={{ '--landscape': `url("${landscape}")` } as CSSProperties}>
      {!matchRoute && header}
      {page === 'home' && lobby}
      {inStudy && <main className={story ? 'lesson shell story-course' : 'study-page shell'}>
        <nav className="study-sections" aria-label="学习板块">
          <button className="small-study-home" aria-label="回到首页" onClick={() => setPage('home')}>⌂</button>
          <button aria-pressed={page === 'academy'} onClick={() => chooseSection('academy')}>成长路线</button>
          <button aria-pressed={page === 'learn'} onClick={() => chooseSection('openings')}>开局训练</button>
          <button aria-pressed={page === 'mate'} onClick={() => chooseSection('mate')}>一步杀</button>
          <button aria-pressed={page === 'mateInTwo'} onClick={() => chooseSection('mateInTwo')}>二步杀</button>
        </nav>
        {page === 'academy' && <Academy book={book} change={(next: RecordBook) => { saveBook(id, next, storage); setBook(next); }} />}
        {page === 'mate' && <MateInOne key={mateProgress.level} progress={mateProgress} onProgress={updateMateProgress} />}
        {page === 'mateInTwo' && <MateInTwo key={twoMoveProgress.level} progress={twoMoveProgress} onProgress={updateTwoMoveProgress} />}
        {page === 'learn' && <><header className="course-nav">
          <button className="compact-home" aria-label="回到棋境冒险首页" onClick={() => setPage('home')}>
            <img src={knight} alt="" /> 首页
          </button>
          <div>
            <span className="crumb">学习模式 <b>›</b> 开局闯关</span>
            {story && <div className="lesson-title"><h1>{story.title}</h1><span className="level">入门</span></div>}
          </div>
        <nav className="opening-picker" aria-label="选择开局">
          {openingIds.map(id => (
            <button key={id} aria-pressed={active === id} onClick={() => chooseOpening(id)}>
              {openings[id].title}
            </button>
          ))}
        </nav></header>
        {story ? <StoryLesson key={active} opening={story} progress={progress[active]} onProgress={updateProgress} /> :
        <OpeningLesson key={active} opening={openings[active]} progress={progress[active]} onProgress={updateProgress} />}
        </>}
      </main>}
      {matchRoute && <GameProvider key={page} initialMode={page === 'pvp' ? 'pvp' : null}>
        <Competition lobby={lobby} header={header} />
      </GameProvider>}
    </div>
  );
}

export default function App({ accountButton }: { accountButton?: ReactNode } = {}) {
  const [learner, switchLearner] = useState(() => currentLearner(readLearners()));
  return <ChessRoom key={learner.id} learner={learner} switchLearner={switchLearner} accountButton={accountButton} />;
}
