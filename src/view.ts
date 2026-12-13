// Draws the grid and tray on a <canvas> and handles drag & drop.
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
}

interface FloatText {
  text: string;
  x: number;
  y: number;
  start: number;
  big: boolean;
}

const CLEAR_MS = 260;
const FLOAT_MS = 900;

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt > 0 ? (255 - v) * amt : v * amt))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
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
  private clearing: { r: number; c: number; v: number; start: number }[] = [];
  private floats: FloatText[] = [];
  private dirty = true;
  game: Game | null = null;
  enabled = false;
  onPlaced: (r: PlaceResult) => void = () => {};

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
    this.clearing = [];
    this.floats = [];
    this.dirty = true;
  }

  cancelDrag() {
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

  private onDown(e: PointerEvent) {
    if (!this.enabled || !this.game || this.drag) return;
    const r = this.canvas.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    const slot = this.slotAt(x, y);
    if (slot < 0) return;
    const piece = this.game.tray[slot];
    if (!piece) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.drag = { slot, piece, x, y, pointerId: e.pointerId, target: null };
    this.updateTarget();
    this.dirty = true;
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
      const result = this.game.place(d.slot, d.target.row, d.target.col);
      const now = performance.now();
      for (const c of result.clearedCells) this.clearing.push({ ...c, start: now });
      const cx = this.gridX + (d.target.col + d.piece.shape.cols / 2) * this.cell;
      const cy = this.gridY + (d.target.row + d.piece.shape.rows / 2) * this.cell;
      if (result.lineBonus > 0) {
        this.floats.push({ text: `+${result.points}`, x: cx, y: cy, start: now, big: false });
        if (result.combo > 1)
          this.floats.push({ text: `Combo x${result.combo}`, x: this.w / 2, y: this.gridY + this.cell * 3.5, start: now, big: true });
      }
      this.onPlaced(result);
    }
  }

  private onCancel(e: PointerEvent) {
    if (this.drag && e.pointerId === this.drag.pointerId) this.cancelDrag();
  }

  /** Top-left of the dragged piece in css px (drawn above the finger). */
  private dragOrigin(d: Drag) {
    const sh = d.piece.shape;
    const lift = this.cell * (sh.rows / 2 + 1.3);
    return { x: d.x - (sh.cols * this.cell) / 2, y: d.y - lift - (sh.rows * this.cell) / 2 };
  }

  private updateTarget() {
    const d = this.drag;
    if (!d || !this.game) return;
    const o = this.dragOrigin(d);
    const col = Math.round((o.x - this.gridX) / this.cell);
    const row = Math.round((o.y - this.gridY) / this.cell);
    d.target = this.game.canPlace(d.piece.shape, row, col) ? { row, col } : null;
  }

  // ---------- Drawing ----------
  private frame(now: number) {
    const animating = this.clearing.length > 0 || this.floats.length > 0;
    if (!this.dirty && !animating) return;
    this.dirty = false;
    this.clearing = this.clearing.filter((c) => now - c.start < CLEAR_MS);
    this.floats = this.floats.filter((f) => now - f.start < FLOAT_MS);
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
        const v = g.board[r * SIZE + c];
        if (v) {
          // When a line is about to clear, show its blocks in the dragged piece's color.
          const col = (hlRows.has(r) || hlCols.has(c)) && d ? d.piece.color : v - 1;
          ctx.drawImage(this.sprite(col, cell), x, y, cell, cell);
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

    // Clearing animation: blocks shrink and fade
    for (const c of this.clearing) {
      const t = Math.min(1, (now - c.start) / CLEAR_MS);
      const s = cell * (1 - t * 0.6);
      ctx.globalAlpha = 1 - t;
      ctx.drawImage(this.sprite(c.v - 1, cell), this.gridX + c.c * cell + (cell - s) / 2, this.gridY + c.r * cell + (cell - s) / 2, s, s);
    }
    ctx.globalAlpha = 1;

    // Tray
    const slotW = this.w / 3;
    const tc = this.trayCell;
    for (let i = 0; i < 3; i++) {
      const p = g.tray[i];
      if (!p || (d && d.slot === i)) continue;
      const sh = p.shape;
      const ox = slotW * i + (slotW - sh.cols * tc) / 2;
      const oy = this.trayY + (this.trayH - sh.rows * tc) / 2;
      const fits = this.enabled ? fitsAnywhereCached(g, i) : true;
      ctx.globalAlpha = fits ? 1 : 0.35;
      for (const [r, c] of sh.cells) ctx.drawImage(this.sprite(p.color, tc), ox + c * tc, oy + r * tc, tc, tc);
      ctx.globalAlpha = 1;
    }

    // Dragged piece (full size, above the finger)
    if (d) {
      const o = this.dragOrigin(d);
      for (const [r, c] of d.piece.shape.cells) ctx.drawImage(this.sprite(d.piece.color, cell), o.x + c * cell, o.y + r * cell, cell, cell);
    }

    // Floating texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      const t = (now - f.start) / FLOAT_MS;
      ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      const size = f.big ? Math.round(cell * 0.75) : Math.round(cell * 0.6);
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      ctx.lineWidth = Math.max(3, size * 0.14);
      ctx.strokeStyle = 'rgba(20,24,50,0.85)';
      const y = f.y - t * cell * 1.2;
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.big ? '#ffd43b' : '#ffffff';
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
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
