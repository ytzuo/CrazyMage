import { ARENA, PLAYER } from '../config.ts';

export const HOOK = {
  firstWave: 7,
  range: 430,
  projectileSpeed: 760,
  retractSpeed: 640,
  hookRadius: 14,
  pullDistance: 170,
  pullStopGap: 72,
  tetherDuration: 2200,
  tetherHalfWidth: 11,
  tetherTickCooldown: 450,
  tetherDamageScale: 0.8,
  maximumHooks: 12,
} as const;

/** Clip a chain-hook trajectory cleanly at the playable arena walls. */
export function hookEndpoint(
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  length: number = HOOK.range,
  margin: number = ARENA.inset + HOOK.hookRadius,
): { x: number; y: number; length: number } {
  const norm = Math.hypot(dirX, dirY);
  if (norm < 1e-6) return { x, y, length: 0 };
  const dx = dirX / norm;
  const dy = dirY / norm;
  let reach = length;
  if (dx > 1e-8) reach = Math.min(reach, (ARENA.width - margin - x) / dx);
  if (dx < -1e-8) reach = Math.min(reach, (margin - x) / dx);
  if (dy > 1e-8) reach = Math.min(reach, (ARENA.height - margin - y) / dy);
  if (dy < -1e-8) reach = Math.min(reach, (margin - y) / dy);
  reach = Math.max(0, reach);
  return { x: x + dx * reach, y: y + dy * reach, length: reach };
}

/** Compute a fair, wall-clamped pull destination toward the caster without pulling onto its center. */
export function hookPullTarget(
  ownerX: number,
  ownerY: number,
  playerX: number,
  playerY: number,
  pullDistance: number = HOOK.pullDistance,
  stopGap: number = HOOK.pullStopGap,
): { x: number; y: number } {
  const dx = ownerX - playerX;
  const dy = ownerY - playerY;
  const dist = Math.hypot(dx, dy);
  const margin = ARENA.inset + PLAYER.radius;
  if (dist <= stopGap + 1e-4) {
    return {
      x: Math.max(margin, Math.min(ARENA.width - margin, playerX)),
      y: Math.max(margin, Math.min(ARENA.height - margin, playerY)),
    };
  }
  const travel = Math.min(pullDistance, dist - stopGap);
  const nx = playerX + (dx / dist) * travel;
  const ny = playerY + (dy / dist) * travel;
  return {
    x: Math.max(margin, Math.min(ARENA.width - margin, nx)),
    y: Math.max(margin, Math.min(ARENA.height - margin, ny)),
  };
}
