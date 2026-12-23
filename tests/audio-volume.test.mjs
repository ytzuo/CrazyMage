import test from 'node:test';
import assert from 'node:assert/strict';
import { GameAudio, DEVICE_CUE } from '../src/game/audio/GameAudio.ts';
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
  assert.ok(Math.abs(effectiveMusicVolume(BASE_AUDIO_GAIN.bossMusic, 0.5, false) - 0.04) < 1e-9);
  assert.equal(effectiveMusicVolume(BASE_AUDIO_GAIN.battleMusic, 0, false), 0);
  assert.equal(effectiveMusicVolume(BASE_AUDIO_GAIN.bossMusic, 1, true), 0);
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

test('GameAudio switches cleanly between home, battle, and Boss loops with at most one track playing', () => {
  const tracks = [];
  class FakeAudio {
    preload = '';
    src = '';
    volume = 1;
    muted = false;
    loop = false;
    paused = true;
    ended = false;
    currentTime = 0;
    loadCount = 0;
    constructor() { tracks.push(this); }
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
    removeAttribute(name) { if (name === 'src') this.src = ''; }
    load() { this.loadCount++; }
  }
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevNav = globalThis.navigator;
  const prevAudio = globalThis.Audio;
  const prevCtx = globalThis.AudioContext;
  const prevStorage = globalThis.localStorage;
  const listeners = new Map();
  globalThis.window = {
    addEventListener(type, fn) { listeners.set(type, fn); },
  };
  globalThis.document = {
    hidden: false,
    addEventListener(type, fn) { listeners.set(type, fn); },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { userActivation: { isActive: true } },
  });
  globalThis.Audio = FakeAudio;
  globalThis.AudioContext = undefined;
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };

  try {
    const audio = new GameAudio({}, '/home.m4a', '/battle.m4a', '/boss.m4a');
    const [home, battle, boss] = tracks;
    assert.equal(tracks.length, 3);
    assert.equal(boss.preload, 'none');
    assert.equal(boss.loop, true);
    assert.ok(Math.abs(boss.volume - BASE_AUDIO_GAIN.bossMusic) < 1e-9);

    const playingCount = () => [home, battle, boss].filter(t => !t.paused).length;

    // Home -> Battle
    audio.setHomeMusic(true);
    assert.equal(playingCount(), 1);
    assert.equal(audio.status.homeMusicPlaying, true);

    audio.setBattleMusic(true);
    audio.setPaused(false);
    assert.equal(playingCount(), 1);
    assert.equal(audio.status.homeMusicPlaying, false);
    assert.equal(audio.status.battleMusicPlaying, true);
    assert.equal(audio.status.bossMusicPlaying, false);

    // Battle -> Boss: battle keeps its position, Boss starts at 0
    battle.currentTime = 19.5;
    audio.setBossMusic(true);
    assert.equal(playingCount(), 1);
    assert.equal(audio.status.battleMusicPlaying, false);
    assert.equal(battle.currentTime, 19.5);
    assert.equal(audio.status.bossMusicActive, true);
    assert.equal(audio.status.bossMusicPlaying, true);
    assert.equal(boss.src, '/boss.m4a');

    // Pause & resume keeps Boss active and resumes Boss (not Battle)
    boss.currentTime = 12.25;
    audio.setPaused(true);
    assert.equal(playingCount(), 0);
    assert.equal(boss.currentTime, 12.25);
    audio.setPaused(false);
    assert.equal(playingCount(), 1);
    assert.equal(audio.status.bossMusicPlaying, true);
    assert.equal(audio.status.battleMusicPlaying, false);

    // Volume & mute affect Boss track cleanly
    audio.setBgmVolume(0.5);
    assert.ok(Math.abs(boss.volume - BASE_AUDIO_GAIN.bossMusic * 0.5) < 1e-9);
    audio.toggleMute();
    assert.equal(playingCount(), 0);
    assert.equal(boss.muted, true);
    audio.toggleMute();
    assert.equal(playingCount(), 1);
    assert.equal(audio.status.bossMusicPlaying, true);

    // Boss defeated with minions remaining -> resets Boss to 0, resumes Battle from 19.5
    audio.setBossMusic(false);
    assert.equal(playingCount(), 1);
    assert.equal(boss.currentTime, 0);
    assert.equal(audio.status.bossMusicActive, false);
    assert.equal(audio.status.battleMusicPlaying, true);
    assert.equal(battle.currentTime, 19.5);

    // Boss defeated clearing wave into pause -> does not blip Battle before pause
    audio.setBossMusic(true);
    boss.currentTime = 8;
    audio.setBossMusic(false, false);
    assert.equal(playingCount(), 0);
    assert.equal(boss.currentTime, 0);
    audio.setPaused(true);
    audio.setPaused(false);
    assert.equal(audio.status.battleMusicPlaying, true);

    // Reset and destroy release all tracks
    audio.setBossMusic(true);
    audio.reset();
    assert.equal(playingCount(), 0);
    assert.equal(audio.status.bossMusicActive, false);
    assert.equal(audio.status.battleMusicActive, false);
    assert.equal(battle.currentTime, 0);
    assert.equal(boss.currentTime, 0);

    audio.destroy();
    assert.equal(home.src, '');
    assert.equal(battle.src, '');
    assert.equal(boss.src, '');
    assert.equal(boss.loadCount, 1);
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDoc;
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: prevNav });
    globalThis.Audio = prevAudio;
    globalThis.AudioContext = prevCtx;
    globalThis.localStorage = prevStorage;
  }
});

test('GameAudio with lazySchools defers shared combat and school SFX until loadSchool and deduplicates loads', async () => {
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevCtx = globalThis.AudioContext;
  const prevFetch = globalThis.fetch;
  const prevStorage = globalThis.localStorage;
  const fetched = [];

  class FakeAudioContext {
    state = 'running';
    destination = {};
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    async decodeAudioData() { return { duration: 0.2 }; }
    async close() {}
  }

  globalThis.window = { addEventListener() {} };
  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.AudioContext = FakeAudioContext;
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.fetch = async (url) => {
    fetched.push(url);
    return { ok: true, async arrayBuffer() { return new ArrayBuffer(8); } };
  };

  try {
    const urls = {
      ui_select: '/ui_select.m4a',
      shield_break: '/shield_break.m4a',
      fire_cast_01: '/fire_cast_01.m4a',
      ice_cast_01: '/ice_cast_01.m4a',
      water_skill: '/water_skill.m4a',
      lightning_impact_01: '/lightning_impact_01.m4a',
      lightning_cast_01: '/lightning_cast_01.m4a',
    };
    const audio = new GameAudio(urls, undefined, undefined, undefined, { lazySchools: true });
    await audio.ready;
    assert.deepEqual(fetched, ['/ui_select.m4a']);
    assert.equal(audio.status.loaded, 1);

    await audio.loadSchool('fire');
    assert.ok(fetched.includes('/shield_break.m4a'));
    assert.equal(audio.status.loaded, 3);
    assert.ok(fetched.includes('/fire_cast_01.m4a'));
    assert.ok(!fetched.includes('/ice_cast_01.m4a'));

    // A fire mage in the sanctum only needs the rod's impact cue.
    await audio.loadCues([DEVICE_CUE.sanctum]);
    assert.equal(audio.status.loaded, 4);
    assert.ok(fetched.includes('/lightning_impact_01.m4a'));
    assert.ok(!fetched.includes('/lightning_cast_01.m4a'));

    // Second call for the same school is a no-op
    const countBefore = fetched.length;
    await audio.loadCues([DEVICE_CUE.sanctum]);
    await audio.loadSchool('fire');
    assert.equal(fetched.length, countBefore);

    audio.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDoc;
    globalThis.AudioContext = prevCtx;
    globalThis.fetch = prevFetch;
    globalThis.localStorage = prevStorage;
  }
});

test('GameAudio with deferContext avoids AudioContext creation until unlock and decodes buffered audio', async () => {
  const prevWindow = globalThis.window;
  const prevDoc = globalThis.document;
  const prevCtx = globalThis.AudioContext;
  const prevFetch = globalThis.fetch;
  const prevStorage = globalThis.localStorage;
  let constructed = 0;

  class FakeAudioContext {
    state = 'suspended';
    destination = {};
    constructor() { constructed++; }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    async resume() { this.state = 'running'; }
    async decodeAudioData() { return { duration: 0.25 }; }
    async close() {}
  }

  globalThis.window = { addEventListener() {} };
  globalThis.document = { hidden: false, addEventListener() {} };
  globalThis.AudioContext = FakeAudioContext;
  globalThis.localStorage = { getItem: () => null, setItem: () => {} };
  globalThis.fetch = async () => ({ ok: true, async arrayBuffer() { return new ArrayBuffer(8); } });

  try {
    const audio = new GameAudio({ ui_select: '/ui_select.m4a' }, undefined, undefined, undefined, { deferContext: true });
    await audio.ready;
    assert.equal(constructed, 0);
    assert.equal(audio.status.loaded, 0);

    audio.unlock();
    await new Promise(r => setTimeout(r, 10));
    assert.equal(constructed, 1);
    assert.equal(audio.status.loaded, 1);
    assert.equal(audio.status.state, 'running');

    audio.destroy();
  } finally {
    globalThis.window = prevWindow;
    globalThis.document = prevDoc;
    globalThis.AudioContext = prevCtx;
    globalThis.fetch = prevFetch;
    globalThis.localStorage = prevStorage;
  }
});
