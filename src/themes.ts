// The 5 visual themes. In Classic mode the theme changes as your score passes
// each milestone. In Adventure, each world uses one theme.

export type ThemeId = 'gem' | 'ice' | 'lava' | 'galaxy' | 'gold';
export type ParticleKind = 'sparkle' | 'snow' | 'ember' | 'star' | 'coin';
export type Decoration = 'none' | 'snow' | 'embers' | 'stars' | 'sparkles';

// All themes use the same gem blocks; they differ in colors, background,
// board frame and blast effect.
export interface Theme {
  id: ThemeId;
  name: string;
  world: string; // shown in celebrations, e.g. "Ice World"
  bg: string; // background (outer/darker color)
  bgLight: string; // background center (lighter color)
  grid: string; // board
  empty: string; // empty cell
  frame: string | null; // glowing board frame color
  accent: string; // combo glow / highlights
  palette: string[]; // 8 block colors
  particle: ParticleKind;
  deco: Decoration; // background decoration
}

export const THEMES: Theme[] = [
  {
    id: 'gem', name: 'Gems', world: 'Gem World',
    bg: '#161a38', bgLight: '#2a3170', grid: '#222a55', empty: '#2c3463', frame: null, accent: '#ffd43b',
    palette: ['#ff3b5c', '#ff8a2a', '#ffcc22', '#2fd866', '#14d1c4', '#2f8fff', '#8a4dff', '#ff4fbf'],
    particle: 'sparkle', deco: 'none',
  },
  {
    id: 'ice', name: 'Ice', world: 'Ice World',
    bg: '#123a66', bgLight: '#3d8fd1', grid: '#1b4f85', empty: '#2a6299', frame: '#cfefff', accent: '#bfeaff',
    palette: ['#5fd3ff', '#3fa9ff', '#8ab6ff', '#7ef0e0', '#b8a6ff', '#4fe0c0', '#6c8cff', '#a8e6ff'],
    particle: 'snow', deco: 'snow',
  },
  {
    id: 'lava', name: 'Lava', world: 'Lava World',
    bg: '#1c0805', bgLight: '#5a1a10', grid: '#3a120c', empty: '#4f1c13', frame: '#ff7a1a', accent: '#ff7a1a',
    palette: ['#ff3b2e', '#ff6a1a', '#ffa41a', '#ffcf33', '#ff2e63', '#ff8a5c', '#e0402a', '#ffb84d'],
    particle: 'ember', deco: 'embers',
  },
  {
    id: 'galaxy', name: 'Galaxy', world: 'Galaxy World',
    bg: '#0a0820', bgLight: '#3a1a6e', grid: '#1d1545', empty: '#2a2060', frame: '#b07cff', accent: '#c58cff',
    palette: ['#b04dff', '#7a5cff', '#ff4fd8', '#4dc4ff', '#5cf0ff', '#ff6b9e', '#8f7dff', '#4d7aff'],
    particle: 'star', deco: 'stars',
  },
  {
    id: 'gold', name: 'Royal Gold', world: 'Royal Gold World',
    bg: '#1c0f33', bgLight: '#4a2a7a', grid: '#2c1850', empty: '#3a2266', frame: '#ffcc33', accent: '#ffd54a',
    palette: ['#ff2e55', '#2fd866', '#2f8fff', '#ffcc22', '#a64dff', '#14d1c4', '#ff8a2a', '#ff4fbf'],
    particle: 'coin', deco: 'sparkles',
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
