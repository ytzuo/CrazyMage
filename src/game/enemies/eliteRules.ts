import type { ArenaMapId } from '../arena/maps.ts';
import type { GameMode } from '../modes.ts';
import { WHIRLWIND, type EnemyKind, type EnemySpec } from './roster.ts';

export type SharedEliteAffix = 'haste' | 'aegis' | 'fission';
export type MapEliteAffix = 'vital' | 'resonant' | 'molten' | 'furnace' | 'frostbound' | 'astral' | 'veil' | 'drown';
export type EliteAffix = SharedEliteAffix | MapEliteAffix;

export interface EliteAffixSpec {
  readonly id: EliteAffix;
  readonly name: string;
  readonly shortLabel: string;
  readonly map: ArenaMapId | 'shared';
  readonly color: number;
  readonly hex: string;
  readonly symbol: string;
  readonly description: string;
}

export const SHARED_ELITE_AFFIXES: readonly SharedEliteAffix[] = ['haste', 'aegis', 'fission'];

export const MAP_ELITE_AFFIXES: Readonly<Record<ArenaMapId, readonly [MapEliteAffix, MapEliteAffix]>> = {
  temple: ['veil','drown'],
  sanctum: ['vital', 'resonant'],
  foundry: ['molten', 'furnace'],
  observatory: ['frostbound', 'astral'],
};

export const ELITE_AFFIX_SPECS: Readonly<Record<EliteAffix, EliteAffixSpec>> = {
  haste: {
    id: 'haste',
    name: '疾行光环',
    shortLabel: '疾行',
    map: 'shared',
    color: 0xffb85c,
    hex: '#ffb85c',
    symbol: '»',
    description: '周围友军移速提升、攻击更频繁，冻结或击杀立即中断。',
  },
  aegis: {
    id: 'aegis',
    name: '晶盾护壁',
    shortLabel: '晶盾',
    map: 'shared',
    color: 0x7ee6ff,
    hex: '#7ee6ff',
    symbol: '◈',
    description: '附带高额能量护盾，6 秒未受伤后重构护盾。',
  },
  fission: {
    id: 'fission',
    name: '裂变核心',
    shortLabel: '裂变',
    map: 'shared',
    color: 0x74e8be,
    hex: '#74e8be',
    symbol: '❖',
    description: '死亡时分裂出两只子体并引发延迟冲击波。',
  },
  veil: {id:'veil', name:'深海庇护',shortLabel:'水幕',map:'temple',color:0x54ecd5,hex:'#54ecd5',symbol:'◉',description:'周期展开水幕，来自圈外的伤害减半。'},
  drown: {id:'drown',name:'溺水诅咒',shortLabel:'溺水',map:'temple',color:0x599fff,hex:'#599fff',symbol:'≋',description:'在玩家脚下召唤减速深水区，久留会受伤。'},
  vital: {
    id: 'vital',
    name: '电脉回生',
    shortLabel: '回生',
    map: 'sanctum',
    color: 0x8bcaff,
    hex: '#8bcaff',
    symbol: '✚',
    description: '周期释放电脉冲，治疗范围内受伤友军。',
  },
  resonant: {
    id: 'resonant',
    name: '雷霆共鸣',
    shortLabel: '共鸣',
    map: 'sanctum',
    color: 0xd3a1ff,
    hex: '#d3a1ff',
    symbol: '◎',
    description: '周期蓄力释放外环震荡；击杀时清除周围敌方弹丸。',
  },
  molten: {
    id: 'molten',
    name: '熔痕行者',
    shortLabel: '熔痕',
    map: 'foundry',
    color: 0xff7242,
    hex: '#ff7242',
    symbol: '✹',
    description: '移动沿途留下炽热熔痕，死亡时原地延迟爆开熔池。',
  },
  furnace: {
    id: 'furnace',
    name: '锻火狂涌',
    shortLabel: '狂涌',
    map: 'foundry',
    color: 0xff4d4d,
    hex: '#ff4d4d',
    symbol: '▲',
    description: '半血过热大幅提速并更易受伤，死亡向四周迸射火星弹丸。',
  },
  frostbound: {
    id: 'frostbound',
    name: '寒霜律场',
    shortLabel: '寒律',
    map: 'observatory',
    color: 0x7ad2ff,
    hex: '#7ad2ff',
    symbol: '❄',
    description: '周期展开霜寒律场减速玩家，可借星流加速带抵消。',
  },
  astral: {
    id: 'astral',
    name: '星穹折跃',
    shortLabel: '折跃',
    map: 'observatory',
    color: 0xc2a6ff,
    hex: '#c2a6ff',
    symbol: '✧',
    description: '受击触发预警后短距折跃并回敬星弹，冻结可锁死折跃。',
  },
};

export const ELITE_CONFIG = {
  healthMult: 1.9,
  damageMult: 1.15,
  radiusMult: 1.24,
  knockbackMult: 0.45,
  freezeMult: 0.6,
  maxActiveRace: 3,
  maxActiveEndless: 4,
  mapExclusiveWeight: 0.65,
  killHeal: 3,
  killExtraUltimateKills: 1,
  killSkillCooldownCut: 0.2,
  killsPerReroll: 2,
  maxRerolls: 3,
  hasteRadius: 210,
  hasteSpeedBonus: 0.3,
  hasteCooldownMult: 0.8,
  aegisShieldFraction: 0.4,
  aegisRechargeMs: 6000,
  fissionWarningMs: 1000,
  fissionRadius: 150,
  vitalIntervalMs: 3500,
  vitalRadius: 210,
  vitalHealFraction: 0.12,
  resonantIntervalMs: 4500,
  resonantWindupMs: 1100,
  resonantInnerSafe: 105,
  resonantOuterRadius: 220,
  resonantClearRadius: 165,
  moltenTrailIntervalMs: 700,
  moltenTrailRadius: 46,
  moltenTrailDurationMs: 3200,
  moltenMaxTrails: 16,
  moltenTickMs: 450,
  moltenTickDamage: 6,
  moltenDeathWarningMs: 650,
  moltenDeathRadius: 96,
  furnaceThreshold: 0.5,
  furnaceSpeedBonus: 0.35,
  furnaceCooldownMult: 0.75,
  furnaceVulnerability: 1.25,
  frostIntervalMs: 5000,
  frostWindupMs: 1000,
  frostDurationMs: 3500,
  frostRadius: 180,
  frostMaxFields: 3,
  frostPlayerSlow: 0.28,
  astralCooldownMs: 5500,
  astralTelegraphMs: 450,
  astralDistance: 180,
  astralMinPlayerDist: 160,
} as const;

const RACE_ELITE_COUNTS: Readonly<Record<number, number>> = {
  2: 1,
  4: 1,
  6: 2,
  8: 2,
  9: 2,
  11: 2,
  13: 3,
  14: 2,
  16: 3,
  18: 3,
  19: 3,
};

const RACE_TROPHY_WAVES = new Set([8, 14, 19]);

/** Total elites scheduled for a given wave across Race (24 total) and Endless. */
export function eliteCountForWave(wave: number, mode: GameMode): number {
  const w = Math.max(1, Math.floor(wave));
  if (w <= 20) return RACE_ELITE_COUNTS[w] ?? 0;
  if (mode !== 'endless') return 0;
  // Endless Boss waves (25, 30, ...) spawn 1 map-themed escort elite; non-Boss waves scale 3..5.
  if (w % 5 === 0) return 1;
  return Math.min(5, 3 + Math.floor((w - 21) / 10));
}

/** Milestone elite waves upgrade their wave-clear reward to a 4-card Elite Trophy choice. */
export function isEliteTrophyWave(wave: number, mode: GameMode): boolean {
  const w = Math.max(1, Math.floor(wave));
  if (RACE_TROPHY_WAVES.has(w)) return true;
  return mode === 'endless' && w > 20 && w % 5 === 4;
}

export function maxActiveElites(mode: GameMode): number {
  return mode === 'endless' ? ELITE_CONFIG.maxActiveEndless : ELITE_CONFIG.maxActiveRace;
}

/** Roll an affix heavily favoring the current arena map's signature mechanics (65% map / 35% shared). */
export function rollEliteAffix(
  mapId: ArenaMapId,
  random: () => number,
  exclude?: EliteAffix | null,
  mapOnly = false,
): EliteAffix {
  const mapPool = MAP_ELITE_AFFIXES[mapId];
  const pickFrom = (pool: readonly EliteAffix[]): EliteAffix => {
    const filtered = exclude && pool.length > 1 ? pool.filter(a => a !== exclude) : pool;
    const idx = Math.min(filtered.length - 1, Math.max(0, Math.floor(random() * filtered.length)));
    return filtered[idx];
  };
  if (mapOnly || random() < ELITE_CONFIG.mapExclusiveWeight) {
    return pickFrom(mapPool);
  }
  return pickFrom(SHARED_ELITE_AFFIXES);
}

/** Pick an unlocked regular enemy hull for an elite (never bomber, priest, or boss). */
export function eliteBaseKind(wave: number, index: number): EnemyKind {
  const pool: EnemyKind[] = ['chaser'];
  if (wave >= 2) pool.push('swift');
  if (wave >= 3) pool.push('ranged');
  if (wave >= 4) pool.push('brute', 'artillery');
  if (wave >= WHIRLWIND.firstWave) pool.push('whirlwind');
  return pool[Math.abs(index) % pool.length];
}

/** Apply agile-threat elite scaling (distinct priority target without sponge-like HP). */
export function eliteSpec(base: EnemySpec): EnemySpec {
  return Object.freeze({
    ...base,
    radius: Math.round(base.radius * ELITE_CONFIG.radiusMult),
    health: Math.max(1, Math.round(base.health * ELITE_CONFIG.healthMult)),
    damage: Math.max(1, Math.round(base.damage * ELITE_CONFIG.damageMult)),
    knockback: Math.round(base.knockback * ELITE_CONFIG.knockbackMult),
  });
}

/** Weakened non-elite offspring spawned by the Fission affix. */
export function fissionChildSpec(parent: EnemySpec): EnemySpec {
  return Object.freeze({
    ...parent,
    radius: Math.max(12, Math.round(parent.radius * 0.68)),
    health: Math.max(1, Math.round(parent.health * 0.34)),
    damage: Math.max(1, Math.round(parent.damage * 0.65)),
    speed: parent.speed * 1.12,
    knockback: Math.max(160, parent.knockback * 2),
  });
}

/** Choose a safe lateral blink destination inside arena bounds that never teleports onto the player. */
export function computeAstralBlinkTarget(
  ex: number,
  ey: number,
  px: number,
  py: number,
  random: () => number,
  arenaWidth = 2400,
  arenaHeight = 1800,
  inset = 136,
): { x: number; y: number } {
  const baseAngle = Math.atan2(py - ey, px - ex);
  const side = random() < 0.5 ? 1 : -1;
  const centerAngle = Math.atan2(arenaHeight / 2 - ey, arenaWidth / 2 - ex);
  const candidates = [
    baseAngle + side * (Math.PI * 0.44),
    baseAngle - side * (Math.PI * 0.44),
    baseAngle + Math.PI,
    baseAngle + side * (Math.PI * 0.75),
    baseAngle - side * (Math.PI * 0.75),
    centerAngle + side * 0.65,
    centerAngle - side * 0.65,
    centerAngle,
  ];
  let best = { x: Math.max(inset, Math.min(arenaWidth - inset, ex)), y: Math.max(inset, Math.min(arenaHeight - inset, ey)) };
  let bestDist = -1;
  for (const scale of [1, 1.45]) {
    const step = ELITE_CONFIG.astralDistance * scale;
    for (const angle of candidates) {
      const tx = Math.max(inset, Math.min(arenaWidth - inset, ex + Math.cos(angle) * step));
      const ty = Math.max(inset, Math.min(arenaHeight - inset, ey + Math.sin(angle) * step));
      const distFromPlayer = Math.hypot(tx - px, ty - py);
      const moved = Math.hypot(tx - ex, ty - ey);
      if (distFromPlayer >= ELITE_CONFIG.astralMinPlayerDist && moved >= 60) {
        return { x: tx, y: ty };
      }
      if (distFromPlayer > bestDist) {
        bestDist = distFromPlayer;
        best = { x: tx, y: ty };
      }
    }
  }
  return best;
}
