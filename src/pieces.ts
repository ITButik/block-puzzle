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

const TOTAL_WEIGHT = SHAPES.reduce((a, sh) => a + sh.weight, 0);

/** Honest weighted random pick. */
export function randomShape(): Shape {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const sh of SHAPES) {
    r -= sh.weight;
    if (r <= 0) return sh;
  }
  return SHAPES[SHAPES.length - 1];
}
