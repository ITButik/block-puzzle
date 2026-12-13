import './polyfills';
import { App } from '@capacitor/app';
import { Game, PlaceResult } from './game';
import { GameView } from './view';
import { storage } from './storage';
import { settings, saveSettings } from './settings';
import { sfx, unlockAudio, suspendAudio } from './audio';
import { haptics } from './haptics';
import { COLORS, drawBlock } from './blocks';

declare const __APP_VERSION__: string;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const view = new GameView($<HTMLCanvasElement>('board'));
const screens = {
  home: $('screen-home'),
  pause: $('screen-pause'),
  over: $('screen-over'),
  settings: $('screen-settings'),
};
type ScreenName = 'home' | 'game' | 'pause' | 'over' | 'settings';
let current: ScreenName = 'home';
let settingsReturn: ScreenName = 'home';
let game: Game | null = null;
let best = storage.getBest();
let overTimer = 0;

$('version').textContent = __APP_VERSION__;

// Home screen logo: 2×2 gem blocks drawn with the same style as the game.
(() => {
  const cv = $<HTMLCanvasElement>('logo-blocks');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const size = 92, cell = 46;
  cv.width = cv.height = Math.round(size * dpr);
  const g = cv.getContext('2d')!;
  [0, 2, 5, 3].forEach((color, i) => {
    const t = document.createElement('canvas');
    t.width = t.height = Math.round(cell * dpr);
    drawBlock(t.getContext('2d')!, t.width, COLORS[color]);
    g.drawImage(t, (i % 2) * cell * dpr, Math.floor(i / 2) * cell * dpr);
  });
})();

function show(name: ScreenName) {
  current = name;
  // Settings opens on top of the screen it was opened from (Home stays visible behind it).
  const keepHome = name === 'settings' && settingsReturn === 'home';
  for (const [k, el] of Object.entries(screens)) el.classList.toggle('hidden', k !== name && !(keepHome && k === 'home'));
  view.enabled = name === 'game';
  if (name !== 'game') view.cancelDrag();
  view.invalidate();
  if (name === 'home') {
    $('home-best').textContent = String(best);
    $('btn-resume-saved').classList.toggle('hidden', !storage.getSave());
  }
}

function openSettings() {
  settingsReturn = current;
  $<HTMLInputElement>('set-sound').checked = settings.sound;
  $<HTMLInputElement>('set-vibration').checked = settings.vibration;
  show('settings');
}

function updateHud(bump = false) {
  const scoreEl = $('hud-score');
  scoreEl.textContent = String(game?.score ?? 0);
  $('hud-best').textContent = String(Math.max(best, game?.score ?? 0));
  if (bump) {
    scoreEl.classList.remove('bump');
    void scoreEl.offsetWidth; // restart the CSS animation
    scoreEl.classList.add('bump');
  }
}

function startGame(g: Game) {
  clearTimeout(overTimer);
  game = g;
  view.setGame(g);
  storage.setSave(g.serialize());
  updateHud();
  show('game');
}

function newGame() {
  startGame(new Game());
}

/** Score counts up on the Game over screen. */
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

function endGame() {
  if (!game) return;
  const score = game.score;
  const isNewBest = score > best;
  if (isNewBest) {
    best = score;
    storage.setBest(best);
  }
  storage.setSave(null);
  $('over-best').textContent = String(best);
  $('over-new-best').classList.toggle('hidden', !isNewBest);
  show('over');
  countUp($('over-score'), score);
}

view.onPickup = () => sfx.pickup();
view.onDrop = () => sfx.drop();
view.onPlaced = (r: PlaceResult) => {
  if (!game) return;
  const lines = r.clearedRows.length + r.clearedCols.length;
  if (lines > 0) {
    sfx.clear(lines);
    if (r.combo > 1) sfx.combo(r.combo);
    haptics.clear(lines);
  } else {
    sfx.place();
    haptics.place();
  }
  updateHud(lines > 0);
  if (r.gameOver) {
    storage.setSave(null);
    view.enabled = false;
    // Short pause so the player can see the final board.
    overTimer = window.setTimeout(() => {
      sfx.gameOver();
      haptics.gameOver();
      endGame();
    }, 900);
  } else {
    storage.setSave(game.serialize());
  }
};

// Audio can only start after the first touch.
window.addEventListener('pointerdown', unlockAudio, { capture: true });

// Buttons (all make a small click sound)
function onTap(id: string, fn: () => void) {
  $(id).addEventListener('click', () => {
    sfx.click();
    fn();
  });
}
onTap('btn-play', newGame);
onTap('btn-resume-saved', () => {
  const saved = storage.getSave();
  const g = saved ? Game.deserialize(saved) : null;
  if (g) startGame(g);
  else newGame();
});
onTap('btn-pause', () => current === 'game' && show('pause'));
onTap('btn-resume', () => show('game'));
onTap('btn-restart', newGame);
onTap('btn-home', () => show('home'));
onTap('btn-again', newGame);
onTap('btn-over-home', () => show('home'));
onTap('btn-settings', openSettings);
onTap('btn-pause-settings', openSettings);
onTap('btn-settings-close', () => show(settingsReturn));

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
  if (current === 'game') show('pause');
  else if (current === 'pause') show('game');
  else if (current === 'settings') show(settingsReturn);
  else if (current === 'over') show('home');
  else App.exitApp();
}).catch(() => {});
App.addListener('pause', () => {
  suspendAudio();
  if (current === 'game' && view.enabled) show('pause');
}).catch(() => {});
App.addListener('resume', () => unlockAudio()).catch(() => {});

show('home');
