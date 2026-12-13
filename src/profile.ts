// Everything the game remembers about the player (saved on the phone, works offline).
import type { Difficulty } from './pieces';

const KEY = 'bp.profile';

export interface Stats {
  gamesPlayed: number;
  linesCleared: number;
  blocksPlaced: number;
  bestCombo: number;
  dailyDone: number;
  bestStreak: number;
}

export interface Profile {
  best: Record<Difficulty, number>;
  stats: Stats;
  achievements: string[];
  themes: string[]; // unlocked theme ids
  levelStars: number[]; // Adventure: stars (0..3) per level, index = level number - 1
  daily: Record<string, boolean>; // 'YYYY-MM-DD' -> completed
  streak: { last: string; count: number };
}

function defaults(): Profile {
  return {
    best: { easy: 0, medium: 0, hard: 0 },
    stats: { gamesPlayed: 0, linesCleared: 0, blocksPlaced: 0, bestCombo: 0, dailyDone: 0, bestStreak: 0 },
    achievements: [],
    themes: ['gem'],
    levelStars: [],
    daily: {},
    streak: { last: '', count: 0 },
  };
}

function load(): Profile {
  const p = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw);
      Object.assign(p.best, d.best);
      Object.assign(p.stats, d.stats);
      if (Array.isArray(d.achievements)) p.achievements = d.achievements;
      if (Array.isArray(d.themes)) p.themes = d.themes;
      if (Array.isArray(d.levelStars)) p.levelStars = d.levelStars;
      if (d.daily && typeof d.daily === 'object') p.daily = d.daily;
      if (d.streak) p.streak = d.streak;
    } else {
      // Older builds kept one best score: keep it as the Medium best.
      const old = Number(localStorage.getItem('bp.best')) || 0;
      p.best.medium = old;
    }
  } catch {
    /* use defaults */
  }
  return p;
}

export const profile: Profile = load();

export function saveProfile() {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* ignore */
  }
}

/** Local date as YYYY-MM-DD. */
export function today(d = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** Call when the player finishes any game. Updates the daily streak. Returns true if the streak grew today. */
export function recordPlayToday(): boolean {
  const t = today();
  const s = profile.streak;
  if (s.last === t) return false;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  s.count = s.last === today(y) ? s.count + 1 : 1;
  s.last = t;
  profile.stats.bestStreak = Math.max(profile.stats.bestStreak, s.count);
  saveProfile();
  return true;
}

/** Current streak (0 if the player missed yesterday and hasn't played today). */
export function currentStreak(): number {
  const s = profile.streak;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return s.last === today() || s.last === today(y) ? s.count : 0;
}

export function unlockTheme(id: string): boolean {
  if (profile.themes.includes(id)) return false;
  profile.themes.push(id);
  saveProfile();
  return true;
}

export function totalLevelStars(): number {
  return profile.levelStars.reduce((a, b) => a + (b || 0), 0);
}
