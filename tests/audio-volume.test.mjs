import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_STORAGE_KEYS,
  BASE_AUDIO_GAIN,
  clampVolume,
  effectiveMusicVolume,
  effectiveSfxGain,
  readVolume,
  saveVolume,
} from '../src/game/audio/volume.ts';

test('clampVolume bounds values to [0, 1] at 1% precision and handles invalid input', () => {
  assert.equal(clampVolume(1), 1);
  assert.equal(clampVolume(0), 0);
  assert.equal(clampVolume(0.356), 0.36);
  assert.equal(clampVolume(-0.5), 0);
  assert.equal(clampVolume(2.4), 1);
  assert.equal(clampVolume(Number.NaN, 0.8), 0.8);
  assert.equal(clampVolume(Number.POSITIVE_INFINITY), 1);
});

test('effective gains scale base levels and zero out cleanly when muted or 0%', () => {
  assert.ok(Math.abs(effectiveSfxGain(1, false) - BASE_AUDIO_GAIN.sfx) < 1e-9);
  assert.ok(Math.abs(effectiveSfxGain(0.5, false) - BASE_AUDIO_GAIN.sfx * 0.5) < 1e-9);
  assert.equal(effectiveSfxGain(0, false), 0);
  assert.equal(effectiveSfxGain(0.8, true), 0);

  assert.ok(Math.abs(effectiveMusicVolume(BASE_AUDIO_GAIN.homeMusic, 1, false) - 0.16) < 1e-9);
  assert.ok(Math.abs(effectiveMusicVolume(BASE_AUDIO_GAIN.battleMusic, 0.5, false) - 0.035) < 1e-9);
  assert.equal(effectiveMusicVolume(BASE_AUDIO_GAIN.battleMusic, 0, false), 0);
  assert.equal(effectiveMusicVolume(BASE_AUDIO_GAIN.homeMusic, 1, true), 0);
});

test('readVolume and saveVolume persist independently and tolerate missing or malformed storage', () => {
  assert.equal(readVolume(AUDIO_STORAGE_KEYS.bgm), 1);

  const data = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, String(v)); },
  };
  try {
    saveVolume(AUDIO_STORAGE_KEYS.bgm, 0.42);
    saveVolume(AUDIO_STORAGE_KEYS.sfx, 0.75);
    assert.equal(readVolume(AUDIO_STORAGE_KEYS.bgm), 0.42);
    assert.equal(readVolume(AUDIO_STORAGE_KEYS.sfx), 0.75);

    data.set(AUDIO_STORAGE_KEYS.bgm, 'not-a-number');
    assert.equal(readVolume(AUDIO_STORAGE_KEYS.bgm, 0.6), 0.6);

    data.set(AUDIO_STORAGE_KEYS.sfx, '');
    assert.equal(readVolume(AUDIO_STORAGE_KEYS.sfx, 1), 1);

    saveVolume(AUDIO_STORAGE_KEYS.sfx, 1.8);
    assert.equal(readVolume(AUDIO_STORAGE_KEYS.sfx), 1);
  } finally {
    globalThis.localStorage = prev;
  }
});
