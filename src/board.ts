import type { Shape } from './pieces';

export const SIZE = 8;

/** 0 = empty, otherwise (color index + 1). */
export type Board = Uint8Array;

export function newBoard(): Board {
  return new Uint8Array(SIZE * SIZE);
}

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
