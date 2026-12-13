// How one block looks: bright "candy" style with raised edges and a glossy shine.
// Drawn once per color/size into a small image, so it costs nothing per frame.

export const COLORS = ['#ff4d6d', '#ff8a3d', '#ffcf33', '#3ddc6e', '#1fd1c1', '#3a9bff', '#8f5cff', '#ff5fbf'];

export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Draws a block filling a px×px square. */
export function drawBlock(g: CanvasRenderingContext2D, px: number, base: string) {
  const inset = Math.max(1, px * 0.035);
  const x = inset, y = inset, d = px - inset * 2;
  const rad = d * 0.2;
  const depth = d * 0.08; // thickness of the darker bottom edge

  // 1. Dark bottom edge (gives a raised, 3D look)
  g.fillStyle = shade(base, -0.45);
  g.beginPath();
  g.roundRect(x, y, d, d, rad);
  g.fill();

  // 2. Main body: bright at the top, richer at the bottom
  const body = g.createLinearGradient(0, y, 0, y + d - depth);
  body.addColorStop(0, shade(base, 0.22));
  body.addColorStop(0.55, base);
  body.addColorStop(1, shade(base, -0.15));
  g.fillStyle = body;
  g.beginPath();
  g.roundRect(x, y, d, d - depth, rad);
  g.fill();

  // 3. Raised inner face
  const f = d * 0.15;
  const face = g.createLinearGradient(0, y + f, 0, y + d - depth - f);
  face.addColorStop(0, shade(base, 0.04));
  face.addColorStop(1, shade(base, 0.14));
  g.fillStyle = face;
  g.beginPath();
  g.roundRect(x + f, y + f, d - f * 2, d - depth - f * 2, rad * 0.6);
  g.fill();

  // 4. Glossy shine across the top half
  const gloss = g.createLinearGradient(0, y, 0, y + d * 0.5);
  gloss.addColorStop(0, 'rgba(255,255,255,0.55)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gloss;
  g.beginPath();
  g.roundRect(x + d * 0.08, y + d * 0.05, d * 0.84, d * 0.42, [rad * 0.8, rad * 0.8, rad * 0.3, rad * 0.3]);
  g.fill();

  // 5. Thin bright rim on the top edge
  g.strokeStyle = 'rgba(255,255,255,0.45)';
  g.lineWidth = Math.max(1, px * 0.025);
  g.beginPath();
  g.roundRect(x + g.lineWidth / 2, y + g.lineWidth / 2, d - g.lineWidth, d - depth - g.lineWidth, rad);
  g.stroke();

  // 6. Little sparkle in the top-left corner
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath();
  g.ellipse(x + d * 0.24, y + d * 0.22, d * 0.07, d * 0.05, -0.6, 0, Math.PI * 2);
  g.fill();
}
