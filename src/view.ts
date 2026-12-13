// Draws the grid and tray on a <canvas>, handles drag & drop, and runs the animations.
import { SIZE, fullLines, fitsAnywhere } from './board';
import type { Game, PlaceResult, TrayPiece } from './game';

export const COLORS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#9775fa', '#f783ac'];
const EMPTY_CELL = '#2c3463';
const GRID_BG = '#222a55';
const HIGHLIGHT = 'rgba(255,255,255,0.35)';

interface Drag {
  slot: number;
  piece: TrayPiece;
  x: number; // finger position (css px)
  y: number;
  pointerId: number;
  target: { row: number; col: number } | null;
  start: number;
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  start: number;
  size: number; // multiple of cell size
  color: string;
  delay: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  start: number;
  life: number;
}

interface Returning {
  slot: number;
  piece: TrayPiece;
  fromX: number; // top-left at full cell size
  fromY: number;
  start: number;
}

const CLEAR_MS = 320;
const FLOAT_MS = 1000;
const PLACE_MS = 160;
const RETURN_MS = 160;
const TRAY_IN_MS = 260;
const LIFT_MS = 90;
const MAX_PARTICLES = 160;

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);
const easeOutBack = (t: number) => {
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Praise words for big moves. */
function praise(lines: number, combo: number): string | null {
  const power = lines + Math.max(0, combo - 1);
  if (power >= 6) return 'Unbelievable!';
  if (power >= 4) return 'Amazing!';
  if (power >= 3) return 'Excellent!';
  if (power >= 2) return 'Great!';
  return null;
}

export class GameView {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;
  private cell = 0;
  private gridX = 0;
  private gridY = 0;
  private trayY = 0;
  private trayH = 0;
  private trayCell = 0;
  private sprites = new Map<string, HTMLCanvasElement>();
  private drag: Drag | null = null;
  private clearing: { r: number; c: number; v: number; start: number; delay: number }[] = [];
  private placed = new Map<number, number>(); // cell index -> start time
  private floats: FloatText[] = [];
  private particles: Particle[] = [];
  private returning: Returning | null = null;
  private trayIn = 0; // start time of the "new pieces" animation
  private shakeStart = -1;
  private dirty = true;
  game: Game | null = null;
  enabled = false;
  onPlaced: (r: PlaceResult) => void = () => {};
  onPickup: () => void = () => {};
  onDrop: () => void = () => {};

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener('pointerdown', (e) => this.onDown(e));
    canvas.addEventListener('pointermove', (e) => this.onMove(e));
    canvas.addEventListener('pointerup', (e) => this.onUp(e));
    canvas.addEventListener('pointercancel', (e) => this.onCancel(e));
    this.resize();
    const loop = (t: number) => {
      this.frame(t);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setGame(g: Game) {
    this.game = g;
    this.drag = null;
    this.returning = null;
    this.clearing = [];
    this.placed.clear();
    this.floats = [];
    this.particles = [];
    this.trayIn = performance.now();
    this.dirty = true;
  }

  cancelDrag() {
    if (this.drag) this.startReturn(this.drag);
    this.drag = null;
    this.dirty = true;
  }

  invalidate() {
    this.dirty = true;
  }

  private resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2); // cap for speed on low-end phones
    this.w = rect.width;
    this.h = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    const pad = 12;
    // Grid (8 cells) + tray (~3.4 cells) must fit vertically.
    this.cell = Math.floor(Math.min((this.w - pad * 2) / SIZE, (this.h - pad * 3) / (SIZE + 3.4), 64));
    const gridSize = this.cell * SIZE;
    this.gridX = Math.round((this.w - gridSize) / 2);
    const trayNeed = this.cell * 3.4;
    const spare = this.h - gridSize - trayNeed - pad * 3;
    this.gridY = Math.round(pad + Math.max(0, spare) * 0.35);
    this.trayY = this.gridY + gridSize + pad;
    this.trayH = this.h - this.trayY - pad;
    this.trayCell = Math.floor(Math.min(this.cell * 0.55, this.trayH / 5.6, this.w / 3 / 5.6));
    this.sprites.clear();
    this.dirty = true;
  }

  /** Pre-rendered block image for a color + size (fast to draw). */
  private sprite(color: number, size: number): HTMLCanvasElement {
    size = Math.round(size);
    const key = `${color}:${size}`;
    let s = this.sprites.get(key);
    if (s) return s;
    s = document.createElement('canvas');
    const px = Math.max(1, Math.round(size * this.dpr));
    s.width = s.height = px;
    const g = s.getContext('2d')!;
    const base = COLORS[color];
    const inset = Math.max(1, px * 0.04);
    const rad = px * 0.16;
    const x = inset, y = inset, d = px - inset * 2;
    g.fillStyle = shade(base, -0.3);
    g.beginPath();
    g.roundRect(x, y, d, d, rad);
    g.fill();
    g.fillStyle = base;
    g.beginPath();
    g.roundRect(x, y, d, d - px * 0.09, rad);
    g.fill();
    g.fillStyle = shade(base, 0.35);
    g.beginPath();
    g.roundRect(x + d * 0.14, y + d * 0.1, d * 0.72, d * 0.14, d * 0.07);
    g.fill();
    this.sprites.set(key, s);
    return s;
  }

  // ---------- Input ----------
  private slotAt(x: number, y: number): number {
    if (y < this.trayY - this.cell * 0.3) return -1;
    return Math.max(0, Math.min(2, Math.floor(x / (this.w / 3))));
  }

  /** Top-left of a tray piece (tray size). */
  private trayOrigin(slot: number, p: TrayPiece) {
    const slotW = this.w / 3;
    const tc = this.trayCell;
    return {
      x: slotW * slot + (slotW - p.shape.cols * tc) / 2,
      y: this.trayY + (this.trayH - p.shape.rows * tc) / 2,
    };
  }

  private onDown(e: PointerEvent) {
    if (!this.enabled || !this.game || this.drag) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const slot = this.slotAt(x, y);
    if (slot < 0) return;
    const piece = this.game.tray[slot];
    if (!piece) return;
    if (this.returning?.slot === slot) this.returning = null;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { slot, piece, x, y, pointerId: e.pointerId, target: null, start: performance.now() };
    this.updateTarget();
    this.dirty = true;
    this.onPickup();
  }

  private onMove(e: PointerEvent) {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const r = this.canvas.getBoundingClientRect();
    this.drag.x = e.clientX - r.left;
    this.drag.y = e.clientY - r.top;
    this.updateTarget();
    this.dirty = true;
  }

  private onUp(e: PointerEvent) {
    if (!this.drag || e.pointerId !== this.drag.pointerId) return;
    const d = this.drag;
    this.drag = null;
    this.dirty = true;
    if (d.target && this.game && this.enabled) {
      this.placeAt(d);
    } else {
      this.startReturn(d);
      this.onDrop();
    }
  }

  private onCancel(e: PointerEvent) {
    if (this.drag && e.pointerId === this.drag.pointerId) this.cancelDrag();
  }

  private startReturn(d: Drag) {
    const o = this.dragOrigin(d, performance.now());
    this.returning = { slot: d.slot, piece: d.piece, fromX: o.x, fromY: o.y, start: performance.now() };
  }

  private placeAt(d: Drag) {
    const g = this.game!;
    const t = d.target!;
    const result = g.place(d.slot, t.row, t.col);
    const now = performance.now();
    const cell = this.cell;

    for (const [r, c] of d.piece.shape.cells) this.placed.set((t.row + r) * SIZE + (t.col + c), now);

    if (result.clearedCells.length) {
      // Cells disappear in a wave starting from where the piece landed.
      const cr = t.row + d.piece.shape.rows / 2, cc = t.col + d.piece.shape.cols / 2;
      for (const c of result.clearedCells) {
        const dist = Math.hypot(c.r + 0.5 - cr, c.c + 0.5 - cc);
        this.clearing.push({ ...c, start: now, delay: dist * 22 });
        this.placed.delete(c.r * SIZE + c.c);
        this.burst(this.gridX + (c.c + 0.5) * cell, this.gridY + (c.r + 0.5) * cell, COLORS[c.v - 1], now + dist * 22);
      }
      const lines = result.clearedRows.length + result.clearedCols.length;
      const cx = this.gridX + (t.col + d.piece.shape.cols / 2) * cell;
      const cy = this.gridY + (t.row + d.piece.shape.rows / 2) * cell;
      this.floats.push({ text: `+${result.points}`, x: cx, y: cy, start: now, size: 0.6, color: '#ffffff', delay: 0 });
      const midY = this.gridY + cell * 3.6;
      const word = praise(lines, result.combo);
      if (word) this.floats.push({ text: word, x: this.w / 2, y: midY, start: now, size: 0.95, color: '#ffd43b', delay: 60 });
      if (result.combo > 1)
        this.floats.push({ text: `Combo x${result.combo}`, x: this.w / 2, y: midY + cell * (word ? 0.95 : 0), start: now, size: 0.6, color: '#7ce0ff', delay: 140 });
      if (lines >= 3) this.shakeStart = now;
    }
    if (result.newTray) this.trayIn = now;
    this.onPlaced(result);
  }

  private burst(x: number, y: number, color: string, start: number) {
    const n = 5;
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= MAX_PARTICLES) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const sp = this.cell * (1.5 + Math.random() * 3); // px per second
      this.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - this.cell * 2,
        size: this.cell * (0.12 + Math.random() * 0.14),
        color,
        start,
        life: 450 + Math.random() * 250,
      });
    }
  }

  /** Top-left of the dragged piece in css px (drawn above the finger, lifts up smoothly). */
  private dragOrigin(d: Drag, now = performance.now()) {
    const sh = d.piece.shape;
    const k = easeOut(Math.min(1, (now - d.start) / LIFT_MS));
    const lift = this.cell * (sh.rows / 2 + 1.3) * k;
    return { x: d.x - (sh.cols * this.cell) / 2, y: d.y - lift - (sh.rows * this.cell) / 2 };
  }

  private updateTarget() {
    const d = this.drag;
    if (!d || !this.game) return;
    // Snap using the fully-lifted position so the ghost doesn't jump during the lift animation.
    const sh = d.piece.shape;
    const ox = d.x - (sh.cols * this.cell) / 2;
    const oy = d.y - this.cell * (sh.rows / 2 + 1.3) - (sh.rows * this.cell) / 2;
    const col = Math.round((ox - this.gridX) / this.cell);
    const row = Math.round((oy - this.gridY) / this.cell);
    d.target = this.game.canPlace(sh, row, col) ? { row, col } : null;
  }

  // ---------- Drawing ----------
  private frame(now: number) {
    const animating =
      this.clearing.length > 0 ||
      this.floats.length > 0 ||
      this.particles.length > 0 ||
      this.placed.size > 0 ||
      this.returning !== null ||
      now - this.trayIn < TRAY_IN_MS ||
      (this.drag !== null && now - this.drag.start < LIFT_MS + 20) ||
      (this.shakeStart >= 0 && now - this.shakeStart < 300);
    if (!this.dirty && !animating) return;
    this.dirty = false;
    this.clearing = this.clearing.filter((c) => now - c.start - c.delay < CLEAR_MS);
    this.floats = this.floats.filter((f) => now - f.start - f.delay < FLOAT_MS);
    this.particles = this.particles.filter((p) => now - p.start < p.life);
    for (const [i, t] of this.placed) if (now - t > PLACE_MS) this.placed.delete(i);
    if (this.returning && now - this.returning.start > RETURN_MS) this.returning = null;
    this.draw(now);
  }

  private draw(now: number) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#1a1f3d';
    ctx.fillRect(0, 0, this.w, this.h);
    const g = this.game;
    if (!g) return;
    const cell = this.cell;

    // Small screen shake on 3+ lines
    if (this.shakeStart >= 0 && now - this.shakeStart < 300) {
      const t = (now - this.shakeStart) / 300;
      const amp = cell * 0.08 * (1 - t);
      ctx.translate(Math.sin(t * 40) * amp, Math.cos(t * 33) * amp);
    }

    // Grid background
    ctx.fillStyle = GRID_BG;
    ctx.beginPath();
    ctx.roundRect(this.gridX - 6, this.gridY - 6, cell * SIZE + 12, cell * SIZE + 12, 12);
    ctx.fill();

    // Lines that would clear with the current ghost
    const d = this.drag;
    let hlRows = new Set<number>(), hlCols = new Set<number>();
    if (d?.target) {
      const l = fullLines(g.board, d.piece.shape, d.target.row, d.target.col);
      hlRows = new Set(l.rows);
      hlCols = new Set(l.cols);
    }

    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const x = this.gridX + c * cell, y = this.gridY + r * cell;
        const i = r * SIZE + c;
        const v = g.board[i];
        if (v) {
          // When a line is about to clear, show its blocks in the dragged piece's color.
          const col = (hlRows.has(r) || hlCols.has(c)) && d ? d.piece.color : v - 1;
          const pt = this.placed.get(i);
          if (pt !== undefined) {
            const t = Math.min(1, (now - pt) / PLACE_MS);
            const s = cell * (1.18 - 0.18 * easeOut(t));
            ctx.drawImage(this.sprite(col, cell), x + (cell - s) / 2, y + (cell - s) / 2, s, s);
          } else {
            ctx.drawImage(this.sprite(col, cell), x, y, cell, cell);
          }
        } else {
          ctx.fillStyle = EMPTY_CELL;
          ctx.beginPath();
          ctx.roundRect(x + 2, y + 2, cell - 4, cell - 4, cell * 0.14);
          ctx.fill();
          if (hlRows.has(r) || hlCols.has(c)) {
            ctx.fillStyle = HIGHLIGHT;
            ctx.fill();
          }
        }
      }
    }

    // Ghost preview
    if (d?.target) {
      ctx.globalAlpha = 0.4;
      for (const [pr, pc] of d.piece.shape.cells) {
        ctx.drawImage(this.sprite(d.piece.color, cell), this.gridX + (d.target.col + pc) * cell, this.gridY + (d.target.row + pr) * cell, cell, cell);
      }
      ctx.globalAlpha = 1;
    }

    // Clearing animation: a white flash, then blocks shrink and fade
    for (const c of this.clearing) {
      const t = (now - c.start - c.delay) / CLEAR_MS;
      const x = this.gridX + c.c * cell, y = this.gridY + c.r * cell;
      if (t < 0) {
        ctx.drawImage(this.sprite(c.v - 1, cell), x, y, cell, cell);
        continue;
      }
      const s = cell * (1 - easeOut(t) * 0.7);
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(this.sprite(c.v - 1, cell), x + (cell - s) / 2, y + (cell - s) / 2, s, s);
      if (t < 0.4) {
        ctx.globalAlpha = (0.4 - t) * 1.5;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(x + (cell - s) / 2, y + (cell - s) / 2, s, s, s * 0.16);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Tray
    const tc = this.trayCell;
    const trayT = Math.min(1, (now - this.trayIn) / TRAY_IN_MS);
    for (let i = 0; i < 3; i++) {
      const p = g.tray[i];
      if (!p || (d && d.slot === i) || this.returning?.slot === i) continue;
      const o = this.trayOrigin(i, p);
      const fits = this.enabled ? fitsAnywhereCached(g, i) : true;
      // New pieces pop in one after another.
      const ti = Math.max(0, Math.min(1, trayT * 1.6 - i * 0.3));
      if (ti <= 0) continue;
      const k = trayT >= 1 ? 1 : easeOutBack(ti);
      const s = tc * k;
      const cx = o.x + (p.shape.cols * tc) / 2, cy = o.y + (p.shape.rows * tc) / 2;
      ctx.globalAlpha = (fits ? 1 : 0.35) * Math.min(1, ti * 2);
      for (const [r, c] of p.shape.cells)
        ctx.drawImage(this.sprite(p.color, tc), cx + (c - p.shape.cols / 2) * s, cy + (r - p.shape.rows / 2) * s, s, s);
      ctx.globalAlpha = 1;
    }

    // Piece flying back to the tray after an invalid drop
    if (this.returning) {
      const rt = this.returning;
      const t = easeOut(Math.min(1, (now - rt.start) / RETURN_MS));
      const to = this.trayOrigin(rt.slot, rt.piece);
      const size = cell + (tc - cell) * t;
      const x = rt.fromX + (to.x - rt.fromX) * t, y = rt.fromY + (to.y - rt.fromY) * t;
      for (const [r, c] of rt.piece.shape.cells) ctx.drawImage(this.sprite(rt.piece.color, cell), x + c * size, y + r * size, size, size);
    }

    // Particles
    for (const p of this.particles) {
      const age = (now - p.start) / 1000;
      if (age < 0) continue;
      const t = (now - p.start) / p.life;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = p.color;
      const s = p.size * (1 - t * 0.5);
      ctx.fillRect(p.x + p.vx * age - s / 2, p.y + p.vy * age + this.cell * 6 * age * age - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    // Dragged piece (lifted above the finger, slightly bigger while lifting)
    if (d) {
      const o = this.dragOrigin(d, now);
      const k = Math.min(1, (now - d.start) / LIFT_MS);
      const size = tc + (cell - tc) * easeOut(k);
      const sh = d.piece.shape;
      const ox = o.x + (sh.cols * (cell - size)) / 2, oy = o.y + (sh.rows * (cell - size)) / 2;
      for (const [r, c] of sh.cells) ctx.drawImage(this.sprite(d.piece.color, cell), ox + c * size, oy + r * size, size, size);
    }

    // Floating texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      const t = (now - f.start - f.delay) / FLOAT_MS;
      if (t < 0) continue;
      const pop = t < 0.15 ? easeOutBack(t / 0.15) : 1;
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const size = Math.max(10, Math.round(cell * f.size * pop));
      ctx.font = `900 ${size}px system-ui, sans-serif`;
      ctx.lineWidth = Math.max(3, size * 0.16);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(20,24,50,0.9)';
      const y = f.y - t * cell * 0.8;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}

// Whether tray piece i can fit anywhere; cached per board state.
let cacheKey = '';
let cacheVal: boolean[] = [];
function fitsAnywhereCached(g: Game, i: number): boolean {
  const key = g.board.join('') + g.tray.map((p) => p?.shape.id ?? '-').join(',');
  if (key !== cacheKey) {
    cacheKey = key;
    cacheVal = g.tray.map((p) => (p ? fitsAnywhere(g.board, p.shape) : false));
  }
  return cacheVal[i];
}
