// Adventure levels and the Daily Challenge.
// Every level is built from a fixed seed, so it is the same for every player.
// A simple built-in "test player" plays each level once to make sure it can be
// won, and the move limit is set from how many moves it needed (plus spare moves).
import { SIZE, Board, newBoard, fullLines, canPlace, STONE, CRACKED, STAR, isStar } from './board';
import { Game } from './game';
import { seeded, Rng } from './rng';
import { THEMES } from './themes';

export type GoalType = 'score' | 'lines' | 'stars' | 'stones';

export interface Level {
  id: string; // "12" for Adventure level 12, "daily-2026-12-13" for a daily
  number: number; // 1..100 (0 for daily)
  world: number; // 0..4 → theme
  goal: GoalType;
  target: number;
  moves: number; // move limit
  board: Board; // starting board
  seed: number; // piece sequence seed
}

export const WORLDS = THEMES.map((t) => t.world);
export const LEVELS_PER_WORLD = 20;
export const LEVEL_COUNT = WORLDS.length * LEVELS_PER_WORLD;

export function goalText(goal: GoalType, target: number): string {
  switch (goal) {
    case 'score': return `Score ${target} points`;
    case 'lines': return `Clear ${target} lines`;
    case 'stars': return `Collect ${target} stars`;
    case 'stones': return `Break ${target} stones`;
  }
}

export function goalProgress(level: Level, g: Game): number {
  switch (level.goal) {
    case 'score': return g.score;
    case 'lines': return g.linesCleared;
    case 'stars': return g.starsCollected;
    case 'stones': return g.stonesBroken;
  }
}

/** Stars earned for a win: based on how many moves were left. */
export function starsForWin(level: Level, movesUsed: number): number {
  const left = (level.moves - movesUsed) / level.moves;
  return left >= 0.3 ? 3 : left >= 0.12 ? 2 : 1;
}

// ---------------- Generation ----------------

interface Params {
  seed: number;
  goal: GoalType;
  target: number;
  prefill: number; // extra random gem blocks on the board
  slack: number; // move limit = test player's moves × slack
}

function buildBoard(rng: Rng, p: Params): Board {
  const b = newBoard();
  const freeCells = () => {
    const out: number[] = [];
    for (let i = 0; i < b.length; i++) if (!b[i]) out.push(i);
    return out;
  };
  const putRandom = (value: () => number, count: number) => {
    for (let k = 0; k < count; k++) {
      const free = freeCells();
      if (!free.length) return;
      // Prefer the lower half of the board, like a game already in progress.
      let i = free[Math.floor(rng() * free.length)];
      if (rng() < 0.6) {
        const low = free.filter((x) => x >= 24);
        if (low.length) i = low[Math.floor(rng() * low.length)];
      }
      b[i] = value();
      // Never start with a full line.
      const l = fullLines(b, null);
      if (l.rows.length || l.cols.length) b[i] = 0;
    }
  };
  if (p.goal === 'stars') putRandom(() => STAR + Math.floor(rng() * 8), p.target);
  if (p.goal === 'stones') putRandom(() => STONE, p.target);
  putRandom(() => 1 + Math.floor(rng() * 8), p.prefill);
  return b;
}

/** Counts empty cells that are boxed in on all four sides (hard to fill later). */
function holes(b: Board): number {
  let n = 0;
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++) {
      if (b[r * SIZE + c]) continue;
      const blocked = (rr: number, cc: number) => rr < 0 || cc < 0 || rr >= SIZE || cc >= SIZE || b[rr * SIZE + cc] !== 0;
      if (blocked(r - 1, c) && blocked(r + 1, c) && blocked(r, c - 1) && blocked(r, c + 1)) n++;
    }
  return n;
}

/** The built-in test player: picks the best-looking move. Returns moves needed, or -1 if it failed. */
function testPlay(board: Board, seed: number, goal: GoalType, target: number, maxMoves = 120): number {
  const g = new Game('medium', seeded(seed), board);
  const progress = () => (goal === 'score' ? g.score : goal === 'lines' ? g.linesCleared : goal === 'stars' ? g.starsCollected : g.stonesBroken);
  while (g.moves < maxMoves) {
    if (progress() >= target) return g.moves;
    let best: { slot: number; r: number; c: number; v: number } | null = null;
    g.tray.forEach((p, slot) => {
      if (!p) return;
      for (let r = 0; r <= SIZE - p.shape.rows; r++)
        for (let c = 0; c <= SIZE - p.shape.cols; c++) {
          if (!canPlace(g.board, p.shape, r, c)) continue;
          const b = Uint8Array.from(g.board);
          let touch = 0;
          for (const [pr, pc] of p.shape.cells) b[(r + pr) * SIZE + c + pc] = p.color + 1;
          for (const [pr, pc] of p.shape.cells) {
            const rr = r + pr, cc = c + pc;
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              const nr = rr + dr, nc = cc + dc;
              if (nr < 0 || nc < 0 || nr >= SIZE || nc >= SIZE || b[nr * SIZE + nc]) touch++;
            }
          }
          const l = fullLines(b, null);
          let special = 0;
          const seen = new Set<number>();
          const hit = (i: number) => {
            if (seen.has(i)) return;
            seen.add(i);
            if (isStar(b[i])) special += 80;
            if (b[i] === STONE || b[i] === CRACKED) special += 60;
          };
          for (const rr of l.rows) for (let k = 0; k < SIZE; k++) hit(rr * SIZE + k);
          for (const cc of l.cols) for (let k = 0; k < SIZE; k++) hit(k * SIZE + cc);
          for (const i of seen) b[i] = b[i] === STONE ? CRACKED : 0;
          const v = (l.rows.length + l.cols.length) * 50 + special + touch * 1.5 - holes(b) * 10;
          if (!best || v > best.v) best = { slot, r, c, v };
        }
    });
    if (!best) return -1;
    const bb = best as { slot: number; r: number; c: number };
    g.place(bb.slot, bb.r, bb.c);
  }
  return progress() >= target ? g.moves : -1;
}

function make(id: string, number: number, world: number, p: Params): Level {
  // Try a few variations until the test player can win it.
  // If it keeps failing, start with fewer blocks on the board.
  for (let v = 0; v < 24; v++) {
    const seed = (p.seed + v * 7919) >>> 0;
    const prefill = Math.max(0, p.prefill - Math.floor(v / 4) * 3);
    const board = buildBoard(seeded(seed ^ 0x5bd1e995), { ...p, prefill });
    const used = testPlay(board, seed, p.goal, p.target);
    if (used > 0) {
      const moves = Math.max(used + 3, Math.ceil(used * p.slack));
      return { id, number, world, goal: p.goal, target: p.target, moves, board, seed };
    }
  }
  // Fallback (very unlikely): an easy version of the same goal on an empty board.
  const board = newBoard();
  return { id, number, world, goal: 'score', target: 100, moves: 30, board, seed: p.seed };
}

const cache = new Map<string, Level>();

/** Adventure level 1..100. */
export function getLevel(n: number): Level {
  const key = String(n);
  const hit = cache.get(key);
  if (hit) return hit;
  const world = Math.floor((n - 1) / LEVELS_PER_WORLD);
  const k = (n - 1) % LEVELS_PER_WORLD; // position inside the world
  const d = (n - 1) / (LEVEL_COUNT - 1); // 0 → 1 over the whole adventure
  const types: GoalType[] = world === 0 ? ['score', 'lines', 'stars'] : ['score', 'stars', 'lines', 'stones'];
  const goal = n <= 2 ? (n === 1 ? 'score' : 'lines') : types[(k + world) % types.length];
  const target =
    goal === 'score' ? Math.round((80 + d * 420 + k * 6) / 10) * 10
    : goal === 'lines' ? 3 + Math.round(d * 10 + k * 0.2)
    : Math.min(9, 2 + Math.round(d * 6 + k * 0.1));
  const prefill = n <= 3 ? 0 : Math.min(18, Math.round(3 + d * 12 + (k % 5)));
  const slack = 2.0 - 0.55 * d; // generous early, tighter later
  const level = make(key, n, world, { seed: n * 104729 + 17, goal, target, prefill, slack });
  cache.set(key, level);
  return level;
}

/** Today's Daily Challenge (same for everyone on the same date). */
export function getDaily(date: string): Level {
  const key = 'daily-' + date;
  const hit = cache.get(key);
  if (hit) return hit;
  const num = Number(date.replace(/-/g, ''));
  const rng = seeded(num * 2654435761);
  const types: GoalType[] = ['score', 'lines', 'stars', 'stones'];
  const goal = types[Math.floor(rng() * types.length)];
  const target = goal === 'score' ? 300 : goal === 'lines' ? 8 : 6;
  const world = Math.floor(rng() * WORLDS.length);
  const level = make(key, 0, world, { seed: num * 31 + 7, goal, target, prefill: 12, slack: 1.3 });
  cache.set(key, level);
  return level;
}
