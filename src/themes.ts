// The 5 visual themes. In Classic mode the theme changes as your score passes
// each milestone. In Adventure, each world uses one theme.

export type BlockStyle = 'gem' | 'ice' | 'lava' | 'galaxy' | 'gold';
export type ParticleKind = 'sparkle' | 'snow' | 'ember' | 'star' | 'coin';

export interface Theme {
  id: BlockStyle;
  name: string;
  world: string; // shown in celebrations, e.g. "Ice World"
  bg: string; // screen background
  grid: string; // board frame
  empty: string; // empty cell
  accent: string; // glow / highlights
  palette: string[]; // 8 block colors
  particle: ParticleKind;
}

export const THEMES: Theme[] = [
  {
    id: 'gem', name: 'Gems', world: 'Gem World',
    bg: '#1a1f3d', grid: '#222a55', empty: '#2c3463', accent: '#ffd43b',
    palette: ['#ff3b5c', '#ff8a2a', '#ffcc22', '#2fd866', '#14d1c4', '#2f8fff', '#8a4dff', '#ff4fbf'],
    particle: 'sparkle',
  },
  {
    id: 'ice', name: 'Ice', world: 'Ice World',
    bg: '#0e2a45', grid: '#16395c', empty: '#1d4a73', accent: '#bfeaff',
    palette: ['#ff7f9e', '#ffab73', '#ffe073', '#7cebb0', '#6ff0ea', '#86bcff', '#b79bff', '#ff9edb'],
    particle: 'snow',
  },
  {
    id: 'lava', name: 'Lava', world: 'Lava World',
    bg: '#2a0e0a', grid: '#3a1611', empty: '#4a1e17', accent: '#ff7a1a',
    palette: ['#ff3d2e', '#ff7a1a', '#ffc21a', '#a8e03a', '#2ee6c8', '#3aa0ff', '#b44dff', '#ff3d9a'],
    particle: 'ember',
  },
  {
    id: 'galaxy', name: 'Galaxy', world: 'Galaxy World',
    bg: '#0a0820', grid: '#141033', empty: '#1d1845', accent: '#c58cff',
    palette: ['#ff4d8d', '#ff9a4d', '#ffe14d', '#4dff9a', '#4dfff0', '#4da6ff', '#a64dff', '#ff4dff'],
    particle: 'star',
  },
  {
    id: 'gold', name: 'Gold', world: 'Gold World',
    bg: '#24123f', grid: '#331b57', empty: '#40236b', accent: '#ffd54a',
    palette: ['#ff3b5c', '#ff8a2a', '#ffcc22', '#2fd866', '#14d1c4', '#2f8fff', '#8a4dff', '#ff4fbf'],
    particle: 'coin',
  },
];

/**
 * Classic-mode score needed for each next theme.
 * NOTE: set low on purpose so it is easy to test. Planned real values: 0, 1000, 2500, 5000, 10000.
 */
export const THEME_MILESTONES = [0, 50, 100, 150, 200];

/** How many milestones the score has passed (0..4). */
export function milestoneIndex(score: number): number {
  let i = 0;
  for (let k = 1; k < THEME_MILESTONES.length; k++) if (score >= THEME_MILESTONES[k]) i = k;
  return i;
}

export function themeById(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
