import { caption, gradient, panel, type Rect } from './paint';

export type Hall = 'home' | 'training' | 'arena';
export type LobbyTarget =
  | Hall
  | 'resume'
  | 'beginner'
  | 'academy'
  | 'mate'
  | 'mateInTwo'
  | 'mateInThree'
  | 'openings'
  | 'ai'
  | 'duel'
  | 'preferences'
  | 'account'
  | 'camp'
  | 'bag'
  | 'region';
export interface LobbyState {
  hall: Hall;
  account: string;
  region: string;
  grade: string;
  regionNumber: number;
  nextOpen: boolean;
  regions: number;
  resume: string;
}
type Illustration = (name: string, rect: Rect, tile?: number) => void;
const ink = '#062557';
const cloud = '#fff';
const tileIcon = (r: Rect, size: number) => ({
  x: r.x + (r.w - size) / 2,
  y: r.y + (r.h - size) / 2,
  w: size,
  h: size,
});
function surface(c: CanvasRenderingContext2D, r: Rect, active = false, radius = 23) {
  panel(c, { ...r, y: r.y + 2 }, active ? '#dfa71d' : 'rgba(27,77,142,.18)', 'transparent', radius);
  panel(
    c,
    r,
    gradient(c, r, active ? '#fff16a' : cloud, active ? '#ffc514' : '#e9f3ff'),
    active ? '#ffdf23' : cloud,
    radius,
  );
}

export function drawLobby(
  c: CanvasRenderingContext2D,
  b: Rect,
  state: LobbyState,
  image: Illustration,
  hit: (r: Rect, key: LobbyTarget) => void,
  pan: { x: number; y: number },
  walker: { x: number; y: number },
) {
  const wide = b.w >= 560 && b.h < 480;
  const deckH = b.h < 400 ? 56 : 82;
  const dockW = Math.min(wide ? b.w * 0.45 : b.w, 480);
  const dock = {
    x: wide ? b.x + b.w - dockW : b.x + (b.w - dockW) / 2,
    y: b.y + b.h - deckH - 3,
    w: dockW,
    h: deckH,
  };
  const boardTop = b.y + 60;
  const account = { x: b.x + 1, y: b.y, w: Math.min(b.w - 111, 205), h: 48 };
  const tool = { ...account, w: 46, h: 46 };
  if (state.hall === 'home') {
    surface(c, account, false, 18);
    surface(c, { ...tool, x: account.x + 4, y: account.y + 4, w: 40, h: 40 }, true, 13);
    image('white-knight.png', tileIcon({ ...tool, x: tool.x + 1, y: tool.y + 1 }, 33));
    caption(c, '棋境冒险', account.x + 54, b.y + 15, 20, ink, true);
    c.font = '13px sans-serif';
    const chars = Array.from(state.account);
    while (chars.length > 1 && c.measureText(chars.join('') + '…').width > account.w - 61) chars.pop();
    const acct = chars.join('') + (chars.join('') === state.account ? '' : '…');
    caption(c, acct, account.x + 54, b.y + 36, 13, '#375984', true);
    hit(account, 'account');
  } else {
    surface(c, tool);
    image('sky-nav.png', tileIcon(tool, 32), 1);
    hit(tool, 'home');
    caption(
      c,
      state.hall === 'training' ? '训练大厅' : '对弈大厅',
      b.x + b.w / 2 - 23,
      b.y + 23,
      19,
      ink,
      true,
      'center',
    );
  }
  const settings = { x: b.x + b.w - 48, y: b.y, w: 46, h: 46 };
  const bag = { ...settings, x: settings.x - 54 };
  surface(c, bag);
  image('sky-icons.png', tileIcon(bag, 38), 3);
  hit(bag, 'bag');
  surface(c, settings);
  image('sky-nav.png', tileIcon(settings, 36), 0);
  hit(settings, 'preferences');

  if (state.hall === 'home') {
    const w = Math.min(wide ? b.w * 0.52 : b.w, 450);
    const call = { x: wide ? b.x : b.x + (b.w - w) / 2, y: wide ? dock.y : dock.y - 74, w, h: 56 };
    const mid = boardTop + (call.y - boardTop) * 0.54;
    const radius = wide ? 20 : 24;
    const position = (x: number, y: number) => ({
      x: b.x + b.w * x - pan.x,
      y: mid + y * Math.max(46, (call.y - boardTop) * 0.19) - pan.y,
    });
    const size = wide ? 85 : Math.min(150, b.h * 0.21);
    const horse = position(walker.x, walker.y);
    image('guide.png', {
      x: horse.x - size * 0.5,
      y: Math.min(call.y - size - 6, horse.y - size * 0.75),
      w: size,
      h: size,
    });
    const pin = position(0.46, 0);
    const marker = { x: pin.x - radius, y: pin.y - radius, w: 2 * radius, h: 2 * radius };
    surface(c, marker, true, radius);
    caption(c, String(state.regionNumber), pin.x, pin.y, 22, ink, true, 'center');
    hit(marker, 'region');
    if (state.regionNumber < state.regions) {
      const next = position(0.64, -1);
      const path = { x: next.x - 20, y: next.y - 20, w: 40, h: 40 };
      surface(c, path);
      if (state.nextOpen) caption(c, String(state.regionNumber + 1), next.x, next.y, 18, ink, true, 'center');
      else image('sky-nav.png', tileIcon(path, 31), 2);
      hit(path, 'academy');
    }
    surface(c, call, false, 28);
    const action = { x: call.x + call.w * 0.5, y: call.y + 5, w: call.w * 0.5 - 6, h: 44 };
    surface(c, action, true);
    caption(c, state.region, call.x + call.w * 0.25, call.y + 19, 17, ink, true, 'center');
    caption(c, state.grade, call.x + call.w * 0.25, call.y + 40, 13, '#43618a', true, 'center');
    caption(c, state.resume, action.x + action.w / 2, action.y + 22, 16, ink, true, 'center');
    hit(call, 'region');
    hit(action, 'resume');
  } else {
    const training = state.hall === 'training';
    const cards: [LobbyTarget, string, number][] = training
      ? [
          ['beginner', '新手入门', 9],
          ['camp', '分级训练', 8],
          ['mate', '一步杀', 1],
          ['mateInTwo', '二步杀', 10],
          ['mateInThree', '三步杀', 5],
          ['openings', '开局训练', 4],
        ]
      : [
          ['ai', '人机对局', 12],
          ['duel', '同屏双人', 2],
        ];
    const cols = training && wide ? 3 : 2;
    const rows = Math.ceil(cards.length / cols);
    const areaW = Math.min(640, b.w);
    const h = Math.min(180, (dock.y - boardTop - 12) / rows - 9);
    const start = boardTop + (dock.y - boardTop - rows * (h + 9)) / 2;
    const cell = areaW / cols;
    cards.forEach(([key, title, index], i) => {
      const r = {
        x: b.x + (b.w - areaW) / 2 + (i % cols) * cell + 5,
        y: start + Math.floor(i / cols) * (h + 9),
        w: cell - 10,
        h,
      };
      surface(c, r);
      const size = Math.min(91, h - 36, r.w * 0.73);
      image('sky-icons.png', tileIcon({ ...r, h: h - 23 }, size), index);
      caption(c, title, r.x + r.w / 2, r.y + h - 19, 17, ink, true, 'center');
      hit(r, key);
    });
  }
  surface(c, dock, false, 26);
  const entries: [LobbyTarget, string, number][] = [
    ['home', '地图', 0],
    ['training', '训练', 1],
    ['arena', '对弈', 2],
  ];
  entries.forEach(([key, name, i], j) => {
    const r = { x: dock.x + (dock.w * j) / 3 + 6, y: dock.y + 4, w: dock.w / 3 - 12, h: deckH - 8 };
    if (key === state.hall) panel(c, r, '#dcecff', 'transparent', 18);
    image('sky-icons.png', tileIcon({ ...r, h: r.h - 17 }, Math.min(46, r.h - 17)), i);
    caption(c, name, r.x + r.w / 2, r.y + r.h - 10, 15, ink, true, 'center');
    hit(r, key === state.hall && key === 'home' ? 'academy' : key);
  });
  return b.y + b.h;
}
