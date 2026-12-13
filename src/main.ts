import './polyfills';
import { App } from '@capacitor/app';
import { Game, PlaceResult } from './game';
import { GameView } from './view';
import { storage } from './storage';

declare const __APP_VERSION__: string;

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const view = new GameView($<HTMLCanvasElement>('board'));
const screens = {
  home: $('screen-home'),
  pause: $('screen-pause'),
  over: $('screen-over'),
};
type ScreenName = 'home' | 'game' | 'pause' | 'over';
let current: ScreenName = 'home';
let game: Game | null = null;
let best = storage.getBest();
let overTimer = 0;

$('version').textContent = __APP_VERSION__;

function show(name: ScreenName) {
  current = name;
  screens.home.classList.toggle('hidden', name !== 'home');
  screens.pause.classList.toggle('hidden', name !== 'pause');
  screens.over.classList.toggle('hidden', name !== 'over');
  view.enabled = name === 'game';
  if (name !== 'game') view.cancelDrag();
  view.invalidate();
  if (name === 'home') {
    $('home-best').textContent = String(best);
    $('btn-resume-saved').classList.toggle('hidden', !storage.getSave());
  }
}

function updateHud() {
  $('hud-score').textContent = String(game?.score ?? 0);
  $('hud-best').textContent = String(Math.max(best, game?.score ?? 0));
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

function endGame() {
  if (!game) return;
  const score = game.score;
  const isNewBest = score > best;
  if (isNewBest) {
    best = score;
    storage.setBest(best);
  }
  storage.setSave(null);
  $('over-score').textContent = String(score);
  $('over-best').textContent = String(best);
  $('over-new-best').classList.toggle('hidden', !isNewBest);
  show('over');
}

view.onPlaced = (r: PlaceResult) => {
  if (!game) return;
  updateHud();
  if (r.gameOver) {
    storage.setSave(null);
    view.enabled = false;
    // Short pause so the player can see the final board.
    overTimer = window.setTimeout(endGame, 900);
  } else {
    storage.setSave(game.serialize());
  }
};

// Buttons
$('btn-play').addEventListener('click', newGame);
$('btn-resume-saved').addEventListener('click', () => {
  const saved = storage.getSave();
  const g = saved ? Game.deserialize(saved) : null;
  if (g) startGame(g);
  else newGame();
});
$('btn-pause').addEventListener('click', () => current === 'game' && show('pause'));
$('btn-resume').addEventListener('click', () => show('game'));
$('btn-restart').addEventListener('click', newGame);
$('btn-home').addEventListener('click', () => show('home'));
$('btn-again').addEventListener('click', newGame);
$('btn-over-home').addEventListener('click', () => show('home'));

// Android back button and app going to background
App.addListener('backButton', () => {
  if (current === 'game') show('pause');
  else if (current === 'pause') show('game');
  else if (current === 'over') show('home');
  else App.exitApp();
}).catch(() => {});
App.addListener('pause', () => {
  if (current === 'game' && view.enabled) show('pause');
}).catch(() => {});

show('home');
