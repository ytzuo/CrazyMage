import type { ArenaMapId } from '../arena/maps';
import type { School } from '../upgrades/definitions';
import { AUDIO_STORAGE_KEYS, BASE_AUDIO_GAIN, clampVolume, effectiveMusicVolume, effectiveSfxGain, readVolume, saveVolume } from './volume.ts';

export const DEVICE_CUE = {
  foundry: 'fire_embers',
  observatory: 'ice_impact_01',
  sanctum: 'lightning_impact_01',
  temple: 'water_impact_01',
} as const satisfies Record<ArenaMapId, string>;

const COMBAT_VOLUME = 0.6;
const SCHOOL_PREFIXES = ['fire_', 'ice_', 'lightning_', 'water_'] as const;
const CAST_IDS: Readonly<Record<School, readonly string[]>> = {
  fire: ['fire_cast_01', 'fire_cast_02', 'fire_cast_03'],
  ice: ['ice_cast_01', 'ice_cast_02', 'ice_cast_03'],
  lightning: ['lightning_cast_01', 'lightning_cast_02', 'lightning_cast_03'],
  water: ['water_cast_01', 'water_cast_02', 'water_cast_03'],
};
const IMPACT_IDS: Readonly<Record<School, readonly string[]>> = {
  fire: ['fire_impact_01', 'fire_impact_02'],
  ice: ['ice_impact_01', 'ice_impact_02'],
  lightning: ['lightning_impact_01', 'lightning_impact_02'],
  water: ['water_impact_01', 'water_impact_02'],
};

type Voice = { source: AudioBufferSourceNode; gain: GainNode; priority: number; combat: boolean };
export interface CueOptions { volume?: number; priority?: number; combat?: boolean; gap?: number; duration?: number; group?: string }
export interface GameAudioOptions { lazySchools?: boolean; deferContext?: boolean }
/** One scene owns one mixer. No deferred cues: unavailable/paused sounds are discarded. */
export class GameAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private urls: Record<string, string>;
  private buffers = new Map<string, AudioBuffer>();
  private rawBuffers = new Map<string, ArrayBuffer>();
  private loading = new Set<string>();
  private decoding = new Set<string>();
  private loadedSchools = new Set<School>();
  private voices = new Set<Voice>();
  private last = new Map<string, number>();
  private variants = new Map<string, number>();
  private homeMusic: HTMLAudioElement | null = null;
  private homeMusicUrl = '';
  private homeMusicActive = false;
  private battleMusic: HTMLAudioElement | null = null;
  private battleMusicUrl = '';
  private battleMusicActive = false;
  private bossMusic: HTMLAudioElement | null = null;
  private bossMusicUrl = '';
  private bossMusicActive = false;
  private listeners = new AbortController();
  private disposed = false;
  private paused = true;
  private muted = false;
  private bgm = 1;
  private sfx = 1;
  readonly ready: Promise<void>;
  constructor(urls: Record<string, string>, homeMusicUrl?: string, battleMusicUrl?: string, bossMusicUrl?: string, options?: GameAudioOptions) {
    this.urls = urls;
    try {
      this.muted = localStorage.getItem(AUDIO_STORAGE_KEYS.muted) === 'true';
    } catch { /* Private browsing may disallow storage. */ }
    this.bgm = readVolume(AUDIO_STORAGE_KEYS.bgm, 1);
    this.sfx = readVolume(AUDIO_STORAGE_KEYS.sfx, 1);
    if (!options?.deferContext) this.ensureContext();
    if (homeMusicUrl) {
      this.homeMusic = new Audio();
      this.homeMusic.preload = 'none';
      this.homeMusicUrl = homeMusicUrl;
      this.homeMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.homeMusic, this.bgm, false);
      this.homeMusic.muted = this.muted || this.bgm === 0;
      this.homeMusic.loop = true;
    }
    if (battleMusicUrl) {
      this.battleMusic = new Audio();
      this.battleMusic.preload = 'none';
      this.battleMusicUrl = battleMusicUrl;
      this.battleMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.battleMusic, this.bgm, false);
      this.battleMusic.muted = this.muted || this.bgm === 0;
      this.battleMusic.loop = true;
    }
    if (bossMusicUrl) {
      this.bossMusic = new Audio();
      this.bossMusic.preload = 'none';
      this.bossMusicUrl = bossMusicUrl;
      this.bossMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.bossMusic, this.bgm, false);
      this.bossMusic.muted = this.muted || this.bgm === 0;
      this.bossMusic.loop = true;
    }
    const signal = this.listeners.signal;
    const unlock = () => this.unlock();
    window.addEventListener('pointerdown', unlock, { signal, capture: true });
    window.addEventListener('keydown', unlock, { signal, capture: true });
    window.addEventListener('blur', () => { this.stop(); this.pauseCombatMusic(false); }, { signal });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { this.stop(); this.pauseCombatMusic(false); } }, { signal });
    if (options?.lazySchools) {
      const coreIds = Object.keys(urls).filter(id => !SCHOOL_PREFIXES.some(p => id.startsWith(p)));
      this.ready = this.loadCues(coreIds);
    } else {
      this.ready = this.loadCues(Object.keys(urls));
    }
  }
  private ensureContext(): AudioContext | null {
    if (this.context || this.disposed) return this.context;
    try {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = effectiveSfxGain(this.sfx, this.muted);
      this.master.connect(this.context.destination);
      if (this.rawBuffers.size > 0) void this.decodePendingRaw();
    } catch { /* Audio is optional on unsupported devices. */ }
    return this.context;
  }
  private async decodePendingRaw(): Promise<void> {
    const context = this.context;
    if (!context || this.disposed || this.rawBuffers.size === 0) return;
    const entries = [...this.rawBuffers.entries()];
    this.rawBuffers.clear();
    await Promise.all(entries.map(async ([id, data]) => {
      if (this.buffers.has(id) || this.decoding.has(id)) return;
      this.decoding.add(id);
      try {
        const buffer = await context.decodeAudioData(data);
        if (!this.disposed) this.buffers.set(id, buffer);
      } catch { /* Missing/invalid audio must never break gameplay. */ }
      finally { this.decoding.delete(id); }
    }));
  }
  unlock(): void {
    if (this.disposed) return;
    const context = this.ensureContext();
    if (context?.state === 'suspended') {
      void context.resume().then(() => {
        this.startHomeMusic();
        this.startCombatMusic();
      }).catch(() => {});
    }
    this.startHomeMusic();
    this.startCombatMusic();
  }
  /** Lazily fetch & decode all cues for one school (idempotent). */
  loadSchool(school: School): Promise<void> {
    if (this.loadedSchools.has(school)) return Promise.resolve();
    this.loadedSchools.add(school);
    const prefix = `${school}_`;
    return this.loadCues(Object.keys(this.urls).filter(id => id.startsWith(prefix)));
  }
  /** Lazily fetch (and decode once AudioContext is available) a specific set of cue IDs (idempotent). */
  async loadCues(ids: readonly string[]): Promise<void> {
    if (typeof AudioContext === 'undefined') return;
    await Promise.all(ids.map(async (id) => {
      if (this.buffers.has(id) || this.rawBuffers.has(id) || this.loading.has(id)) return;
      const url = this.urls[id];
      if (!url) return;
      this.loading.add(id);
      try {
        const response = await fetch(url, { signal: this.listeners.signal });
        if (!response.ok) return;
        const data = await response.arrayBuffer();
        if (this.disposed) return;
        const context = this.context;
        if (context) {
          const buffer = await context.decodeAudioData(data);
          if (!this.disposed) this.buffers.set(id, buffer);
        } else {
          this.rawBuffers.set(id, data);
        }
      } catch { /* Missing audio must never prevent starting a run. */ }
      finally { this.loading.delete(id); }
    }));
  }
  get isMuted(): boolean { return this.muted; }
  get bgmVolume(): number { return this.bgm; }
  get sfxVolume(): number { return this.sfx; }
  get status() { return { loaded: this.buffers.size, active: this.voices.size, state: this.context?.state ?? 'unavailable', muted: this.muted, bgmVolume: this.bgm, sfxVolume: this.sfx, paused: this.paused, homeMusicActive: this.homeMusicActive, homeMusicPlaying: this.homeMusic ? !this.homeMusic.paused : false, battleMusicActive: this.battleMusicActive, battleMusicPlaying: this.battleMusic ? !this.battleMusic.paused : false, bossMusicActive: this.bossMusicActive, bossMusicPlaying: this.bossMusic ? !this.bossMusic.paused : false }; }
  setBgmVolume(value: number): number {
    this.bgm = clampVolume(value, this.bgm);
    if (this.homeMusic) {
      this.homeMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.homeMusic, this.bgm, false);
      this.homeMusic.muted = this.muted || this.bgm === 0;
    }
    if (this.battleMusic) {
      this.battleMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.battleMusic, this.bgm, false);
      this.battleMusic.muted = this.muted || this.bgm === 0;
    }
    if (this.bossMusic) {
      this.bossMusic.volume = effectiveMusicVolume(BASE_AUDIO_GAIN.bossMusic, this.bgm, false);
      this.bossMusic.muted = this.muted || this.bgm === 0;
    }
    if (this.bgm === 0) { this.pauseHomeMusic(false); this.pauseCombatMusic(false); }
    else if (!this.muted) { this.startHomeMusic(); this.startCombatMusic(); }
    saveVolume(AUDIO_STORAGE_KEYS.bgm, this.bgm);
    return this.bgm;
  }
  setSfxVolume(value: number): number {
    this.sfx = clampVolume(value, this.sfx);
    if (this.master) this.master.gain.value = effectiveSfxGain(this.sfx, this.muted);
    if (this.sfx === 0) this.stop();
    saveVolume(AUDIO_STORAGE_KEYS.sfx, this.sfx);
    return this.sfx;
  }
  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = effectiveSfxGain(this.sfx, this.muted);
    if (this.homeMusic) this.homeMusic.muted = this.muted || this.bgm === 0;
    if (this.battleMusic) this.battleMusic.muted = this.muted || this.bgm === 0;
    if (this.bossMusic) this.bossMusic.muted = this.muted || this.bgm === 0;
    if (this.muted) { this.stop(); this.pauseHomeMusic(false); this.pauseCombatMusic(false); }
    else { this.startHomeMusic(); this.startCombatMusic(); }
    try { localStorage.setItem(AUDIO_STORAGE_KEYS.muted, String(this.muted)); } catch { /* Optional persistence. */ }
    return this.muted;
  }
  setHomeMusic(active: boolean): void {
    if (active) this.setBattleMusic(false);
    this.homeMusicActive = active;
    if (active) this.startHomeMusic();
    else this.pauseHomeMusic(true);
  }
  private startHomeMusic(): void {
    const music = this.homeMusic;
    if (!music || !this.homeMusicActive || this.muted || this.bgm === 0 || this.disposed || !music.paused || music.ended) return;
    if (!music.src && !navigator.userActivation?.isActive && this.context?.state !== 'running') return;
    if (!music.src) music.src = this.homeMusicUrl;
    void music.play().catch(() => { /* A later trusted gesture retries playback. */ });
  }
  private pauseHomeMusic(reset: boolean): void {
    const music = this.homeMusic;
    if (!music) return;
    music.pause();
    if (reset) music.currentTime = 0;
  }
  setBattleMusic(active: boolean): void {
    this.battleMusicActive = active;
    if (active) { this.setHomeMusic(false); this.startCombatMusic(); }
    else { this.bossMusicActive = false; this.pauseCombatMusic(true); }
  }
  setBossMusic(active: boolean, resumeBattle = true): void {
    if (this.bossMusicActive === active) return;
    this.bossMusicActive = active;
    if (!this.bossMusic) return;
    if (active) {
      this.pauseBattleMusic(false);
      this.startBossMusic();
    } else {
      this.pauseBossMusic(true);
      if (resumeBattle) this.startBattleMusic();
    }
  }
  private startCombatMusic(): void {
    if (this.bossMusicActive && this.bossMusic) this.startBossMusic();
    else this.startBattleMusic();
  }
  private pauseCombatMusic(reset: boolean): void {
    this.pauseBattleMusic(reset);
    this.pauseBossMusic(reset);
  }
  private startBattleMusic(): void {
    const music = this.battleMusic;
    if (!music || !this.battleMusicActive || (this.bossMusicActive && this.bossMusic) || this.paused || this.muted || this.bgm === 0 || this.disposed || document.hidden || !music.paused) return;
    if (!music.src && !navigator.userActivation?.isActive && this.context?.state !== 'running') return;
    if (!music.src) music.src = this.battleMusicUrl;
    void music.play().catch(() => { /* Retry on a later gesture; never block combat. */ });
  }
  private pauseBattleMusic(reset: boolean): void {
    if (!this.battleMusic) return;
    this.battleMusic.pause();
    if (reset) this.battleMusic.currentTime = 0;
  }
  private startBossMusic(): void {
    const music = this.bossMusic;
    if (!music || !this.battleMusicActive || !this.bossMusicActive || this.paused || this.muted || this.bgm === 0 || this.disposed || document.hidden || !music.paused) return;
    if (!music.src && !navigator.userActivation?.isActive && this.context?.state !== 'running') return;
    if (!music.src) music.src = this.bossMusicUrl;
    void music.play().catch(() => { /* Retry on a later gesture; never block combat. */ });
  }
  private pauseBossMusic(reset: boolean): void {
    if (!this.bossMusic) return;
    this.bossMusic.pause();
    if (reset) this.bossMusic.currentTime = 0;
  }
  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) { this.stop(true); this.pauseCombatMusic(false); }
    else this.startCombatMusic();
  }
  play(id: string, options: CueOptions = {}): boolean {
    const context = this.context, buffer = this.buffers.get(id), combat = options.combat ?? true;
    if (!context || !this.master || !buffer || this.disposed || this.muted || this.sfx === 0 || document.hidden || context.state !== 'running' || (combat && this.paused)) return false;
    const now = context.currentTime, group = options.group ?? id;
    if (now - (this.last.get(group) ?? -Infinity) < (options.gap ?? 0.08)) return false;
    const priority = options.priority ?? 1;
    // Reserve four of twelve voices for skills, damage warnings and UI cues.
    if (this.voices.size >= (priority < 2 ? 8 : 12)) {
      let victim: Voice | undefined;
      for (const voice of this.voices) {
        if (voice.priority < priority) { victim = voice; break; }
      }
      if (!victim) return false;
      this.release(victim);
    }
    const source = context.createBufferSource(), gain = context.createGain();
    const duration = Math.min(buffer.duration, options.duration ?? buffer.duration);
    source.buffer = buffer;
    const volume = (options.volume ?? 0.65) * (combat && id !== 'boss_arrival' ? COMBAT_VOLUME : 1);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.004);
    gain.gain.setValueAtTime(volume, now + Math.max(0.004, duration - 0.06));
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(gain); gain.connect(this.master);
    const voice = { source, gain, priority, combat };
    source.onended = () => this.release(voice);
    this.voices.add(voice); this.last.set(group, now);
    source.start(now, 0, duration);
    return true;
  }
  variant(group: string, ids: readonly string[], options: CueOptions = {}): void {
    const previous = this.variants.get(group) ?? -1;
    let index = Math.floor(Math.random() * ids.length);
    if (index === previous && ids.length > 1) index = (index + 1) % ids.length;
    if (this.play(ids[index], { ...options, group })) this.variants.set(group, index);
  }
  cast(school: School): void { this.variant(`${school}-cast`, CAST_IDS[school], { volume: 0.48, gap: 0.07 }); }
  impact(school: School): void { this.variant('impact', IMPACT_IDS[school], { volume: 0.32, gap: 0.085, priority: 0 }); }
  private release(voice: Voice): void {
    if (!this.voices.delete(voice)) return;
    voice.source.onended = null; voice.source.stop(); voice.source.disconnect(); voice.gain.disconnect();
  }
  stop(combatOnly = false): void { for (const voice of this.voices) if (!combatOnly || voice.combat) this.release(voice); }
  reset(): void { this.stop(); this.last.clear(); this.variants.clear(); this.setBattleMusic(false); }
  destroy(): void {
    if (this.disposed) return;
    this.disposed = true; this.listeners.abort(); this.reset(); this.buffers.clear(); this.rawBuffers.clear();
    this.homeMusicActive = false; this.pauseHomeMusic(true);
    if (this.homeMusic) { this.homeMusic.removeAttribute('src'); this.homeMusic.load(); this.homeMusic = null; }
    this.homeMusicUrl = '';
    if (this.battleMusic) { this.battleMusic.removeAttribute('src'); this.battleMusic.load(); this.battleMusic = null; }
    this.battleMusicUrl = '';
    if (this.bossMusic) { this.bossMusic.removeAttribute('src'); this.bossMusic.load(); this.bossMusic = null; }
    this.bossMusicUrl = '';
    this.master?.disconnect(); if (this.context) void this.context.close().catch(() => {});
  }
}
// Preview scenes deliberately have no mixer; shared combat code remains silent there.
const mixers = new WeakMap<object, GameAudio>();
export const audioFor = (scene: object): GameAudio | undefined => mixers.get(scene);
export function attachAudio(scene: object, audio: GameAudio): void { mixers.set(scene, audio); }
export function detachAudio(scene: object): void { mixers.get(scene)?.destroy(); mixers.delete(scene); }
