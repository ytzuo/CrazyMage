import { ASTROLABE } from './AstrolabeRules.ts';
import { FOUNDRY } from './FoundryRules.ts';
import { GUARDIAN } from './GuardianRules.ts';
import { HOOK } from './HookRules.ts';
import { WEAVER } from './WeaverRules.ts';
import type { GameMode } from '../modes';
import { SPECIAL_ENEMIES } from './specialConfig.ts';
import { waveDifficulty } from './difficulty.ts';
export type EnemyKind = 'chaser' | 'ranged' | 'brute' | 'swift' | 'whirlwind' | 'burrower' | 'hook' | 'boss' | 'weaver' | 'astrolabe' | 'foundry' | 'artillery' | 'bomber' | 'priest';
export type BossKind = 'boss' | 'weaver' | 'astrolabe' | 'foundry';
export const isBoss = (kind: EnemyKind): kind is BossKind =>
  kind === 'boss' || kind === 'weaver' || kind === 'astrolabe' || kind === 'foundry';
const BOSS_POOL: readonly BossKind[] = ['boss', 'weaver', 'astrolabe', 'foundry'];
/** Reserve two slots on every Boss wave starting at wave 20. */
export function bossSlots(wave: number): number {
  if (wave <= 0 || wave % 5 !== 0) return 0;
  return wave >= 20 ? 2 : 1;
}
export interface BossDrawBag {
  remaining: BossKind[];
  last: BossKind[];
}

export function createBossDrawBag(): BossDrawBag {
  return { remaining: [], last: [] };
}

/** Draw Bosses for a Boss wave. Without a bag, draws uniformly without replacement within the wave;
 * with a run-scoped bag, cycles through all four Bosses before repeating and avoids back-to-back repeats. */
export function bossKinds(wave: number, random: () => number = Math.random, bag?: BossDrawBag): BossKind[] {
  const slots = bossSlots(wave);
  if (slots === 0) return [];
  const draw = (size: number): number => Math.max(0, Math.min(size - 1, Math.floor(random() * size)));
  if (!bag || (bag.remaining.length === 0 && bag.last.length === 0)) {
    const first = draw(BOSS_POOL.length);
    const picked: BossKind[] = slots === 1
      ? [BOSS_POOL[first]]
      : [BOSS_POOL[first], BOSS_POOL[(first + 1 + draw(BOSS_POOL.length - 1)) % BOSS_POOL.length]];
    if (bag) {
      bag.remaining = BOSS_POOL.filter(kind => !picked.includes(kind));
      bag.last = [...picked];
    }
    return picked;
  }
  const picked: BossKind[] = [];
  for (let i = 0; i < slots; i++) {
    if (bag.remaining.length === 0) {
      bag.remaining = BOSS_POOL.filter(kind => !picked.includes(kind));
    }
    const available = bag.remaining.filter(kind => !picked.includes(kind));
    const fresh = i === 0 ? available.filter(kind => !bag.last.includes(kind)) : [];
    const candidates = fresh.length > 0 ? fresh : available;
    const chosen = candidates[draw(candidates.length)];
    picked.push(chosen);
    const idx = bag.remaining.indexOf(chosen);
    if (idx >= 0) bag.remaining.splice(idx, 1);
  }
  bag.last = [...picked];
  return picked;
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
  boss: {kind:'boss',speed:72,radius:54,health:1560,damage:34,range:210,windup:GUARDIAN.sweepWindup,cooldown:GUARDIAN.rest,knockback:15},
  weaver: {kind:'weaver',speed:86,radius:42,health:1170,damage:30,range:720,windup:WEAVER.lineWarning,cooldown:WEAVER.rest,knockback:15},
  astrolabe: {kind:'astrolabe',speed:76,radius:48,health:1320,damage:32,range:680,windup:ASTROLABE.ringOuterWarning,cooldown:ASTROLABE.rest,knockback:15},
  foundry: {kind:'foundry',speed:78,radius:54,health:1380,damage:28,range:FOUNDRY.slagRange,windup:FOUNDRY.flowWarning,cooldown:FOUNDRY.rest,knockback:15},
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
  const veteran = isBoss(kind) && wave >= 10;
  return Object.freeze({
    ...base,
    health: Math.round(base.health * growth.health),
    damage: Math.round(base.damage * growth.damage * (veteran ? 1.15 : 1)),
    speed: base.speed * growth.speed,
    cooldown: veteran ? Math.round(base.cooldown * (wave >= 15 ? 0.8 : 0.85)) : base.cooldown,
  });
}
export const ENEMY_SHOTS = {maximum:32, speed:210, radius:7, lifetime:3200} as const;
