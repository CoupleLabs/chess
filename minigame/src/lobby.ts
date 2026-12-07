import { gradient, panel, rounded, type Rect } from './paint';
export type LobbyTarget =
  'resume' | 'beginner' | 'academy' | 'mate' | 'mateInTwo' | 'mateInThree' | 'openings' | 'ai' | 'duel' | 'account' | 'camp';
export interface LobbyState {
  account: string;
  region: string;
  regionArt: string;
  regionNumber: number;
  regions: number;
  completed: number;
  stations: number;
  resume: string;
}
type Illustration = (name: string, rect: Rect, cover?: boolean, anchor?: number) => boolean;
const cream = '#fff1d1',
  gold = '#bf8344';

function label(
  c: CanvasRenderingContext2D,
  str: string,
  x: number,
  y: number,
  size: number,
  color: string,
  align: CanvasTextAlign = 'left',
  bold = false,
  max?: number,
) {
  c.textBaseline = 'middle';
  c.textAlign = align;
  c.fillStyle = color;
  c.font = (bold ? 'bold ' : '') + size + 'px sans-serif';
  if (max === undefined) c.fillText(str, x, y);
  else c.fillText(str, x, y, max);
}
function diamond(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r, y);
  c.closePath();
  c.fill();
}
function heading(c: CanvasRenderingContext2D, r: Rect, title: string) {
  const y = r.y + r.h / 2;
  diamond(c, r.x + 5, y, 4, gold);
  label(c, title, r.x + 16, y, 18, '#2d5048', 'left', true);
  const x = r.x + 24 + c.measureText(title).width;
  c.fillStyle = '#526653';
  if (r.x + r.w > x) c.fillRect(x, y, r.x + r.w - x, 1);
}
function starBadge(c: CanvasRenderingContext2D, r: Rect) {
  const x = r.x + r.w / 2,
    y = r.y + r.h / 2;
  c.beginPath();
  c.moveTo(x - 14, y - 8);
  c.lineTo(x - 7, y - 3);
  c.lineTo(x, y - 13);
  c.lineTo(x + 7, y - 3);
  c.lineTo(x + 14, y - 8);
  c.lineTo(x + 10, y + 8);
  c.lineTo(x - 10, y + 8);
  c.closePath();
  c.fillStyle = '#82592f';
  c.fill();
}
function arrow(c: CanvasRenderingContext2D, x: number, y: number, color: string) {
  c.beginPath();
  c.moveTo(x - 3, y - 5);
  c.lineTo(x + 2, y);
  c.lineTo(x - 3, y + 5);
  c.strokeStyle = color;
  c.lineWidth = 2;
  c.stroke();
}

// All coordinates are logical pixels shared by painting, touch input and keyboard focus.
export function drawLobby(
  c: CanvasRenderingContext2D,
  b: Rect,
  state: LobbyState,
  image: Illustration,
  hit: (r: Rect, key: LobbyTarget) => void,
): number {
  const wide = b.w >= 690 || (b.w >= 560 && b.h < 460);
  const gap = b.h < 540 ? 8 : 12,
    header = b.h < 430 ? 44 : 56;
  const footer = wide ? 44 : 46;
  const badge = { x: b.x + 1, y: b.y + 3, w: header - 6, h: header - 6 };
  panel(c, badge, '#ffd583', '#98613a', 14);
  if (!image('guide.png', badge)) starBadge(c, badge);
  const passW = Math.min(145, b.w * 0.33),
    pass = { x: b.x + b.w - passW, y: b.y + (header - 38) / 2, w: passW, h: 38 };
  panel(c, { ...pass, y: pass.y + 3 }, '#6d6850', '#6d6850', 18);
  panel(c, pass, '#ffe0a2', '#b78648', 18);
  const seal = { x: pass.x + 5, y: pass.y + 5, w: 28, h: 28 };
  panel(c, seal, '#fff6d3', '#cfa664', 12);
  image('white-king.png', seal);
  label(
    c,
    state.account,
    pass.x + 36 + (pass.w - 44) / 2,
    pass.y + 19,
    13,
    '#59432e',
    'center',
    true,
    pass.w - 44,
  );
  hit(pass, 'account');

  label(
    c,
    '棋境冒险',
    b.x + header + 5,
    b.y + header / 2,
    Math.min(30, b.w * 0.072),
    '#304b42',
    'left',
    true,
  );
  const top = b.y + header + gap;
  const avail = b.h - header - gap - footer - 10;
  const heroW = wide ? Math.floor((b.w - gap) * 0.49) : b.w;
  const trainingX = wide ? b.x + heroW + gap : b.x;
  const trainingW = wide ? b.w - heroW - gap : b.w;
  const headingH = b.h < 560 ? 30 : 38;
  const tileH = wide ? Math.max(86, Math.min(175, avail * 0.43)) : Math.max(84, Math.min(178, avail * 0.245));
  const duelH = wide ? Math.max(49, Math.min(94, avail * 0.23)) : Math.max(48, Math.min(86, avail * 0.125));
  const heroH = wide
    ? Math.max(177, Math.min(440, avail))
    : Math.max(160, avail - tileH - duelH - 2 * headingH - 2 * gap);
  const hero = { x: b.x + 1, y: top, w: heroW - 2, h: heroH };
  panel(c, hero, '#425c42', '#c2a56d', 16);
  c.save();
  rounded(c, hero, 16);
  c.clip();
  image(state.regionArt, hero, true, 0.64);
  const guideSize = Math.min(hero.h * 0.67, hero.w * 0.5);
  image('guide.png', { x: hero.x + hero.w * 0.52, y: hero.y + hero.h * 0.15, w: guideSize, h: guideSize });
  const shade = c.createLinearGradient(0, hero.y, 0, hero.y + hero.h);
  shade.addColorStop(0, 'rgba(13,37,32,0.10)');
  shade.addColorStop(0.33, 'rgba(11,31,27,0)');
  shade.addColorStop(0.7, 'rgba(12,36,29,0.84)');
  shade.addColorStop(1, '#122e26');
  c.fillStyle = shade;
  c.fillRect(hero.x, hero.y, hero.w, hero.h);
  const map = { x: hero.x + 12, y: hero.y + 12, w: 91, h: 32 };
  panel(c, map, 'rgba(24,52,39,.92)', '#d8bf8a', 16);
  diamond(c, map.x + 15, map.y + 16, 4, gold);
  label(c, '成长地图', map.x + 52, map.y + 16, 14, cream, 'center', true);
  hit(map, 'academy');
  const chapter = { x: hero.x + hero.w - 86, y: map.y + 2, w: 74, h: 28 };
  panel(c, chapter, 'rgba(24,52,39,.82)', '#b5b392', 14);
  label(
    c,
    '地区 ' + state.regionNumber + ' / ' + state.regions,
    chapter.x + chapter.w / 2,
    chapter.y + 14,
    12,
    cream,
    'center',
    true,
  );
  const cta = { x: hero.x + 13, y: hero.y + hero.h - 51, w: hero.w - 26, h: 39 };
  const nameY = cta.y - 23;
  label(c, state.region, hero.x + 17, nameY, hero.h < 210 ? 23 : 30, cream, 'left', true);
  label(
    c,
    '练习 ' + state.completed + ' / ' + state.stations,
    hero.x + hero.w - 17,
    nameY,
    13,
    cream,
    'right',
  );
  const track = { x: hero.x + 17, y: cta.y - 8, w: hero.w - 34, h: 3 };
  c.fillStyle = '#69816b';
  c.fillRect(track.x, track.y, track.w, track.h);
  c.fillStyle = gold;
  c.fillRect(track.x, track.y, (track.w * state.completed) / Math.max(1, state.stations), track.h);
  panel(c, cta, gradient(c, cta, '#ffdc84', '#e5ab4f'), '#fbe1a5', 9);
  label(c, state.resume, cta.x + cta.w / 2, cta.y + cta.h / 2, 17, '#382c19', 'center', true);
  arrow(c, cta.x + cta.w - 16, cta.y + cta.h / 2, '#5b411d');
  hit(cta, 'resume');
  c.restore();
  rounded(c, hero, 16);
  c.strokeStyle = '#c8ad74';
  c.lineWidth = 1.5;
  c.stroke();

  let y = wide ? top : hero.y + hero.h + gap;
  const bw = (trainingW - gap) / 2;
  const bh = footer + headingH - 8;
  const entryIcon = Math.min(28, bh * 0.45);
  const beginner = { x: trainingX + 1, y: y + 2, w: bw - 2, h: bh };
  panel(c, { ...beginner, y: beginner.y + 3 }, '#8b6224', '#8b6224', 13);
  panel(c, beginner, gradient(c, beginner, '#ffe291', '#e0a343'), '#8b6224', 13);
  image('white-pawn.png', { x: beginner.x + 8, y: beginner.y + (beginner.h - entryIcon) / 2, w: entryIcon, h: entryIcon });
  label(c, '新手入门', beginner.x + entryIcon + 14, beginner.y + beginner.h * 0.34, 16, '#432e10', 'left', true, beginner.w - entryIcon - 30);
  label(
    c,
    '棋盘与走法',
    beginner.x + entryIcon + 14,
    beginner.y + beginner.h * 0.72,
    11,
    '#5e4318',
    'left',
    true,
    beginner.w - entryIcon - 30,
  );
  arrow(c, beginner.x + beginner.w - 11, beginner.y + beginner.h * 0.5, '#764e15');
  hit(beginner, 'beginner');

  const camp = { x: trainingX + bw + gap + 1, y: y + 2, w: bw - 2, h: bh };
  panel(c, { ...camp, y: camp.y + 3 }, '#3a6e64', '#3a6e64', 13);
  panel(c, camp, gradient(c, camp, '#67d7b5', '#349c89'), '#2b7268', 13);
  image('white-knight.png', { x: camp.x + 8, y: camp.y + (camp.h - entryIcon) / 2, w: entryIcon, h: entryIcon });
  label(c, '分级训练', camp.x + entryIcon + 14, camp.y + camp.h * 0.34, 16, '#173b34', 'left', true, camp.w - entryIcon - 30);
  label(
    c,
    '十二级至一级',
    camp.x + entryIcon + 14,
    camp.y + camp.h * 0.72,
    11,
    '#173e35',
    'left',
    true,
    camp.w - entryIcon - 30,
  );
  arrow(c, camp.x + camp.w - 11, camp.y + camp.h * 0.5, '#fdf5cb');
  hit(camp, 'camp');
  y += footer + headingH;
  const tiles = [
    {
      key: 'mate',
      name: '一步杀',
      art: 'quest-windmill.jpg',
      piece: 'white-rook',
      base: '#476130',
      rim: '#9eaf70',
    },
    {
      key: 'mateInTwo',
      name: '二步杀',
      art: 'quest-canyon.jpg',
      piece: 'white-knight',
      base: '#754325',
      rim: '#c48b57',
    },
    {
      key: 'mateInThree',
      name: '三步杀',
      art: 'quest-castle.jpg',
      piece: 'white-queen',
      base: '#673e53',
      rim: '#b28e9e',
    },
    {
      key: 'openings',
      name: '开局训练',
      art: 'quest-observatory.jpg',
      piece: 'white-bishop',
      base: '#474167',
      rim: '#9c94c8',
    },
  ] as const;
  const tw = (trainingW - (tiles.length - 1) * gap) / tiles.length;
  tiles.forEach((t, i) => {
    const r = { x: trainingX + i * (tw + gap) + 1, y: y + 1, w: tw - 2, h: tileH - 2 };
    panel(c, r, t.base, t.rim, 11);
    c.save();
    rounded(c, r, 11);
    c.clip();
    image(t.art, r, true, 0.63);
    const veil = c.createLinearGradient(0, r.y, 0, r.y + r.h);
    veil.addColorStop(0, 'rgba(20,28,32,.03)');
    veil.addColorStop(0.5, 'rgba(18,28,25,.12)');
    veil.addColorStop(0.88, t.base);
    c.fillStyle = veil;
    c.fillRect(r.x, r.y, r.w, r.h);
    const size = Math.min(r.w * 0.58, r.h * 0.53, 62);
    const cx = r.x + r.w / 2,
      cy = r.y + (r.h - 24) / 2;
    c.beginPath();
    c.arc(cx, cy, size * 0.57, 0, Math.PI * 2);
    c.fillStyle = 'rgba(37,39,29,.42)';
    c.fill();
    c.strokeStyle = '#e6cf94';
    c.lineWidth = 1;
    c.stroke();
    image(t.piece + '.png', { x: r.x + (r.w - size) / 2, y: r.y + (r.h - size - 24) / 2, w: size, h: size });
    label(c, t.name, r.x + r.w / 2, r.y + r.h - 17, Math.min(18, r.w * 0.176), cream, 'center', true);
    c.restore();
    rounded(c, r, 11);
    c.strokeStyle = t.rim;
    c.lineWidth = 1;
    c.stroke();
    hit(r, t.key);
  });
  y += tileH + gap;
  heading(c, { x: trainingX, y, w: trainingW, h: headingH }, '对弈大厅');
  y += headingH;
  const dw = (trainingW - gap) / 2;
  for (const [i, key, name, piece, colors] of [
    [0, 'ai', '人机对局', 'white-knight', ['#3e6470', '#284453', '#8caeac']],
    [1, 'duel', '同屏双人', 'white-king', ['#804c51', '#51343e', '#be9290']],
  ] as const) {
    const r = { x: trainingX + i * (dw + gap) + 1, y: y + 1, w: dw - 2, h: duelH - 2 };
    panel(c, r, gradient(c, r, colors[0], colors[1]), colors[2], 10);
    const size = Math.min(duelH * 0.63, dw * 0.25, 46);
    image(piece + '.png', { x: r.x + 7, y: r.y + (r.h - size) / 2, w: size, h: size });
    label(
      c,
      name,
      r.x + size + 12,
      r.y + r.h / 2,
      Math.min(18, dw * 0.109),
      cream,
      'left',
      true,
      r.w - size - 28,
    );
    arrow(c, r.x + r.w - 11, r.y + r.h / 2, colors[2]);
    hit(r, key);
  }
  return Math.max(hero.y + hero.h, y + duelH) + 4;
}
