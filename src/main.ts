/// <reference types="vite/client" />
import './polyfills';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Game, PlaceResult } from './game';
import { GameView } from './view';
import { settings, saveSettings } from './settings';
import { sfx, unlockAudio, suspendAudio } from './audio';
import { haptics } from './haptics';
import { drawBlock, drawStone } from './blocks';
import { initBackground, setBackground } from './backgrounds';
import { THEMES, Theme, milestoneIndex } from './themes';
import { profile, saveProfile, today, recordPlayToday, currentStreak, unlockTheme, totalLevelStars } from './profile';
import { award, checkProfileAchievements, ACHIEVEMENTS, Achievement } from './achievements';
import { Level, getLevel, getDaily, goalText, goalProgress, starsForWin, WORLDS, LEVELS_PER_WORLD, LEVEL_COUNT, GoalType } from './levels';
import { seeded } from './rng';
import type { Difficulty } from './pieces';
import { filledCount } from './board';
import * as ads from './ads';

declare const __APP_VERSION__: string;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const SAVE_KEY = 'bp.save';

const view = new GameView($<HTMLCanvasElement>('board'));

const screens = {
  home: $('screen-home'),
  difficulty: $('screen-difficulty'),
  map: $('screen-map'),
  intro: $('screen-intro'),
  pause: $('screen-pause'),
  over: $('screen-over'),
  result: $('screen-result'),
  trophies: $('screen-trophies'),
  settings: $('screen-settings'),
};
type ScreenName = keyof typeof screens | 'game';

// Which screens stay visible underneath a pop-up panel.
const UNDERLAY: Partial<Record<ScreenName, ScreenName>> = {};

let current: ScreenName = 'home';
let returnTo: ScreenName = 'home'; // for Settings / Trophies
let game: Game | null = null;
let overTimer = 0;

// Current mode
type Mode = { kind: 'classic'; difficulty: Difficulty } | { kind: 'level'; level: Level };
let mode: Mode = { kind: 'classic', difficulty: 'medium' };
let classicStartTheme = 0; // index in THEMES
let classicMilestone = 0;
let classicBestAtStart = 0;
let newBestShown = false;
let mapWorld = 0;
let introLevel: Level | null = null;
let continued = false; // "Continue" (rewarded ad) already used in this Classic game
let statsFor: { game: Game; lines: number; moves: number } | null = null;

$('version').textContent = __APP_VERSION__;

// ------------------------------------------------------------------ helpers

function show(name: ScreenName, underlay: ScreenName | null = null) {
  current = name;
  UNDERLAY[name] = underlay ?? undefined;
  const under = UNDERLAY[name];
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name && k !== under);
  view.enabled = name === 'game';
  if (name !== 'game') view.cancelDrag();
  view.invalidate();
  if (name === 'home') refreshHome();
  // Banner ads: only on Home and end-of-game screens, never during play.
  if (name === 'home' || name === 'over' || name === 'result') ads.showBanner();
  else ads.hideBanner();
  if (name === 'over') refreshContinue();
}

function smallBlockCanvas(theme: Theme, color: number, size: number): HTMLCanvasElement {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const cv = document.createElement('canvas');
  cv.width = cv.height = Math.round(size * dpr);
  drawBlock(cv.getContext('2d')!, cv.width, theme.palette[color]);
  return cv;
}

// Home logo: 2×2 gem blocks drawn with the same style as the game.
(() => {
  const cv = $<HTMLCanvasElement>('logo-blocks');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const size = 92, cell = 46;
  cv.width = cv.height = Math.round(size * dpr);
  const g = cv.getContext('2d')!;
  [0, 2, 5, 3].forEach((color, i) => {
    g.drawImage(smallBlockCanvas(THEMES[0], color, cell), (i % 2) * cell * dpr, Math.floor(i / 2) * cell * dpr);
  });
})();

// Toasts (achievements, streak) shown one after another
const toastQueue: { icon: string; title: string; sub: string }[] = [];
let toastBusy = false;
function toast(icon: string, title: string, sub = '') {
  toastQueue.push({ icon, title, sub });
  if (!toastBusy) nextToast();
}
function nextToast() {
  const t = toastQueue.shift();
  const el = $('toast');
  if (!t) {
    toastBusy = false;
    el.classList.add('hidden');
    return;
  }
  toastBusy = true;
  el.innerHTML = `<span class="i">${t.icon}</span><div>${t.title}${t.sub ? `<small>${t.sub}</small>` : ''}</div>`;
  el.classList.remove('hidden');
  el.style.animation = 'none';
  void el.offsetWidth;
  el.style.animation = '';
  sfx.achievement();
  setTimeout(() => {
    el.classList.add('hidden');
    setTimeout(nextToast, 250);
  }, 2200);
}
function announce(list: (Achievement | null)[]) {
  for (const a of list) if (a) toast(a.icon, `Trophy: ${a.name}`, a.desc);
}

initBackground($('game-screen'));

function themeGradient(t: Theme) {
  return `radial-gradient(circle at 50% 35%, ${t.bgLight}, ${t.bg})`;
}

function applyTheme(t: Theme, instant = false) {
  view.setTheme(t);
  setBackground(t, instant);
  const gs = $('game-screen');
  gs.style.setProperty('--bg', t.bg);
  gs.style.setProperty('--accent', t.accent);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.bg);
}

// ------------------------------------------------------------------ Home

function refreshHome() {
  const bestAny = Math.max(profile.best.easy, profile.best.medium, profile.best.hard);
  $('classic-sub').textContent = bestAny ? `Best ${bestAny}` : 'Endless mode';
  $('adventure-sub').textContent = `★ ${totalLevelStars()} / ${LEVEL_COUNT * 3}`;
  const doneToday = !!profile.daily[today()];
  $('daily-sub').textContent = doneToday ? 'Completed today ✓' : 'New puzzle today!';
  const streak = currentStreak();
  $('streak-chip').classList.toggle('hidden', streak < 1);
  $('streak-count').textContent = String(streak);
  $('btn-resume-saved').classList.toggle('hidden', !localStorage.getItem(SAVE_KEY));
}

// ------------------------------------------------------------------ HUD

function updateHud(bump = false) {
  if (!game) return;
  const scoreEl = $('hud-score');
  scoreEl.textContent = String(game.score);
  if (mode.kind === 'classic') {
    $('hud-left-label').textContent = `BEST · ${mode.difficulty.toUpperCase()}`;
    $('hud-left-value').textContent = String(Math.max(profile.best[mode.difficulty], game.score));
  } else {
    const left = mode.level.moves - game.moves;
    $('hud-left-label').textContent = 'MOVES';
    $('hud-left-value').textContent = String(left);
    $('hud-left-value').style.color = left <= 3 ? '#ff6b6b' : '';
    const prog = Math.min(goalProgress(mode.level, game), mode.level.target);
    $('goal-count').textContent = `${prog}/${mode.level.target}`;
    $('goal-fill').style.width = `${(prog / mode.level.target) * 100}%`;
    $('goal-bar').classList.toggle('done', prog >= mode.level.target);
  }
  if (bump) {
    scoreEl.classList.remove('bump');
    void scoreEl.offsetWidth; // restart the CSS animation
    scoreEl.classList.add('bump');
  }
  // Mood: background glows brighter with combos; red edges when the board is nearly full.
  const combo = game.combo;
  $('mood').style.opacity = String(combo <= 0 ? 0 : Math.min(0.55, combo * 0.15));
  view.fire = combo >= 3;
  $('danger').style.opacity = filledCount(game.board) >= 44 ? '1' : '0';
}

const GOAL_ICONS: Record<GoalType, string> = { score: '🎯', lines: '➖', stars: '★', stones: '🪨' };
const GOAL_LABELS: Record<GoalType, string> = { score: 'Score', lines: 'Lines', stars: 'Stars', stones: 'Stones' };

// ------------------------------------------------------------------ Classic

function saveClassic() {
  if (game && mode.kind === 'classic' && !game.over) {
    localStorage.setItem(SAVE_KEY, game.serialize({ startTheme: classicStartTheme, continued }));
  }
}

function startClassic(difficulty: Difficulty, restored?: { game: Game; startTheme: number; continued?: boolean }) {
  clearTimeout(overTimer);
  mode = { kind: 'classic', difficulty };
  settings.difficulty = difficulty;
  saveSettings();
  game = restored?.game ?? new Game(difficulty);
  const startIdx = restored ? restored.startTheme : Math.max(0, THEMES.findIndex((t) => t.id === settings.startTheme));
  classicStartTheme = startIdx;
  continued = !!restored?.continued;
  classicMilestone = milestoneIndex(game.score);
  classicBestAtStart = profile.best[difficulty];
  newBestShown = game.score > classicBestAtStart;
  applyTheme(THEMES[(startIdx + classicMilestone) % THEMES.length], true);
  view.hints = game.rules.hints;
  view.setGame(game);
  $('goal-bar').classList.add('hidden');
  $('hud-left-value').style.color = '';
  saveClassic();
  updateHud();
  show('game');
}

function classicAfterMove(r: PlaceResult) {
  if (!game || mode.kind !== 'classic') return;
  // Theme milestones
  const m = milestoneIndex(game.score);
  if (m > classicMilestone) {
    classicMilestone = m;
    const t = THEMES[(classicStartTheme + m) % THEMES.length];
    applyTheme(t);
    const isNew = unlockTheme(t.id);
    view.celebrate(`${t.world}!`, t.accent, isNew ? 'New theme unlocked' : undefined);
    sfx.milestone();
    haptics.clear(3);
    announce([award('theme_' + t.id)]);
  }
  // New best score (only if there was a best to beat)
  if (!newBestShown && classicBestAtStart > 0 && game.score > classicBestAtStart) {
    newBestShown = true;
    view.celebrate('New best!', '#ffd43b');
  }
  const s = game.score;
  announce([s >= 500 ? award('score500') : null, s >= 1500 ? award('score1500') : null, s >= 4000 ? award('score4000') : null]);
  if (mode.difficulty === 'hard' && s >= 1000) announce([award('hard1000')]);

  if (r.gameOver) {
    localStorage.removeItem(SAVE_KEY);
    view.enabled = false;
    overTimer = window.setTimeout(() => {
      sfx.gameOver();
      haptics.gameOver();
      endClassic();
    }, 900);
  } else {
    saveClassic();
  }
}

function countUp(el: HTMLElement, to: number) {
  const start = performance.now();
  const dur = Math.min(900, 300 + to * 2);
  const step = (t: number) => {
    const k = Math.min(1, (t - start) / dur);
    el.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function endClassic() {
  if (!game || mode.kind !== 'classic') return;
  const d = mode.difficulty;
  const score = game.score;
  const isNewBest = score > profile.best[d];
  if (isNewBest) profile.best[d] = score;
  finishGameStats();
  $('over-best').textContent = String(profile.best[d]);
  $('over-diff').textContent = d[0].toUpperCase() + d.slice(1);
  $('over-new-best').classList.toggle('hidden', !isNewBest);
  show('over');
  countUp($('over-score'), score);
}

/** Stats + streak, after any finished game. */
function finishGameStats() {
  if (!game) return;
  const st = profile.stats;
  const again = statsFor?.game === game; // same game ending again after "Continue"
  if (!again) {
    st.gamesPlayed++;
    ads.gameEnded();
  }
  st.linesCleared += game.linesCleared - (again ? statsFor!.lines : 0);
  st.blocksPlaced += game.moves - (again ? statsFor!.moves : 0);
  statsFor = { game, lines: game.linesCleared, moves: game.moves };
  st.bestCombo = Math.max(st.bestCombo, game.bestCombo);
  saveProfile();
  if (recordPlayToday() && profile.streak.count >= 2) toast('🔥', `${profile.streak.count}-day streak!`, 'Come back tomorrow to keep it going');
  announce(checkProfileAchievements());
}

// ------------------------------------------------------------------ Adventure / Daily

function isDaily(l: Level) {
  return l.number === 0;
}

function levelUnlocked(n: number) {
  return n === 1 || (profile.levelStars[n - 2] ?? 0) > 0;
}

function worldUnlocked(w: number) {
  return levelUnlocked(w * LEVELS_PER_WORLD + 1);
}

function highestUnlocked(): number {
  let n = 1;
  while (n < LEVEL_COUNT && levelUnlocked(n + 1)) n++;
  return n;
}

function openMap(world?: number) {
  mapWorld = world ?? Math.floor((highestUnlocked() - 1) / LEVELS_PER_WORLD);
  renderMap();
  show('map');
}

const MAP_DECO: Record<string, string[]> = {
  gem: ['✨', '💎'],
  ice: ['❄️', '✨'],
  lava: ['🔥', '✨'],
  galaxy: ['🪐', '⭐', '✨'],
  gold: ['💰', '✨', '👑'],
};
const NODE_GAP = 92; // vertical space between levels on the trail

/** Adventure map: levels as gem blocks on a winding trail that climbs upwards. */
function renderMap() {
  const t = THEMES[mapWorld];
  const el = screens.map;
  el.style.setProperty('--map-bg', themeGradient(t));
  $('map-world').textContent = WORLDS[mapWorld];
  $('map-world-num').textContent = `World ${mapWorld + 1} of ${WORLDS.length}`;
  let stars = 0;
  for (let i = 0; i < LEVELS_PER_WORLD; i++) stars += profile.levelStars[mapWorld * LEVELS_PER_WORLD + i] ?? 0;
  const maxStars = LEVELS_PER_WORLD * 3;
  $('map-stars').textContent = `★ ${stars} / ${maxStars}`;
  $('map-bar-fill').style.width = `${(stars / maxStars) * 100}%`;
  ($('btn-world-prev') as HTMLButtonElement).disabled = mapWorld === 0;
  ($('btn-world-next') as HTMLButtonElement).disabled = mapWorld === WORLDS.length - 1;
  const unlocked = worldUnlocked(mapWorld);
  $('map-locked').classList.toggle('hidden', unlocked);

  const scroll = $('map-scroll');
  const path = $('map-path');
  path.innerHTML = '';
  const w = scroll.clientWidth || window.innerWidth;
  const top = 190; // room for the header + boss crown
  const bottom = 120; // room for the world arrows
  const h = top + bottom + (LEVELS_PER_WORLD - 1) * NODE_GAP;
  path.style.height = `${h}px`;
  const swing = Math.min(110, w * 0.3);
  const pos = (i: number) => ({ x: w / 2 + Math.sin(i * 0.95) * swing, y: h - bottom - i * NODE_GAP });

  // The trail
  const hi = highestUnlocked();
  const firstN = mapWorld * LEVELS_PER_WORLD + 1;
  const doneUpTo = Math.max(0, Math.min(LEVELS_PER_WORLD - 1, hi - firstN)); // index of the last reachable level
  const seg = (from: number, to: number) => {
    let d = '';
    for (let i = from; i <= to; i++) {
      const p = pos(i);
      if (i === from) d += `M${p.x},${p.y}`;
      else {
        const q = pos(i - 1);
        const my = (q.y + p.y) / 2;
        d += ` C${q.x},${my} ${p.x},${my} ${p.x},${p.y}`;
      }
    }
    return d;
  };
  const all = seg(0, LEVELS_PER_WORLD - 1);
  const done = unlocked && doneUpTo > 0 ? seg(0, doneUpTo) : '';
  path.insertAdjacentHTML(
    'beforeend',
    `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
      <path d="${all}" stroke="rgba(0,0,0,0.28)" stroke-width="18" fill="none" stroke-linecap="round"/>
      <path d="${all}" stroke="rgba(255,255,255,0.45)" stroke-width="4" stroke-dasharray="2 12" fill="none" stroke-linecap="round"/>
      ${done ? `<path d="${done}" stroke="#ffd43b" stroke-width="5" stroke-dasharray="2 12" fill="none" stroke-linecap="round"/>` : ''}
    </svg>`,
  );

  // Decorations on the sides (fixed per world, so they don't jump around)
  const rnd = seeded(1000 + mapWorld);
  const deco = MAP_DECO[t.id] ?? MAP_DECO.gem;
  for (let k = 0; k < 14; k++) {
    const y = top - 60 + rnd() * (h - top);
    const left = rnd() < 0.5;
    const x = left ? 14 + rnd() * w * 0.14 : w - 14 - rnd() * w * 0.14;
    const d = document.createElement('div');
    d.className = 'map-deco';
    d.textContent = deco[Math.floor(rnd() * deco.length)];
    d.style.left = `${x}px`;
    d.style.top = `${y}px`;
    d.style.fontSize = `${16 + rnd() * 14}px`;
    path.appendChild(d);
  }

  // Level nodes
  let currentY = h - bottom;
  for (let i = 0; i < LEVELS_PER_WORLD; i++) {
    const n = firstN + i;
    const ok = unlocked && levelUnlocked(n);
    const s = profile.levelStars[n - 1] ?? 0;
    const current = ok && n === hi && s === 0;
    const boss = i === LEVELS_PER_WORLD - 1;
    const size = current ? 66 : boss ? 64 : 56;
    const p = pos(i);
    const b = document.createElement('button');
    b.className = 'map-node' + (ok ? '' : ' locked') + (current ? ' current' : '');
    b.style.left = `${p.x}px`;
    b.style.top = `${p.y}px`;
    const gem = document.createElement('span');
    gem.className = 'gem';
    gem.style.width = gem.style.height = `${size}px`;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cv = document.createElement('canvas');
    cv.width = cv.height = Math.round(size * dpr);
    const g = cv.getContext('2d')!;
    if (ok) drawBlock(g, cv.width, t.palette[i % 8]);
    else drawStone(g, cv.width, false);
    gem.appendChild(cv);
    gem.insertAdjacentHTML('beforeend', `<span class="num">${ok ? n : '🔒'}</span>`);
    b.appendChild(gem);
    if (ok) b.insertAdjacentHTML('beforeend', `<span class="stars">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>`);
    if (boss) b.insertAdjacentHTML('afterbegin', '<span class="crown">👑</span>');
    if (current) {
      b.insertAdjacentHTML('afterbegin', '<span class="flag">▶ PLAY</span>');
      currentY = p.y;
    }
    if (ok) {
      b.addEventListener('click', () => {
        sfx.click();
        openIntro(getLevel(n));
      });
    }
    path.appendChild(b);
  }
  // Scroll so the current level is in the middle of the screen
  if (!unlocked) currentY = h - bottom;
  else if (hi >= firstN + LEVELS_PER_WORLD) currentY = pos(LEVELS_PER_WORLD - 1).y; // world finished: show the top
  else currentY = pos(Math.max(0, hi - firstN)).y;
  requestAnimationFrame(() => {
    scroll.scrollTop = Math.max(0, currentY - scroll.clientHeight / 2);
  });
}

function openIntro(level: Level) {
  introLevel = level;
  const daily = isDaily(level);
  $('intro-title').textContent = daily ? 'Daily Challenge' : `Level ${level.number}`;
  $('intro-world').textContent = daily ? new Date().toDateString() : WORLDS[level.world];
  $('intro-icon').textContent = GOAL_ICONS[level.goal];
  $('intro-goal').textContent = goalText(level.goal, level.target);
  $('intro-moves').textContent = `in ${level.moves} moves`;
  const best = daily ? 0 : profile.levelStars[level.number - 1] ?? 0;
  $('intro-best').innerHTML = daily ? '' : `${'<b>★</b>'.repeat(best)}${'★'.repeat(3 - best)}`;
  const cal = $('daily-calendar');
  cal.classList.toggle('hidden', !daily);
  const note = $('intro-note');
  note.classList.toggle('hidden', !daily);
  if (daily) {
    renderCalendar(cal);
    const done = !!profile.daily[today()];
    note.textContent = done ? 'Completed today ✓ You can play it again for fun.' : 'Same puzzle for everyone today. Try until you beat it!';
  }
  show('intro', daily ? 'home' : 'map');
}

function renderCalendar(el: HTMLElement) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let html = ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<div class="h">${d}</div>`).join('');
  for (let i = 0; i < first.getDay(); i++) html += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const key = today(new Date(now.getFullYear(), now.getMonth(), d));
    const cls = ['d', profile.daily[key] ? 'done' : '', d === now.getDate() ? 'today' : ''].join(' ');
    html += `<div class="${cls}">${profile.daily[key] ? '✓' : d}</div>`;
  }
  el.innerHTML = html;
}

function startLevel(level: Level) {
  clearTimeout(overTimer);
  mode = { kind: 'level', level };
  game = new Game('medium', seeded(level.seed), level.board);
  applyTheme(THEMES[level.world], true);
  view.hints = false;
  view.setGame(game);
  $('goal-bar').classList.remove('hidden');
  $('goal-icon').textContent = GOAL_ICONS[level.goal];
  $('goal-label').textContent = GOAL_LABELS[level.goal];
  updateHud();
  show('game');
  // Collected stars fly to the goal counter
  requestAnimationFrame(() => {
    const c = $('board').getBoundingClientRect();
    const g = $('goal-count').getBoundingClientRect();
    view.starTarget = { x: g.left + g.width / 2 - c.left, y: g.top + g.height / 2 - c.top };
  });
}

function levelAfterMove(r: PlaceResult) {
  if (!game || mode.kind !== 'level') return;
  const level = mode.level;
  const won = goalProgress(level, game) >= level.target;
  const outOfMoves = game.moves >= level.moves;
  if (won || outOfMoves || r.gameOver) {
    view.enabled = false;
    overTimer = window.setTimeout(() => endLevel(won, r.gameOver && !outOfMoves), won ? 700 : 900);
  }
}

function endLevel(won: boolean, noSpace: boolean) {
  if (!game || mode.kind !== 'level') return;
  const level = mode.level;
  const daily = isDaily(level);
  const starsEl = $('result-stars');
  const next = $('btn-result-next');
  if (won) {
    sfx.win();
    haptics.clear(3);
    const stars = starsForWin(level, game.moves);
    $('result-title').textContent = daily ? 'Challenge complete!' : 'Level complete!';
    starsEl.innerHTML = daily ? '<b>🏅</b>' : `${'<b>★</b>'.repeat(stars)}${'★'.repeat(3 - stars)}`;
    if (daily) {
      const t = today();
      if (!profile.daily[t]) {
        profile.daily[t] = true;
        profile.stats.dailyDone++;
      }
      $('result-text').textContent = 'Come back tomorrow for a new puzzle!';
    } else {
      const i = level.number - 1;
      profile.levelStars[i] = Math.max(profile.levelStars[i] ?? 0, stars);
      $('result-text').textContent = `${game.moves} of ${level.moves} moves used · Score ${game.score}`;
      // Reaching a new world unlocks its theme
      if (level.number % LEVELS_PER_WORLD === 0 && level.world + 1 < THEMES.length) {
        const t = THEMES[level.world + 1];
        if (unlockTheme(t.id)) toast('🎨', `${t.name} theme unlocked!`, `${t.world} is now open`);
        announce([award('theme_' + t.id)]);
      }
    }
    saveProfile();
    next.textContent = daily ? 'Home' : level.number < LEVEL_COUNT ? 'Next level' : 'Map';
    next.classList.remove('hidden');
  } else {
    sfx.fail();
    haptics.gameOver();
    $('result-title').textContent = noSpace ? 'No space left' : 'Out of moves';
    starsEl.innerHTML = '';
    const prog = Math.min(goalProgress(level, game), level.target);
    $('result-text').textContent = `${goalText(level.goal, level.target)} · you got ${prog}. Try again!`;
    next.classList.add('hidden');
  }
  $('btn-result-map').textContent = daily ? 'Home' : 'Map';
  finishGameStats();
  show('result');
}

// ------------------------------------------------------------------ Move feedback

view.onPickup = () => sfx.pickup();
view.onDrop = () => sfx.drop();
view.onStarArrived = () => {
  sfx.star();
  haptics.place();
};
let fireShown = false;
view.onPlaced = (r: PlaceResult) => {
  if (!game) return;
  const lines = r.clearedRows.length + r.clearedCols.length;
  if (lines > 0) {
    sfx.clear(lines);
    if (r.combo > 1) sfx.combo(r.combo);
    haptics.clear(lines);
    announce([
      award('first_clear'),
      lines >= 2 ? award('double') : null,
      lines >= 3 ? award('triple') : null,
      lines >= 4 ? award('quad') : null,
      r.combo >= 3 ? award('combo3') : null,
      r.combo >= 5 ? award('combo5') : null,
      r.combo >= 8 ? award('combo8') : null,
    ]);
  } else {
    sfx.place();
    haptics.place();
  }
  if (game.combo >= 3 && !fireShown) {
    fireShown = true;
    view.celebrate('On fire!', '#ff8a2a');
  }
  if (game.combo < 3) fireShown = false;
  updateHud(lines > 0);
  if (mode.kind === 'classic') classicAfterMove(r);
  else levelAfterMove(r);
};

// ------------------------------------------------------------------ Trophies & settings

function openTrophies() {
  returnTo = current;
  const st = profile.stats;
  const cells: [string, string | number][] = [
    ['Games played', st.gamesPlayed],
    ['Lines cleared', st.linesCleared],
    ['Best combo', st.bestCombo ? `×${st.bestCombo}` : '–'],
    ['Pieces placed', st.blocksPlaced],
    ['Best Easy · Med · Hard', `${profile.best.easy} · ${profile.best.medium} · ${profile.best.hard}`],
    ['Adventure stars', `${totalLevelStars()} / ${LEVEL_COUNT * 3}`],
    ['Daily challenges', st.dailyDone],
    ['Best streak', st.bestStreak ? `${st.bestStreak} days` : '–'],
  ];
  $('stats-grid').innerHTML = cells.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
  const got = new Set(profile.achievements);
  $('ach-count').textContent = `${got.size} of ${ACHIEVEMENTS.length} trophies`;
  $('ach-list').innerHTML = ACHIEVEMENTS.map(
    (a) => `<div class="ach ${got.has(a.id) ? '' : 'locked'}"><span class="i">${a.icon}</span><div><b>${a.name}</b><span>${a.desc}</span></div></div>`,
  ).join('');
  show('trophies', returnTo === 'home' ? 'home' : null);
}

function openSettings() {
  returnTo = current;
  $<HTMLInputElement>('set-sound').checked = settings.sound;
  $<HTMLInputElement>('set-vibration').checked = settings.vibration;
  renderThemePicker();
  show('settings', current === 'home' ? 'home' : null);
}

function renderThemePicker() {
  const box = $('theme-picker');
  box.innerHTML = '';
  for (const t of THEMES) {
    const unlocked = profile.themes.includes(t.id);
    const b = document.createElement('button');
    b.className = `theme-opt ${settings.startTheme === t.id ? 'selected' : ''} ${unlocked ? '' : 'locked'}`;
    b.style.setProperty('--tbg', themeGradient(t));
    if (unlocked) b.appendChild(smallBlockCanvas(t, 5, 28));
    else b.insertAdjacentHTML('beforeend', '<span style="font-size:20px">🔒</span>');
    b.insertAdjacentHTML('beforeend', `<span>${t.name}</span>`);
    b.addEventListener('click', () => {
      if (!unlocked) {
        toast('🔒', `${t.name} is locked`, 'Reach it in Classic or Adventure');
        return;
      }
      sfx.click();
      settings.startTheme = t.id;
      saveSettings();
      renderThemePicker();
    });
    box.appendChild(b);
  }
}

// ------------------------------------------------------------------ Buttons

window.addEventListener('pointerdown', unlockAudio, { capture: true });

function onTap(id: string, fn: () => void) {
  $(id).addEventListener('click', () => {
    sfx.click();
    fn();
  });
}

function refreshDifficultyBests() {
  document.querySelectorAll<HTMLElement>('[data-best]').forEach((el) => {
    el.textContent = String(profile.best[el.dataset.best as Difficulty] ?? 0);
  });
  // Mark the difficulty played last
  document.querySelectorAll<HTMLElement>('.diff-card').forEach((c) => {
    c.classList.toggle('last', c.dataset.diff === settings.difficulty && profile.stats.gamesPlayed > 0);
  });
}

// Difficulty badges: 1, 2 or 3 gems (more gems = harder)
(() => {
  const sets: Record<string, [number, number, number][]> = {
    // [color, x, y] in units of one gem
    easy: [[3, 0.5, 0.5]],
    medium: [[5, 0, 1], [4, 1, 0]],
    hard: [[0, 0, 1], [1, 1, 1], [6, 0.5, 0]],
  };
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  document.querySelectorAll<HTMLCanvasElement>('canvas.diff-badge').forEach((cv) => {
    const list = sets[cv.dataset.gems!];
    const size = 58, gem = list.length === 1 ? 30 : list.length === 2 ? 22 : 20;
    cv.width = cv.height = Math.round(size * dpr);
    const g = cv.getContext('2d')!;
    const off = (size - gem * 2) / 2;
    for (const [c, x, y] of list) {
      g.drawImage(smallBlockCanvas(THEMES[0], c, gem), (off + x * gem) * dpr, (off + y * gem) * dpr);
    }
  });
})();

onTap('btn-classic', () => {
  refreshDifficultyBests();
  show('difficulty', 'home');
});
document.querySelectorAll<HTMLElement>('[data-diff]').forEach((b) =>
  b.addEventListener('click', () => {
    sfx.click();
    localStorage.removeItem(SAVE_KEY);
    startClassic(b.dataset.diff as Difficulty);
  }),
);
onTap('btn-diff-back', () => show('home'));
onTap('btn-resume-saved', () => {
  const raw = localStorage.getItem(SAVE_KEY);
  const restored = raw ? Game.deserialize(raw) : null;
  if (restored) startClassic(restored.game.difficulty, { game: restored.game, startTheme: Number(restored.data.startTheme) || 0, continued: !!restored.data.continued });
  else {
    localStorage.removeItem(SAVE_KEY);
    refreshHome();
  }
});
onTap('btn-adventure', () => openMap());
onTap('btn-daily', () => openIntro(getDaily(today())));
onTap('btn-map-home', () => show('home'));
onTap('btn-world-prev', () => {
  mapWorld = Math.max(0, mapWorld - 1);
  renderMap();
});
onTap('btn-world-next', () => {
  mapWorld = Math.min(WORLDS.length - 1, mapWorld + 1);
  renderMap();
});
onTap('btn-intro-start', () => introLevel && startLevel(introLevel));
onTap('btn-intro-back', () => (introLevel && isDaily(introLevel) ? show('home') : openMap(mapWorld)));

onTap('btn-pause', () => current === 'game' && show('pause'));
onTap('btn-resume', () => show('game'));
onTap('btn-restart', () => {
  if (mode.kind === 'classic') {
    localStorage.removeItem(SAVE_KEY);
    startClassic(mode.difficulty);
  } else startLevel(mode.level);
});
onTap('btn-home', () => (mode.kind === 'level' && !isDaily(mode.level) ? openMap(mode.level.world) : show('home')));
onTap('btn-again', () => leaveEndScreen(() => mode.kind === 'classic' && startClassic(mode.difficulty)));
onTap('btn-over-home', () => leaveEndScreen(() => show('home')));

onTap('btn-result-next', () =>
  leaveEndScreen(() => {
    if (mode.kind !== 'level') return;
    const l = mode.level;
    if (isDaily(l)) show('home');
    else if (l.number < LEVEL_COUNT) openIntro(getLevel(l.number + 1));
    else openMap(l.world);
  }),
);
onTap('btn-result-retry', () => leaveEndScreen(() => mode.kind === 'level' && startLevel(mode.level)));
onTap('btn-result-map', () => leaveEndScreen(resultBack));

// ------------------------------------------------------------------ Ads

function resultBack() {
  if (mode.kind === 'level' && !isDaily(mode.level)) openMap(mode.level.world);
  else show('home');
}

/** Leaving an end-of-game screen: an interstitial may show first (rules in ads.ts). */
let leaving = false;
async function leaveEndScreen(next: () => void) {
  if (leaving) return;
  leaving = true;
  try {
    await ads.maybeShowInterstitial();
  } finally {
    leaving = false;
  }
  next();
}

/** "Continue" on Classic game over: once per game, only if an ad is ready. */
function refreshContinue() {
  const btn = $<HTMLButtonElement>('btn-continue');
  const can = current === 'over' && mode.kind === 'classic' && !continued && !!game && ads.rewardedAvailable();
  btn.classList.toggle('hidden', !can);
  btn.disabled = false;
}
ads.setRewardedListener(refreshContinue);

onTap('btn-continue', async () => {
  const btn = $<HTMLButtonElement>('btn-continue');
  if (btn.disabled || !game || mode.kind !== 'classic' || continued) return;
  btn.disabled = true;
  const rewarded = await ads.showRewarded(); // true only after Google's reward callback
  if (rewarded && game && game.continueWithFittingPieces()) {
    continued = true;
    clearTimeout(overTimer);
    view.setGame(game);
    view.popTray();
    view.hints = game.rules.hints;
    saveClassic();
    updateHud();
    show('game');
    toast('▶', 'Continue!', '3 new pieces · your score is kept');
  } else {
    if (current === 'over') ads.showBanner();
    refreshContinue();
    if (!rewarded) toast('ℹ️', 'No reward this time', 'Watch the whole ad to continue');
  }
});

const PRIVACY_URL = 'https://itbutik.github.io/block-puzzle/privacy-policy.html';
onTap('btn-policy', () => {
  Browser.open({ url: PRIVACY_URL }).catch(() => window.open(PRIVACY_URL, '_blank'));
});

onTap('btn-privacy', async () => {
  const shown = await ads.showPrivacyOptions();
  if (!shown) toast('🔒', 'Nothing to change here', 'Privacy choices are only needed in some regions');
});

onTap('btn-trophies', openTrophies);
onTap('btn-trophies-close', () => show(returnTo));
onTap('btn-settings', openSettings);
onTap('btn-pause-settings', openSettings);
onTap('btn-settings-close', () => show(returnTo));

$<HTMLInputElement>('set-sound').addEventListener('change', (e) => {
  settings.sound = (e.target as HTMLInputElement).checked;
  saveSettings();
  sfx.click();
});
$<HTMLInputElement>('set-vibration').addEventListener('change', (e) => {
  settings.vibration = (e.target as HTMLInputElement).checked;
  saveSettings();
  haptics.tap();
});

// Android back button and app going to background
App.addListener('backButton', () => {
  switch (current) {
    case 'game': show('pause'); break;
    case 'pause': show('game'); break;
    case 'settings':
    case 'trophies': show(returnTo); break;
    case 'over': leaveEndScreen(() => show('home')); break;
    case 'difficulty':
    case 'map': show('home'); break;
    case 'intro': introLevel && !isDaily(introLevel) ? openMap(mapWorld) : show('home'); break;
    case 'result': leaveEndScreen(resultBack); break;
    default: App.exitApp();
  }
}).catch(() => {});
App.addListener('pause', () => {
  suspendAudio();
  if (current === 'game' && view.enabled) show('pause');
}).catch(() => {});
App.addListener('resume', () => unlockAudio()).catch(() => {});


show('home');
ads.initAds();

// Test-only shortcuts (development server only; removed from the real app).
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__bp = {
    win: () => endLevel(true, false),
    lose: () => endLevel(false, false),
    classicOver: () => endClassic(),
  };
}
