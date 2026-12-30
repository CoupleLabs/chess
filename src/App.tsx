import { lazy, Suspense, type ReactNode, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { GameProvider, useGame } from './context';
import { GameModeSelector, GameControls } from './components';
import { createMatchDeck, type MatchDeck } from './match/practice';
import { MatchArena } from './components/MatchArena';
import { Home } from './components/Home';
import { OpeningLesson } from './learning/OpeningLesson';
import { openingIds, openings, readActiveOpening, readProgress, saveActiveOpening, saveProgress, type OpeningId, type Progress } from './learning/openings';

import landscape from './assets/sky/panorama.webp';
import { Back, Settings } from './components/Navigation';
import { getPreferences, subscribePreferences } from './preferences';
import { Rail, Sheet } from './components/Sky';
import type { MapView } from './learning/mapCamera';
import { stages } from './learning/curriculum';
import './App.css';

import { DailyPractice } from './learning/DailyPractice';
import type { PracticeJournal } from './learning/practiceJournal';
import { localRecorder } from './learning/weeklyPractice';
import { MateInTwo } from './learning/MateInTwo';
import { readTwoMoveProgress, saveTwoMoveProgress, twoMovePuzzles, type TwoMoveProgress } from './learning/twoMovePuzzles';
import { MateInOne } from './learning/MateInOne';
import { puzzles, readMateProgress, saveMateProgress, type MateProgress } from './learning/matePuzzles';
import { SpecialtyLesson } from './learning/SpecialtyLesson';
import { Academy } from './learning/Academy';
import { BeginnerSection } from './learning/BeginnerSection';
import { readBeginnerProgress, saveBeginnerProgress, totalBeginnerStations, type BeginnerProgress } from './learning/beginnerCourse';
import { readBook, saveBook, type RecordBook } from './learning/assessment';
import { LearnerPicker } from './learning/LearnerPicker';
import { currentLearner, learnerKey, readLearners, type Learner } from './learning/profiles';
import { StoryLesson } from './learning/StoryLesson';
import { openingStories } from './learning/openingStories';
import './learning/study.css';
import './learning/quest-map.css';
import './learning/catalog/catalog.css';
import { MateSection } from './learning/catalog/MateSection';
import { mateGroupKey, pieceLabels, selectedGroup } from './learning/catalog/mateGroups';
import { readSetting } from './learning/catalog/storage';
import { isTheme, mateThemes } from './learning/catalog/mateThemes';

const OpeningBook = lazy(() => import('./learning/catalog/OpeningBook'));

function Competition({ lobby, deck }: { deck: MatchDeck; lobby: ReactNode }) {
  const { state, dispatch } = useGame();
  const [leaving,setLeaving]=useState(false);
  if (!state.gameMode) return <>{lobby}<GameModeSelector onSelect={(playerColor,depth) =>
    dispatch({ type: 'SELECT_MODE', payload: { mode: 'ai', playerColor, depth } })} onCancel={() => setPage('arena')} /></>;
  const exit=()=>setPage('arena');
  const back=()=>state.moveHistory.length&&!state.isCheckmate&&!state.isStalemate?setLeaving(true):exit();
  return <>
    <header className="masthead match-head"><div className="masthead-inner">
      <Back label="返回菜单" text="返回菜单" back={back}/>
      <GameControls showMenu={false} />
      <Settings/>
    </div></header>
    {leaving&&<Sheet title="离开本局？" close={()=>setLeaving(false)}>
      <p>返回对弈大厅后，这盘棋无法继续。</p>
      <button onClick={exit}>离开对局</button>
      <button className="sky-primary" onClick={()=>setLeaving(false)}>继续下棋</button>
    </Sheet>}
    <MatchArena deck={deck} />
  </>;
}

type Page = 'week' | 'training' | 'arena' | 'bag' | 'matches' | 'daily' | 'home' | 'beginner' | 'learn' | 'play' | 'pvp' | 'specialty' | 'academy' | 'mate' | 'mateInTwo' | 'mateInThree' | 'openingBook';

function subscribePage(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function readPage(hash: string): Page {
  if (hash === '#training') return 'training';
  if (hash === '#arena') return 'arena';
  if (hash === '#week') return 'week';
  if (hash === '#bag') return 'bag';
  if (hash === '#matches') return 'matches';
  if (hash === '#daily') return 'daily';
  if (hash === '#beginner') return 'beginner';
  if (hash === '#openingBook') return 'openingBook';
  if (hash === '#mateInThree') return 'mateInThree';
  if (hash === '#specialty') return 'specialty';
  if (hash === '#academy' || hash === '#academy/region') return 'academy';
  if (hash === '#mate' || hash.startsWith('#mate/retry/')) return 'mate';
  if (hash === '#mateInTwo') return 'mateInTwo';
  if (hash === '#learn') return 'learn';
  if (hash === '#pvp') return 'pvp';
  if (hash === '#play') return 'play';
  return 'home';
}

function setPage(page: Page) {
  location.hash = page;
}

export function ChessRoom({ learner, switchLearner, storage, accountButton, journal }: {
  journal?: PracticeJournal; learner: Learner; switchLearner?: (p: Learner) => void; storage?: import('./account/contracts').SaveStorage; accountButton?: ReactNode
}) {
  const id = storage ? 'default' : learner.id;
  const deck = createMatchDeck(id, storage);
  const record = journal?.record ?? localRecorder(id);
  const [book, setBook] = useState(() => readBook(id, storage));
  const settings=useSyncExternalStore(subscribePreferences,getPreferences);
  const [resumeFromMap, setResumeFromMap]=useState(false);
  const [origin,remember]=useState<'home'|'training'|'arena'>('home');
  const [library,showLibrary]=useState(false);
  const [views] = useState(()=>new Map<string, MapView>());
  const hash = useSyncExternalStore(subscribePage, () => location.hash);
  const route = readPage(hash);
  const page = route === 'daily' && !journal ? 'home' : route;
  const [active, setActive] = useState(() => readActiveOpening(id, storage));
  const [progress, setProgress] = useState(() =>
    Object.fromEntries(openingIds.map(opening => [opening, readProgress(opening, id, storage)]))
  );

  const [mateProgress, setMateProgress] = useState(() => readMateProgress(id, storage));
  const [twoMoveProgress, setTwoMoveProgress] = useState(() => readTwoMoveProgress(id, storage));
  const [beginnerProgress, setBeginnerProgress] = useState(() => readBeginnerProgress(id, storage));
  const [section, setSection] = useState<'beginner' | 'specialty' | 'academy' | 'openings' | 'openingBook' | 'mate' | 'mateInTwo' | 'mateInThree'>(() => {
    try {
      const saved = (storage ?? localStorage).getItem(learnerKey(id, 'chess.study-section'));
      if (saved === 'beginner' || saved === 'mateInThree' || saved === 'openingBook' || saved === 'specialty' || saved === 'mate' || saved === 'mateInTwo' || saved === 'openings' || saved === 'academy') return saved;
      return progress[active].step || progress[active].phase === 'challenge' ? 'openings' : 'academy';
    }
    catch { return 'academy'; }
  });

  function chooseSection(next: typeof section,region=false) {
    setSection(next);
    if(region)location.hash='academy/region';
    else setPage(next === 'openings' ? 'learn' : next);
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

  function updateBook(next: RecordBook) {
    saveBook(id, next, storage);
    setBook(next);
  }

  function updateBeginner(next: BeginnerProgress) {
    saveBeginnerProgress(next, id, storage);
    setBeginnerProgress(next);
  }

  const openingProgress = progress[active];
  let studyAction = '开始第一课';
  if (section === 'beginner') {
    studyAction =
      beginnerProgress.completed.length === totalBeginnerStations
        ? '复习新手入门'
        : beginnerProgress.completed.length || beginnerProgress.mistakes.length
          ? '继续学习 · 新手入门'
          : '开始新手入门';
  } else if (section === 'academy') {
    studyAction = '打开冒险地图';
    if (book.draft) studyAction = '继续阶段验收';
    else if (book.learned.length || book.results.length) studyAction = '继续学习 · 成长路线';
  } else if (section === 'openingBook') {
    studyAction = '继续学习 · 开局目录';
  } else if (section === 'mateInThree') {
    studyAction = '继续学习 · 三步杀';
  } else if (section === 'specialty') {
    studyAction = '继续学习 · 中残局';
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
  const inLobby = page==='home'||page==='training'||page==='arena';
  const isMate=page==='mate'||page==='mateInTwo'||page==='mateInThree';
  const reportRetry=hash.startsWith('#mate/retry/');
  const bagRoute=page==='week'||page==='bag'||page==='matches';
  const fresh=section==='academy'&&!book.draft&&!book.learned.length&&!book.results.length&&!beginnerProgress.completed.length;
  const region=stages[book.draft?.stage??book.stage];
  function tacticLabel(depth:1|2|3,level:number) {
    if (!inLobby || section!==(['mate','mateInTwo','mateInThree'] as const)[depth-1]) return '';
    const saved=readSetting<string>(id,mateGroupKey(depth),'',storage);
    const piece=selectedGroup(saved,depth);
    const caption=isTheme(saved)?mateThemes[saved].name:piece==='intro'?'第 '+(level+1)+' 关':pieceLabels[piece]+'将死';
    return ['一步杀','二步杀','三步杀'][depth-1]+' · '+caption;
  }
  const course={
    beginner:['新手村', '已完成 '+beginnerProgress.completed.length+' / '+totalBeginnerStations+' 站'],
    academy:[region.name+' · 成长路线',region.region],
    openings:['开局训练', openings[active].title],
    openingBook:['开局训练','完整开局目录'],
    specialty:['专项训练','中残局'],
    mate:['杀棋训练',tacticLabel(1,mateProgress.level)],
    mateInTwo:['杀棋训练',tacticLabel(2,twoMoveProgress.level)],
    mateInThree:['杀棋训练',tacticLabel(3,0)]
  }[section];
  const [context,detail]=book.draft?['城堡验收 · '+region.name,'已答 '+book.draft.answers.length+' / 4 题']:
    fresh?['新手村 · 第一课','棋盘广场']:course;
  const start=()=>{setResumeFromMap(page==='home');remember(page==='training'?'training':'home');chooseSection(book.draft?'academy':fresh?'beginner':section,!fresh&&section==='academy'&&!book.draft)};
  const lobby = <Home screen={inLobby?page:'arena'} book={book} views={views} daily={!!journal} name={learner.name} fresh={fresh}
    context={context} detail={detail} action={book.draft?'继续阶段验收':fresh?'开始新手入门':studyAction}
    resumeLabel={fresh?'开始学习':book.draft?'继续验收':section==='academy'?'继续冒险':'继续学习'}
    onDaily={()=>{remember(page==='training'?'training':'home');setPage('daily')}}
    onBag={()=>{remember(page==='training'?'training':page==='arena'?'arena':'home');setPage('bag')}}
    onStudy={next=>{setResumeFromMap(false);remember(page==='training'?'training':'home');if(next==='openings')showLibrary(true);else chooseSection(next)}}
    onResume={start}
    enter={stage=>{
      remember('home');
      setResumeFromMap(false);
      updateBook({...book,stage,chapter:stage===book.stage?book.chapter:stages[stage].chapters[0].id});
      chooseSection('academy',true);
    }}
    profile={<>
      {accountButton}
      {switchLearner && <LearnerPicker current={learner} change={switchLearner} />}
      <span>已掌握 {masteredCount} / {openingIds.length} 个精选开局</span>
    </>}/>;
  const backTarget=reportRetry?'week':page==='matches'?'arena':isMate?(resumeFromMap?'home':'training'):origin;
  const backLabel={home:'返回首页',training:'返回训练大厅',arena:'返回对弈大厅',week:'返回家长周报'}[backTarget];
  const back=()=>setPage(backTarget);
  const inStudy = bagRoute||page === 'beginner' || page === 'academy' || page === 'mate' || page === 'mateInTwo' || page === 'mateInThree' || page === 'openingBook' || page === 'specialty' || page === 'learn';
  const story = page === 'learn' && (active === 'italian' || active === 'spanish') ? openingStories[active] : null;
  return (
    <div className={'app sky-app page-'+page+(inLobby?' lobby-page':'')+(isMate?' tactics-page':'')+(inStudy?' learning-view':'')+(settings.quiet?' reduce-motion':'')+(settings.coordinates?'':' no-coordinates')} style={{ '--landscape': `url("${landscape}")` } as CSSProperties}>
      {page==='daily'&&<header className="masthead"><div className="masthead-inner"><Back label={backLabel} back={back}/><Settings/></div></header>}
      {inLobby && lobby}
      {inLobby && library && <Sheet title="精选开局" close={()=>showLibrary(false)}>
        <p>已掌握 {masteredCount} / {openingIds.length} 门课程</p>
        <div className="book-grid">{openingIds.map(id=>
          <button key={id} aria-pressed={id===active} onClick={()=>{showLibrary(false);chooseOpening(id);chooseSection('openings')}}>
            {openings[id].title}<small>{progress[id].mastered?'已掌握':progress[id].phase==='challenge'?'独立挑战':progress[id].step+'/'+openings[id].steps.length+' 手'}</small>
          </button>
        )}</div>
        <button className="sky-primary" onClick={()=>{showLibrary(false);chooseSection('openingBook')}}>完整开局目录</button>
      </Sheet>}
      {page === 'daily' && journal && <DailyPractice learner={learner.id} book={book} change={updateBook} journal={journal}/>}
      {inStudy && <main className={story ? 'lesson shell story-course' : 'study-page shell'}>
        <div className={'course-top'+(isMate?' tactics-top':'')}>
          <Back label={backLabel} back={back}/>
          {bagRoute?<h1>冒险背包</h1>:
          <Rail className="study-sections" active={page} label="学习板块">
          {!isMate&&<>
          <button aria-pressed={page === 'beginner'} onClick={() => chooseSection('beginner')}>新手入门</button>
          <button aria-pressed={page === 'academy'} onClick={() => chooseSection('academy')}>成长路线</button>
          <button aria-pressed={page === 'learn' || page === 'openingBook'} onClick={() => chooseSection('openings')}>开局训练</button>
          </>}
          <button aria-pressed={page === 'mate'} onClick={() => chooseSection('mate')}>一步杀</button>
          <button aria-pressed={page === 'mateInTwo'} onClick={() => chooseSection('mateInTwo')}>二步杀</button>
          <button aria-pressed={page === 'mateInThree'} onClick={() => chooseSection('mateInThree')}>三步杀</button>
          {!isMate&&<button aria-pressed={page === 'specialty'} onClick={() => chooseSection('specialty')}>中残局</button>}
          </Rail>}
          <Settings/>
        </div>
        {page === 'beginner' && <BeginnerSection progress={beginnerProgress} change={updateBeginner} record={journal?.record} onGraduate={() => chooseSection('academy')} onOpenings={() => chooseSection('openings')} />}
        {page === 'specialty' && <SpecialtyLesson record={record} book={book} change={updateBook} />}
        {(page === 'academy'||bagRoute) && <Academy key={page} sharedViews={views}
          initialPocket={page==='week'?'week':page==='bag'?'mistakes':page==='matches'?'matches':undefined}
          leavePocket={bagRoute?back:undefined} deck={deck} resumeRegion={location.hash === '#academy/region'} record={record}
          learner={learner} journal={journal} book={book} change={updateBook} />}
        {page === 'openingBook' && <Suspense fallback={<p role="status">正在打开开局目录…</p>}><OpeningBook storage={storage} learner={id} close={() => chooseSection('openings')} /></Suspense>}
        {page === 'mateInThree' && <MateSection storage={storage} key={3} learner={id} depth={3} />}
        {page === 'mate' && <MateSection storage={storage} record={record} key={1} learner={id} depth={1}
          targetId={hash.split('#mate/retry/')[1]}>
          <MateInOne record={record} key={mateProgress.level} progress={mateProgress} onProgress={updateMateProgress} />
        </MateSection>}
        {page === 'mateInTwo' && <MateSection storage={storage} key={2} learner={id} depth={2}><MateInTwo key={twoMoveProgress.level} progress={twoMoveProgress} onProgress={updateTwoMoveProgress} /></MateSection>}
        {page === 'learn' && <><header className="course-nav">

          <div>
            <span className="crumb">学习模式 <b>›</b> 开局闯关</span>
            {story && <div className="lesson-title"><h1>{story.title}</h1><span className="level">入门</span></div>}
          </div>
        <button className="back-home catalog-entry" onClick={() => chooseSection('openingBook')}>完整开局目录</button>
        <label className="course-select">选择开局
          <select value={active} onChange={e => chooseOpening(e.target.value as OpeningId)}>
            {openingIds.map(id => <option key={id} value={id}>{openings[id].title}</option>)}
          </select>
        </label></header>
        {story ? <StoryLesson key={active} opening={story} progress={progress[active]} onProgress={updateProgress} /> :
        <OpeningLesson key={active} opening={openings[active]} progress={progress[active]} onProgress={updateProgress} />}
        </>}
      </main>}
      {matchRoute && <GameProvider key={page} initialMode={page === 'pvp' ? 'pvp' : null}>
        <Competition deck={deck} lobby={lobby} />
      </GameProvider>}
    </div>
  );
}

export default function App({ accountButton }: { accountButton?: ReactNode } = {}) {
  const [learner, switchLearner] = useState(() => currentLearner(readLearners()));
  return <ChessRoom key={learner.id} learner={learner} switchLearner={switchLearner} accountButton={accountButton} />;
}
