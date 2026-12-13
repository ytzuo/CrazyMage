import type { GameMode } from '../modes';
import { ENEMY } from '../config.ts';
/** Wave growth is bounded independently of the global live-enemy budget. */
export const WAVE_LIMITS = { initialCount: 6, countStep: 2, maximumCount: 48, healthStep: 0.14, healthCurve: 0.002, damageStep: 0.085, speedStep: 0.025, maximumSpeed: 1.3 } as const;
export function enemyCapacity(wave: number): number {
  return Math.min(ENEMY.maxCount, ENEMY.initialCapacity + Math.max(0, Math.floor(wave) - 1) * ENEMY.capacityStep);
}
export function waveDifficulty(wave: number, mode: GameMode = 'race') {
  const progress = Math.max(0, Math.floor(wave) - 1);
  if(mode === 'endless') return {count:6+progress*2,health:1+progress*0.18+progress*progress*0.0035,damage:1+progress*0.1,speed:1+0.7*progress/(progress+25)};
  if (mode === 'trial') {
    // Linear interpolation between the opening and the three act finales.
    const first = Math.min(progress, 4);
    const second = Math.min(Math.max(progress - 4, 0), 5);
    const third = Math.min(Math.max(progress - 9, 0), 5);
    return {
      count: WAVE_LIMITS.initialCount + (first + second + third) * WAVE_LIMITS.countStep,
      health: (1000 + first * 175 + second * 280 + third * 340) / 1000,
      damage: (1000 + first * 95 + second * 114 + third * 120) / 1000,
      speed: Math.min(1.4, 1 + progress * 0.03),
    };
  }
  return {
    count: Math.min(WAVE_LIMITS.maximumCount, WAVE_LIMITS.initialCount + progress * WAVE_LIMITS.countStep),
    health: 1 + progress * WAVE_LIMITS.healthStep + progress * progress * WAVE_LIMITS.healthCurve,
    damage: 1 + progress * WAVE_LIMITS.damageStep,
    speed: Math.min(WAVE_LIMITS.maximumSpeed, 1 + progress * WAVE_LIMITS.speedStep),
  };
}

export const BOSS_FREEZE_COOLDOWN_MS = 1200;
export const BOSS_ENRAGE_COUNTER_COOLDOWN_MS = 450;

/** Sample the phase at recovery, never accelerate a telegraph already in flight. */
export function bossRestMs({ health, spec }: {
  wave?: number;
  health: { current: number; maximum: number };
  spec: { cooldown: number };
}): number {
  return health.current <= health.maximum / 2 ? spec.cooldown - 500 : spec.cooldown;
}

/** Freeze cancels an in-flight Boss move, but recovery is capped so ice cannot stunlock Bosses out of casting. */
export function bossFreezeCooldownMs(enemy: {
  wave?: number;
  health: { current: number; maximum: number };
  spec: { cooldown: number };
}): number {
  return Math.min(bossRestMs(enemy), BOSS_FREEZE_COOLDOWN_MS);
}

/** Tighten Boss telegraphs by 15% when enraged while keeping warnings cleanly readable. */
export function enragedWarningMs(baseMs: number, enraged: boolean): number {
  return enraged ? Math.round(baseMs * 0.85) : baseMs;
}

/** Lead a moving target smoothly along its current velocity, clamped to avoid wild overshoots. */
export function predictTargetPoint(
  x: number,
  y: number,
  vx: number,
  vy: number,
  leadMs: number,
  maxLeadPx: number,
): { x: number; y: number } {
  const lx = vx * (leadMs / 1000);
  const ly = vy * (leadMs / 1000);
  const dist = Math.hypot(lx, ly);
  if (dist <= 1e-4) return { x, y };
  const scale = dist > maxLeadPx ? maxLeadPx / dist : 1;
  return { x: x + lx * scale, y: y + ly * scale };
}
