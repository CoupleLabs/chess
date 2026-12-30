import { useState, type ReactNode } from 'react';
import knight from '../assets/chess-pieces/white-knight.svg';
import { Back, Settings } from './Navigation';
import { Icon, Sheet } from './Sky';
import { MapCanvas } from '../learning/MapCanvas';
import { stages } from '../learning/curriculum';
import { accessibleStage, passed, type RecordBook } from '../learning/assessment';
import type { MapView, Point } from '../learning/mapCamera';

interface HomeProps {
  screen: 'home' | 'training' | 'arena';
  book: RecordBook;
  profile: ReactNode;
  daily: boolean;
  action: string;
  name: string;
  context: string;
  detail: string;
  fresh: boolean;
  onBag: () => void;
  onDaily: () => void;
  resumeLabel: string;
  onResume: () => void;
  onStudy: (section: 'beginner' | 'academy' | 'openings' | 'specialty' | 'mate') => void;
  enter: (i: number) => void;
  views: Map<string, MapView>;
}
const points: Point[] = [
  [39, 56],
  [59, 42],
  [68, 30],
];
const go = (target: string) => {
  location.hash = target;
};

export function Home({
  screen,
  book,
  profile,
  daily,
  action,
  name,
  context,
  detail,
  fresh,
  onBag,
  onDaily,
  resumeLabel,
  onResume,
  onStudy,
  enter,
  views,
}: HomeProps) {
  const [panel, open] = useState<'profile' | 'levels' | 'locked' | null>(null);
  const close = () => open(null);

  const unlocked = accessibleStage(book);
  const completed = new Set(book.results.filter(passed).map((r) => r.stage));
  const offset = Math.min(book.stage, stages.length - 3);
  const pins = points.map((_, j) => {
    const i = j + offset,
      item = stages[i];
    return {
      number: i + 1,
      title: item.region,
      label: item.name,
      piece: item.emblem,
      current: i === book.stage,
      locked: i > unlocked,
      done: completed.has(i),
      name: item.name + ' · ' + item.region,
      action: () => (i > unlocked ? open('locked') : enter(i)),
    };
  });
  const showAccount = () => open('profile');
  return (
    <main className={'sky-lobby ' + screen + '-hub'}>
      {screen === 'home' ? (
        <>
          <MapCanvas
            key={book.stage}
            views={views}
            points={points}
            pins={pins}
            label="冒险路线"
            start={book.stage - offset}
            viewId={'lobby' + book.stage}
            region="sky"
          />
          <header className="sky-top">
            <button className="sky-logo" aria-label="棋境冒险 · 我的" onClick={showAccount}>
              <img src={knight} alt="" />
              <span>
                棋境冒险<small>{name} ›</small>
              </span>
            </button>
            <button
              className="round-tool"
              title="全部地区"
              aria-label="全部地区"
              onClick={() => open('levels')}
            >
              <Icon name="compass" />
            </button>
            <button className="round-tool" title="冒险背包" aria-label="冒险背包" onClick={onBag}>
              <Icon name="bag" />
            </button>
            <Settings />
          </header>
          <div className="sky-continue">
            <div className="place">
              <small>{context}</small>
              <strong>{detail}</strong>
            </div>
            <button className="sky-primary" aria-label={action} onClick={onResume}>
              {resumeLabel} <span aria-hidden="true">›</span>
            </button>
          </div>
        </>
      ) : (
        <section className="sky-hall">
          <header className="sky-top">
            <Back label="返回首页" back={() => go('home')} />
            <h1>{screen === 'training' ? '训练大厅' : '对弈大厅'}</h1>
            <button className="round-tool" title="冒险背包" aria-label="冒险背包" onClick={onBag}>
              <Icon name="bag" />
            </button>
            <Settings />
          </header>
          {screen === 'training' ? (
            <>
              <button className="sky-row" onClick={onResume}>
                <Icon name="target" />
                <span>
                  <small>{fresh ? '从这里开始' : context}</small>
                  <strong>{fresh ? '认识棋盘与棋子' : detail}</strong>
                </span>
                <b>›</b>
              </button>
              <div className="sky-tiles">
                <button onClick={() => onStudy('beginner')}>
                  <Icon name="manual" />
                  新手入门
                </button>
                <button onClick={() => onStudy('academy')}>
                  <Icon name="castle" />
                  成长路线
                </button>
                <button onClick={() => onStudy('mate')}>
                  <Icon name="pawn" />
                  杀棋训练
                </button>
                <button onClick={() => onStudy('openings')}>
                  <Icon name="book" />
                  开局训练
                </button>
                <button onClick={() => onStudy('specialty')}>
                  <Icon name="compass" />
                  中残局
                </button>
                <button onClick={() => (daily ? onDaily() : showAccount())}>
                  <Icon name="timer" />
                  今日练习{!daily && <small>登录后查看</small>}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="sky-intro">
                <Icon name="duel" />
                <h2>来下一盘</h2>
                <p>选择游戏模式</p>
              </div>
              <div className="match-list">
                <button className="sky-row" onClick={() => go('play')}>
                  <Icon name="robot" />
                  <span>
                    <strong>人机对战</strong>
                    <small>选择棋色，挑战 AI</small>
                  </span>
                  <b>›</b>
                </button>
                <button className="sky-row" onClick={() => go('pvp')}>
                  <Icon name="duel" />
                  <span>
                    <strong>双人对战</strong>
                    <small>同一块棋盘，轮流走棋</small>
                  </span>
                  <b>›</b>
                </button>
                <button className="sky-row" onClick={() => go('matches')}>
                  <Icon name="bag" />
                  <span>
                    <strong>实战复习</strong>
                    <small>回看收藏的关键手</small>
                  </span>
                  <b>›</b>
                </button>
              </div>
            </>
          )}
        </section>
      )}
      <nav className="sky-dock" aria-label="主菜单">
        <button
          aria-label={screen === 'home' ? '地图 · 学习模式 · 打开冒险地图' : '地图'}
          aria-pressed={screen === 'home'}
          onClick={() => (screen === 'home' ? onStudy('academy') : go('home'))}
        >
          <Icon name="map" />
          {screen === 'home' ? '成长地图' : '地图'}
        </button>
        <button aria-pressed={screen === 'training'} onClick={() => go('training')}>
          <Icon name="pawn" />
          训练
        </button>
        <button aria-pressed={screen === 'arena'} onClick={() => go('arena')}>
          <Icon name="duel" />
          对弈
        </button>
      </nav>
      {panel === 'profile' && (
        <Sheet title="我的棋手证" close={close}>
          <div className="sky-profile">
            <img src={knight} alt="" />
            {profile}
            {daily && (
              <button className="sky-primary" onClick={onDaily}>
                今日练习
              </button>
            )}
            <button onClick={onBag}>学习记录与背包</button>
          </div>
        </Sheet>
      )}
      {panel === 'levels' && (
        <Sheet title="全部地区" close={close}>
          <div className="sky-levels">
            {stages.map((s, i) => (
              <button
                key={s.id}
                aria-pressed={book.stage === i}
                onClick={() => (i > unlocked ? open('locked') : enter(i))}
              >
                <small>
                  {s.name} · {completed.has(i) ? '已完成' : i > unlocked ? '未解锁' : '可进入'}
                </small>
                {s.region}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'locked' && (
        <Sheet title="下一站还未开放" close={close}>
          <p>通过前一地区的城堡验收，就能点亮下一座岛。</p>
          <button className="sky-primary" onClick={() => enter(unlocked)}>
            前往{stages[unlocked].region}
          </button>
        </Sheet>
      )}
    </main>
  );
}
