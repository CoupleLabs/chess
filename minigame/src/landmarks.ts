import { caption, panel, star, type Rect } from './paint';
const colors = ['#48a97c', '#3c9464', '#589cac', '#8b82bd', '#dc9a4a'];
// Each island has its own silhouette, also visible while its landscape image loads.
export function landmark(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  i: number,
  kind: 'world' | 'station' | 'castle',
  done: boolean,
  locked: boolean,
) {
  const tone = colors[i % colors.length];
  const disk = (cx: number, cy: number, r: number, color: string) => {
    c.beginPath();
    c.arc(cx, cy, r, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  };
  const poly = (pts: number[][], color: string) => {
    c.beginPath();
    pts.forEach(([a, b], j) => {
      if (j) c.lineTo(x + a, y + b);
      else c.moveTo(x + a, y + b);
    });
    c.closePath();
    c.fillStyle = color;
    c.fill();
  };
  poly(
    [
      [-27, 1],
      [-18, -6],
      [17, -7],
      [28, -1],
      [21, 8],
      [-15, 10],
    ],
    '#795c3a',
  );
  poly(
    [
      [-27, -2],
      [-16, -10],
      [16, -10],
      [28, -4],
      [16, 4],
      [-16, 6],
    ],
    tone,
  );
  if (kind === 'castle' || (kind === 'world' && i === 4)) {
    c.fillStyle = '#f1c279';
    c.fillRect(x - 13, y - 20, 26, 21);
    c.fillStyle = '#c4794e';
    c.fillRect(x - 16, y - 23, 7, 22);
    c.fillRect(x + 9, y - 23, 7, 22);
    poly(
      [
        [-19, -23],
        [-12, -34],
        [-6, -23],
      ],
      '#ab5049',
    );
    poly(
      [
        [6, -23],
        [12, -34],
        [19, -23],
      ],
      '#ab5049',
    );
    c.fillStyle = '#684933';
    c.fillRect(x - 3, y - 12, 7, 13);
  } else if (kind === 'world' && i === 1) {
    for (const n of [-11, 7, 16]) {
      c.fillStyle = '#785435';
      c.fillRect(x + n - 2, y - 17, 4, 17);
      disk(x + n, y - 18, 10, n === 7 ? '#468c5a' : '#62aa66');
    }
  } else if (kind === 'world' && i === 2) {
    poly(
      [
        [-24, -1],
        [-22, -12],
        [-10, -20],
        [9, -20],
        [22, -12],
        [24, -1],
        [16, -1],
        [12, -8],
        [5, -12],
        [-5, -12],
        [-12, -8],
        [-16, -1],
      ],
      '#f4cf91',
    );
    c.fillStyle = '#70baca';
    c.fillRect(x - 14, y - 1, 28, 3);
  } else if (kind === 'world' && i === 3) {
    poly(
      [
        [-15, 0],
        [-11, -28],
        [11, -28],
        [15, 0],
      ],
      '#c39fc2',
    );
    poly(
      [
        [-15, -27],
        [0, -40],
        [15, -27],
      ],
      '#5d5d95',
    );
    disk(x, y - 16, 4, '#ffe09a');
  } else if (kind === 'world') {
    poly(
      [
        [-12, 1],
        [-8, -24],
        [6, -24],
        [11, 1],
      ],
      '#ffe2a7',
    );
    poly(
      [
        [-12, -22],
        [-1, -33],
        [10, -22],
      ],
      '#c66347',
    );
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + 0.35;
      const pt = (l: number, w: number) => [
        Math.cos(a) * l - Math.sin(a) * w - 1,
        Math.sin(a) * l + Math.cos(a) * w - 20,
      ];
      poly([pt(1, 0), pt(16, 0), pt(17, 5), pt(7, 4)], '#674f34');
    }
    disk(x - 1, y - 20, 3, '#ffc66a');
  } else {
    c.fillStyle = '#694e34';
    c.fillRect(x - 7, y - 29, 3, 30);
    poly(
      [
        [-5, -28],
        [16, -26],
        [10, -19],
        [16, -15],
        [-5, -16],
      ],
      done ? '#54b497' : '#ed8354',
    );
    if (done) star(c, x + 3, y - 22, 4, '#ffefac');
  }
  if (locked) {
    disk(x + 19, y - 14, 8, '#5b6461');
    caption(c, '•', x + 19, y - 14, 13, '#f2e6c9', true, 'center');
  }
}
export function mapSign(
  c: CanvasRenderingContext2D,
  r: Rect,
  name: string,
  skill: string,
  done: boolean,
  locked: boolean,
) {
  panel(c, { ...r, y: r.y + 2 }, '#886236', '#886236', 8);
  panel(c, r, locked ? '#e5dfbf' : done ? '#bfe6bc' : '#ffe59b', locked ? '#a59576' : '#957441', 8);
  caption(c, name, r.x + r.w / 2, r.y + (skill ? 10 : r.h / 2), 13, '#3c4330', true, 'center', r.w - 8);
  if (skill) caption(c, skill, r.x + r.w / 2, r.y + 25, 11, '#526442', true, 'center', r.w - 6);
}
