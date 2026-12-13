// Tiny sound effects made in code (no sound files = small app, works offline).
import { settings } from './settings';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

/** Must be called from a tap/touch (browsers only allow audio after a user gesture). */
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function suspendAudio() {
  ctx?.suspend().catch(() => {});
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
  if (!ctx || !master) return;
  const t = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function ready() {
  return settings.sound && ctx && ctx.state === 'running';
}

export const sfx = {
  pickup() {
    if (!ready()) return;
    tone(520, 0, 0.05, 'sine', 0.12);
  },
  place() {
    if (!ready()) return;
    tone(220, 0, 0.09, 'triangle', 0.35, 140);
    tone(880, 0, 0.03, 'sine', 0.08);
  },
  drop() {
    // piece goes back to the tray
    if (!ready()) return;
    tone(300, 0, 0.1, 'sine', 0.12, 200);
  },
  clear(lines: number) {
    if (!ready()) return;
    const notes = [523, 659, 784, 1047, 1319];
    const n = Math.min(notes.length, 2 + lines);
    for (let i = 0; i < n; i++) tone(notes[i], i * 0.055, 0.18, 'triangle', 0.25);
  },
  combo(level: number) {
    if (!ready()) return;
    const base = 660 * Math.pow(1.06, Math.min(level, 10));
    tone(base, 0.12, 0.12, 'square', 0.06);
    tone(base * 1.5, 0.19, 0.16, 'square', 0.06);
  },
  gameOver() {
    if (!ready()) return;
    [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.28, 'triangle', 0.25));
  },
  milestone() {
    if (!ready()) return;
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.3, 'triangle', 0.22));
  },
  star() {
    if (!ready()) return;
    tone(1319, 0, 0.12, 'sine', 0.18);
    tone(1760, 0.06, 0.16, 'sine', 0.14);
  },
  win() {
    if (!ready()) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.25, 'triangle', 0.25));
    tone(1047, 0.5, 0.5, 'triangle', 0.25);
    tone(1319, 0.5, 0.5, 'sine', 0.15);
  },
  fail() {
    if (!ready()) return;
    tone(392, 0, 0.25, 'triangle', 0.22, 300);
    tone(294, 0.22, 0.4, 'triangle', 0.22, 200);
  },
  achievement() {
    if (!ready()) return;
    tone(880, 0, 0.12, 'sine', 0.15);
    tone(1175, 0.1, 0.12, 'sine', 0.15);
    tone(1568, 0.2, 0.25, 'sine', 0.15);
  },
  click() {
    if (!ready()) return;
    tone(700, 0, 0.04, 'sine', 0.1);
  },
};
