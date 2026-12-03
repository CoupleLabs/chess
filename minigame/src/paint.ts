export type Rect = { x: number; y: number; w: number; h: number };
type Brush = string | CanvasGradient;
export function rounded(c: CanvasRenderingContext2D, r: Rect, radius: number) {
  const { x, y, w, h } = r,
    d = Math.min(radius, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + d, y);
  c.lineTo(x + w - d, y);
  c.quadraticCurveTo(x + w, y, x + w, y + d);
  c.lineTo(x + w, y + h - d);
  c.quadraticCurveTo(x + w, y + h, x + w - d, y + h);
  c.lineTo(x + d, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - d);
  c.lineTo(x, y + d);
  c.quadraticCurveTo(x, y, x + d, y);
  c.closePath();
}
export function panel(c: CanvasRenderingContext2D, r: Rect, fill: Brush, edge: string, radius = 12) {
  rounded(c, r, radius);
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = 1;
  c.stroke();
}
export function gradient(c: CanvasRenderingContext2D, r: Rect, from: string, to: string) {
  const g = c.createLinearGradient(r.x, r.y, r.x + r.w * 0.18, r.y + r.h);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}

export function caption(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  bold = false,
  align: CanvasTextAlign = 'left',
  max?: number,
) {
  c.font = (bold ? 'bold ' : '') + size + 'px sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (max === undefined) c.fillText(text, x, y);
  else c.fillText(text, x, y, max);
}
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (i / 5 - 0.5),
      d = i % 2 ? r * 0.48 : r;
    if (i === 0) c.moveTo(x + d * Math.cos(a), y + d * Math.sin(a));
    else c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
