import type { MapView } from './mapCamera';
import { MapCanvas } from './MapCanvas';
import type { PieceType } from '../types';
import { accessibleStage, bestScore, levelReached, passed, type RecordBook } from './assessment';
import { stages } from './curriculum';

const lessonPieces: PieceType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen'];

type Point = [number, number];
const worldTrail: Point[] = [[12,17],[36,12],[61,17],[86,12],[88,51],[63,50],[37,51],[12,51],[15,86],[44,85],[72,86]];
interface Props {
  views: Map<string, MapView>;
  book: RecordBook;
  world: boolean;
  openBag: () => void;
  chooseChapter: (id: string) => void;
  showRating: () => void;
  showWorld: () => void;
  enter: (i: number) => void;
  practice: (i: number) => void;
  exam: () => void;
}
export function QuestMap({ views, book, world, openBag, showRating, showWorld, chooseChapter, enter, practice, exam }: Props) {
  const reached = levelReached(book);
  const unlocked = accessibleStage(book);
  const cleared = new Set(book.results.filter(passed).map(result => result.stage));
  const active = world ? Math.min(reached, stages.length - 1) : book.stage;
  const stage = stages[active];
  const chapter = stage.chapters.find(c => c.id === book.chapter) ?? stage.chapters[0];
  const learned = chapter.stations.map(id => book.learned.includes(active + '-' + id));
  const next = learned.indexOf(false);
  const nextChapter = stage.chapters.slice(stage.chapters.indexOf(chapter) + 1)
    .find(c => c.stations.some(id => !book.learned.includes(active + '-' + id)));
  let destination = '挑战城堡验收';
  let onward = exam;
  if (world) {
    destination = '进入' + stage.region;
    onward = () => enter(active);
  } else if (next >= 0) {
    const id = chapter.stations[next];
    destination = '挑战：' + stage.practice[id].topic;
    onward = () => practice(id);
  } else if (nextChapter) {
    destination = '前往' + nextChapter.title;
    onward = () => chooseChapter(nextChapter.id);
  }
  const total = stages.reduce((sum, _, i) => sum + bestScore(book, i), 0);
  const pins = world ? stages.map((r,i) => ({
    title: r.region, label: r.name, piece: r.emblem, done: cleared.has(i),
    locked: i > unlocked, current: i === reached, name: r.name + ' · ' + r.region,
    action: () => enter(i),
  })) : [
    ...chapter.stations.map((id,i) => {
      const t = stage.practice[id];
      return {
        title: t.topic, label: '', piece: lessonPieces[i % lessonPieces.length], done: learned[i], locked: false, current: next === i,
        name: t.topic + ' · ' + (t.kind === 'board' ? '棋盘练习' : '局面判断'), action: () => practice(id),
      };
    }),
    { title: '城堡验收', label: '', piece: 'king' as const, done: cleared.has(active), locked: false,
      current: next === -1 && !cleared.has(active), name: '开始' + stage.name + '验收', action: exam },
  ];
  const points = world ? worldTrail : chapter.trail;
  return <section className="quest-atlas" aria-label="闯关地图">
    <header className="atlas-heading"><div>
      {!world && <button className="atlas-back" onClick={showWorld}>← 世界地图</button>}
      <h1>{world ? '棋境冒险地图' : chapter.title}</h1>
    </div><div className="map-tools"><button className="bag-trigger" onClick={openBag}><b aria-hidden="true">🎒</b> 冒险背包</button><button className="atlas-score" title="查看掌握星册" onClick={showRating} aria-label={'棋室训练分 ' + total + ' / ' + stages.length * 100}><span>训练分</span> <strong>{total} / {stages.length * 100}</strong></button></div></header>
    <div className="atlas-spread">
      <div className="map-frame">
        <MapCanvas views={views} key={world ? 'world' : stage.name + chapter.id} viewId={world ? 'world' : stage.name + '/' + chapter.id} region={world ? 'world' : chapter.terrain}
          label={world ? '课程阶段' : stage.name + '练习地图'} pins={pins} points={points}
          start={world ? active : next < 0 ? pins.length - 1 : next} />
        {!world && stage.chapters.length > 1 && <nav className="chapter-switch" aria-label={stage.name + '章节地图'}>
          {stage.chapters.map((c,i) => <button key={c.id} aria-pressed={c.id === chapter.id} onClick={() => chooseChapter(c.id)}>
            <span aria-hidden="true">{i === 0 ? '🏕️' : '🧭'}</span> {c.title}</button>)}
        </nav>}
        <div className="map-hud"><span>✥ 拖动探索 · 双指或滚轮缩放</span>
          <strong>{world ? `已通过 ${cleared.size} / ${stages.length} 个地区` : `已完成 ${learned.filter(Boolean).length} / ${learned.length} 个练习`}</strong></div>
      </div>
      <aside className="quest-guide">
        <div className="guide-art illustrated" aria-hidden="true" />
        <div className="guide-copy"><p className="guide-place">{stage.name} · {stage.region}</p>
          <h2>{world || chapter.id === 'base' ? stage.goal : chapter.goal}</h2>
          <button className="action" onClick={onward}>{destination} →</button>

        </div>
      </aside>
    </div>
  </section>;
}
