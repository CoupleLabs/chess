import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

const icons = [
  'map',
  'pawn',
  'duel',
  'bag',
  'book',
  'cup',
  'star',
  'report',
  'castle',
  'manual',
  'target',
  'timer',
  'robot',
  'hint',
  'shield',
  'compass',
] as const;
export function Icon({ name }: { name: (typeof icons)[number] }) {
  const i = icons.indexOf(name);
  return (
    <i
      aria-hidden="true"
      className="sky-icon"
      style={{ backgroundPosition: ((i % 4) * 100) / 3 + '% ' + (Math.floor(i / 4) * 100) / 3 + '%' }}
    />
  );
}

export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    const opener = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="sky-sheet"
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="关闭" onClick={close}>
            <i aria-hidden="true" className="nav-glyph close-icon" />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}

// Touch uses native inertial scrolling. Only capture a mouse drag after its threshold.
export function Rail({
  label,
  children,
  active,
  className = '',
}: {
  label: string;
  children: ReactNode;
  active: string | number;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const drag = useRef<{ start: number; left: number; moved: boolean } | null>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    const align = () => {
      const el = node.querySelector<HTMLElement>('[aria-pressed=true],[aria-current=step]');
      if (el) node.scrollLeft = el.offsetLeft - (node.clientWidth - el.offsetWidth) / 2;
    };
    align();
    if (typeof ResizeObserver === 'undefined') return;
    const resize = new ResizeObserver(align);
    resize.observe(node);
    return () => resize.disconnect();
  }, [active]);
  return (
    <nav
      ref={ref}
      className={'sky-rail ' + className}
      aria-label={label}
      onPointerDown={(e) => {
        drag.current =
          e.pointerType === 'mouse' && e.button === 0
            ? { start: e.clientX, left: e.currentTarget.scrollLeft, moved: false }
            : null;
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || !e.buttons) return;
        const dx = e.clientX - d.start;
        if (!d.moved && Math.abs(dx) < 6) return;
        if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
        d.moved = true;
        e.currentTarget.scrollLeft = d.left - dx;
      }}
      onClickCapture={(e) => {
        if (e.detail && drag.current?.moved) {
          e.preventDefault();
          e.stopPropagation();
        }
        drag.current = null;
      }}
      onKeyDown={(e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        const buttons = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'),
        );
        const i = buttons.indexOf(e.target as HTMLButtonElement);
        if (i < 0) return;
        e.preventDefault();
        buttons[
          e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1 : i + (e.key === 'ArrowRight' ? 1 : -1)
        ]?.focus();
      }}
    >
      {children}
    </nav>
  );
}

export function Steps({
  count,
  index,
  limit = count - 1,
  choose,
  done = () => false,
  describe,
  unit = '关',
}: {
  count: number;
  index: number;
  limit?: number;
  choose: (n: number) => void;
  done?: (i: number) => boolean;
  describe?: (i: number) => string;
  unit?: string;
}) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 20;
  const pages = Math.ceil(count / pageSize);
  const numbered = unit === '题' && pages > 1;
  function numberButton(n: number, details = false) {
    const title = describe?.(n);
    const label =
      '第 ' +
      (n + 1) +
      ' ' +
      unit +
      (title ? ' · ' + title : '') +
      (n > limit ? ' · 未解锁' : done(n) ? ' · 已完成' : '');
    return (
      <button
        key={n}
        aria-label={label}
        title={label}
        aria-current={n === index ? 'step' : undefined}
        disabled={n > limit}
        className={done(n) ? 'cleared' : ''}
        onClick={() => {
          choose(n);
          setOpen(false);
        }}
      >
        {n + 1}
        {details && title && <small>{title}</small>}
      </button>
    );
  }
  const indices = Array.from({ length: count }, (_, n) => n);
  return (
    <div className="step-picker">
      <Rail label="关卡进度" active={index} className="sky-steps">
        {indices.map((n) => numberButton(n))}
      </Rail>
      <button
        className="show-steps"
        aria-label="展开全部关卡"
        onClick={() => {
          setPage(Math.floor(index / pageSize));
          setOpen(true);
        }}
      >
        ›
      </button>
      {open && (
        <Sheet title={'全部' + (unit === '题' ? '题目' : '关卡') + ' · ' + count} close={() => setOpen(false)}>
          <p>
            当前第 {index + 1} {unit}
            {describe && ' · ' + describe(index)}
          </p>
          {numbered && (
            <nav aria-label="题目翻页" className="picker-pages">
              <button disabled={page === 0} onClick={() => setPage(page - 1)}>
                上一页
              </button>
              <b aria-live="polite">
                {page + 1} / {pages}
              </b>
              <button disabled={page === pages - 1} onClick={() => setPage(page + 1)}>
                下一页
              </button>
            </nav>
          )}
          <div className={'step-grid' + (unit === '题' ? ' catalog-steps' : '')}>
            {(numbered ? indices.slice(page * pageSize, (page + 1) * pageSize) : indices).map((n) =>
              numberButton(n, unit === '题'),
            )}
          </div>
          {limit < count - 1 && <p>完成当前关后开放下一关。已通过的关卡可以回看。</p>}
        </Sheet>
      )}
    </div>
  );
}
