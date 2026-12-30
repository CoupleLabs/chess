import {getPreferences} from '../preferences';
import {Sheet} from '../components/Sky';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { boundCamera, centerOn, clamp, fitZoom, maxZoom, zoomAt, type Camera, type MapSize, type MapView, type Point } from './mapCamera';
import knight from '../assets/sky/guide.webp';
import { pieceIcon } from '../components/pieceIcon';
import type { PieceType } from '../types';


interface Pin {
  number?: number;
  name: string; title: string; label: string; piece: PieceType;
  current: boolean; done: boolean; locked: boolean; action: () => void;
}
interface Props {
  views: Map<string, MapView>;
  points: Point[]; pins: Pin[]; viewId: string; region: string; label: string; start: number;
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
const midpoint = (a: Point, b: Point): Point => [(a[0]+b[0])/2, (a[1]+b[1])/2];
const distance = (a: Point, b: Point) => Math.hypot(a[0]-b[0], a[1]-b[1]);

export function MapCanvas({ points, pins, region, viewId, label, start, views }: Props) {
  const [tools,setTools]=useState(false);
  const [listing,setListing]=useState(false);
  const home=region==='sky';
  const frame = useRef<HTMLDivElement>(null);
  const terrain = useRef<HTMLElement>(null);
  const camera = useRef<Camera>({ x: 0, y: 0, zoom: 1 });
  const touches = useRef(new Map<number, Point>());
  const origin = useRef<Point>([0, 0]);
  const ignoreClick = useRef(false);
  const arrival = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [walker, setWalker] = useState<Point>(() => views.get(viewId)?.walker ?? (home?[23,68]:[points[start][0] - 4, points[start][1] + 4]));
  const walkerAt = useRef(walker);
  const [walking, setWalking] = useState(false);
  const [limits, setLimits] = useState({ min: false, max: false });

  const size = useCallback((): MapSize | undefined => {
    const view = frame.current, map = terrain.current;
    if (view?.clientWidth && view.clientHeight && map?.offsetWidth && map.offsetHeight) {
      return { width: view.clientWidth, height: view.clientHeight, mapWidth: map.offsetWidth, mapHeight: map.offsetHeight };
    }
  }, []);
  const paint = useCallback((s: MapSize, c: Camera) => {
    camera.current = c;
    const map = terrain.current!;
    map.style.transform = `translate3d(${c.x}px,${c.y}px,0) scale(${c.zoom})`;
    map.toggleAttribute('data-wide-view', c.zoom < 0.8);
    map.style.setProperty('--marker-scale', String(1 / c.zoom));
    views.set(viewId, { zoom: c.zoom, walker: walkerAt.current, center: [
      100 * (s.width/2 - c.x) / (s.mapWidth*c.zoom),
      100 * (s.height/2 - c.y) / (s.mapHeight*c.zoom),
    ] });
    const min = c.zoom <= fitZoom(s) + 0.0001, max = c.zoom >= maxZoom - 0.0001;
    setLimits(last => last.min === min && last.max === max ? last : { min, max });
  }, [views, viewId]);

  const cancelWalk = useCallback(() => {
    clearTimeout(arrival.current);
    setWalking(false);
  }, []);
  const center = (point: Point, zoom = camera.current.zoom) => {
    const s = size();
    if (s) paint(s, centerOn(s, point, zoom));
  };
  const controlZoom = (factor: number) => {
    cancelWalk();
    const s = size(), c = camera.current;
    if (s) paint(s, zoomAt(s, c, c.zoom * factor, [s.width/2, s.height/2]));
  };
  useLayoutEffect(() => {
    const view = frame.current!;
    function resize() {
      const s = size();
      if (!s) return;
      const saved = views.get(viewId);
      paint(s, centerOn(s, saved?.center ?? (home?[50,50]:points[start]), saved?.zoom ?? 1));
    }
    function wheel(e: WheelEvent) {
      const s = size();
      if (!s || !e.deltaY) return;
      e.preventDefault();
      cancelWalk();
      const rect = view.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? s.height : 1;
      const factor = Math.exp(-clamp(e.deltaY * unit, -240, 240) * (e.ctrlKey ? 0.01 : 0.0025));
      paint(s, zoomAt(s, camera.current, camera.current.zoom * factor, [e.clientX-rect.left, e.clientY-rect.top]));
    }
    resize();
    view.addEventListener('wheel', wheel, { passive: false });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    observer?.observe(view);
    return () => { view.removeEventListener('wheel', wheel); observer?.disconnect(); clearTimeout(arrival.current); };
  }, [points, start, views, viewId, paint, size, cancelWalk,home]);

  function pointerPoint(e: PointerEvent<HTMLDivElement>): Point {
    const rect = e.currentTarget.getBoundingClientRect();
    return [e.clientX-rect.left, e.clientY-rect.top];
  }
  function movePointer(e: PointerEvent<HTMLDivElement>) {
    const pointers = touches.current, previous = pointers.get(e.pointerId), s = size();
    if (!previous || !s) return;
    const current = pointerPoint(e);
    const other = [...pointers].find(([id]) => id !== e.pointerId)?.[1];
    pointers.set(e.pointerId, current);
    const c = camera.current;
    if (other) {
      const oldDistance = distance(previous, other), newDistance = distance(current, other);
      if (oldDistance > 0 && newDistance > 0) paint(s, zoomAt(s, c, c.zoom * newDistance / oldDistance,
        midpoint(previous, other), midpoint(current, other)));
      return;
    }
    if (!ignoreClick.current && distance(current, origin.current) < 6) return;
    const last = ignoreClick.current ? previous : origin.current;
    ignoreClick.current = true;
    paint(s, boundCamera(s, { ...c, x: c.x + current[0]-last[0], y: c.y + current[1]-last[1] }));
  }
  function endPointer(e: PointerEvent<HTMLDivElement>) {
    if (touches.current.delete(e.pointerId) && e.type !== 'pointerup') ignoreClick.current = true;
  }
  function walk(point: Point, action?: () => void) {
    clearTimeout(arrival.current);
    setWalker(point);
    walkerAt.current = point;
    const saved = views.get(viewId);
    if (saved) views.set(viewId, { ...saved, walker: point });
    const animate = frame.current?.clientWidth && !getPreferences().quiet && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate) { setWalking(false); action?.(); return; }
    setWalking(true);
    arrival.current = setTimeout(() => { setWalking(false); action?.(); }, 380);
  }
  function overview() {
    cancelWalk();
    const s = size();
    if (s) paint(s, centerOn(s, [50,50], fitZoom(s)));
  }
  function locate() { cancelWalk(); center(walkerAt.current, 1); }
  return <><div className="camera-window" ref={frame} tabIndex={0} aria-label="地图：拖动平移，双指或滚轮缩放，点地面行走"
    onKeyDown={e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const delta: Record<string, Point> = { ArrowLeft: [80,0], ArrowRight: [-80,0], ArrowUp: [0,80], ArrowDown: [0,-80] };
      const s = size(), c = camera.current;
      if (delta[e.key] && s) { e.preventDefault(); paint(s, boundCamera(s, { ...c, x: c.x + delta[e.key][0], y: c.y + delta[e.key][1] })); }
      if (['+', '=', '-'].includes(e.key)) { e.preventDefault(); controlZoom(e.key === '-' ? 0.8 : 1.25); }
      if (e.key === 'Home') { e.preventDefault(); locate(); }
    }}
    onPointerDown={e => {
      if (e.button !== 0 || touches.current.size >= 2) return;
      const p = pointerPoint(e);
      if (!touches.current.size) { origin.current = p; ignoreClick.current = false; }
      else { ignoreClick.current = true; }
      cancelWalk();
      touches.current.set(e.pointerId, p);
      // Capture on the original target so a stationary tap still activates its pin.
      (e.target as Element).setPointerCapture?.(e.pointerId);
    }}
    onPointerMove={movePointer} onPointerUp={endPointer} onPointerCancel={endPointer} onLostPointerCapture={endPointer}
    onClickCapture={e => {
      if (ignoreClick.current && e.detail) { e.stopPropagation(); }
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
        disabled={!home && pin.locked} data-locked={pin.locked} title={pin.locked ? '通过上一区域验收后解锁' : pin.done ? '已完成' : '可挑战'}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) center(points[i]); }}
        onClick={e => { if (e.detail) walk(points[i], pin.action); else pin.action(); }}>
        <span className="pin-disc"><img draggable={false} src={pieceIcon({ type: pin.piece, color: 'white', hasMoved: false })} alt="" />
          <b className="pin-mark" aria-hidden="true">{pin.locked ? <i className="nav-glyph lock"/> : pin.done ? '✓' : pin.current && !home ? '▶' : pin.number??i+1}</b></span>
        <span className="pin-sign">{pin.label && <small>{pin.label}</small>}<span className="pin-place">{pin.title}</span></span>
      </button>)}
      <span aria-hidden="true" className={'map-walker' + (walking ? ' walking' : '')} style={{ left: walker[0]+'%', top: walker[1]+'%' }}>
        <img src={knight} draggable={false} alt="" />
      </span>
    </nav>
  </div>
  <div className={'camera-tools'+(home?' lobby-camera':'')} role="group" aria-label="地图视野"
    onKeyDown={e=>{if(e.key==='Escape'){setTools(false);e.currentTarget.querySelector('button')?.focus()}}}>
    {home&&<button className="map-toggle" aria-expanded={tools} aria-label="地图工具" title="地图工具" onClick={()=>setTools(!tools)}><i aria-hidden="true"/></button>}
    {(!home||tools)&&<>
    <button aria-label="缩小地图" disabled={limits.min} onClick={() => controlZoom(0.8)}>−</button>
    <button aria-label="放大地图" disabled={limits.max} onClick={() => controlZoom(1.25)}>＋</button>
    {!home&&<button className="pin-list-button" onClick={()=>setListing(true)}>选站</button>}
    <button onClick={overview} title="显示整张地图">全图</button>
    <button onClick={locate} aria-label="定位小骑士" title="定位小骑士（Home）">⌖</button>
  </>}
  </div>
  {listing&&<Sheet title={label} close={()=>setListing(false)}>
    <div className="sky-levels">{pins.map((pin,i)=>
      <button key={pin.name} disabled={pin.locked} aria-pressed={pin.current} onClick={()=>{
        setListing(false);
        center(points[i]);walk(points[i],pin.action)
      }}><small>{pin.label||'第 '+(i+1)+' 站'} · {pin.locked?'未解锁':pin.done?'已完成':'可进入'}</small>{pin.title}</button>)}
    </div>
  </Sheet>}
  </>;
}
