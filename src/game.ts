import { SIZE, Board, newBoard, canPlace, fitsAnywhere, fullLines, STONE, CRACKED, isStar } from './board';
import { Shape, randomShape, shapeById, Difficulty } from './pieces';
import { Rng, mathRandom } from './rng';

export const COLOR_COUNT = 8;

export interface TrayPiece {
  shape: Shape;
  color: number; // 0..COLOR_COUNT-1
}

export interface PlaceResult {
  cellsPlaced: number;
  clearedRows: number[];
  clearedCols: number[];
  /** Cells that changed because of the clear (value before clearing, value after). */
  clearedCells: { r: number; c: number; v: number; after: number }[];
  points: number;
  lineBonus: number;
  combo: number;
  starsCollected: number;
  stonesBroken: number;
  newTray: boolean;
  gameOver: boolean;
}

/** How many placements without a clear are allowed before the combo resets. */
const COMBO_GRACE = 3;

export interface DifficultyRules {
  /** At least this many of the 3 new pieces must fit somewhere (re-rolls a few times otherwise). */
  minFit: number;
  scoreMult: number;
  hints: boolean;
}

export const DIFFICULTY_RULES: Record<Difficulty, DifficultyRules> = {
  easy: { minFit: 2, scoreMult: 1, hints: true },
  medium: { minFit: 1, scoreMult: 1, hints: false },
  hard: { minFit: 0, scoreMult: 1.5, hints: false },
};

export class Game {
  board: Board = newBoard();
  tray: (TrayPiece | null)[] = [null, null, null];
  score = 0;
  combo = 0; // current combo streak (0 = none)
  bestCombo = 0;
  movesSinceClear = 0;
  moves = 0; // pieces placed
  linesCleared = 0;
  starsCollected = 0;
  stonesBroken = 0;
  over = false;
  readonly rules: DifficultyRules;

  constructor(
    readonly difficulty: Difficulty = 'medium',
    private rng: Rng = mathRandom,
    initialBoard?: Board,
  ) {
    this.rules = DIFFICULTY_RULES[difficulty];
    if (initialBoard) this.board = Uint8Array.from(initialBoard);
    this.refillTray();
  }

  /**
   * Fills the tray with 3 honestly random pieces (mix depends on the chosen difficulty).
   * Light balancing only: if fewer than `minFit` pieces can fit, re-roll a few times.
   * This only ever makes the game easier, never harder.
   */
  refillTray() {
    let tray: TrayPiece[] = [];
    for (let attempt = 0; attempt < 12; attempt++) {
      tray = [0, 1, 2].map(() => ({ shape: randomShape(this.rng, this.difficulty), color: Math.floor(this.rng() * COLOR_COUNT) }));
      const fitting = tray.filter((p) => fitsAnywhere(this.board, p.shape)).length;
      if (fitting >= this.rules.minFit) break;
    }
    this.tray = tray;
  }

  /**
   * Reward for "Continue" (after a rewarded ad): replaces the tray with 3 random
   * pieces that each fit somewhere on the board. Keeps the score. Returns false if
   * the board is completely full (nothing could fit).
   */
  continueWithFittingPieces(): boolean {
    const dot = shapeById('dot')!;
    if (!fitsAnywhere(this.board, dot)) return false;
    this.tray = [0, 1, 2].map(() => {
      let shape = dot;
      for (let i = 0; i < 40; i++) {
        const s = randomShape(this.rng, this.difficulty);
        if (fitsAnywhere(this.board, s)) {
          shape = s;
          break;
        }
      }
      return { shape, color: Math.floor(this.rng() * COLOR_COUNT) };
    });
    this.over = false;
    return true;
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
    this.moves++;

    const { rows, cols } = fullLines(this.board, null);
    const lines = rows.length + cols.length;
    const clearedCells: PlaceResult['clearedCells'] = [];
    let lineBonus = 0;
    let stars = 0, stones = 0;
    if (lines > 0) {
      const seen = new Set<number>();
      const mark = (r: number, c: number) => {
        const i = r * SIZE + c;
        if (seen.has(i)) return;
        seen.add(i);
        const v = this.board[i];
        // Stones need two clears: the first one only cracks them.
        const after = v === STONE ? CRACKED : 0;
        if (v === CRACKED) stones++;
        if (isStar(v)) stars++;
        clearedCells.push({ r, c, v, after });
      };
      for (const r of rows) for (let c = 0; c < SIZE; c++) mark(r, c);
      for (const c of cols) for (let r = 0; r < SIZE; r++) mark(r, c);
      for (const cc of clearedCells) this.board[cc.r * SIZE + cc.c] = cc.after;

      this.combo = this.combo > 0 && this.movesSinceClear < COMBO_GRACE ? this.combo + 1 : 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.movesSinceClear = 0;
      this.linesCleared += lines;
      this.starsCollected += stars;
      this.stonesBroken += stones;
      // 1 line = 10, 2 lines = 30, 3 lines = 60, 4 lines = 100 ... times the combo streak.
      lineBonus = ((10 * lines * (lines + 1)) / 2) * this.combo;
      points += lineBonus;
    } else {
      this.movesSinceClear++;
      if (this.movesSinceClear >= COMBO_GRACE) this.combo = 0;
    }
    points = Math.round(points * this.rules.scoreMult);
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
      starsCollected: stars,
      stonesBroken: stones,
      newTray,
      gameOver: this.over,
    };
  }

  /** A spot where some tray piece fits (prefers spots that clear lines). Used for Easy-mode hints. */
  findHint(): { slot: number; row: number; col: number } | null {
    let best: { slot: number; row: number; col: number; lines: number } | null = null;
    this.tray.forEach((p, slot) => {
      if (!p) return;
      for (let r = 0; r <= SIZE - p.shape.rows; r++)
        for (let c = 0; c <= SIZE - p.shape.cols; c++) {
          if (!canPlace(this.board, p.shape, r, c)) continue;
          const l = fullLines(this.board, p.shape, r, c);
          const lines = l.rows.length + l.cols.length;
          if (!best || lines > best.lines) best = { slot, row: r, col: c, lines };
        }
    });
    return best;
  }

  // ---- Save / load (Classic) so a game survives the app being closed ----
  serialize(extra: Record<string, unknown> = {}): string {
    return JSON.stringify({
      v: 2,
      difficulty: this.difficulty,
      board: Array.from(this.board),
      tray: this.tray.map((p) => (p ? [p.shape.id, p.color] : null)),
      score: this.score,
      combo: this.combo,
      bestCombo: this.bestCombo,
      movesSinceClear: this.movesSinceClear,
      moves: this.moves,
      linesCleared: this.linesCleared,
      ...extra,
    });
  }

  static deserialize(json: string): { game: Game; data: Record<string, unknown> } | null {
    try {
      const d = JSON.parse(json);
      if ((d.v !== 1 && d.v !== 2) || !Array.isArray(d.board) || d.board.length !== SIZE * SIZE) return null;
      const diff: Difficulty = ['easy', 'medium', 'hard'].includes(d.difficulty) ? d.difficulty : 'medium';
      const g = new Game(diff, mathRandom, Uint8Array.from(d.board));
      g.tray = d.tray.map((t: [string, number] | null) => {
        if (!t) return null;
        const shape = shapeById(t[0]);
        return shape ? { shape, color: t[1] % COLOR_COUNT } : null;
      });
      if (g.tray.every((p) => p === null)) g.refillTray();
      g.score = d.score | 0;
      g.combo = d.combo | 0;
      g.bestCombo = d.bestCombo | 0;
      g.movesSinceClear = d.movesSinceClear | 0;
      g.moves = d.moves | 0;
      g.linesCleared = d.linesCleared | 0;
      g.over = !g.tray.some((p) => p && fitsAnywhere(g.board, p.shape));
      return g.over ? null : { game: g, data: d };
    } catch {
      return null;
    }
  }
}
