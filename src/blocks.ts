// How blocks look in each theme. Each block is drawn once per color/size/theme
// into a small image, so it costs nothing per frame.
import type { Theme } from './themes';

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

type G = CanvasRenderingContext2D;

function poly(g: G, pts: [number, number][], color: string | CanvasGradient) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

function sparkle(g: G, sx: number, sy: number, r: number, color = 'rgba(255,255,255,0.95)') {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(sx, sy - r);
  g.quadraticCurveTo(sx, sy, sx + r, sy);
  g.quadraticCurveTo(sx, sy, sx, sy + r);
  g.quadraticCurveTo(sx, sy, sx - r, sy);
  g.quadraticCurveTo(sx, sy, sx, sy - r);
  g.fill();
}

/** Angled edges (light from top-left). `edge` gives the 4 edge colors. */
function bevel(g: G, x: number, y: number, s: number, b: number, edge: [string, string, string, string]) {
  poly(g, [[x, y], [x + s, y], [x + s - b, y + b], [x + b, y + b]], edge[0]); // top
  poly(g, [[x, y], [x + b, y + b], [x + b, y + s - b], [x, y + s]], edge[1]); // left
  poly(g, [[x + s, y], [x + s, y + s], [x + s - b, y + s - b], [x + s - b, y + b]], edge[2]); // right
  poly(g, [[x, y + s], [x + b, y + s - b], [x + s - b, y + s - b], [x + s, y + s]], edge[3]); // bottom
}

function gemEdges(c: string): [string, string, string, string] {
  return [shade(c, 0.5), shade(c, 0.22), shade(c, -0.22), shade(c, -0.45)];
}

/** Draws a block filling a px×px square. */
export function drawBlock(g: G, px: number, c: string, style: Theme['id'] = 'gem') {
  const inset = Math.max(1, px * 0.04);
  const x = inset, y = inset, s = px - inset * 2;
  const b = s * 0.2;
  const X = x + b, Y = y + b, S = s - 2 * b;

  g.save();
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.1);
  g.clip();

  if (style === 'gem') {
    bevel(g, x, y, s, b, gemEdges(c));
    const face = g.createLinearGradient(X, Y, X + S, Y + S);
    face.addColorStop(0, shade(c, 0.25));
    face.addColorStop(1, shade(c, -0.08));
    g.fillStyle = face;
    g.fillRect(X, Y, S, S);
    poly(g, [[X, Y], [X + S * 0.6, Y], [X, Y + S * 0.6]], 'rgba(255,255,255,0.4)');
  } else if (style === 'ice') {
    // Frosty crystal: pale, see-through look with white streaks
    bevel(g, x, y, s, b, [shade(c, 0.75), shade(c, 0.5), shade(c, 0.05), shade(c, -0.2)]);
    const face = g.createLinearGradient(X, Y, X + S, Y + S);
    face.addColorStop(0, shade(c, 0.65));
    face.addColorStop(1, shade(c, 0.15));
    g.fillStyle = face;
    g.fillRect(X, Y, S, S);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = Math.max(1, s * 0.04);
    g.beginPath();
    g.moveTo(X + S * 0.15, Y + S * 0.85);
    g.lineTo(X + S * 0.85, Y + S * 0.15);
    g.moveTo(X + S * 0.5, Y + S * 0.95);
    g.lineTo(X + S * 0.95, Y + S * 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
  } else if (style === 'lava') {
    // Dark rock rim with a glowing hot core and cracks
    bevel(g, x, y, s, b, [shade(c, -0.45), shade(c, -0.6), shade(c, -0.7), shade(c, -0.8)]);
    const core = g.createRadialGradient(X + S * 0.45, Y + S * 0.45, S * 0.05, X + S / 2, Y + S / 2, S * 0.75);
    core.addColorStop(0, shade(c, 0.75));
    core.addColorStop(0.45, shade(c, 0.15));
    core.addColorStop(1, shade(c, -0.35));
    g.fillStyle = core;
    g.fillRect(X, Y, S, S);
    g.strokeStyle = rgba('#ffe066', 0.85);
    g.lineWidth = Math.max(1, s * 0.035);
    g.beginPath();
    g.moveTo(x + s * 0.06, y + s * 0.62);
    g.lineTo(X + S * 0.1, Y + S * 0.55);
    g.moveTo(x + s * 0.7, y + s * 0.04);
    g.lineTo(X + S * 0.7, Y + S * 0.05);
    g.stroke();
  } else if (style === 'galaxy') {
    // Deep space gem: dark face with a coloured nebula and tiny stars
    bevel(g, x, y, s, b * 0.7, [shade(c, 0.3), shade(c, 0.05), shade(c, -0.4), shade(c, -0.6)]);
    const bb = b * 0.7;
    const fx = x + bb, fy = y + bb, fs = s - 2 * bb;
    g.fillStyle = shade(c, -0.78);
    g.fillRect(fx, fy, fs, fs);
    const neb = g.createRadialGradient(fx + fs * 0.35, fy + fs * 0.65, 0, fx + fs * 0.35, fy + fs * 0.65, fs * 0.8);
    neb.addColorStop(0, rgba(c, 0.95));
    neb.addColorStop(0.5, rgba(c, 0.35));
    neb.addColorStop(1, rgba(c, 0));
    g.fillStyle = neb;
    g.fillRect(fx, fy, fs, fs);
    g.fillStyle = '#ffffff';
    const dots = [[0.7, 0.25, 0.035], [0.25, 0.3, 0.025], [0.8, 0.7, 0.03], [0.55, 0.5, 0.02], [0.35, 0.8, 0.02]];
    for (const [dx, dy, dr] of dots) {
      g.beginPath();
      g.arc(fx + fs * dx, fy + fs * dy, Math.max(0.6, s * dr), 0, Math.PI * 2);
      g.fill();
    }
  } else {
    // Gold: gem face inside a polished gold frame
    bevel(g, x, y, s, b, ['#fff0a8', '#f2c94c', '#b8860b', '#8a6205']);
    const face = g.createLinearGradient(X, Y, X + S, Y + S);
    face.addColorStop(0, shade(c, 0.3));
    face.addColorStop(1, shade(c, -0.1));
    g.fillStyle = face;
    g.fillRect(X, Y, S, S);
    poly(g, [[X, Y], [X + S * 0.6, Y], [X, Y + S * 0.6]], 'rgba(255,255,255,0.35)');
  }
  g.restore();

  if (style === 'gem' || style === 'gold') sparkle(g, x + s * 0.27, y + s * 0.27, s * 0.13);
  else if (style === 'ice') sparkle(g, x + s * 0.3, y + s * 0.3, s * 0.15, 'rgba(255,255,255,1)');
}

/** Stone block (Adventure obstacle). `cracked` = hit once. */
export function drawStone(g: G, px: number, cracked: boolean) {
  const inset = Math.max(1, px * 0.04);
  const x = inset, y = inset, s = px - inset * 2;
  g.save();
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.14);
  g.clip();
  bevel(g, x, y, s, s * 0.16, ['#b8bcc8', '#9599a8', '#5d6170', '#474a57']);
  const face = g.createLinearGradient(x, y, x + s, y + s);
  face.addColorStop(0, '#8e93a3');
  face.addColorStop(1, '#6b7080');
  g.fillStyle = face;
  g.fillRect(x + s * 0.16, y + s * 0.16, s * 0.68, s * 0.68);
  // speckles
  g.fillStyle = 'rgba(255,255,255,0.18)';
  for (const [dx, dy] of [[0.3, 0.35], [0.62, 0.3], [0.45, 0.62], [0.7, 0.68]]) {
    g.beginPath();
    g.arc(x + s * dx, y + s * dy, s * 0.04, 0, Math.PI * 2);
    g.fill();
  }
  if (cracked) {
    g.strokeStyle = '#2a2c35';
    g.lineWidth = Math.max(1.2, s * 0.06);
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x + s * 0.2, y + s * 0.1);
    g.lineTo(x + s * 0.42, y + s * 0.42);
    g.lineTo(x + s * 0.33, y + s * 0.62);
    g.lineTo(x + s * 0.55, y + s * 0.9);
    g.moveTo(x + s * 0.42, y + s * 0.42);
    g.lineTo(x + s * 0.8, y + s * 0.35);
    g.stroke();
  }
  g.restore();
}

/** Golden star drawn on top of a block (Adventure collectible). */
export function drawStarIcon(g: G, cx: number, cy: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.45;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
  g.fillStyle = '#ffe14d';
  g.strokeStyle = '#8a5a00';
  g.lineWidth = Math.max(1, r * 0.18);
  g.lineJoin = 'round';
  g.stroke();
  g.fill();
}
