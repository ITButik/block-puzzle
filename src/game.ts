import { SIZE, Board, newBoard, canPlace, fitsAnywhere, fullLines } from './board';
import { Shape, randomShape, shapeById } from './pieces';

export const COLOR_COUNT = 8;

export interface TrayPiece {
  shape: Shape;
  color: number; // 0..COLOR_COUNT-1
}

export interface PlaceResult {
  cellsPlaced: number;
  clearedRows: number[];
  clearedCols: number[];
  /** Board values of cleared cells before clearing (for the clear animation). */
  clearedCells: { r: number; c: number; v: number }[];
  points: number;
  lineBonus: number;
  combo: number;
  newTray: boolean;
  gameOver: boolean;
}

/** How many placements without a clear are allowed before the combo resets. */
const COMBO_GRACE = 3;

export class Game {
  board: Board = newBoard();
  tray: (TrayPiece | null)[] = [null, null, null];
  score = 0;
  combo = 0; // current combo streak (0 = none)
  movesSinceClear = 0;
  over = false;

  constructor() {
    this.refillTray();
  }

  /**
   * Fills the tray with 3 honestly random pieces.
   * Light balancing only: if none of the 3 can fit anywhere, re-roll a few times.
   * This only ever makes the game easier, never harder.
   */
  refillTray() {
    let tray: TrayPiece[] = [];
    for (let attempt = 0; attempt < 8; attempt++) {
      tray = [0, 1, 2].map(() => ({ shape: randomShape(), color: Math.floor(Math.random() * COLOR_COUNT) }));
      if (tray.some((p) => fitsAnywhere(this.board, p.shape))) break;
    }
    this.tray = tray;
  }

  canPlace(shape: Shape, row: number, col: number) {
    return canPlace(this.board, shape, row, col);
  }

  /** Places tray piece `slot` at (row, col). Caller must check canPlace first. */
  place(slot: number, row: number, col: number): PlaceResult {
    const piece = this.tray[slot]!;
    const { shape, color } = piece;
    for (const [r, c] of shape.cells) this.board[(row + r) * SIZE + (col + c)] = color + 1;
    let points = shape.cells.length; // +1 per cell

    const { rows, cols } = fullLines(this.board, null);
    const lines = rows.length + cols.length;
    const clearedCells: PlaceResult['clearedCells'] = [];
    let lineBonus = 0;
    if (lines > 0) {
      const seen = new Set<number>();
      const mark = (r: number, c: number) => {
        const i = r * SIZE + c;
        if (seen.has(i)) return;
        seen.add(i);
        clearedCells.push({ r, c, v: this.board[i] });
      };
      for (const r of rows) for (let c = 0; c < SIZE; c++) mark(r, c);
      for (const c of cols) for (let r = 0; r < SIZE; r++) mark(r, c);
      for (const i of seen) this.board[i] = 0;

      this.combo = this.combo > 0 && this.movesSinceClear < COMBO_GRACE ? this.combo + 1 : 1;
      this.movesSinceClear = 0;
      // 1 line = 10, 2 lines = 30, 3 lines = 60, 4 lines = 100 ... times the combo streak.
      lineBonus = ((10 * lines * (lines + 1)) / 2) * this.combo;
      points += lineBonus;
    } else {
      this.movesSinceClear++;
      if (this.movesSinceClear >= COMBO_GRACE) this.combo = 0;
    }
    this.score += points;

    this.tray[slot] = null;
    let newTray = false;
    if (this.tray.every((p) => p === null)) {
      this.refillTray();
      newTray = true;
    }
    this.over = !this.tray.some((p) => p && fitsAnywhere(this.board, p.shape));

    return {
      cellsPlaced: shape.cells.length,
      clearedRows: rows,
      clearedCols: cols,
      clearedCells,
      points,
      lineBonus,
      combo: lines > 0 ? this.combo : 0,
      newTray,
      gameOver: this.over,
    };
  }

  // ---- Save / load so a game survives the app being closed ----
  serialize(): string {
    return JSON.stringify({
      v: 1,
      board: Array.from(this.board),
      tray: this.tray.map((p) => (p ? [p.shape.id, p.color] : null)),
      score: this.score,
      combo: this.combo,
      movesSinceClear: this.movesSinceClear,
    });
  }

  static deserialize(json: string): Game | null {
    try {
      const d = JSON.parse(json);
      if (d.v !== 1 || !Array.isArray(d.board) || d.board.length !== SIZE * SIZE) return null;
      const g = new Game();
      g.board = Uint8Array.from(d.board);
      g.tray = d.tray.map((t: [string, number] | null) => {
        if (!t) return null;
        const shape = shapeById(t[0]);
        return shape ? { shape, color: t[1] % COLOR_COUNT } : null;
      });
      if (g.tray.every((p) => p === null)) g.refillTray();
      g.score = d.score | 0;
      g.combo = d.combo | 0;
      g.movesSinceClear = d.movesSinceClear | 0;
      g.over = !g.tray.some((p) => p && fitsAnywhere(g.board, p.shape));
      return g.over ? null : g;
    } catch {
      return null;
    }
  }
}
