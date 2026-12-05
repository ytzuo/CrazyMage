import { ASTROLABE } from './AstrolabeRules.ts';
import { GUARDIAN } from './GuardianRules.ts';
import { HOOK } from './HookRules.ts';
import { WEAVER } from './WeaverRules.ts';
import type { GameMode } from '../modes';
import { SPECIAL_ENEMIES } from './specialConfig.ts';
import { waveDifficulty } from './difficulty.ts';
export type EnemyKind = 'chaser' | 'ranged' | 'brute' | 'swift' | 'whirlwind' | 'burrower' | 'hook' | 'boss' | 'weaver' | 'astrolabe' | 'artillery' | 'bomber' | 'priest';
export const isBoss = (kind: EnemyKind): boolean => kind === 'boss' || kind === 'weaver' || kind === 'astrolabe';
const BOSS_ROTATION: readonly EnemyKind[] = ['boss', 'weaver', 'astrolabe'];
/** Rotate through Guardian, Weaver, and Astrolabe every five waves across both Race and Endless. */
export const bossKind = (wave: number): EnemyKind | null =>
  wave > 0 && wave % 5 === 0 ? BOSS_ROTATION[(wave / 5 - 1) % BOSS_ROTATION.length] : null;
/** Number of Boss slots reserved on a given wave (wave 20 spawns two distinct random Bosses). */
export const bossSlots = (wave: number): number => (wave === 20 ? 2 : wave > 0 && wave % 5 === 0 ? 1 : 0);
/** Return the Boss lineup for a wave; wave 20 picks two distinct random Bosses from the three-Boss roster. */
export function bossKinds(wave: number, random: () => number = Math.random): EnemyKind[] {
  if (wave <= 0 || wave % 5 !== 0) return [];
  if (wave === 20) {
    const first = Math.min(BOSS_ROTATION.length - 1, Math.max(0, Math.floor(random() * BOSS_ROTATION.length)));
    const offset = 1 + (Math.min(1, Math.max(0, Math.floor(random() * (BOSS_ROTATION.length - 1)))));
    const second = (first + offset) % BOSS_ROTATION.length;
    return [BOSS_ROTATION[first], BOSS_ROTATION[second]];
  }
  return [BOSS_ROTATION[(wave / 5 - 1) % BOSS_ROTATION.length]];
}
export interface EnemySpec {
  readonly kind: EnemyKind;
  readonly speed: number;
  readonly radius: number;
  readonly health: number;
  readonly damage: number;
  readonly range: number;
  readonly windup: number;
  readonly cooldown: number;
  readonly knockback: number;
}
export const ENEMY_TYPES: Readonly<Record<EnemyKind, EnemySpec>> = {
  bomber: {kind:'bomber',speed:100,radius:18,health:28,damage:22,range:150,windup:1200,cooldown:0,knockback:300},
  priest: {kind:'priest',speed:66,radius:15,health:28,damage:0,range:520,windup:1000,cooldown:4200,knockback:280},
  artillery: {kind:'artillery',speed:62,radius:18,health:32,damage:14,range:620,windup:1100,cooldown:3200,knockback:260},
  boss: {kind:'boss',speed:64,radius:54,health:900,damage:30,range:210,windup:GUARDIAN.sweepWindup,cooldown:GUARDIAN.rest,knockback:15},
  weaver: {kind:'weaver',speed:76,radius:42,health:675,damage:26,range:720,windup:WEAVER.lineWarning,cooldown:WEAVER.rest,knockback:15},
  astrolabe: {kind:'astrolabe',speed:68,radius:48,health:780,damage:28,range:680,windup:ASTROLABE.ringOuterWarning,cooldown:ASTROLABE.rest,knockback:15},
  chaser: {kind:'chaser',speed:88,radius:20,health:40,damage:10,range:50,windup:300,cooldown:1200,knockback:240},
  swift: {kind:'swift',speed:160,radius:14,health:18,damage:6,range:40,windup:350,cooldown:1000,knockback:280},
  ranged: {kind:'ranged',speed:72,radius:16,health:24,damage:8,range:520,windup:700,cooldown:2000,knockback:260},
  brute: {kind:'brute',speed:58,radius:36,health:120,damage:24,range:74,windup:850,cooldown:1800,knockback:100},
  whirlwind: {kind:'whirlwind',speed:96,radius:22,health:58,damage:11,range:92,windup:620,cooldown:2400,knockback:180},
  burrower: {kind:'burrower',speed:84,radius:19,health:44,damage:13,range:400,windup:750,cooldown:2200,knockback:210},
  hook: {kind:'hook',speed:74,radius:19,health:46,damage:9,range:HOOK.range,windup:850,cooldown:3200,knockback:210},
};
export const WHIRLWIND = {
  firstWave: 5,
  radius: 84,
  galeRadius: 102,
  duration: 1100,
  galeDuration: 1350,
  tickInterval: 260,
  spinSpeedScale: 0.72,
  galeSpeedScale: 0.88,
  spinKnockbackScale: 0.55,
} as const;
export const BURROWER = {
  firstWave: 6,
  diveDuration: 520,
  emergeDuration: 480,
  burrowSpeed: 215,
  burrowMaxTime: 1800,
  emergeDist: 38,
  emergeWindup: 750,
  emergeRadius: 68,
  spineEmergeRadius: 76,
  spineShotCount: 4,
  surfaceRecovery: 2200,
  spineSurfaceRecovery: 2500,
  trailInterval: 110,
} as const;
/** Introduce one threat at a time while retaining a mixed, deterministic roster. */
export function enemyKind(wave: number, index: number): EnemyKind {
  if(wave>=SPECIAL_ENEMIES.priest.firstWave&&index%13===10) return 'priest';
  if(wave>=HOOK.firstWave&&index%12===3) return 'hook';
  if(wave>=SPECIAL_ENEMIES.bomber.firstWave&&index%11===7) return 'bomber';
  if(wave>=BURROWER.firstWave&&index%10===9) return 'burrower';
  if(wave>=WHIRLWIND.firstWave&&index%9===8) return 'whirlwind';
  if(wave>=4&&index%7===6) return 'artillery';
  if(wave>=4&&index%6===5) return 'brute';
  if(wave>=3&&index%5===4) return 'ranged';
  if(wave>=2&&index%3===2) return 'swift';
  return 'chaser';
}
export function enemySpec(kind: EnemyKind, wave: number, mode: GameMode = 'race'): EnemySpec {
  const base=ENEMY_TYPES[kind], growth=waveDifficulty(wave,mode);
  return Object.freeze({...base, health:Math.round(base.health*growth.health),damage:Math.round(base.damage*growth.damage),speed:base.speed*growth.speed});
}
export const ENEMY_SHOTS = {maximum:32, speed:210, radius:7, lifetime:3200} as const;
