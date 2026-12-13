export const AUDIO_STORAGE_KEYS = {
  muted: 'mage-sfx-muted',
  bgm: 'mage-bgm-volume',
  sfx: 'mage-sfx-volume',
} as const;

export const BASE_AUDIO_GAIN = {
  sfx: 0.65,
  homeMusic: 0.16,
  battleMusic: 0.07,
  bossMusic: 0.08,
} as const;

/** Clamp user volume multiplier to [0, 1] at 1% precision; invalid inputs fall back to 1. */
export function clampVolume(value: number, fallback = 1): number {
  const safeFallback = Number.isFinite(fallback) ? Math.max(0, Math.min(1, fallback)) : 1;
  if (!Number.isFinite(value)) return Math.round(safeFallback * 100) / 100;
  return Math.round(Math.max(0, Math.min(1, value)) * 100) / 100;
}

export function readVolume(key: string, fallback = 1): number {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw.trim() === '') return clampVolume(fallback);
    return clampVolume(Number(raw), fallback);
  } catch {
    return clampVolume(fallback);
  }
}

export function saveVolume(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(clampVolume(value)));
  } catch {
    /* Optional persistence; storage restrictions never block play. */
  }
}

export function effectiveSfxGain(sfxVolume: number, muted: boolean): number {
  return muted ? 0 : BASE_AUDIO_GAIN.sfx * clampVolume(sfxVolume);
}

export function effectiveMusicVolume(base: number, bgmVolume: number, muted: boolean): number {
  return muted ? 0 : base * clampVolume(bgmVolume);
}
