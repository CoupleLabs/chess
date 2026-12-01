import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import knight from '../assets/chess-pieces/white-knight.svg';
import { pieceIcon } from '../components/pieceIcon';
import type { PieceType } from '../types';

type Point = [number, number];
interface Pin {
  name: string; title: string; label: string; piece: PieceType;
  current: boolean; done: boolean; locked: boolean; action: () => void;
}
interface Props {
  points: Point[]; pins: Pin[]; region: string; label: string; start: number;
}
function trail(points: Point[]) {
  let path = 'M' + points[0].join(',');
  for (let i = 1; i < points.length; i++) {
    const [x,y] = points[i];
    const [a,b] = points[i - 1];
    const mid = (a + x) / 2;
    path += ` C${mid},${b} ${mid},${y} ${x},${y}`;
  }
  return path;
}
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

export function MapCanvas({ points, pins, region, label, start }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const terrain = useRef<HTMLElement>(null);
  const camera = useRef<Point>([0,0]);
  const gesture = useRef<{ id: number; x: number; y: number; initial: Point; dragged: boolean } | null>(null);
  const ignoreClick = useRef(false);
  const arrival = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [walker, setWalker] = useState<Point>(() => [points[start][0] - 4, points[start][1] + 4]);
  const [walking, setWalking] = useState(false);

  const pan = useCallback((x: number, y: number) => {
    const view = frame.current, map = terrain.current;
    if (!view || !map) return;
    camera.current = [clamp(x, view.clientWidth - map.offsetWidth, 0), clamp(y, view.clientHeight - map.offsetHeight, 0)];
    map.style.transform = `translate3d(${camera.current[0]}px,${camera.current[1]}px,0)`;
  }, []);
  const center = useCallback(([x,y]: Point) => {
    const view = frame.current, map = terrain.current;
    if (view && map) pan(view.clientWidth / 2 - map.offsetWidth * x / 100, view.clientHeight / 2 - map.offsetHeight * y / 100);
  }, [pan]);
  useLayoutEffect(() => {
    const reset = () => center(points[start]);
    reset();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reset);
    if (frame.current) observer?.observe(frame.current);
    return () => { observer?.disconnect(); clearTimeout(arrival.current); };
  }, [points, start, center]);

  function movePointer(e: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.dragged && Math.hypot(dx, dy) < 6) return;
    drag.dragged = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    pan(drag.initial[0] + dx, drag.initial[1] + dy);
  }
  function walk(point: Point, action?: () => void) {
    clearTimeout(arrival.current);
    setWalker(point);
    const animate = frame.current?.clientWidth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate) { setWalking(false); action?.(); return; }
    setWalking(true);
    arrival.current = setTimeout(() => { setWalking(false); action?.(); }, 380);
  }
  return <div className="camera-window" ref={frame} tabIndex={0} aria-label="拖动探索地图，方向键移动视野，点地面让小马前进"
    onKeyDown={e => {
      const delta: Record<string, Point> = { ArrowLeft: [80,0], ArrowRight: [-80,0], ArrowUp: [0,80], ArrowDown: [0,-80] };
      if (delta[e.key]) { e.preventDefault(); pan(camera.current[0]+delta[e.key][0], camera.current[1]+delta[e.key][1]); }
      if (e.key === 'Home') { e.preventDefault(); center(points[start]); }
    }}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      ignoreClick.current = false;
      gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, initial: [...camera.current], dragged: false };
    }}
    onPointerMove={movePointer}
    onPointerUp={e => {
      if (gesture.current?.id !== e.pointerId) return;
      ignoreClick.current = gesture.current.dragged;
      gesture.current = null;
    }}
    onPointerCancel={() => { gesture.current = null; ignoreClick.current = true; }}
    onClickCapture={e => {
      if (ignoreClick.current && e.detail) { e.stopPropagation(); ignoreClick.current = false; }
    }}>
    <nav className="quest-terrain" ref={terrain} data-region={region} aria-label={label}
      onClick={e => {
        if ((e.target as HTMLElement).closest('button')) return;
        const bounds = e.currentTarget.getBoundingClientRect();
        walk([clamp((e.clientX-bounds.left)*100/bounds.width, 2, 98),clamp((e.clientY-bounds.top)*100/bounds.height, 4, 96)]);
      }}>
      <svg className="quest-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {['trail-edge','trail-sand','trail-stitches'].map(cls => <path key={cls} className={cls} d={trail(points)} />)}
      </svg>
      {pins.map((pin,i) => <button key={pin.name} className={'quest-pin ' + (pin.current ? 'next' : pin.done ? 'done' : '')}
        style={{ '--x': points[i][0]+'%', '--y': points[i][1]+'%' } as CSSProperties}
        aria-label={pin.name + (pin.label ? ' · ' + (pin.locked ? '未解锁' : pin.done ? '已完成' : '从这里出发') : '')}
        disabled={pin.locked} title={pin.locked ? '通过上一区域验收后解锁' : pin.done ? '已完成' : '可挑战'}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) center(points[i]); }}
        onClick={e => { if (e.detail) walk(points[i], pin.action); else pin.action(); }}>
        <span className="pin-disc"><img draggable={false} src={pieceIcon({ type: pin.piece, color: 'white', hasMoved: false })} alt="" />
          <b className="pin-mark" aria-hidden="true">{pin.locked ? '🔒' : pin.done ? '✓' : pin.current ? '▶' : i + 1}</b></span>
        <span className="pin-sign">{pin.label && <small>{pin.label}</small>}{pin.title}</span>
      </button>)}
      <span aria-hidden="true" className={'map-walker' + (walking ? ' walking' : '')} style={{ left: walker[0]+'%', top: walker[1]+'%' }}>
        <img src={knight} draggable={false} alt="" />
      </span>
    </nav>
  </div>;
}
