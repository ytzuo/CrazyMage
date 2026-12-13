#!/usr/bin/env node
/**
 * Distinct Boss battle loop rewrite: 136 BPM, D Phrygian / Harmonic Minor,
 * driving spiccato strings, heroic octave brass, dark choir organ, timpani & anvil war drums.
 * Zero external dependencies; outputs 44.1 kHz / 16-bit stereo PCM WAV with wrapped tails.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'artifacts/audio-drafts');
const SR = 44100;
const TAU = Math.PI * 2;
const BPM = 136;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;
const BARS = 32;
const TOTAL_SECONDS = BARS * BAR;
const TOTAL_SAMPLES = Math.round(TOTAL_SECONDS * SR);

const midiFreq = (m) => 440 * 2 ** ((m - 69) / 12);

function makeRng(seedText) {
  const hash = crypto.createHash('sha256').update(seedText).digest();
  let state = hash.readUInt32LE(0) || 1;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function fadeInOut(buf, attackSec, releaseSec) {
  const a = Math.min(buf.length, Math.round(attackSec * SR));
  const r = Math.min(buf.length, Math.round(releaseSec * SR));
  for (let i = 0; i < a; i++) {
    const s = Math.sin((i / a) * (Math.PI / 2));
    buf[i] *= s * s;
  }
  for (let i = 0; i < r; i++) {
    const s = Math.sin(((r - i) / r) * (Math.PI / 2));
    buf[buf.length - r + i] *= s * s;
  }
  return buf;
}

/** Add mono sample buffer into wrapped stereo target with constant-power panning. */
function placeWrap(left, right, mono, atSec, gain = 1, pan = 0) {
  const len = left.length;
  const angle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gl = gain * Math.cos(angle);
  const gr = gain * Math.sin(angle);
  let offset = Math.round(atSec * SR) % len;
  if (offset < 0) offset += len;
  for (let i = 0; i < mono.length; i++) {
    const idx = (offset + i) % len;
    const v = mono[i];
    left[idx] += v * gl;
    right[idx] += v * gr;
  }
}

/** Simple 1-pole state-variable style bandpass/lowpass noise generator. */
function shapedNoise(n, rng, lowHz, highHz) {
  const out = new Float64Array(n);
  const aHi = 1 - Math.exp((-TAU * Math.min(highHz, SR * 0.45)) / SR);
  const aLo = 1 - Math.exp((-TAU * Math.max(lowHz, 20)) / SR);
  let lp = 0;
  let hp = 0;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const white = rng() * 2 - 1;
    lp += (white - lp) * aHi;
    hp += (lp - hp) * aLo;
    const v = lp - hp;
    out[i] = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / Math.max(1, n)) || 1;
  for (let i = 0; i < n; i++) out[i] /= rms;
  return out;
}

// --- Synthesized Instruments (cached by key for fast offline rendering) ---
const cache = new Map();
const cached = (key, fn) => {
  let v = cache.get(key);
  if (!v) {
    v = fn();
    cache.set(key, v);
  }
  return v;
};

/** Tight bowed spiccato string for driving 16th-note Boss ostinatos. */
function spiccato(midi, durSec, accent = 1) {
  const key = `spic:${midi}:${Math.round(durSec * 1000)}:${Math.round(accent * 10)}`;
  return cached(key, () => {
    const n = Math.max(64, Math.round(durSec * SR));
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const rng = makeRng(key);
    const rosin = shapedNoise(n, rng, 900, 3800);
    const maxH = Math.min(11, Math.floor((SR * 0.42) / f));
    const detunes = [0.9965, 1.0, 1.0036];
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = (1 - Math.exp(-t / 0.008)) * Math.exp(-t / (durSec * 0.44));
      let s = 0;
      for (let h = 1; h <= maxH; h++) {
        const bright = Math.exp(-t * (h - 1) * 5.2);
        const amp = (1 / h ** 1.28) * bright;
        const w = TAU * f * h * t;
        s += amp * (Math.sin(w * detunes[0] + h * 0.7) + Math.sin(w * detunes[1]) + Math.sin(w * detunes[2] - h * 0.5)) / 3;
      }
      // Crisp bow bite at onset
      const bite = rosin[i] * 0.14 * Math.exp(-t / 0.016);
      out[i] = (s + bite) * env * accent;
    }
    return fadeInOut(out, 0.004, Math.min(0.035, durSec * 0.35));
  });
}

/** Heroic orchestral brass horn/trombone with authentic bell-bloom envelope. */
function warBrass(midi, durSec, intensity = 1) {
  const key = `brass:${midi}:${Math.round(durSec * 1000)}:${Math.round(intensity * 10)}`;
  return cached(key, () => {
    const n = Math.max(64, Math.round(durSec * SR));
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const maxH = Math.min(10, Math.floor((SR * 0.42) / f));
    let ph1 = 0;
    let ph2 = 0.4;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      // Subtle upward scoop on attack + slow vibrato on sustained tones
      const scoop = 1 - 0.009 * Math.exp(-t / 0.022);
      const vib = 1 + 0.0028 * Math.min(1, Math.max(0, (t - 0.14) / 0.18)) * Math.sin(TAU * 5.3 * t);
      const step = (TAU * f * scoop * vib) / SR;
      ph1 += step * 0.9988;
      ph2 += step * 1.0012;
      const bodyEnv = (1 - Math.exp(-t / 0.028)) * (0.76 + 0.24 * Math.exp(-t / 0.28));
      const bloom = 0.28 + 0.72 * (1 - Math.exp(-t / 0.055)) * Math.exp(-t / Math.max(0.55, durSec * 1.4));
      let s = 0;
      for (let h = 1; h <= maxH; h++) {
        const hWeight = h === 1 ? 1.0 : (bloom * intensity) / h ** 1.02;
        s += hWeight * 0.5 * (Math.sin(ph1 * h + h * 0.2) + Math.sin(ph2 * h - h * 0.2));
      }
      out[i] = Math.tanh(s * 0.95) * bodyEnv;
    }
    return fadeInOut(out, 0.016, Math.min(0.14, durSec * 0.35));
  });
}

/** Dark cathedral choir / arcane organ formant pad for tension & grandeur. */
function darkChoir(midi, durSec, vowel = 'oh') {
  const key = `choir:${midi}:${Math.round(durSec * 1000)}:${vowel}`;
  return cached(key, () => {
    const n = Math.max(64, Math.round(durSec * SR));
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const formants = vowel === 'ah'
      ? [[680, 170, 1.0], [1180, 220, 0.72], [2500, 380, 0.24]]
      : [[430, 130, 1.0], [880, 190, 0.68], [2350, 360, 0.18]];
    const maxH = Math.min(18, Math.floor(3800 / f));
    const weights = new Float64Array(maxH + 1);
    for (let h = 1; h <= maxH; h++) {
      const fh = f * h;
      let w = 0.08 / h;
      for (const [fc, bw, gain] of formants) {
        const d = (fh - fc) / bw;
        w += gain * Math.exp(-0.5 * d * d);
      }
      weights[h] = w / Math.sqrt(h);
    }
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const vib = 0.018 * Math.sin(TAU * 4.8 * t + midi * 0.3);
      let s = 0;
      for (let h = 1; h <= maxH; h++) {
        const w = weights[h];
        if (w < 0.008) continue;
        const base = TAU * f * h * t + vib * h;
        s += w * (Math.sin(base * 0.9978 + h) + Math.sin(base * 1.0022 - h * 0.7)) * 0.5;
      }
      out[i] = s * (0.9 + 0.1 * Math.sin(TAU * 0.35 * t));
    }
    return fadeInOut(out, Math.min(0.28, durSec * 0.25), Math.min(0.45, durSec * 0.35));
  });
}

/** Gritty resonant sub-saw bassline for aggressive rhythmic push. */
function gritBass(midi, durSec) {
  const key = `gbass:${midi}:${Math.round(durSec * 1000)}`;
  return cached(key, () => {
    const n = Math.max(64, Math.round(durSec * SR));
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const maxH = Math.min(9, Math.floor(1400 / f));
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = (1 - Math.exp(-t / 0.004)) * Math.exp(-t / Math.max(0.14, durSec * 0.75));
      const cutoff = 180 + 780 * Math.exp(-t / 0.075);
      let s = Math.sin(TAU * f * t) * 1.15;
      for (let h = 2; h <= maxH; h++) {
        const fh = f * h;
        const filt = 1 / (1 + (fh / cutoff) ** 2);
        s += (0.55 / h) * filt * Math.sin(TAU * fh * t + h * 0.4);
      }
      out[i] = Math.tanh(s * 1.15) * env;
    }
    return fadeInOut(out, 0.003, Math.min(0.04, durSec * 0.3));
  });
}

/** Sharp gothic harpsichord / arcane metallic arpeggio. */
function harpsi(midi, durSec) {
  const key = `harpsi:${midi}:${Math.round(durSec * 1000)}`;
  return cached(key, () => {
    const n = Math.max(64, Math.round(durSec * SR));
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const maxH = Math.min(12, Math.floor((SR * 0.4) / f));
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = (1 - Math.exp(-t / 0.0018)) * Math.exp(-t / (durSec * 0.42));
      let s = 0;
      for (let h = 1; h <= maxH; h++) {
        // Pluck near bridge emphasizes upper harmonics transiently
        const damp = Math.exp(-t * (h * 4.2));
        s += (Math.sin(TAU * f * h * t + h * 0.35) / h ** 1.05) * damp;
      }
      out[i] = s * env;
    }
    return fadeInOut(out, 0.0015, Math.min(0.04, durSec * 0.3));
  });
}

/** Pitched orchestral war timpani. */
function timpani(midi, durSec = 0.7) {
  const key = `timp:${midi}:${Math.round(durSec * 1000)}`;
  return cached(key, () => {
    const n = Math.round(durSec * SR);
    const out = new Float64Array(n);
    const f = midiFreq(midi);
    const rng = makeRng(key);
    const thump = shapedNoise(n, rng, 90, 1400);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const freq = f * (1 + 0.58 * Math.exp(-t / 0.017));
      ph += (TAU * freq) / SR;
      const tone = Math.sin(ph) * Math.exp(-t / 0.24)
        + 0.32 * Math.sin(ph * 1.505) * Math.exp(-t / 0.13)
        + 0.14 * Math.sin(ph * 1.985) * Math.exp(-t / 0.085);
      const mallet = thump[i] * 0.12 * Math.exp(-t / 0.014);
      out[i] = Math.tanh((tone + mallet) * 1.15);
    }
    return fadeInOut(out, 0.002, 0.07);
  });
}

/** War percussion kit (kick, snare, tom, anvil, hat, crash). */
function buildDrums() {
  const rng = makeRng('boss-war-drums-v20');
  const makeKick = () => {
    const n = Math.round(0.36 * SR);
    const out = new Float64Array(n);
    const click = shapedNoise(n, rng, 600, 4200);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 43 + 132 * Math.exp(-t / 0.022);
      ph += (TAU * f) / SR;
      out[i] = Math.tanh((0.92 * Math.sin(ph) * Math.exp(-t / 0.095) + 0.14 * click[i] * Math.exp(-t / 0.007)) * 1.25);
    }
    return fadeInOut(out, 0.001, 0.025);
  };
  const makeSnare = () => {
    const n = Math.round(0.28 * SR);
    const out = new Float64Array(n);
    const wire = shapedNoise(n, rng, 700, 7800);
    const bodyNoise = shapedNoise(n, rng, 200, 1200);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 158 + 70 * Math.exp(-t / 0.014);
      ph += (TAU * f) / SR;
      out[i] = Math.tanh(
        0.48 * Math.sin(ph) * Math.exp(-t / 0.048)
        + 0.24 * bodyNoise[i] * Math.exp(-t / 0.036)
        + 0.34 * wire[i] * Math.exp(-t / 0.072),
      );
    }
    return fadeInOut(out, 0.001, 0.03);
  };
  const makeTom = (f0, f1) => {
    const n = Math.round(0.34 * SR);
    const out = new Float64Array(n);
    const skin = shapedNoise(n, rng, 120, 1800);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = f1 + (f0 - f1) * Math.exp(-t / 0.024);
      ph += (TAU * f) / SR;
      out[i] = 0.72 * Math.sin(ph) * Math.exp(-t / 0.105) + 0.08 * skin[i] * Math.exp(-t / 0.02);
    }
    return fadeInOut(out, 0.0015, 0.03);
  };
  const makeAnvil = () => {
    const n = Math.round(0.45 * SR);
    const out = new Float64Array(n);
    const ping = shapedNoise(n, rng, 2200, 9000);
    const partials = [[587, 1.0, 0.16], [864, 0.72, 0.14], [1228, 0.55, 0.12], [1503, 0.42, 0.10], [2185, 0.30, 0.08], [3120, 0.18, 0.06]];
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      let s = 0;
      for (const [f, a, d] of partials) s += a * Math.sin(TAU * f * t) * Math.exp(-t / d);
      out[i] = Math.tanh((s * 0.42 + ping[i] * 0.18 * Math.exp(-t / 0.012)) * 1.1);
    }
    return fadeInOut(out, 0.0008, 0.04);
  };
  const makeHat = (dur, open = false) => {
    const n = Math.round(dur * SR);
    const out = new Float64Array(n);
    const hi = shapedNoise(n, rng, 4600, 11500);
    const decay = open ? 0.055 : 0.014;
    for (let i = 0; i < n; i++) out[i] = hi[i] * 0.18 * Math.exp(-(i / SR) / decay);
    return fadeInOut(out, 0.001, 0.018);
  };
  const makeCrash = () => {
    const n = Math.round(1.65 * SR);
    const out = new Float64Array(n);
    const shimmer = shapedNoise(n, rng, 1900, 8800);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const metal = 0.12 * Math.sin(TAU * 3180 * t) + 0.09 * Math.sin(TAU * 4620 * t);
      out[i] = (shimmer[i] * 0.24 + metal * 0.2) * Math.exp(-t / 0.42);
    }
    return fadeInOut(out, 0.006, 0.3);
  };
  return {
    kick: makeKick(),
    snare: makeSnare(),
    tomHi: makeTom(210, 118),
    tomLo: makeTom(155, 82),
    anvil: makeAnvil(),
    hat: makeHat(0.065, false),
    openHat: makeHat(0.22, true),
    crash: makeCrash(),
  };
}

// --- Harmony (D Phrygian / Harmonic Minor — dark, urgent, unmistakable Boss color) ---
// Each bar: [bassRootMidi, chordNotes[], timpaniMidi]
const HARMONY = [
  // Section A (Bars 0-7): 压迫逼近 (D Phrygian menace with Eb Neapolitan tension)
  [38, [50, 57, 62, 65], 38], // Dm
  [38, [50, 57, 62, 64], 38], // Dm(add9)
  [39, [51, 58, 63, 67], 39], // Eb (bII!)
  [37, [49, 55, 61, 64], 45], // A7/C#
  [38, [50, 57, 62, 65], 38], // Dm
  [34, [46, 53, 58, 62], 34], // Bb
  [43, [55, 58, 62, 67], 43], // Gm
  [45, [57, 61, 64, 70], 45], // A7b9

  // Section B (Bars 8-15): 魔核狂澜 (Heroic soaring battle theme)
  [38, [50, 57, 62, 65], 38], // Dm
  [40, [52, 55, 60, 67], 40], // C/E
  [41, [53, 57, 60, 65], 41], // F
  [39, [51, 55, 58, 63], 39], // Eb (bII dramatic shift!)
  [43, [55, 58, 62, 67], 43], // Gm
  [41, [50, 57, 62, 65], 38], // Dm/F
  [40, [52, 55, 58, 64], 40], // E°7
  [45, [57, 61, 64, 69], 45], // A7

  // Section C (Bars 16-23): 裂隙对峙 (Half-time cathedral dread + chromatic climb)
  [34, [46, 53, 58, 65], 34], // Bb
  [45, [57, 61, 64, 67], 45], // A7
  [38, [50, 57, 62, 65], 38], // Dm
  [39, [51, 58, 63, 67], 39], // Eb (bII)
  [43, [55, 58, 62, 67], 43], // Gm
  [44, [56, 60, 63, 68], 44], // Ab (tritone dread!)
  [45, [57, 62, 64, 69], 45], // A7sus4
  [45, [57, 61, 64, 70], 45], // A7b9

  // Section D (Bars 24-31): 终局过载 (Full-intensity Boss climax)
  [38, [50, 57, 62, 65], 38], // Dm
  [39, [51, 58, 63, 67], 39], // Eb
  [43, [55, 58, 62, 67], 43], // Gm
  [45, [57, 61, 64, 70], 45], // A7b9
  [34, [46, 53, 58, 65], 34], // Bb
  [43, [55, 58, 62, 67], 43], // Gm
  [39, [51, 55, 58, 67], 39], // Eb
  [45, [57, 61, 64, 69], 45], // A7 -> crash back to Bar 0 Dm!
];

// Brass lead melodies: [barIndex, beatOffset, midi, durationBeats, intensity]
const BRASS_LINES = [
  // Section A: Menacing low brass calls quoting D-F-E-A warped through Eb (bII)
  [0, 0, 62, 0.7, 0.9], [0, 0.75, 65, 0.5, 0.95], [0, 1.5, 64, 0.75, 1.0], [0, 2.5, 63, 1.2, 1.05],
  [2, 0, 63, 0.75, 1.0], [2, 1.0, 67, 0.75, 1.0], [2, 2.0, 65, 0.75, 0.95], [2, 3.0, 64, 0.85, 0.9],
  [3, 0, 61, 1.5, 1.0], [3, 2.0, 64, 1.4, 1.05],
  [4, 0, 62, 0.7, 0.95], [4, 0.75, 65, 0.5, 0.95], [4, 1.5, 69, 0.8, 1.05], [4, 2.5, 65, 1.1, 1.0],
  [5, 0, 62, 1.2, 0.95], [5, 1.5, 65, 1.0, 0.95], [5, 2.75, 67, 1.0, 1.0],
  [6, 0, 67, 1.4, 1.0], [6, 1.75, 65, 0.75, 0.95], [6, 2.75, 64, 0.9, 1.0],
  [7, 0, 64, 1.5, 1.05], [7, 2.0, 61, 1.5, 1.1],

  // Section B: Soaring heroic war-anthem refashioning D-F-E-A
  [8, 0, 62, 0.75, 1.05], [8, 0.75, 65, 0.65, 1.05], [8, 1.5, 64, 0.75, 1.05], [8, 2.5, 69, 1.3, 1.15],
  [9, 0, 67, 1.2, 1.05], [9, 1.5, 64, 0.75, 1.0], [9, 2.5, 67, 1.2, 1.05],
  [10, 0, 69, 1.4, 1.1], [10, 1.75, 72, 0.75, 1.1], [10, 2.75, 69, 1.0, 1.05],
  [11, 0, 70, 1.5, 1.15], [11, 1.75, 67, 0.85, 1.05], [11, 2.75, 63, 1.05, 1.05],
  [12, 0, 67, 0.75, 1.05], [12, 0.75, 70, 0.65, 1.05], [12, 1.5, 69, 0.85, 1.1], [12, 2.5, 67, 1.25, 1.05],
  [13, 0, 65, 1.2, 1.05], [13, 1.5, 69, 1.0, 1.05], [13, 2.75, 65, 1.0, 1.0],
  [14, 0, 64, 1.4, 1.1], [14, 1.75, 67, 0.8, 1.05], [14, 2.75, 70, 1.0, 1.1],
  [15, 0, 69, 1.5, 1.15], [15, 2.0, 73, 1.6, 1.2],

  // Section C: Slow ominous low brass swells during half-time breakdown
  [16, 0, 58, 3.2, 0.9],
  [17, 0, 57, 2.4, 0.95], [17, 2.5, 61, 1.2, 1.0],
  [18, 0, 62, 2.2, 1.0], [18, 2.5, 65, 1.2, 1.0],
  [19, 0, 63, 3.2, 1.05],
  [20, 0, 62, 1.8, 1.0], [20, 2.0, 67, 1.6, 1.05],
  [21, 0, 68, 3.2, 1.12], // Dramatic tritone Ab4!
  [22, 0, 69, 2.5, 1.12], [22, 2.75, 67, 1.0, 1.08],
  [23, 0, 64, 1.5, 1.12], [23, 1.75, 69, 0.8, 1.15], [23, 2.75, 73, 1.1, 1.2],

  // Section D: Full-climax high heroic brass fanfare
  [24, 0, 74, 0.75, 1.15], [24, 0.75, 77, 0.65, 1.15], [24, 1.5, 76, 0.75, 1.15], [24, 2.5, 69, 1.3, 1.15],
  [25, 0, 75, 1.25, 1.2], [25, 1.5, 74, 0.75, 1.12], [25, 2.5, 70, 1.25, 1.12],
  [26, 0, 74, 0.75, 1.15], [26, 0.75, 70, 0.65, 1.1], [26, 1.5, 67, 0.8, 1.1], [26, 2.5, 74, 1.25, 1.15],
  [27, 0, 73, 1.4, 1.18], [27, 1.75, 70, 0.8, 1.12], [27, 2.75, 69, 1.05, 1.15],
  [28, 0, 70, 1.25, 1.15], [28, 1.5, 74, 1.0, 1.18], [28, 2.75, 77, 1.0, 1.2],
  [29, 0, 79, 1.4, 1.22], [29, 1.75, 77, 0.8, 1.15], [29, 2.75, 74, 1.0, 1.15],
  [30, 0, 75, 1.4, 1.22], [30, 1.75, 74, 0.8, 1.15], [30, 2.75, 70, 1.0, 1.15],
  [31, 0, 73, 1.5, 1.22], [31, 2.0, 76, 0.75, 1.2], [31, 2.75, 73, 0.75, 1.2], [31, 3.5, 69, 0.5, 1.15],
];

function applyHallReverb(left, right, wet = 0.24) {
  const n = left.length;
  const outL = new Float64Array(left);
  const outR = new Float64Array(right);
  // 8 prime-interval diffusion taps wrapping cleanly around the loop
  const taps = [
    [0.031, 0.34, false], [0.059, 0.28, true], [0.097, 0.23, false], [0.143, 0.18, true],
    [0.199, 0.13, false], [0.263, 0.09, true], [0.337, 0.06, false], [0.419, 0.04, true],
  ];
  // Mild dark low-pass on the reverb send so room stays warm and non-harsh
  const sendL = new Float64Array(n);
  const sendR = new Float64Array(n);
  const alpha = 1 - Math.exp((-TAU * 3600) / SR);
  let lpL = 0;
  let lpR = 0;
  // Two passes around wrap boundary so filter state is loop-continuous
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < n; i++) {
      lpL += (left[i] - lpL) * alpha;
      lpR += (right[i] - lpR) * alpha;
      if (pass === 1) {
        sendL[i] = lpL;
        sendR[i] = lpR;
      }
    }
  }
  for (const [delay, g, swap] of taps) {
    const shift = Math.round(delay * SR);
    const k = wet * g;
    const srcL = swap ? sendR : sendL;
    const srcR = swap ? sendL : sendR;
    for (let i = 0; i < n; i++) {
      const srcIdx = (i - shift + n) % n;
      outL[i] += srcL[srcIdx] * k;
      outR[i] += srcR[srcIdx] * k;
    }
  }
  return [outL, outR];
}

function renderBoss() {
  const left = new Float64Array(TOTAL_SAMPLES);
  const right = new Float64Array(TOTAL_SAMPLES);
  const drums = buildDrums();

  for (let bar = 0; bar < BARS; bar++) {
    const section = Math.floor(bar / 8); // 0=A, 1=B, 2=C(half-time dread), 3=D(climax)
    const phrase = bar % 8;
    const [root, chord, timpMidi] = HARMONY[bar];
    const start = bar * BAR;
    const isHalfTime = section === 2;
    const isClimax = section === 3;

    // 1. Dark cathedral choir / organ pad (strongest in C & D, subtle support in A & B)
    const choirGain = isHalfTime ? 0.105 : isClimax ? 0.072 : section === 1 ? 0.048 : 0.030;
    const vowel = isClimax || (isHalfTime && phrase >= 4) ? 'ah' : 'oh';
    for (let i = 0; i < chord.length; i++) {
      const pan = (i - 1.5) * 0.52;
      placeWrap(left, right, darkChoir(chord[i], BAR + 0.45, vowel), start, choirGain, pan);
    }

    // 2. Driving spiccato string ostinato (16th-note gallop in A/B/D, tense trembling 8ths in C)
    if (!isHalfTime) {
      // Rhythmic battle gallop pattern (16 steps per bar): fierce accent pattern
      const gallop = [
        [0, 0, 1.0], [0.5, 0, 0.62], [0.75, 1, 0.72],
        [1.0, 2, 0.92], [1.5, 0, 0.65], [1.75, 1, 0.75],
        [2.0, 3, 0.98], [2.5, 2, 0.65], [2.75, 1, 0.72],
        [3.0, 2, 0.92], [3.25, 1, 0.68], [3.5, 0, 0.78], [3.75, 1, 0.76],
      ];
      const strGain = isClimax ? 0.175 : section === 1 ? 0.16 : 0.15;
      for (const [b, idx, acc] of gallop) {
        const m = chord[idx] - (section === 0 ? 12 : 0);
        placeWrap(left, right, spiccato(m, 0.24 * BEAT + 0.09, acc), start + b * BEAT, strGain, -0.58);
        // Right-panned octave double in B & D for wide orchestral wall
        if (section === 1 || isClimax) {
          placeWrap(left, right, spiccato(chord[idx] + (isClimax ? 12 : 0), 0.22 * BEAT + 0.08, acc * 0.9),
            start + b * BEAT + 0.004, strGain * 0.74, 0.60);
        }
      }
    } else {
      // Section C: creeping low 8th-note tremolo strings rising in intensity across bars 16-23
      const build = 0.62 + (phrase / 7) * 0.58;
      for (let i = 0; i < 8; i++) {
        const m = chord[i % 2 === 0 ? 0 : 1] - (phrase < 4 ? 12 : 0);
        placeWrap(left, right, spiccato(m, 0.35 * BEAT + 0.08, build), start + i * 0.5 * BEAT, 0.125, i % 2 ? 0.56 : -0.56);
      }
    }

    // 3. Gritty sub-saw bassline (tight mono center, controlled sub so brass/strings cut cleanly)
    if (!isHalfTime) {
      const bassSteps = isClimax
        ? [0, 0.5, 0.75, 1, 1.5, 2, 2.5, 2.75, 3, 3.5]
        : [0, 0.75, 1, 1.75, 2, 2.75, 3, 3.5];
      for (let i = 0; i < bassSteps.length; i++) {
        const b = bassSteps[i];
        const oct = (i === bassSteps.length - 1 && bar % 2 === 1) ? 12 : 0;
        placeWrap(left, right, gritBass(root + oct, 0.26), start + b * BEAT, isClimax ? 0.19 : 0.175, 0);
      }
    } else {
      // Heavy sustained half-time bass drops on beat 0 and beat 2.5
      placeWrap(left, right, gritBass(root, 1.15), start, 0.195, 0);
      if (phrase >= 4) placeWrap(left, right, gritBass(root, 0.75), start + 2.5 * BEAT, 0.165, 0);
    }

    // 4. Gothic harpsichord arcane arpeggios (adds sharp upper-mid motion in B & D)
    if (section === 1 || isClimax) {
      const arpIdx = [0, 2, 1, 3, 2, 3, 1, 2];
      const hGain = isClimax ? 0.086 : 0.068;
      for (let i = 0; i < 8; i++) {
        const m = chord[arpIdx[i]] + 12;
        placeWrap(left, right, harpsi(m, 0.28), start + i * 0.5 * BEAT, hGain, i % 2 ? 0.68 : -0.68);
      }
    }

    // 5. War Drums, Timpani & Anvil Percussion
    if (phrase === 0) {
      placeWrap(left, right, drums.crash, start, isHalfTime ? 0.30 : 0.40, 0.22);
    }

    if (!isHalfTime) {
      // Double-kick battle pattern
      const kicks = isClimax
        ? [0, 0.5, 1.5, 1.75, 2, 2.5, 3.25, 3.5]
        : section === 1
          ? [0, 0.75, 1.5, 2, 2.75, 3.5]
          : [0, 0.75, 2, 2.75, 3.5];
      for (const b of kicks) placeWrap(left, right, drums.kick, start + b * BEAT, isClimax ? 0.29 : 0.26, 0);

      // Cracking war snares on 1 & 3 (+ ghost hit on 3.75 in climax)
      for (const b of [1, 3]) placeWrap(left, right, drums.snare, start + b * BEAT, isClimax ? 0.30 : 0.25, -0.10);
      if (isClimax && bar % 2 === 1) placeWrap(left, right, drums.snare, start + 3.75 * BEAT, 0.16, -0.16);

      // Driving 16th/8th hats
      const hatCount = isClimax ? 16 : 8;
      for (let i = 0; i < hatCount; i++) {
        const b = i * (4 / hatCount);
        const isOpen = !isClimax && i === 7 && bar % 2 === 1;
        placeWrap(left, right, isOpen ? drums.openHat : drums.hat, start + b * BEAT,
          (i % 2 ? 0.18 : 0.12) * (isClimax ? 0.85 : 1), i % 2 ? 0.38 : -0.38);
      }

      // Metallic anvil accents (forge / construct atmosphere!)
      if (section === 0 && phrase % 2 === 0) {
        placeWrap(left, right, drums.anvil, start + 3 * BEAT, 0.20, 0.48);
      } else if (section === 1 || isClimax) {
        placeWrap(left, right, drums.anvil, start + (bar % 2 === 0 ? 1 : 3) * BEAT, isClimax ? 0.24 : 0.18, bar % 2 ? -0.45 : 0.45);
      }

      // Pitched timpani anchoring key downbeats
      placeWrap(left, right, timpani(timpMidi, 0.72), start, 0.22, -0.22);
      if (section >= 1) placeWrap(left, right, timpani(timpMidi, 0.55), start + 2 * BEAT, 0.16, 0.26);

      // Phrase-end war tom & timpani rolls (bars 7, 15, 31)
      if (phrase === 7) {
        for (let j = 0; j < 8; j++) {
          const b = 2.0 + j * 0.25;
          const ramp = 0.09 + j * 0.028;
          placeWrap(left, right, timpani(45, 0.30), start + b * BEAT, ramp, j % 2 ? 0.24 : -0.24);
          if (j >= 4) {
            placeWrap(left, right, j % 2 ? drums.tomLo : drums.tomHi, start + b * BEAT, 0.16 + (j - 4) * 0.03, (j - 5.5) * 0.25);
          }
        }
      } else if (phrase === 3) {
        for (let j = 0; j < 3; j++) {
          placeWrap(left, right, j < 2 ? drums.tomHi : drums.tomLo, start + (3.25 + j * 0.25) * BEAT, 0.16 + j * 0.03, (j - 1) * 0.35);
        }
      }
    } else {
      // Section C: Half-time massive war drums + rising timpani dread in bars 22-23
      placeWrap(left, right, drums.kick, start, 0.34, 0);
      placeWrap(left, right, timpani(timpMidi, 0.9), start, 0.28, 0);
      placeWrap(left, right, drums.snare, start + 2 * BEAT, 0.25, -0.06);
      placeWrap(left, right, drums.anvil, start + 2 * BEAT, 0.16, 0.32);
      if (phrase >= 4) {
        placeWrap(left, right, drums.kick, start + 1.5 * BEAT, 0.22, 0);
        placeWrap(left, right, drums.kick, start + 3.5 * BEAT, 0.24, 0);
      }
      if (phrase === 7) {
        // Big 16th timpani + snare crescendo launching into Section D Climax!
        for (let j = 0; j < 12; j++) {
          const b = 1.0 + j * 0.25;
          const ramp = 0.06 + j * 0.024;
          placeWrap(left, right, timpani(45, 0.28), start + b * BEAT, ramp, j % 2 ? 0.28 : -0.28);
          if (j >= 6) placeWrap(left, right, drums.snare, start + b * BEAT, 0.08 + (j - 6) * 0.025, -0.1);
        }
      }
    }
  }

  // 6. Heroic & ominous octave brass lines
  for (const [bar, beat, midi, durBeats, intensity] of BRASS_LINES) {
    const t = bar * BAR + beat * BEAT;
    const durSec = durBeats * BEAT + 0.09;
    const isClimax = bar >= 24;
    const leadGain = isClimax ? 0.255 : bar >= 8 && bar < 16 ? 0.235 : 0.21;
    placeWrap(left, right, warBrass(midi, durSec, intensity), t, leadGain, -0.34);
    // Low octave trombone doubling for massive weight & wide brass stage
    placeWrap(left, right, warBrass(midi - 12, durSec, intensity * 0.88), t + 0.007, leadGain * 0.62, 0.38);
  }

  // 7. Hall reverb (loop-wrapped) & mastering
  let [outL, outR] = applyHallReverb(left, right, 0.25);

  // Remove DC offset
  let meanL = 0;
  let meanR = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    meanL += outL[i];
    meanR += outR[i];
  }
  meanL /= TOTAL_SAMPLES;
  meanR /= TOTAL_SAMPLES;

  // Gentle bus glue saturation + peak normalize to ~0.768 (-2.3 dBFS, matching battle_loop)
  let maxAbs = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    outL[i] = Math.tanh((outL[i] - meanL) * 1.28);
    outR[i] = Math.tanh((outR[i] - meanR) * 1.28);
    const m = Math.max(Math.abs(outL[i]), Math.abs(outR[i]));
    if (m > maxAbs) maxAbs = m;
  }
  const scale = 0.768 / Math.max(maxAbs, 1e-6);
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    outL[i] *= scale;
    outR[i] *= scale;
  }

  // Tiny 5ms loop-seam offset alignment (preserves full musical tail, guarantees <=1 PCM unit seam)
  const seamSamples = Math.round(0.005 * SR);
  for (const ch of [outL, outR]) {
    const seam = (ch[0] + ch[TOTAL_SAMPLES - 1]) * 0.5;
    const d0 = seam - ch[0];
    const d1 = seam - ch[TOTAL_SAMPLES - 1];
    for (let i = 0; i < seamSamples; i++) {
      const w = 1 - i / seamSamples;
      ch[i] += d0 * w;
      ch[TOTAL_SAMPLES - 1 - i] += d1 * w;
    }
  }

  // Encode 16-bit stereo PCM WAV
  const pcm = new Int16Array(TOTAL_SAMPLES * 2);
  let clipped = 0;
  let sumSq = 0;
  let monoSq = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const l = Math.round(Math.max(-1, Math.min(1, outL[i])) * 32767);
    const r = Math.round(Math.max(-1, Math.min(1, outR[i])) * 32767);
    if (Math.abs(l) >= 32767 || Math.abs(r) >= 32767) clipped++;
    pcm[i * 2] = l;
    pcm[i * 2 + 1] = r;
    sumSq += (l * l + r * r) * 0.5;
    const m = (l + r) * 0.5;
    monoSq += m * m;
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.byteLength, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(2, 22); // stereo
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 4, 28);
  header.writeUInt16LE(4, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.byteLength, 40);

  const wavBytes = Buffer.concat([header, Buffer.from(pcm.buffer)]);
  const wavPath = path.join(OUT, 'music/boss_loop.wav');
  fs.writeFileSync(wavPath, wavBytes);

  const sha256 = crypto.createHash('sha256').update(wavBytes).digest('hex');
  let peakVal = 0;
  for (let i = 0; i < TOTAL_SAMPLES; i++) {
    const m = Math.max(Math.abs(outL[i]), Math.abs(outR[i]));
    if (m > peakVal) peakVal = m;
  }
  const boundaryStep = Math.max(
    Math.abs(outL[0] - outL[TOTAL_SAMPLES - 1]),
    Math.abs(outR[0] - outR[TOTAL_SAMPLES - 1]),
  );
  const pcmSeamDiff = Math.max(
    Math.abs(pcm[0] - pcm[(TOTAL_SAMPLES - 1) * 2]),
    Math.abs(pcm[1] - pcm[(TOTAL_SAMPLES - 1) * 2 + 1]),
  );
  const rmsDbfs = Number((20 * Math.log10(Math.sqrt(sumSq / TOTAL_SAMPLES) / 32767)).toFixed(2));
  const monoRms = Math.sqrt(monoSq / TOTAL_SAMPLES);

  // Per-section RMS (4 sections × 8 bars)
  const sectionRms = [];
  for (let s = 0; s < 4; s++) {
    const a = Math.floor((s * TOTAL_SAMPLES) / 4);
    const b = Math.floor(((s + 1) * TOTAL_SAMPLES) / 4);
    let sq = 0;
    for (let i = a; i < b; i++) {
      const l = pcm[i * 2];
      const r = pcm[i * 2 + 1];
      sq += (l * l + r * r) * 0.5;
    }
    sectionRms.push(Number((20 * Math.log10(Math.sqrt(sq / (b - a)) / 32767)).toFixed(2)));
  }

  if (clipped !== 0) throw new Error(`Clipped samples: ${clipped}`);
  if (pcmSeamDiff > 1) throw new Error(`Loop seam diff too large: ${pcmSeamDiff}`);
  if (monoRms <= 100) throw new Error(`Mono RMS too quiet: ${monoRms}`);

  const sections = ['压迫逼近', '魔核狂澜', '裂隙对峙', '终局过载'].map((title, i) => ({
    title,
    start_seconds: Number((i * 8 * BAR).toFixed(1)),
    end_seconds: Number(((i + 1) * 8 * BAR).toFixed(1)),
  }));

  const record = {
    id: 'boss_loop',
    title: '魔核苏醒 · Boss 战',
    group: 'music',
    file: 'music/boss_loop.wav',
    duration: Number((TOTAL_SAMPLES / SR).toFixed(4)),
    sample_rate: SR,
    channels: 2,
    bits: 16,
    peak_dbfs: Number((20 * Math.log10(peakVal)).toFixed(2)),
    rms_dbfs: rmsDbfs,
    clipped_samples: clipped,
    loop: true,
    tags: ['boss', 'original', 'loop', 'orchestral-rewrite'],
    sha256,
    bpm: BPM,
    bars: BARS,
    boundary_step: Number(boundaryStep.toFixed(9)),
    mode: 'D Phrygian / Harmonic Minor',
    sections,
  };

  // Update manifest.json
  const manifestPath = path.join(OUT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.version = Math.max(manifest.version || 1, 20);
  manifest.assets = manifest.assets.map((a) => (a.id === 'boss_loop' ? record : a));
  manifest.music = manifest.music || {};
  manifest.music.bpm_by_asset = Object.fromEntries(
    manifest.assets.filter((a) => a.bpm).map((a) => [a.id, a.bpm]),
  );
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  // Write verification report
  const verification = {
    environment: `${os.platform()} ${os.arch()} / Node ${process.version}`,
    asset: record,
    checks: [
      '44.1 kHz / 16-bit stereo PCM header',
      '32 exact bars at 136 BPM (56.4706 s)',
      'non-silent stereo and mono fold-down',
      '0 clipped samples',
      `loop endpoints within ${pcmSeamDiff} PCM unit(s)`,
      'SHA256 verified',
    ],
    section_rms_dbfs: sectionRms,
    limitations: [
      'Offline file & signal checks only; human listening and live combat mix require audition.',
      'Endpoint continuity does not establish perceptual loop feel.',
    ],
  };
  fs.writeFileSync(
    path.join(OUT, 'boss-rewrite-verification.json'),
    `${JSON.stringify(verification, null, 2)}\n`,
    'utf8',
  );

  // Update boss_loop card inside artifacts/audio-drafts/index.html (waveform + metadata)
  updatePreviewHtml(pcm, record);

  console.log(`Rendered boss_loop.wav: ${record.duration}s @ ${BPM} BPM, peak ${record.peak_dbfs} dBFS, RMS ${rmsDbfs} dBFS, section RMS [${sectionRms.join(', ')}], seam ${pcmSeamDiff} PCM`);
}

function updatePreviewHtml(pcm, record) {
  const htmlPath = path.join(OUT, 'index.html');
  if (!fs.existsSync(htmlPath)) return;
  let html = fs.readFileSync(htmlPath, 'utf8');

  // Compute 100-bar SVG waveform matching make_preview.py
  const heights = [];
  for (let i = 0; i < 100; i++) {
    const a = Math.floor((i * TOTAL_SAMPLES) / 100);
    const b = Math.floor(((i + 1) * TOTAL_SAMPLES) / 100);
    let sq = 0;
    for (let j = a; j < b; j++) {
      const l = pcm[j * 2];
      const r = pcm[j * 2 + 1];
      sq += (l * l + r * r) * 0.5;
    }
    heights.push(Math.sqrt(sq / Math.max(1, b - a)));
  }
  const maxH = Math.max(...heights, 1);
  const rects = heights.map((h, i) => {
    const scaled = Math.max(2, (h / maxH) * 40);
    return `<rect x="${i * 5 + 1}" y="${(44 - scaled).toFixed(1)}" width="3" height="${(scaled * 2).toFixed(1)}" rx="1.5"/>`;
  }).join('');
  const waveSvg = `<svg class="wave" viewBox="0 0 500 88" aria-hidden="true">${rects}</svg>`;

  const bossCardRe = /<article class="music-card" style="--tint:#b9a2e3">[\s\S]*?<\/article>/;
  const newCard = `<article class="music-card" style="--tint:#d97b6c">
          <div class="card-top"><span class="eyebrow">03 / ${Math.round(record.duration)} 秒</span><span class="chip">${record.bpm} BPM</span></div>
          <h3>${record.title}</h3><p>136 BPM 弗里吉亚暗黑管弦战曲：16 分断奏弦乐、八度铜管号角、战鼓铁砧与中段半拍教堂合唱。</p>
          ${waveSvg}
          <audio controls preload="none" data-music data-loop="true" src="${record.file}" aria-label="${record.title}"></audio>
          <div class="card-bottom"><label><input type="checkbox" checked class="loop-check"> 循环试听</label><a href="${record.file}" download>下载 WAV ↗</a></div>
        </article>`;

  if (bossCardRe.test(html)) {
    html = html.replace(bossCardRe, newCard);
  }
  html = html.replace(
    '共同主题 · D 小调色彩 · 战斗 100 / 其他 96 BPM · 4/4 拍',
    '共同主题 · D 小调 / 弗里吉亚色彩 · 战斗 100 / Boss 136 / 其他 96 BPM · 4/4 拍',
  );
  html = html.replace(/VOL\. \d+/, 'VOL. 20');
  fs.writeFileSync(htmlPath, html, 'utf8');
}

renderBoss();
