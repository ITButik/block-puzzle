import type { Shape } from './pieces';

export const SIZE = 8;

/**
 * Cell values:
 *   0          empty
 *   1..8       gem block of color (v - 1)
 *   STONE      stone block (needs 2 clears)
 *   CRACKED    stone hit once (1 more clear breaks it)
 *   STAR+k     gem block of color k holding a star (Adventure goal)
 */
export const STONE = 20;
export const CRACKED = 21;
export const STAR = 30;

export type Board = Uint8Array;

export function newBoard(): Board {
  return new Uint8Array(SIZE * SIZE);
}

export const isStar = (v: number) => v >= STAR;
export const isStone = (v: number) => v === STONE || v === CRACKED;
/** Gem color index of a cell, or -1 for stones/empty. */
export const colorOf = (v: number) => (v >= 1 && v <= 8 ? v - 1 : v >= STAR ? v - STAR : -1);

export function canPlace(board: Board, shape: Shape, row: number, col: number): boolean {
  for (const [r, c] of shape.cells) {
    const rr = row + r;
    const cc = col + c;
    if (rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE) return false;
    if (board[rr * SIZE + cc] !== 0) return false;
  }
  return true;
}

export function fitsAnywhere(board: Board, shape: Shape): boolean {
  for (let r = 0; r <= SIZE - shape.rows; r++)
    for (let c = 0; c <= SIZE - shape.cols; c++) if (canPlace(board, shape, r, c)) return true;
  return false;
}

export interface Lines {
  rows: number[];
  cols: number[];
}

/** Rows/columns that would be full if `shape` were placed at (row, col). Pass shape=null for current board. */
export function fullLines(board: Board, shape: Shape | null, row = 0, col = 0): Lines {
  const filled = (r: number, c: number) => {
    if (board[r * SIZE + c] !== 0) return true;
    if (!shape) return false;
    for (const [pr, pc] of shape.cells) if (pr + row === r && pc + col === c) return true;
    return false;
  };
  const rows: number[] = [];
  const cols: number[] = [];
  for (let r = 0; r < SIZE; r++) {
    let full = true;
    for (let c = 0; c < SIZE && full; c++) full = filled(r, c);
    if (full) rows.push(r);
  }
  for (let c = 0; c < SIZE; c++) {
    let full = true;
    for (let r = 0; r < SIZE && full; r++) full = filled(r, c);
    if (full) cols.push(c);
  }
  return { rows, cols };
}

export function filledCount(board: Board): number {
  let n = 0;
  for (let i = 0; i < board.length; i++) if (board[i]) n++;
  return n;
}
