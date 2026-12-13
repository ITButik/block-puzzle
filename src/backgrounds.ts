// Full-screen theme backgrounds: a soft glow plus a light decoration
// (snow, embers, stars or gold sparkles). Drawn once per theme, and
// cross-faded when the theme changes.
import type { Theme } from './themes';
import { seeded } from './rng';

const layers: HTMLCanvasElement[] = [];
let front = 0;
let currentId = '';

function paint(c: HTMLCanvasElement, t: Theme) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = window.innerWidth, h = window.innerHeight;
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext('2d')!;
  g.scale(dpr, dpr);
  const grad = g.createRadialGradient(w / 2, h * 0.38, 10, w / 2, h * 0.45, Math.max(w, h) * 0.8);
  grad.addColorStop(0, t.bgLight);
  grad.addColorStop(1, t.bg);
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  const r = seeded(7);
  const dot = (x: number, y: number, rad: number, color: string) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  };
  if (t.deco === 'stars') {
    for (let i = 0; i < 140; i++) dot(r() * w, r() * h, r() * 1.4 + 0.3, `rgba(255,255,255,${0.3 + r() * 0.7})`);
  } else if (t.deco === 'snow') {
    for (let i = 0; i < 70; i++) dot(r() * w, r() * h, r() * 2.2 + 0.8, `rgba(255,255,255,${0.2 + r() * 0.5})`);
  } else if (t.deco === 'embers') {
    const lg = g.createLinearGradient(0, h * 0.55, 0, h);
    lg.addColorStop(0, 'rgba(255,80,20,0)');
    lg.addColorStop(1, 'rgba(255,90,20,0.4)');
    g.fillStyle = lg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) dot(r() * w, h * 0.35 + r() * h * 0.65, r() * 1.9 + 0.5, `rgba(255,${(120 + r() * 100) | 0},40,${0.4 + r() * 0.5})`);
  } else if (t.deco === 'sparkles') {
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = r() * h, s = r() * 4.5 + 2;
      g.fillStyle = `rgba(255,215,90,${0.3 + r() * 0.5})`;
      g.beginPath();
      g.moveTo(x, y - s);
      g.quadraticCurveTo(x, y, x + s, y);
      g.quadraticCurveTo(x, y, x, y + s);
      g.quadraticCurveTo(x, y, x - s, y);
      g.quadraticCurveTo(x, y, x, y - s);
      g.fill();
    }
  }
}

/** Creates the two background layers inside `host` (behind everything else in it). */
export function initBackground(host: HTMLElement) {
  for (let i = 0; i < 2; i++) {
    const c = document.createElement('canvas');
    c.className = 'theme-bg';
    host.prepend(c);
    layers.push(c);
  }
}

let lastTheme: Theme | null = null;

export function setBackground(t: Theme, instant = false) {
  lastTheme = t;
  if (t.id === currentId) return;
  currentId = t.id;
  const next = 1 - front;
  paint(layers[next], t);
  layers[next].style.transition = instant ? 'none' : '';
  layers[front].style.transition = instant ? 'none' : '';
  layers[next].style.opacity = '1';
  layers[front].style.opacity = '0';
  front = next;
}

// Repaint when the screen size changes (e.g. rotation, split screen).
window.addEventListener('resize', () => {
  if (!lastTheme) return;
  paint(layers[front], lastTheme);
});
