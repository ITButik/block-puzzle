// Piece shapes and how often each one appears.
// A shape is a list of [row, col] cells. "weight" = relative chance of appearing.

export interface Shape {
  id: string;
  cells: [number, number][];
  rows: number;
  cols: number;
  weight: number;
}

function fromPattern(id: string, pattern: string[], weight: number): Shape {
  const cells: [number, number][] = [];
  pattern.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) if (line[c] === '#') cells.push([r, c]);
  });
  const rows = pattern.length;
  const cols = Math.max(...pattern.map((l) => l.length));
  return { id, cells, rows, cols, weight };
}

function rotate(pattern: string[]): string[] {
  const rows = pattern.length;
  const cols = Math.max(...pattern.map((l) => l.length));
  const out: string[] = [];
  for (let c = 0; c < cols; c++) {
    let line = '';
    for (let r = rows - 1; r >= 0; r--) line += pattern[r][c] ?? '.';
    out.push(line);
  }
  return out;
}

/** Adds all 4 rotations (duplicates removed), splitting the weight between them. */
function withRotations(id: string, pattern: string[], totalWeight: number, out: Shape[]) {
  const seen = new Set<string>();
  const variants: string[][] = [];
  let p = pattern;
  for (let i = 0; i < 4; i++) {
    const key = p.join('/');
    if (!seen.has(key)) {
      seen.add(key);
      variants.push(p);
    }
    p = rotate(p);
  }
  variants.forEach((v, i) => out.push(fromPattern(`${id}${i}`, v, totalWeight / variants.length)));
}

export const SHAPES: Shape[] = (() => {
  const s: Shape[] = [];
  s.push(fromPattern('dot', ['#'], 3));
  withRotations('i2', ['##'], 6, s);
  withRotations('i3', ['###'], 6, s);
  withRotations('i4', ['####'], 4, s);
  withRotations('i5', ['#####'], 2.5, s);
  s.push(fromPattern('o2', ['##', '##'], 6));
  s.push(fromPattern('o3', ['###', '###', '###'], 2));
  withRotations('l3', ['#.', '##'], 6, s); // small corner
  withRotations('l4', ['#.', '#.', '##'], 4, s); // L
  withRotations('j4', ['.#', '.#', '##'], 4, s); // J
  withRotations('l5', ['#..', '#..', '###'], 2.5, s); // big corner
  withRotations('t4', ['###', '.#.'], 4, s); // T
  withRotations('s4', ['.##', '##.'], 2.5, s); // S
  withRotations('z4', ['##.', '.##'], 2.5, s); // Z
  return s;
})();

const SHAPE_BY_ID = new Map(SHAPES.map((sh) => [sh.id, sh]));
export function shapeById(id: string): Shape | undefined {
  return SHAPE_BY_ID.get(id);
}

export type Difficulty = 'easy' | 'medium' | 'hard';

/** Piece size groups, used to tune the mix per difficulty. */
function sizeGroup(id: string): 'small' | 'mid' | 'big' {
  // Rotated shapes have ids like "l30", "l31" (base name + rotation number).
  const base = ['dot', 'o2', 'o3'].includes(id) ? id : id.slice(0, -1);
  if (['dot', 'i2', 'i3', 'o2', 'l3'].includes(base)) return 'small';
  if (['i5', 'o3', 'l5', 's4', 'z4'].includes(base)) return 'big';
  return 'mid';
}

/** How much more/less often each size group appears. Shown honestly to the player as the chosen difficulty. */
const DIFFICULTY_MULT: Record<Difficulty, Record<'small' | 'mid' | 'big', number>> = {
  easy: { small: 1.6, mid: 1, big: 0.4 },
  medium: { small: 1, mid: 1, big: 1 },
  hard: { small: 0.6, mid: 1.1, big: 1.8 },
};

const TABLES: Record<Difficulty, { shape: Shape; w: number }[]> = {} as never;
for (const d of ['easy', 'medium', 'hard'] as Difficulty[]) {
  TABLES[d] = SHAPES.map((shape) => ({ shape, w: shape.weight * DIFFICULTY_MULT[d][sizeGroup(shape.id)] }));
}
const TOTALS: Record<Difficulty, number> = {
  easy: TABLES.easy.reduce((a, e) => a + e.w, 0),
  medium: TABLES.medium.reduce((a, e) => a + e.w, 0),
  hard: TABLES.hard.reduce((a, e) => a + e.w, 0),
};

/** Honest weighted random pick. */
export function randomShape(rng: () => number = Math.random, difficulty: Difficulty = 'medium'): Shape {
  const table = TABLES[difficulty];
  let r = rng() * TOTALS[difficulty];
  for (const e of table) {
    r -= e.w;
    if (r <= 0) return e.shape;
  }
  return table[table.length - 1].shape;
}
