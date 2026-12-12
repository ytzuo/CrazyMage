import type { BossKind } from '../enemies/roster';
export type ArenaMapId = 'sanctum' | 'foundry' | 'observatory' | 'temple';
export type CrystalKind = 'arcane' | 'magma' | 'frost' | 'tide';
export type AltarBuffId = 'haste' | 'aegis' | 'overcharge';

export const ARENA_MAPS: readonly ArenaMapId[] = ['foundry', 'observatory', 'sanctum', 'temple'];
export const DEFAULT_MAP: ArenaMapId = 'sanctum';
export const isArenaMap = (value: string): value is ArenaMapId => ARENA_MAPS.includes(value as ArenaMapId);

export interface CrystalPoint {
  readonly x: number;
  readonly y: number;
  readonly color: number;
}

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface ThermalVentPoint extends Point2D {
  readonly pair: 0 | 1;
}

export interface StarflowSpec {
  readonly cx: number;
  readonly cy: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  /** Minimum |dy| / r ratio for top & bottom orbital arcs (cos(62deg) ~= 0.47). */
  readonly minVerticalRatio: number;
  readonly speedMultiplier: number;
}

export interface AltarBuffSpec {
  readonly id: AltarBuffId;
  readonly name: string;
  readonly shortLabel: string;
  readonly symbol: string;
  readonly color: number;
  readonly hex: string;
  readonly durationMs: number;
  readonly speedMultiplier: number;
  readonly cooldownRate: number;
  readonly damageMultiplier: number;
  readonly bonusShield: number;
  readonly refillSkill: boolean;
}

export const ALTAR_BUFFS: Readonly<Record<AltarBuffId, AltarBuffSpec>> = {
  haste: {
    id: 'haste',
    name: '魔能涌动',
    shortLabel: '施法加速',
    symbol: '✦',
    color: 0x7ff0d2,
    hex: '#7ff0d2',
    durationMs: 10000,
    speedMultiplier: 1,
    cooldownRate: 1.35,
    damageMultiplier: 1,
    bonusShield: 0,
    refillSkill: false,
  },
  aegis: {
    id: 'aegis',
    name: '星盾庇护',
    shortLabel: '疾行护盾',
    symbol: '◈',
    color: 0x89d6ff,
    hex: '#89d6ff',
    durationMs: 10000,
    speedMultiplier: 1.2,
    cooldownRate: 1,
    damageMultiplier: 1,
    bonusShield: 35,
    refillSkill: false,
  },
  overcharge: {
    id: 'overcharge',
    name: '奥术过载',
    shortLabel: '增伤充能',
    symbol: '✹',
    color: 0xffc670,
    hex: '#ffc670',
    durationMs: 10000,
    speedMultiplier: 1,
    cooldownRate: 1,
    damageMultiplier: 1.3,
    bonusShield: 0,
    refillSkill: true,
  },
};

export interface ArenaMapSpec {
  readonly id: ArenaMapId;
  readonly name: string;
  readonly shortName: string;
  readonly symbol: string;
  readonly crystalKind: CrystalKind;
  readonly bgHex: string;
  readonly accentHex: string;
  readonly borderColor: number;
  readonly innerBorderColor: number;
  readonly parapetColor: number;
  readonly outerShadeColor: number;
  readonly minimapFill: string;
  readonly minimapStroke: string;
  readonly crystals: readonly CrystalPoint[];
  readonly altars: readonly Point2D[];
  readonly altarPool: readonly AltarBuffId[];
  readonly vents: readonly ThermalVentPoint[];
  readonly starflow: StarflowSpec | null;
}

const CX = 1200;
const CY = 900;

export const ARENA_MAP_SPECS: Readonly<Record<ArenaMapId, ArenaMapSpec>> = {
  temple: {
    id:'temple', name:'沉没神殿', shortName:'神殿', symbol:'≋', crystalKind:'tide',
    bgHex:'#092430', accentHex:'#70f4df', borderColor:0x48b4ba, innerBorderColor:0x87e4d2,
    parapetColor:0x256276, outerShadeColor:0x051724, minimapFill:'#15495865', minimapStroke:'#74f1df99',
    crystals:[{x:520,y:580,color:0x48efda},{x:1200,y:300,color:0x50b9fa},{x:1880,y:580,color:0x48efda},
      {x:520,y:1220,color:0x50b9fa},{x:1200,y:1500,color:0x48efda},{x:1880,y:1220,color:0x50b9fa}],
    altars:[{x:790,y:900},{x:1610,y:900},{x:1200,y:530},{x:1200,y:1270}],
    altarPool:['haste','aegis','overcharge'],vents:[],starflow:null,
  },
  sanctum: {
    id: 'sanctum',
    name: '雷霆祭坛',
    shortName: '雷霆坛',
    symbol: 'ϟ',
    crystalKind: 'arcane',
    bgHex: '#17152e',
    accentHex: '#bfadff',
    borderColor: 0x9886ce,
    innerBorderColor: 0xbce4ff,
    parapetColor: 0x4f4878,
    outerShadeColor: 0x0d0b20,
    minimapFill: '#39335c55',
    minimapStroke: '#b9a2ff88',
    crystals: [
      { x: CX - 350, y: CY - 250, color: 0x94cfff },
      { x: CX + 350, y: CY - 250, color: 0xb899ff },
      { x: CX - 350, y: CY + 250, color: 0x898efa },
      { x: CX + 350, y: CY + 250, color: 0x94cfff },
      { x: 260, y: 260, color: 0xb899ff },
      { x: 2400 - 260, y: 1800 - 260, color: 0x898efa },
    ],
    altars: [
      { x: CX, y: CY - 370 },
      { x: CX, y: CY + 370 },
      { x: CX - 520, y: CY },
      { x: CX + 520, y: CY },
    ],
    altarPool: ['haste', 'aegis', 'overcharge'],
    vents: [],
    starflow: null,
  },
  foundry: {
    id: 'foundry',
    name: '熔核锻炉场',
    shortName: '锻炉场',
    symbol: '❖',
    crystalKind: 'magma',
    bgHex: '#1c1413',
    accentHex: '#f0945d',
    borderColor: 0xc86d48,
    innerBorderColor: 0xf4b67c,
    parapetColor: 0x694238,
    outerShadeColor: 0x120b0a,
    minimapFill: '#4528224d',
    minimapStroke: '#c9744d66',
    crystals: [
      { x: CX - 440, y: CY - 280, color: 0xff8d4f },
      { x: CX + 440, y: CY - 280, color: 0xffab5e },
      { x: CX - 440, y: CY + 280, color: 0xffab5e },
      { x: CX + 440, y: CY + 280, color: 0xff8d4f },
      { x: CX, y: CY - 450, color: 0xffc06e },
    ],
    altars: [
      { x: CX - 620, y: CY },
      { x: CX + 620, y: CY },
      { x: CX, y: CY + 450 },
      { x: CX, y: 250 },
    ],
    altarPool: ['overcharge', 'haste', 'overcharge', 'aegis'],
    vents: [
      { x: CX - 280, y: CY, pair: 0 },
      { x: CX + 280, y: CY, pair: 0 },
      { x: CX, y: CY - 230, pair: 1 },
      { x: CX, y: CY + 230, pair: 1 },
    ],
    starflow: null,
  },
  observatory: {
    id: 'observatory',
    name: '星霜观测台',
    shortName: '观测台',
    symbol: '✧',
    crystalKind: 'frost',
    bgHex: '#111828',
    accentHex: '#94d9ff',
    borderColor: 0x6f99c7,
    innerBorderColor: 0xbde6ff,
    parapetColor: 0x3b4f70,
    outerShadeColor: 0x090e19,
    minimapFill: '#24345255',
    minimapStroke: '#7ba6d666',
    crystals: [
      { x: CX - 460, y: CY - 270, color: 0x8de2ff },
      { x: CX + 460, y: CY - 270, color: 0xb5d7ff },
      { x: CX - 460, y: CY + 270, color: 0xb5d7ff },
      { x: CX + 460, y: CY + 270, color: 0x8de2ff },
      { x: CX, y: CY + 480, color: 0xa4f0ff },
    ],
    altars: [
      { x: CX - 560, y: CY },
      { x: CX + 560, y: CY },
      { x: CX, y: CY - 500 },
      { x: CX, y: 1800 - 220 },
    ],
    altarPool: ['aegis', 'haste', 'aegis', 'overcharge'],
    vents: [],
    starflow: {
      cx: CX,
      cy: CY,
      innerRadius: 315,
      outerRadius: 395,
      minVerticalRatio: 0.47,
      speedMultiplier: 1.24,
    },
  },
};

export const INTERACTABLES = {
  crystalIdBase: 100000,
  crystalRadius: 26,
  crystalRespawnMs: 32000,
  crystalDetonateRadius: 230,
  crystalKnockback: 380,
  magmaPoolRadius: 175,
  magmaPoolDurationMs: 4000,
  magmaPoolTickMs: 400,
  frostCrystalFreezeMs: 2000,
  frostCrystalBossFreezeMs: 700,
  frostCrystalSlow: 0.55,
  frostCrystalSlowMs: 2600,
  altarInitialDelayMs: 14000,
  altarIntervalMs: 26000,
  altarLifetimeMs: 18000,
  altarRadius: 95,
  altarCaptureMs: 2200,
  altarDecayRate: 0.45,
  altarPushRadius: 220,
  ventIntervalMs: 8500,
  ventInitialDelayMs: 5500,
  ventWarningMs: 1500,
  ventEruptMs: 3000,
  ventTickMs: 400,
  ventRadius: 112,
  ventPlayerDamage: 8,
} as const;

/** Wave-scaled HP so crystals break in ~2-3 basic hits across early and late waves. */
export function crystalHealth(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  return Math.round(45 + (w - 1) * 9);
}

/** Wave-scaled detonation damage so crystals stay tactically lethal throughout a run. */
export function crystalDamage(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  return Math.round(78 * (1 + (w - 1) * 0.16));
}

/** Wave-scaled periodic damage per tick for magma pools and foundry thermal vents. */
export function hazardTickDamage(wave: number, kind: 'magma' | 'vent'): number {
  const w = Math.max(1, Math.floor(wave));
  const base = kind === 'magma' ? 18 : 26;
  return Math.round(base * (1 + (w - 1) * 0.14));
}

/** O(1) check whether a world coordinate lies inside an Observatory Starflow orbital arc. */
export function inStarflowLane(x: number, y: number, spec: StarflowSpec | null): boolean {
  if (!spec) return false;
  const dx = x - spec.cx;
  const dy = y - spec.cy;
  const distSq = dx * dx + dy * dy;
  if (distSq < spec.innerRadius * spec.innerRadius || distSq > spec.outerRadius * spec.outerRadius) return false;
  return dy * dy >= distSq * spec.minVerticalRatio * spec.minVerticalRatio;
}

/** Compute next altar capture progress in [0, 1] for a given active-time step. */
export function stepAltarCapture(currentMs: number, inside: boolean, deltaMs: number): number {
  if (deltaMs <= 0) return Math.max(0, Math.min(INTERACTABLES.altarCaptureMs, currentMs));
  const next = inside
    ? currentMs + deltaMs
    : currentMs - deltaMs * INTERACTABLES.altarDecayRate;
  return Math.max(0, Math.min(INTERACTABLES.altarCaptureMs, next));
}

export interface AtmosphereTarget {
  readonly overlayColor: number;
  readonly overlayAlpha: number;
  readonly sigilTint: number;
  readonly sigilAlpha: number;
}

/** Derive subtle ambient floor/sigil tone from map, wave tier, and active Boss state. */
export function atmosphereTarget(
  mapId: ArenaMapId,
  wave: number,
  bossKind: BossKind | null,
  bossEnraged: boolean,
): AtmosphereTarget {
  if (bossKind) {
    const bossColor = bossKind === 'weaver' ? 0x6f39a8 : bossKind === 'astrolabe' ? 0x2a8f85 : 0xb84327;
    const sigilTint = bossKind === 'weaver' ? 0xd9a8ff : bossKind === 'astrolabe' ? 0x90f5dc : 0xffb380;
    return {
      overlayColor: bossColor,
      overlayAlpha: bossEnraged ? 0.14 : 0.08,
      sigilTint,
      sigilAlpha: bossEnraged ? 1 : 0.92,
    };
  }
  const tier = Math.min(3, Math.floor(Math.max(0, wave - 1) / 5));
  const baseOverlay = mapId === 'temple' ? 0x096679 : mapId === 'foundry' ? 0x963218 : mapId === 'observatory' ? 0x1d477a : 0x49398c;
  return {
    overlayColor: baseOverlay,
    overlayAlpha: tier * 0.025,
    sigilTint: 0xffffff,
    sigilAlpha: 0.78 + tier * 0.07,
  };
}
