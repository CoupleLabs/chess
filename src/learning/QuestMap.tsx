import { MapCanvas } from './MapCanvas';
import type { PieceType } from '../types';
import { bestScore, levelReached, type RecordBook } from './assessment';
import { stages } from './curriculum';

const lessonPieces: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen'];

type Point = [number, number];
const worldTrail: Point[] = [[15,72],[30,42],[50,64],[66,39],[84,22]];
const lessonTrail: Point[] = [[13,73],[26,44],[45,66],[53,30],[70,51],[85,24]];
interface Props {
  book: RecordBook;
  world: boolean;
  openBag: () => void;
  showWorld: () => void;
  enter: (i: number) => void;
  practice: (i: number) => void;
  exam: () => void;
}
export function QuestMap({ book, world, openBag, showWorld, enter, practice, exam }: Props) {
  const reached = levelReached(book);
  const active = world ? Math.min(reached, stages.length - 1) : book.stage;
  const stage = stages[active];
  const learned = stage.practice.map((_,i) => book.learned.includes(active + '-' + i));
  const next = learned.indexOf(false);
  const total = stages.reduce((sum, _, i) => sum + bestScore(book, i), 0);
  const pins = world ? stages.map((r,i) => ({
    title: r.region, label: r.name, piece: r.emblem, done: i < reached,
    locked: i > reached, current: i === reached, name: r.name + ' · ' + r.region,
    action: () => enter(i),
  })) : [
    ...stage.practice.map((t,i) => ({
      title: t.topic, label: '', piece: lessonPieces[i], done: learned[i], locked: false, current: next === i,
      name: t.topic + ' · ' + (t.kind === 'board' ? '棋盘练习' : '局面判断'), action: () => practice(i),
    })),
    { title: '城堡验收', label: '', piece: 'king' as const, done: active < reached, locked: false,
      current: next === -1 && active >= reached, name: '开始' + stage.name + '验收', action: exam },
  ];
  const points = world ? worldTrail : lessonTrail;
  return <section className="quest-atlas" aria-label="闯关地图">
    <header className="atlas-heading"><div>
      {!world && <button className="atlas-back" onClick={showWorld}>← 世界地图</button>}
      <h1>{world ? '棋境冒险地图' : stage.region}</h1>
    </div><div className="map-tools"><button className="bag-trigger" onClick={openBag}><b aria-hidden="true">🎒</b> 冒险背包</button><span className="atlas-score" aria-label={'棋室训练分 ' + total + ' / 500'}><span>训练分</span> <strong>{total} / 500</strong></span></div></header>
    <div className="atlas-spread">
      <div className="map-frame">
        <MapCanvas key={world ? 'world' : stage.name} region={world ? 'world' : stage.emblem}
          label={world ? '课程阶段' : stage.name + '练习地图'} pins={pins} points={points}
          start={world ? active : next < 0 ? pins.length - 1 : next} />
        <div className="map-hud"><span>✥ 拖动地图 · 点地面行走</span>
          <strong>{world ? `已通过 ${reached} / ${stages.length} 个地区` : `已完成 ${learned.filter(Boolean).length} / ${learned.length} 个练习`}</strong></div>
      </div>
      <aside className="quest-guide">
        <div className="guide-art illustrated" aria-hidden="true" />
        <div className="guide-copy"><p className="guide-place">{stage.name} · {stage.region}</p>
          <h2>{stage.goal}</h2>
          <button className="action" onClick={world ? () => enter(active) : next >= 0 ? () => practice(next) : exam}>
            {world ? '进入' + stage.region : next >= 0 ? '挑战：' + stage.practice[next].topic : '挑战城堡验收'} →</button>

        </div>
      </aside>
    </div>
  </section>;
}
