// audio.js — Web Audio sfx + music
import { G } from './state.js';
import { pick } from './util.js';

// ---------- audio ----------
export let AC = null, master = null, muted = false;
export function setMuted(v) { muted = v; }
export function initAudio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination); startMusic(); } catch (e) { AC = null; }
}
export function tone(f, d = 0.1, type = 'sine', v = 0.2, when = 0, slide = 0) {
  if (!AC) return; try {
    const t = AC.currentTime + when, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
  } catch (e) { }
}
export const SFX = {
  thud: () => tone(95, 0.16, 'sine', 0.3, 0, 45), whoosh: () => tone(260, 0.28, 'triangle', 0.1, 0, 900),
  scream: () => { tone(620, 0.45, 'sawtooth', 0.05, 0, 1300); tone(930, 0.35, 'square', 0.03, 0.05, 1600); },
  glass: () => { for (let i = 0; i < 5; i++) tone(2200 + Math.random() * 2400, 0.12, 'square', 0.04, i * 0.03, 900); },
  beep: () => tone(1850, 0.09, 'square', 0.07), cash: () => { tone(1320, 0.12, 'triangle', 0.2); tone(1760, 0.4, 'triangle', 0.18, 0.08); tone(2640, 0.35, 'sine', 0.08, 0.12); },
  click: () => tone(520, 0.07, 'triangle', 0.15, 0, 320), chime: () => { tone(988, 0.35, 'sine', 0.12); tone(784, 0.5, 'sine', 0.12, 0.18); },
  bell: () => { tone(1500, 0.7, 'triangle', 0.15); tone(3000, 0.4, 'sine', 0.04); }, horn: () => { tone(233, 0.3, 'sawtooth', 0.08); tone(233, 0.35, 'sawtooth', 0.08, 0.4); },
  bad: () => tone(200, 0.3, 'sawtooth', 0.12, 0, 90), good: () => { tone(660, 0.1, 'sine', 0.15); tone(990, 0.18, 'sine', 0.15, 0.08); },
  alarm: () => { for (let i = 0; i < 5; i++) tone(950, 0.15, 'square', 0.08, i * 0.28, 600); }, pick: () => tone(300, 0.08, 'triangle', 0.15, 0, 500),
  step: () => tone(110, 0.05, 'sine', 0.05), key: () => tone(900, 0.04, 'square', 0.05),
};
export function startMusic() {
  const chords = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]], pent = [523.3, 587.3, 659.3, 784, 880];
  let i = 0;
  setInterval(() => { if (!AC || muted || !G.started) return; const ch = chords[i++ % 4]; ch.forEach(f => tone(f, 2.3, 'sine', 0.025)); tone(ch[0] / 2, 2.3, 'triangle', 0.03); for (let k = 0; k < 3; k++) if (Math.random() < 0.6) tone(pick(pent), 0.35, 'triangle', 0.025, k * 0.6 + 0.3); }, 2400);
}
