import { useEffect, useRef, useState } from 'react';
import type { MoveReview } from '../engine/AIEngine';
import type { Move } from '../types';
import { ReviewLine, type ReviewReply } from './reviewLine';

export function useMoveReviews(moves: Move[]) {
  const worker = useRef<Worker | null>(null);
  const request = useRef(0);
  const fallback = useRef<ReviewLine | null>(null);
  const [reviews, setReviews] = useState(() => new Map<Move, MoveReview>());

  useEffect(() => {
    if (typeof Worker === 'undefined') return;
    try { worker.current = new Worker(new URL('./review.worker.ts', import.meta.url), { type: 'module' }); }
    catch { /* Embedded browsers can disable workers. */ }
    return () => { worker.current?.terminate(); worker.current = null; };
  }, []);

  useEffect(() => {
    const id = ++request.current;
    const engine = worker.current;
    let timer: ReturnType<typeof setTimeout>;
    function apply(values: MoveReview[]) {
      setReviews(new Map(moves.map((move, i) => [move, values[i]])));
    }
    function locally() {
      timer = setTimeout(() => {
        fallback.current ??= new ReviewLine();
        apply(fallback.current.update(moves));
      }, 0);
    }
    if (engine) {
      engine.onmessage = ({ data }: MessageEvent<ReviewReply>) => { if (data.id === id) apply(data.reviews); };
      engine.onerror = () => { engine.terminate(); worker.current = null; locally(); };
      engine.postMessage({ id, moves });
    } else locally();
    return () => {
      clearTimeout(timer);
      if (engine) { engine.onmessage = null; engine.onerror = null; }
    };
  }, [moves]);

  return reviews;
}
