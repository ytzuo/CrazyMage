import { TRIAL_WAVES } from './trial/rules.ts';
import { DEFAULT_MAP, isArenaMap, type ArenaMapId } from './arena/maps.ts';
import type { School } from './upgrades/definitions';
export type GameMode = 'race' | 'endless' | 'trial';
export const RACE_WAVES = 20;
export const MODE_NAMES = { race: '竞速模式', endless: '无尽模式', trial: '失控试炼' } as const;
export const isGameMode = (value: string): value is GameMode => value === 'race' || value === 'endless' || value === 'trial';
export const waveLimit = (mode: GameMode) => mode === 'trial' ? TRIAL_WAVES : mode === 'race' ? RACE_WAVES : Infinity;
export interface SchoolRecord { fastestMs?: number; mostWaves?: number; trialWaves?: number }
const LEGACY_KEY = 'mage-mode-records-v1';
const KEY_V2 = 'mage-mode-records-v2';

function parseSchoolMap(raw: unknown): Partial<Record<School, SchoolRecord>> {
  if (!raw || typeof raw !== 'object') return {};
  const records: Partial<Record<School, SchoolRecord>> = {};
  for (const school of ['fire', 'ice', 'lightning', 'water'] as const) {
    const entry = (raw as Record<string, unknown>)[school] as Record<string, unknown> | undefined;
    if (!entry || typeof entry !== 'object') continue;
    records[school] = {
      fastestMs: typeof entry.fastestMs === 'number' && Number.isFinite(entry.fastestMs) && entry.fastestMs > 0 ? entry.fastestMs : undefined,
      ...(typeof entry.trialWaves === 'number' && Number.isInteger(entry.trialWaves)
        && entry.trialWaves > 0 && entry.trialWaves <= TRIAL_WAVES ? { trialWaves: entry.trialWaves } : {}),
      mostWaves: typeof entry.mostWaves === 'number' && Number.isInteger(entry.mostWaves) && entry.mostWaves >= 0 ? entry.mostWaves : undefined,
    };
  }
  return records;
}

/** Records are stored per arena map and school; legacy v1 records migrate seamlessly into sanctum. */
export function readRecords(mapId: ArenaMapId = DEFAULT_MAP): Partial<Record<School, SchoolRecord>> {
  const safeMap = isArenaMap(mapId) ? mapId : DEFAULT_MAP;
  try {
    const rawV2 = JSON.parse(localStorage.getItem(KEY_V2) ?? 'null');
    if (rawV2 && typeof rawV2 === 'object' && rawV2[safeMap]) {
      return parseSchoolMap(rawV2[safeMap]);
    }
    if (safeMap === DEFAULT_MAP) {
      return parseSchoolMap(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}'));
    }
    return {};
  } catch { return {}; }
}

export function saveRecord(mode: GameMode, school: School, value: number, mapId: ArenaMapId = DEFAULT_MAP): boolean {
  if (!Number.isFinite(value) || value <= 0) return false;
  const safeMap = isArenaMap(mapId) ? mapId : DEFAULT_MAP;
  const records = readRecords(safeMap), old = records[school] ?? {};
  if (mode === 'race') {
    if (old.fastestMs !== undefined && old.fastestMs <= value) return false;
    old.fastestMs = value;
  } else if (mode === 'trial') {
    if (!Number.isInteger(value) || value > TRIAL_WAVES || (old.trialWaves ?? 0) >= value) return false;
    old.trialWaves = value;
  } else {
    if (!Number.isInteger(value) || (old.mostWaves ?? 0) >= value) return false;
    old.mostWaves = value;
  }
  records[school] = old;
  try {
    const rawV2 = JSON.parse(localStorage.getItem(KEY_V2) ?? '{}');
    const all: Record<string, unknown> = rawV2 && typeof rawV2 === 'object' ? rawV2 : {};
    if (!all[DEFAULT_MAP] && safeMap !== DEFAULT_MAP) {
      const legacy = parseSchoolMap(JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '{}'));
      if (Object.keys(legacy).length > 0) all[DEFAULT_MAP] = legacy;
    }
    all[safeMap] = records;
    localStorage.setItem(KEY_V2, JSON.stringify(all));
    if (safeMap === DEFAULT_MAP) localStorage.setItem(LEGACY_KEY, JSON.stringify(records));
    return true;
  } catch { return false; }
}
export function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.${Math.floor(ms % 1000 / 100)}`;
}
