import { authorizedNickname, gameNickname } from './platform';
import { playChessSound } from './sound';
import { moveSound, type ChessSound } from '../../src/audio/chessSounds';
import { landmark, mapSign } from './landmarks';
import { gradient, panel, rounded, caption, star, type Rect } from './paint';
import { drawLobby, type LobbyState, type LobbyTarget } from './lobby';
import { ChessEngine } from '../../src/engine';
import { positionsEqual, type Board, type Move, type Position, type PieceColor } from '../../src/types';
import { tryMove, type Attempt } from '../../src/learning/matePuzzles';
import type { MoveResult } from '../../src/types';

export type Action = () => void | Promise<void>;
type AccountDialog = {
  title: string;
  detail: string;
  primary: string;
  destructive?: boolean;
  confirm: (name?: string) => Promise<void>;
  cancel: string;
  onDenied?: () => void;
};
type Hit = Rect & { action: Action; focus?: () => void; fixed?: boolean; native?: boolean };
type Point = { x: number; y: number };
export type Pin = {
  name: string;
  at: number[];
  locked?: boolean;
  done?: boolean;
  skill?: string;
  castle?: boolean;
  open: Action;
};
const ink = '#243c30',
  paper = '#faf4e4',
  gold = '#edc96e';
const boardGutter = 19;
const boardTopInset = 7;
const boardBottomGap = 9;
const boardFrameHeight = boardGutter + 10;
const chapterGap = 10;
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
function contains(r: Rect, x: number, y: number) {
  return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
}

export class CanvasUI {
  private profileButton?: ReturnType<typeof wx.createUserInfoButton>;
  private profileKey = '';
  private profileTap?: (name: string) => Promise<void>;
  private canvas = wx.createCanvas();
  private ctx = this.canvas.getContext('2d') as CanvasRenderingContext2D;
  private images = new Map<string, { image: ReturnType<typeof wx.createImage>; ready: boolean }>();
  private hits: Hit[] = [];
  private bounds = { x: 0, y: 0, w: 320, h: 500 };
  private navY = 0;
  private safeX = 0;
  private safeWidth = 320;
  private width = 320;
  private height = 560;
  private cursor = 0;
  private offset = 0;
  private maxScroll = 0;
  private focus = -1;
  private drag: { id: number; start: Point; scroll: number; camera: Point; moved: boolean } | null = null;
  private mapBox: Rect | null = null;
  private camera = { x: 0, y: 0 };
  private walker = { x: 0.2, y: 0.65 };
  private mapId = '';
  private selected: Position | null = null;
  private boardKey = '';
  private demonstration: { key: string; move: Attempt; started: number; via?: Position } | null = null;
  private spotDemo: { key: string; started: number } | null = null;
  private demoTimer: ReturnType<typeof setTimeout> | undefined;
  demonstrate(key: string, move: Attempt, via?: Position) {
    clearTimeout(this.demoTimer);
    this.selected = null;
    this.notice = '看小马走一遍，接着换你来。';
    this.spotDemo = null;
    this.demonstration = { key, move, started: Date.now(), via };
    this.invalidate();
  }
  demonstrateSpot(key: string) {
    clearTimeout(this.demoTimer);
    this.selected = null;
    this.notice = '看黄色高亮格，找到目标点一下试试。';
    this.demonstration = null;
    this.spotDemo = { key, started: Date.now() };
    this.invalidate();
  }
  private pressed: Hit | null = null;
  private scene = '';
  private reverse = false;
  private slide: { image: ReturnType<typeof wx.createCanvas> | null; start: number; dir: number } | null =
    null;
  private slideTimer: ReturnType<typeof setTimeout> | undefined;
  private failedImages = new Map<string, number>();
  private targetAt(x: number, y: number) {
    return [...this.hits]
      .reverse()
      .find(
        (h) =>
          !h.native &&
          (h.fixed || contains(this.bounds, x, y)) &&
          contains(h, x, y) &&
          (!h.focus || !this.mapBox || contains(this.mapBox, x, y)),
      );
  }
  private finishSlide() {
    if (this.slide) {
      clearTimeout(this.slideTimer);
      this.slide = null;
      this.drawScreen();
    }
  }
  private busy = false;
  private queued = false;
  private noticeInCard = false;
  private dialog?: AccountDialog;
  private boardLimit?: number;
  private route = '';
  notice = '';
  drawScreen: () => void = () => {};
  back: Action = () => {};
  constructor() {
    this.resize();
    wx.onWindowResize(() => {
      this.resize();
      this.invalidate();
    });
    const start = (id: number, x: number, y: number) => {
      if (this.drag || this.busy) return;
      this.finishSlide();
      this.pressed = this.targetAt(x, y) ?? null;
      this.invalidate();
      this.drag = { id, start: { x, y }, scroll: this.offset, camera: { ...this.camera }, moved: false };
    };
    const move = (id: number, x: number, y: number) => {
      const d = this.drag;
      if (!d || d.id !== id) return;
      const dx = x - d.start.x,
        dy = y - d.start.y;
      if (Math.hypot(dx, dy) < 6 && !d.moved) return;
      d.moved = true;
      this.pressed = null;
      if (this.mapBox && contains(this.mapBox, d.start.x, d.start.y))
        this.camera = { x: d.camera.x - dx, y: d.camera.y - dy };
      else this.offset = clamp(d.scroll - dy, 0, this.maxScroll);
      this.invalidate();
    };
    const end = (id: number, x: number, y: number) => {
      const d = this.drag;
      if (!d || d.id !== id) return;
      this.drag = null;
      this.pressed = null;
      this.invalidate();
      if (d.moved || Math.hypot(x - d.start.x, y - d.start.y) > 6 || this.busy) return;
      this.tap = { x, y };
      const hit = this.targetAt(x, y);
      if (hit) this.run(hit.action);
    };
    wx.onTouchStart((e) => {
      const t = e.changedTouches[0];
      if (t) start(t.identifier, t.clientX, t.clientY);
    });
    wx.onTouchMove((e) => e.changedTouches.forEach((t) => move(t.identifier, t.clientX, t.clientY)));
    wx.onTouchEnd((e) => e.changedTouches.forEach((t) => end(t.identifier, t.clientX, t.clientY)));
    wx.onTouchCancel(() => {
      this.drag = null;
      this.pressed = null;
      this.invalidate();
    });
    // PC WeChat emits mouse events. Ignore synthesized mouse taps after touch on hybrid devices.
    let lastTouch = 0;
    wx.onTouchEnd(() => {
      lastTouch = Date.now();
    });
    wx.onMouseDown?.((e) => {
      if (e.button === 0 && Date.now() - lastTouch > 500) start(-1, e.x, e.y);
    });
    wx.onMouseMove?.((e) => move(-1, e.x, e.y));
    wx.onMouseUp?.((e) => end(-1, e.x, e.y));
    wx.onWheel?.((e) => {
      if (this.mapBox && contains(this.mapBox, e.x, e.y)) {
        this.camera.x += e.deltaX;
        this.camera.y += e.deltaY;
      } else this.offset = clamp(this.offset + e.deltaY, 0, this.maxScroll);
      this.invalidate();
    });
    wx.onKeyDown?.(({ key }) => {
      if (this.busy) return;
      this.finishSlide();
      if (key === 'Escape') {
        this.run(this.back);
        return;
      }
      if (!this.hits.length) return;
      if (key === 'Enter' || key === ' ') {
        if (this.hits[this.focus]) this.run(this.hits[this.focus].action);
        return;
      }
      if (!['Tab', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(key)) return;
      const delta = ['ArrowLeft', 'ArrowUp'].includes(key) ? -1 : 1;
      this.focus = (this.focus + delta + this.hits.length) % this.hits.length;
      const hit = this.hits[this.focus];
      hit.focus?.();
      const b = this.bounds;
      if (!hit.fixed)
        this.offset = clamp(
          this.offset + Math.min(0, hit.y - b.y) + Math.max(0, hit.y + hit.h - b.y - b.h),
          0,
          this.maxScroll,
        );
      this.invalidate();
    });
  }
  private resize() {
    const info = wx.getWindowInfo?.() ?? wx.getSystemInfoSync(),
      safe = info.safeArea;
    this.width = info.windowWidth;
    this.height = info.windowHeight;
    let top = safe?.top ?? 0;
    const menu = wx.getMenuButtonBoundingClientRect?.();
    this.navY = Math.max(top, (menu?.top ?? top) - 4);
    top = Math.max(this.navY + 44, (menu?.bottom ?? 0) + 4);
    const left = safe?.left ?? 0,
      right = Math.min(this.width, safe?.right ?? this.width),
      w = Math.min(right - left - 24, 600);
    this.safeX = left;
    this.safeWidth = right - left;
    this.bounds = {
      x: left + (right - left - w) / 2,
      y: top + 5,
      w,
      h: Math.max(1, Math.min(this.height, safe?.bottom ?? this.height) - top - 12),
    };
    const ratio = Math.min(info.pixelRatio || 1, 3);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  reset(reverse = false) {
    this.clearProfileButton();
    this.reverse = reverse;
    this.pressed = null;
    clearTimeout(this.demoTimer);
    this.demonstration = null;
    this.spotDemo = null;
    this.drag = null;
    this.route = '';
    this.boardKey = '';
    this.selected = null;
    this.offset = 0;
    this.focus = -1;
    this.notice = '';
  }
  invalidate = () => {
    if (this.queued) return;
    this.queued = true;
    requestAnimationFrame(() => {
      this.queued = false;
      this.drawScreen();
    });
  };
  run(action: Action) {
    if (this.busy) return;
    this.busy = true;
    Promise.resolve()
      .then(action)
      .catch((e) => {
        this.notice = e instanceof Error ? e.message : '操作失败，请重试。';
        if (this.dialog || this.route === 'account') this.feedback(this.notice);
      })
      .finally(() => {
        this.busy = false;
        this.invalidate();
      });
  }
  feedback(title: string) {
    wx.showToast?.({ title, icon: 'none', duration: 2400 });
  }
  frame(route: string, paint: () => void, title = '', scene = route, wideBoard = false) {
    if (scene !== this.scene) {
      if (this.scene) {
        let image: ReturnType<typeof wx.createCanvas> | null = null;
        try {
          image = wx.createCanvas();
          image.width = this.width;
          image.height = this.height;
          image.getContext('2d').drawImage(this.canvas, 0, 0, this.width, this.height);
        } catch {
          image = null;
        }
        this.slide = { image, start: Date.now(), dir: this.reverse ? -1 : 1 };
      }
      this.scene = scene;
      this.reverse = false;
      this.offset = 0;
      this.focus = -1;
      this.pressed = null;
      this.drag = null;
    }
    if (route !== this.route) {
      this.route = route;
      this.offset = 0;
      this.focus = -1;
      this.drag = null;
    }
    const c = this.ctx,
      b = this.bounds;
    const maxWidth = wideBoard ? clamp(b.h + 355, 520, 1160) : route === 'home' ? 980 : 600;
    b.w = Math.min(this.safeWidth - 24, maxWidth);
    b.x = this.safeX + (this.safeWidth - b.w) / 2;
    c.fillStyle = route === 'home' ? '#152e2a' : paper;
    c.fillRect(0, 0, this.width, this.height);
    if (route === 'home') {
      const shade = c.createLinearGradient(0, 0, this.width * 0.6, this.height);
      shade.addColorStop(0, '#d1ebe3');
      shade.addColorStop(0.38, '#fff4d8');
      shade.addColorStop(1, '#e3ecce');
      c.fillStyle = shade;
      c.fillRect(0, 0, this.width, this.height);
      c.save();
      c.globalAlpha = 0.07;
      this.image('art/quest-map.jpg', { x: 0, y: 0, w: this.width, h: this.height }, true);
      c.restore();
    }
    if (route !== 'home') {
      c.fillStyle = gradient(c, { x: 0, y: 0, w: this.width, h: this.height }, '#dcf1e7', '#fff2d8');
      c.fillRect(0, 0, this.width, this.height);
      c.save();
      c.globalAlpha = 0.075;
      this.image('art/quest-windmill.jpg', { x: 0, y: 0, w: this.width, h: this.height }, true);
      c.restore();
    }
    const progress = this.slide ? Math.min(1, (Date.now() - this.slide.start) / 200) : 1;
    const ease = (1 - progress) ** 3;
    c.save();
    if (this.slide) c.translate(this.slide.dir * ease * b.w * 0.25, 0);
    c.save();
    c.beginPath();
    c.rect(b.x, b.y, b.w, b.h);
    c.clip();
    this.cursor = b.y - this.offset;
    this.hits = [];
    this.mapBox = null;
    this.noticeInCard = false;
    this.dialog = undefined;
    this.profileTap = undefined;
    paint();
    if (this.notice && !this.noticeInCard && !this.dialog) this.text(this.notice, 15, '#7e4725');
    this.maxScroll = this.dialog ? 0 : Math.max(0, this.cursor - (b.y - this.offset) - b.h);
    if (this.offset > this.maxScroll) {
      this.offset = this.maxScroll;
      this.invalidate();
    }
    c.restore();
    if (route !== 'home') {
      const nav = { x: b.x, y: this.navY, w: 46, h: 44 };
      const depth = this.pressed?.fixed ? 4 : 0;
      panel(c, { x: nav.x + 1, y: nav.y + 7, w: 43, h: 35 }, '#866035', '#79532c', 13);
      c.save();
      c.translate(0, depth);
      panel(c, { x: nav.x + 1, y: nav.y + 3, w: 43, h: 35 }, '#ffe2a0', '#987a46', 13);
      c.beginPath();
      c.moveTo(nav.x + 28, nav.y + 12);
      c.lineTo(nav.x + 17, nav.y + 20);
      c.lineTo(nav.x + 28, nav.y + 28);
      c.moveTo(nav.x + 18, nav.y + 20);
      c.lineTo(nav.x + 33, nav.y + 20);
      c.lineWidth = 4;
      c.strokeStyle = '#594729';
      c.stroke();
      c.restore();
      caption(c, title, b.x + 56, this.navY + 21, 16, '#294e42', true, 'left', Math.max(70, b.w - 220));
      this.hits.unshift({ ...nav, action: this.back, fixed: true });
    }
    if (this.dialog) this.drawAccountDialog(this.dialog);
    if (!this.profileTap) this.clearProfileButton();
    const hit = this.hits[this.focus];
    if (hit && (hit.fixed || (hit.y + hit.h > b.y && hit.y < b.y + b.h))) {
      c.save();
      if (!hit.fixed) {
        c.beginPath();
        c.rect(b.x, b.y, b.w, b.h);
        c.clip();
      }
      c.strokeStyle = '#c78923';
      c.lineWidth = 3;
      c.strokeRect(hit.x + 2, hit.y + 2, hit.w - 4, hit.h - 4);
      c.restore();
    }
    if (this.pressed && !this.pressed.fixed) {
      const r = this.pressed;
      c.save();
      c.beginPath();
      c.rect(b.x, b.y, b.w, b.h);
      c.clip();
      rounded(c, r, 8);
      c.fillStyle = 'rgba(37,61,56,.17)';
      c.fill();
      c.restore();
    }
    c.restore();
    if (this.slide && progress < 1) {
      c.save();
      c.globalAlpha = 1 - progress;
      if (this.slide.image)
        c.drawImage(
          this.slide.image as unknown as CanvasImageSource,
          -this.slide.dir * progress * b.w * 0.27,
          0,
          this.width,
          this.height,
        );
      c.restore();
      clearTimeout(this.slideTimer);
      this.slideTimer = setTimeout(this.invalidate, 16);
    } else this.slide = null;
  }

  text(value: string, size = 17, color = ink) {
    const c = this.ctx,
      b = this.bounds;
    c.fillStyle = color;
    c.font = (size > 20 ? 'bold ' : '') + size + 'px sans-serif';
    c.textBaseline = 'top';
    c.textAlign = 'left';
    let line = '';
    for (const ch of value) {
      if (ch === '\n' || (line && c.measureText(line + ch).width > b.w - 8)) {
        c.fillText(line, b.x + 4, this.cursor + 2);
        this.cursor += size * 1.4;
        line = '';
      }
      if (ch !== '\n') line += ch;
    }
    c.fillText(line, b.x + 4, this.cursor + 2);
    this.cursor += size * 1.4 + 8;
  }
  private lines(label: string, width: number) {
    const c = this.ctx;
    const lines: string[] = [];
    let line = '';
    for (const ch of label) {
      if (ch === '\n' || (line && c.measureText(line + ch).width > width)) {
        lines.push(line);
        line = '';
      }
      if (ch !== '\n') line += ch;
    }
    lines.push(line);
    return lines;
  }
  private button(rect: Rect, label: string, action: Action, primary: boolean, locked = false) {
    const c = this.ctx;
    const down =
      !!this.pressed &&
      contains(rect, this.pressed.x + this.pressed.w / 2, this.pressed.y + this.pressed.h / 2);
    const face = { ...rect, y: rect.y + (down ? 3 : 0), h: rect.h - 3 };
    const rim = locked ? '#929b8b' : primary ? '#80521f' : '#397362';
    panel(c, { ...face, y: rect.y + 3 }, rim, rim, 11);
    panel(
      c,
      face,
      gradient(
        c,
        face,
        locked ? '#dddaca' : primary ? '#ffdb79' : '#8ee2bd',
        locked ? '#c4c8ba' : primary ? '#ffb74b' : '#62c5a4',
      ),
      rim,
      11,
    );
    c.fillStyle = primary ? '#503517' : ink;
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = 'bold 15px sans-serif';
    const lines = this.lines(label, rect.w - 8);
    lines.forEach((line, i) =>
      c.fillText(
        line,
        rect.x + rect.w / 2,
        face.y + face.h / 2 + (i - (lines.length - 1) / 2) * 17,
        rect.w - 8,
      ),
    );
    if (!locked) this.hits.push({ ...rect, action });
  }
  row(items: [string, Action][], primary = false) {
    const w = (this.bounds.w - (items.length - 1) * 6) / items.length;
    this.ctx.font = 'bold 15px sans-serif';
    const h = Math.max(39, ...items.map(([label]) => this.lines(label, w - 8).length * 17 + 12));
    items.forEach(([label, action], i) =>
      this.button({ x: this.bounds.x + i * (w + 6), y: this.cursor, w, h }, label, action, primary),
    );
    this.cursor += h + 6;
  }
  setting(label: string, detail: string, action?: Action) {
    const c = this.ctx, b = this.bounds;
    c.font = '14px sans-serif';
    const lines = detail ? this.lines(detail, b.w - 54) : [];
    const r = { x: b.x + 2, y: this.cursor + 4, w: b.w - 4, h: 50 + lines.length * 21 };
    panel(c, r, '#fffaf0', '#d3c4a4', 13);
    if (detail) {
      caption(c, label, r.x + 16, r.y + 23, 17, ink, true);
      if (action) caption(c, '›', r.x + r.w - 18, r.y + r.h / 2, 24, '#54705c', true, 'center');
      lines.forEach((line, i) => caption(c, line, r.x + 16, r.y + 47 + i * 21, 14, '#526653'));
    } else {
      caption(c, label, r.x + r.w / 2, r.y + 25, 16, '#ab392f', true, 'center');
    }
    if (action) this.hits.push({ ...r, action });
    this.cursor += r.h + 16;
  }
  private clearProfileButton() {
    this.profileButton?.destroy();
    this.profileButton = undefined;
    this.profileKey = '';
    this.profileTap = undefined;
  }
  accountDialog(options: AccountDialog) {
    this.dialog = options;
  }
  private drawAccountDialog(options: AccountDialog) {
    const c = this.ctx, b = this.bounds;
    this.hits = [];
    this.mapBox = null;
    c.fillStyle = 'rgba(14,37,32,.60)';
    c.fillRect(0, 0, this.width, this.height);
    const width = Math.min(b.w - 12, 348);
    c.font = '15px sans-serif';
    const lines = this.lines(options.detail, width - 36);
    const height = 174 + lines.length * 21;
    const x = Math.round(b.x + (b.w - width) / 2);
    const y = Math.round(b.y + (b.h - height) / 2);
    panel(c, { x, y, w: width, h: height }, '#fffaf0', '#c4ad7c', 19);
    const mid = x + width / 2;
    caption(c, options.title, mid, y + 30, 21, ink, true, 'center');
    lines.forEach((line, i) => caption(c, line, mid, y + 64 + i * 21, 15, '#526653', false, 'center'));
    const rect = { x: x + 18, y: y + height - 98, w: width - 36, h: 44 };
    const cancel = { ...rect, y: rect.y + 46 };
    const { primary, onDenied, confirm } = options;
    if (!onDenied || !this.nicknameButton(rect, primary, confirm, onDenied)) {
      const color = options.destructive ? '#b44132' : '#087f51';
      panel(c, rect, color, color, 10);
      caption(c, primary, mid, rect.y + 22, 16, '#ffffff', true, 'center');
      this.hits.push({ ...rect, action: async () => confirm(onDenied ? await authorizedNickname() : undefined) });
    }
    caption(c, options.cancel, mid, cancel.y + 22, 16, '#486354', false, 'center');
    this.hits.push({ ...cancel, action: this.back });
  }

  private nicknameButton(rect: Rect, label: string, action: (name?: string) => Promise<void>, denied: () => void) {
    if (typeof wx.createUserInfoButton !== 'function') return false;
    const key = [label, rect.x, rect.y, rect.w].join('/');
    if (this.profileKey !== key) {
      this.clearProfileButton();
      try {
        const button = wx.createUserInfoButton({
          type: 'text', text: label, lang: 'zh_CN', withCredentials: false,
          style: { left: rect.x, top: rect.y, width: rect.w, height: rect.h, lineHeight: rect.h,
            backgroundColor: '#087f51', color: '#ffffff', textAlign: 'center', fontSize: 16, borderRadius: 10 },
        });
        this.profileButton = button;
        this.profileKey = key;
        button.onTap(res => {
          if (button !== this.profileButton || !this.profileTap || this.busy) return;
          const name = gameNickname(res.userInfo?.nickName);
          if (res.errMsg?.includes(':fail') || !name) {
            this.clearProfileButton();
            denied();
            this.invalidate();
            return;
          }
          const tapped = this.profileTap;
          this.run(() => tapped(name));
        });
        button.show?.();
      } catch {
        this.clearProfileButton();
        return false;
      }
    }
    this.profileTap = action;
    // A single gesture may emit both canvas touchEnd and native onTap. Only
    // the native event should acquire the action lock. Keep keyboard focus.
    this.hits.push({ ...rect, native: true, action: async () => {
      await action(await authorizedNickname());
    } });
    return true;
  }
  private image(path: string, r: Rect, cover = false, anchor = 0.5) {
    let asset = this.images.get(path);
    if (!asset) {
      const entry = { image: wx.createImage(), ready: false };
      asset = entry;
      this.images.set(path, entry);
      entry.image.onload = () => {
        entry.ready = true;
        this.invalidate();
      };
      entry.image.onerror = () => {
        const count = this.failedImages.get(path) ?? 0;
        this.failedImages.set(path, count + 1);
        if (count === 0)
          setTimeout(() => {
            this.images.delete(path);
            this.invalidate();
          }, 180);
        else console.warn('棋境素材加载失败', path);
      };
      entry.image.src = path;
    }
    const img = asset.image;
    if (!asset.ready || !img.width || !img.height) return false;
    const source = img as unknown as CanvasImageSource;
    if (cover && img.height) {
      const scale = Math.max(r.w / img.width, r.h / img.height),
        sw = r.w / scale,
        sh = r.h / scale;
      this.ctx.drawImage(
        source,
        (img.width - sw) * anchor,
        (img.height - sh) / 2,
        sw,
        sh,
        r.x,
        r.y,
        r.w,
        r.h,
      );
    } else this.ctx.drawImage(source, r.x, r.y, r.w, r.h);
    return true;
  }
  lobby(state: LobbyState, actions: Record<LobbyTarget, Action>) {
    this.cursor = drawLobby(
      this.ctx,
      { ...this.bounds, y: this.cursor },
      state,
      (name, r, cover, anchor) => this.image('art/' + name, r, cover, anchor),
      (r, key) => this.hits.push({ ...r, action: actions[key] }),
    );
  }
  collectionCard(title: string, detail: string, art: string) {
    const b = this.bounds,
      c = this.ctx,
      r = { x: b.x + 2, y: this.cursor + 2, w: b.w - 4, h: 115 };
    panel(c, { ...r, y: r.y + 3 }, '#b79562', '#b79562', 16);
    panel(c, r, gradient(c, r, '#fff4cd', '#ffdeb0'), '#ce9d56', 16);
    const n = Math.min(93, b.w * 0.27);
    this.image('art/' + art, { x: r.x + 5, y: r.y + (r.h - n) / 2, w: n, h: n });
    const x = r.x + n + 12;
    caption(c, title, x, r.y + 27, 17, '#785127', true);
    c.font = '14px sans-serif';
    this.lines(detail, r.w - n - 24).forEach((line, i) =>
      caption(c, line, x, r.y + 53 + i * 18, 14, '#4e5943'),
    );
    this.cursor += 126;
  }
  courseCard(art: string, title: string, skill: string, status: string, open?: Action) {
    const c = this.ctx,
      b = this.bounds,
      r = { x: b.x + 1, y: this.cursor + 1, w: b.w - 2, h: 65 };
    panel(c, { ...r, y: r.y + 3 }, '#a38754', '#a38754', 12);
    panel(c, r, '#fff6d9', '#bb9c62', 12);
    const thumb = { x: r.x + 4, y: r.y + 4, w: 68, h: 57 };
    c.save();
    rounded(c, thumb, 9);
    c.clip();
    this.image('art/' + art, thumb, true, 0.78);
    c.restore();
    c.font = 'bold 12px sans-serif';
    const statusWidth = c.measureText(status).width;
    caption(c, title, r.x + 83, r.y + 19, 17, ink, true, 'left', r.w - 104 - statusWidth);
    caption(c, skill, r.x + 83, r.y + 45, 14, '#48665a', false, 'left', r.w - 129);
    caption(c, status, r.x + r.w - 12, r.y + 19, 12, '#407d65', true, 'right');
    if (open) this.hits.push({ ...r, action: open });
    this.cursor += 74;
  }
  passport(name: string, kind: string, region: string, learned: number, exams: number) {
    const c = this.ctx,
      b = this.bounds,
      r = { x: b.x + 2, y: this.cursor + 4, w: b.w - 4, h: 162 };
    panel(c, { ...r, y: r.y + 4 }, '#b9a57d', '#b9a57d', 17);
    panel(c, r, '#fff8e7', '#c4ad7c', 17);
    c.save();
    rounded(c, r, 17);
    c.clip();
    this.image('art/quest-map.jpg', { ...r, h: 79 }, true);
    c.fillStyle = 'rgba(27,64,51,.75)';
    c.fillRect(r.x, r.y, r.w, 79);
    caption(c, '骑士团 · 棋手证', r.x + 16, r.y + 24, 21, '#fff2cd', true);
    caption(c, kind, r.x + r.w - 14, r.y + 24, 13, '#fff2cd', true, 'right');
    this.image('art/guide.png', { x: r.x + 9, y: r.y + 38, w: 66, h: 75 });
    caption(c, name, r.x + 84, r.y + 60, 20, '#fff9dc', true, 'left', r.w - 99);
    caption(c, region, r.x + 84, r.y + 98, 15, '#356952', true);
    c.fillStyle = '#e5d5b0';
    c.fillRect(r.x + 12, r.y + 117, r.w - 24, 1);
    caption(c, '已学练习  ' + learned, r.x + r.w * 0.26, r.y + 139, 15, ink, true, 'center');
    caption(c, '完成验收  ' + exams, r.x + r.w * 0.74, r.y + 139, 15, ink, true, 'center');
    c.restore();
    this.cursor += r.h + 18;
  }
  trainingRecord(entries: { name: string; piece: string; count: number; total: number }[]) {
    this.text('我的训练足迹', 18);
    const c = this.ctx,
      b = this.bounds,
      gap = 7,
      w = (b.w - gap * (entries.length - 1)) / entries.length;
    entries.forEach((item, i) => {
      const r = { x: b.x + i * (w + gap) + 1, y: this.cursor + 1, w: w - 2, h: 87 };
      panel(c, r, item.count ? '#fff0b9' : '#f8f4e4', '#c3b58c', 12);
      this.image('art/' + item.piece + '.png', { x: r.x + r.w / 2 - 14, y: r.y + 5, w: 28, h: 28 });
      caption(c, item.name, r.x + r.w / 2, r.y + 45, 14, ink, true, 'center');
      caption(c, item.count + ' / ' + item.total, r.x + r.w / 2, r.y + 69, 14, '#54705c', true, 'center');
    });
    this.cursor += 99;
  }
  private get chapterHeight() {
    return this.bounds.h < 580 ? 54 : 76;
  }
  chapter(art: string, title: string, detail: string, shortcut?: [string, Action]) {
    const c = this.ctx,
      b = this.bounds,
      h = this.chapterHeight,
      r = { x: b.x + 1, y: this.cursor + 2, w: b.w - 2, h };
    panel(c, r, '#547467', '#6b7760', 16);
    c.save();
    rounded(c, r, 16);
    c.clip();
    this.image('art/' + art, r, true, 0.72);
    const g = c.createLinearGradient(r.x, r.y, r.x + r.w, r.y);
    g.addColorStop(0, 'rgba(26,48,44,.94)');
    g.addColorStop(0.75, 'rgba(28,53,45,.38)');
    g.addColorStop(1, 'rgba(28,53,45,0)');
    c.fillStyle = g;
    c.fillRect(r.x, r.y, r.w, r.h);
    caption(c, detail, r.x + 16, r.y + h * 0.3, 13, '#ffe3a2', true);
    caption(
      c,
      title,
      r.x + 16,
      r.y + h * 0.68,
      h < 65 ? 21 : 26,
      '#fff9e8',
      true,
      'left',
      r.w - (shortcut ? 136 : 28),
    );
    if (shortcut) {
      const pill = { x: r.x + r.w - 111, y: r.y + (r.h - 36) / 2, w: 102, h: 36 };
      panel(c, pill, '#fff0bf', '#caa35f', 16);
      caption(c, shortcut[0], pill.x + 51, pill.y + 18, 14, ink, true, 'center');
      this.hits.push({ ...pill, action: shortcut[1] });
    }
    c.restore();
    this.cursor += h + chapterGap;
  }
  coach(title: string, message: string, won = false, keepPrompt = false) {
    const c = this.ctx,
      b = this.bounds,
      portrait = b.h < 450 ? 45 : 59;
    if (this.notice) {
      message = keepPrompt && !won ? message + '\n' + this.notice : this.notice;
      this.noticeInCard = true;
    }
    c.font = '15px sans-serif';
    const lines = this.lines(message, b.w - portrait - 35);
    const h = Math.max(portrait + 18, 39 + lines.length * 20),
      r = { x: b.x + 1, y: this.cursor + 2, w: b.w - 2, h };
    panel(c, r, won ? '#ffedbd' : '#fffbed', won ? '#be9348' : '#b5aa87', 16);
    this.image('art/guide.png', { x: r.x + 6, y: r.y + (h - portrait) / 2, w: portrait, h: portrait });
    caption(c, title, r.x + portrait + 14, r.y + 17, 15, won ? '#8d5620' : '#287051', true);
    lines.forEach((line, i) => caption(c, line, r.x + portrait + 14, r.y + 40 + i * 20, 15, ink));
    this.cursor += h + 10;
  }
  trail(names: string[], current: number, completed: number, select?: (i: number) => void) {
    const c = this.ctx,
      b = this.bounds,
      y = this.cursor + 17,
      dx = b.w / names.length;
    c.fillStyle = '#acb9a3';
    c.fillRect(b.x + dx / 2, y - 2, b.w - dx, 4);
    for (let i = 0; i < names.length; i++) {
      const x = b.x + dx * (i + 0.5),
        done = i < completed,
        active = i === current;
      c.beginPath();
      c.arc(x, y, active ? 16 : 13, 0, Math.PI * 2);
      c.fillStyle = done ? '#e9ac46' : active ? '#31927c' : '#ece9d8';
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = active ? '#224f43' : '#a79c7b';
      c.stroke();
      if (done) star(c, x, y, 9, '#fff8cf');
      else caption(c, String(i + 1), x, y + 1, 14, active ? '#ffffff' : '#7b806e', true, 'center');
      caption(c, names[i], x, y + 23, 12, active ? '#254e41' : '#636b56', active, 'center', dx - 5);
      if (select && (done || active || i === completed))
        this.hits.push({ x: x - dx / 2, y: y - 19, w: dx, h: 58, action: () => select(i) });
    }
    this.cursor += 54;
  }
  playArea(board: () => void, controls: () => void, heading?: () => void) {
    const b = this.bounds;
    const sideBySide = this.width > this.height && b.w >= (heading ? 480 : 550);
    const headingHeight = heading ? this.chapterHeight + chapterGap : 0;
    const boardStart = this.cursor + this.offset + headingHeight;
    const available = b.y + b.h - boardStart;
    if (heading && !sideBySide) {
      const boardSpace = available - boardFrameHeight - boardBottomGap - 150;
      this.boardLimit = Math.max(160, boardSpace);
      const size = this.boardCellSize(b.w) * 8;
      const center = boardStart + boardTopInset + size / 2;
      this.cursor += clamp(this.height / 2 - center, 0, Math.max(0, boardSpace - size));
    }
    heading?.();
    if (!sideBySide) {
      this.boardLimit ??= Math.min(432, Math.max(160, b.h - 148), Math.max(176, available - 180));
      board();
      this.boardLimit = undefined;
      controls();
      return;
    }
    const start = this.cursor,
      origX = b.x,
      origW = b.w;
    const gap = heading ? 16 : 10;
    const left = heading
      ? Math.min(origW - 240 - gap, Math.max(198, available))
      : Math.min(origW * 0.54, Math.max(198, available - 4));
    if (heading) this.boardLimit = Math.max(160, available - boardFrameHeight - boardBottomGap);
    b.w = left;
    board();
    this.boardLimit = undefined;
    const end = this.cursor;
    b.x = origX + left + gap;
    b.w = origW - left - gap;
    this.cursor = start;
    controls();
    this.cursor = Math.max(end, this.cursor);
    b.x = origX;
    b.w = origW;
  }
  private boardCellSize(width: number) {
    const limit = this.boardLimit ?? Math.min(432, Math.max(160, this.bounds.h - 148));
    return Math.floor(Math.min(width - boardGutter * 2, limit) / 8);
  }
  board(
    key: string,
    board: Board,
    side: PieceColor,
    last: Move | null,
    disabled: boolean,
    move: (a: Attempt, r: MoveResult) => ChessSound | void,
    orientation: PieceColor = side,
    guide?: { from: Position; to?: Position },
    spot?: {
      targets: Position[];
      showTargets: boolean;
      selected?: Position | null;
      onTap: (to: Position) => ChessSound | void;
    },
  ) {
    if (this.boardKey !== key) {
      this.boardKey = key;
      this.selected = null;
    }
    const b = this.bounds,
      c = this.ctx,
      cell = this.boardCellSize(b.w);
    const left = b.x + (b.w - cell * 8) / 2,
      top = this.cursor + boardTopInset;
    const legal = !spot && this.selected ? ChessEngine.getValidMoves(board, this.selected, last) : [];
    const frame = { x: left - boardGutter, y: this.cursor, w: cell * 8 + boardGutter * 2, h: cell * 8 + boardFrameHeight };
    panel(c, frame, '#796349', '#514836', 9);
    if (this.demonstration && Date.now() - this.demonstration.started >= 900) {
      this.demonstration = null;
      this.notice = '轮到你了！再走一遍刚才的路线。';
    }
    if (this.spotDemo && Date.now() - this.spotDemo.started >= 900) {
      this.spotDemo = null;
      this.notice = '轮到你了！点击刚才闪烁的目标格。';
    }
    const demo = !spot && this.demonstration?.key === key ? this.demonstration : null;
    const spotDemo = spot && this.spotDemo?.key === key ? this.spotDemo : null;
    const fraction = demo ? Math.min(1, (Date.now() - demo.started) / 900) : 0;
    const guideSquare = guide && (positionsEqual(this.selected, guide.from) ? guide.to : guide.from);
    const activeSelected = spot ? (spot.selected ?? null) : this.selected;
    for (let n = 0; n < 8; n++) {
      const file = orientation === 'white' ? n : 7 - n,
        rank = orientation === 'white' ? 8 - n : n + 1;
      caption(
        c,
        String.fromCharCode(65 + file),
        left + (n + 0.5) * cell,
        top + cell * 8 + 10,
        12,
        '#fff6d8',
        true,
        'center',
      );
      caption(c, String(rank), left - boardGutter / 2, top + (n + 0.5) * cell, 12, '#fff6d8', true, 'center');
    }
    for (let i = 0; i < 64; i++) {
      const n = orientation === 'white' ? i : 63 - i,
        row = n >> 3,
        col = n % 8,
        to = { row, col },
        piece = board[row][col];
      const r = { x: left + (i % 8) * cell, y: top + (i >> 3) * cell, w: cell, h: cell };
      c.fillStyle = positionsEqual(activeSelected, to) ? gold : (row + col) % 2 ? '#84a08b' : '#eee5cb';
      c.fillRect(r.x, r.y, cell, cell);
      const isHighlight =
        (guideSquare && positionsEqual(guideSquare, to)) ||
        (spot && (spot.showTargets || !!spotDemo) && spot.targets.some((t) => positionsEqual(t, to)));
      if (isHighlight) {
        c.fillStyle = '#f7ce65';
        rounded(c, { x: r.x + 2, y: r.y + 2, w: cell - 4, h: cell - 4 }, 4);
        c.fill();
        c.lineWidth = 3;
        c.strokeStyle = '#a66320';
        c.strokeRect(r.x + 3, r.y + 3, cell - 6, cell - 6);
      }
      if (piece && !(demo && positionsEqual(demo.move.from, to)))
        this.image('art/' + piece.color + '-' + piece.type + '.png', r);
      if (legal.some((p) => positionsEqual(p, to))) {
        c.fillStyle = 'rgba(30,77,49,.5)';
        c.beginPath();
        c.arc(r.x + cell / 2, r.y + cell / 2, Math.max(3, cell * 0.09), 0, 2 * Math.PI);
        c.fill();
      }
      if (!disabled && !demo && !spotDemo)
        this.hits.push({
          ...r,
          action: () => {
            if (spot) {
              const sound = spot.onTap(to);
              if (sound) playChessSound(sound);
              return;
            }
            if (piece?.color === side) {
              this.selected = positionsEqual(this.selected, to) ? null : to;
              return;
            }
            if (!this.selected) return;
            const a = { from: this.selected, to },
              res = tryMove({ board, side }, a, last);
            if (!res) {
              this.notice = '请选择合法落点。';
              playChessSound('invalid');
              return;
            }
            this.selected = null;
            this.notice = '';
            playChessSound(move(a, res) ?? moveSound(res));
          },
        });
    }
    if (spotDemo) {
      clearTimeout(this.demoTimer);
      this.demoTimer = setTimeout(this.invalidate, 32);
    }
    if (demo) {
      const piece = board[demo.move.from.row][demo.move.from.col];
      const from = demo.via && fraction > 0.5 ? demo.via : demo.move.from;
      const to = demo.via && fraction <= 0.5 ? demo.via : demo.move.to;
      const t = demo.via ? (fraction <= 0.5 ? fraction * 2 : fraction * 2 - 1) : fraction;
      const row = from.row + (to.row - from.row) * t,
        col = from.col + (to.col - from.col) * t;
      if (piece)
        this.image('art/' + piece.color + '-' + piece.type + '.png', {
          x: left + (orientation === 'white' ? col : 7 - col) * cell,
          y: top + (orientation === 'white' ? row : 7 - row) * cell,
          w: cell,
          h: cell,
        });
      clearTimeout(this.demoTimer);
      this.demoTimer = setTimeout(this.invalidate, 32);
    }
    this.cursor += frame.h + boardBottomGap;
  }
  map(id: string, pins: Pin[], art: string) {
    const b = this.bounds,
      c = this.ctx,
      r = { x: b.x, y: this.cursor, w: b.w, h: clamp(b.h - (this.cursor + this.offset - b.y) - 8, 130, 690) };
    const overview = id === 'world' || id === 'beginner-world';
    const worldW = overview ? Math.max(r.w + 32, 330) : Math.max(r.w + 130, 580, pins.length * 88);
    const worldH = overview ? Math.max(r.h + 36, 378) : Math.max(r.h + 60, 310);
    if (this.mapId !== id) {
      this.mapId = id;
      const first = pins.find((p) => !p.done && !p.locked) ?? pins[0];
      this.camera = overview
        ? { x: (worldW - r.w) / 2, y: (worldH - r.h) * 0.4 }
        : { x: (worldW * first.at[0]) / 100 - r.w * 0.32, y: (worldH * first.at[1]) / 100 - r.h * 0.65 };
      this.walker = { x: first.at[0] / 100 + 0.12, y: first.at[1] / 100 - 0.026 };
    }
    this.camera.x = clamp(this.camera.x, 0, worldW - r.w);
    this.camera.y = clamp(this.camera.y, 0, worldH - r.h);
    this.mapBox = r;
    const x = r.x - this.camera.x,
      y = r.y - this.camera.y;
    c.save();
    rounded(c, r, 17);
    c.clip();
    c.fillStyle = '#a8b995';
    c.fillRect(r.x, r.y, r.w, r.h);
    this.image('art/' + art, { x, y, w: worldW, h: worldH }, true);
    this.hits.push({
      ...r,
      action: () => {
        if (this.tap) this.walker = { x: (this.tap.x - x) / worldW, y: (this.tap.y - y) / worldH };
      },
    });
    c.beginPath();
    pins.forEach((pin, i) => {
      const px = x + (worldW * pin.at[0]) / 100,
        py = y + (worldH * pin.at[1]) / 100;
      if (!i) c.moveTo(px, py);
      else {
        const prev = pins[i - 1];
        c.quadraticCurveTo(x + (worldW * prev.at[0]) / 100, py, px, py);
      }
    });
    c.lineWidth = 9;
    c.strokeStyle = '#a57944';
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = '#ffe7a5';
    c.stroke();
    pins.forEach((pin, i) => {
      const px = x + (worldW * pin.at[0]) / 100,
        py = y + (worldH * pin.at[1]) / 100;
      const size = overview ? Math.min(100, worldH * 0.16) : pin.castle ? 64 : 46;
      const sprite =
        id === 'beginner-world'
          ? ['mill', 'treehouse', 'bridge', 'tower', 'chest', 'castle'][i]
          : overview
            ? ['mill', 'treehouse', 'bridge', 'tower', 'castle'][i]
            : pin.castle
              ? 'castle'
              : '';
      if (
        !sprite ||
        !this.image('art/island-' + sprite + '.png', { x: px - size / 2, y: py - size + 4, w: size, h: size })
      ) {
        landmark(
          c,
          px,
          py - 13,
          i,
          overview ? 'world' : pin.castle ? 'castle' : 'station',
          !!pin.done,
          !!pin.locked,
        );
      }
      if (overview && pin.locked) {
        const lx = px + size * 0.28,
          ly = py - 24;
        c.strokeStyle = '#544a37';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(lx, ly - 3, 4, Math.PI, 0);
        c.stroke();
        panel(c, { x: lx - 6, y: ly - 3, w: 12, h: 9 }, '#e5bf70', '#68512a', 3);
      }
      const width = overview ? 112 : 92;
      const sign = { x: px - width / 2, y: py - 4, w: width, h: pin.skill ? 34 : 24 };
      mapSign(c, sign, pin.name, pin.skill ?? '', !!pin.done, !!pin.locked);
      if (!pin.locked)
        this.hits.push({
          ...sign,
          y: sign.y - size + 8,
          h: sign.h + size - 8,
          focus: () => {
            this.camera = {
              x: (worldW * pin.at[0]) / 100 - r.w / 2,
              y: (worldH * pin.at[1]) / 100 - r.h / 2,
            };
          },
          action: () => {
            this.walker = { x: pin.at[0] / 100, y: pin.at[1] / 100 };
            return pin.open();
          },
        });
    });
    this.image('art/guide.png', {
      x: x + worldW * this.walker.x - 19,
      y: y + worldH * this.walker.y - 38,
      w: 38,
      h: 38,
    });
    c.restore();
    this.cursor += r.h + 4;
  }
  private tap: Point | null = null;
}
