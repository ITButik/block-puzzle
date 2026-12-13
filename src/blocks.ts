// How one block looks: "Bright gem" style — a cut jewel with angled light/dark
// edges, a shiny face and a small sparkle. Drawn once per color/size into a
// small image, so it costs nothing per frame.

export const COLORS = ['#ff3b5c', '#ff8a2a', '#ffcc22', '#2fd866', '#14d1c4', '#2f8fff', '#8a4dff', '#ff4fbf'];

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

function poly(g: CanvasRenderingContext2D, pts: [number, number][], color: string) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}

/** Draws a block filling a px×px square. */
export function drawBlock(g: CanvasRenderingContext2D, px: number, c: string) {
  const inset = Math.max(1, px * 0.04);
  const x = inset, y = inset, s = px - inset * 2;
  const b = s * 0.2; // width of the angled edges

  g.save();
  g.beginPath();
  g.roundRect(x, y, s, s, s * 0.1);
  g.clip();

  // Angled edges: light from the top-left
  poly(g, [[x, y], [x + s, y], [x + s - b, y + b], [x + b, y + b]], shade(c, 0.5)); // top
  poly(g, [[x, y], [x + b, y + b], [x + b, y + s - b], [x, y + s]], shade(c, 0.22)); // left
  poly(g, [[x + s, y], [x + s, y + s], [x + s - b, y + s - b], [x + s - b, y + b]], shade(c, -0.22)); // right
  poly(g, [[x, y + s], [x + b, y + s - b], [x + s - b, y + s - b], [x + s, y + s]], shade(c, -0.45)); // bottom

  // Shiny face
  const X = x + b, Y = y + b, S = s - 2 * b;
  const face = g.createLinearGradient(X, Y, X + S, Y + S);
  face.addColorStop(0, shade(c, 0.25));
  face.addColorStop(1, shade(c, -0.08));
  g.fillStyle = face;
  g.fillRect(X, Y, S, S);
  poly(g, [[X, Y], [X + S * 0.6, Y], [X, Y + S * 0.6]], 'rgba(255,255,255,0.4)');
  g.restore();

  // Four-point sparkle
  const sx = x + s * 0.27, sy = y + s * 0.27, r = s * 0.13;
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  g.moveTo(sx, sy - r);
  g.quadraticCurveTo(sx, sy, sx + r, sy);
  g.quadraticCurveTo(sx, sy, sx, sy + r);
  g.quadraticCurveTo(sx, sy, sx - r, sy);
  g.quadraticCurveTo(sx, sy, sx, sy - r);
  g.fill();
}
