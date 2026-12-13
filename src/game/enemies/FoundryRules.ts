import { ARENA, PLAYER } from '../config.ts';
import { segmentCircleHit, type CircleObstacle } from '../combat/collision.ts';

export type FoundryMove = 'flow' | 'stomp' | 'wave' | 'slag';
export type FoundryPoint = { x: number; y: number };

export const FOUNDRY = {
  initialRest: 1300, rest: 3000, loiterRange: 170,
  flowHalfWidth: 70, mouthOffset: 65, anvilMin: 220, anvilMax: 380,
  anvilRadius: 29, anvilLead: 105, anvilSpacing: 80, dropWarning: 560, baitTime: 720, flowWarning: 920,
  stompRange: 195, stompRadius: 185, enragedStompRadius: 255, stompWarning: 940, enragedStompWarning: 740, stompDamageScale: 0.95,
  repeatPause: 320, feedback: 300, maxAttacks: 2,
  waveWarning: 860, waveFollowDelay: 420, waveSpeed: 440,
  waveSpan: 300, enragedWaveSpan: 390, waveThickness: 48, waveCount: 2, enragedWaveCount: 3, waveDamageScale: 1,
  slagRange: 620, slagRadius: 84, slagWarning: 820, slagInterval: 420, slagLifetime: 2400,
  slagCount: 4, enragedSlagCount: 6, slagDamageScale: 0.8,
} as const;

export function foundryMove(distance: number, last: FoundryMove | null = null): FoundryMove {
  if (distance <= FOUNDRY.stompRange) return 'stomp';
  if (last === 'flow') return 'wave';
  if (last === 'wave' && distance <= FOUNDRY.slagRange) return 'slag';
  return 'flow';
}

function inside(x: number, y: number, margin: number): boolean {
  return x >= margin && x <= ARENA.width - margin && y >= margin && y <= ARENA.height - margin;
}

const ANVIL_APPROACH_OFFSETS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI];

/** Block a retreat lane with two anvils while leaving at least one end open to walk around. */
export function foundryAnvils(
  origin: FoundryPoint, target: FoundryPoint, blockers: readonly CircleObstacle[] = [],
): [CircleObstacle, CircleObstacle] | null {
  const dx = target.x - origin.x, dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  if (distance < FOUNDRY.anvilMin - 1e-6 || distance > FOUNDRY.anvilMax + 1e-6) return null;
  const baseAngle = Math.atan2(dy, dx);
  const radius = FOUNDRY.anvilRadius;
  const inset = ARENA.inset + radius + 5;
  const half = FOUNDRY.anvilSpacing / 2;
  for (const offset of ANVIL_APPROACH_OFFSETS) {
    const ux = Math.cos(baseAngle + offset), uy = Math.sin(baseAngle + offset);
    const x = target.x + ux * FOUNDRY.anvilLead, y = target.y + uy * FOUNDRY.anvilLead;
    const left = { x: x + uy * half, y: y - ux * half, radius };
    const right = { x: x - uy * half, y: y + ux * half, radius };
    const around = half + radius + PLAYER.radius + 6;
    const playerInset = ARENA.inset + PLAYER.radius;
    if (!inside(x + uy * around, y - ux * around, playerInset)
        && !inside(x - uy * around, y + ux * around, playerInset)) continue;
    if ([left, right].every(point => inside(point.x, point.y, inset)
      && Math.hypot(point.x - origin.x, point.y - origin.y) > FOUNDRY.mouthOffset + radius + 5
      && !blockers.some(other => Math.hypot(point.x - other.x, point.y - other.y) < radius + other.radius))) {
      return [left, right];
    }
  }
  return null;
}

export interface FoundryRay {
  x: number;
  y: number;
  angle: number;
  length: number;
  blockedBy: number | null;
}

function wallDistance(x: number, y: number, ux: number, uy: number, margin: number): number {
  const xWall = ux > 1e-6 ? (ARENA.width - margin - x) / ux : ux < -1e-6 ? (margin - x) / ux : Infinity;
  const yWall = uy > 1e-6 ? (ARENA.height - margin - y) / uy : uy < -1e-6 ? (margin - y) / uy : Infinity;
  return Math.max(0, Math.min(xWall, yWall));
}

/** Rendering and damage use the same locked segment, clipped to the wall and first intercepted anvil. */
export function foundryRay(origin: FoundryPoint, angle: number, anvils: readonly FoundryPoint[]): FoundryRay {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const end = wallDistance(origin.x, origin.y, ux, uy, ARENA.inset);
  const start = Math.min(FOUNDRY.mouthOffset, end);
  const x = origin.x + ux * start, y = origin.y + uy * start;
  const fullLength = end - start;
  let length = fullLength, blockedBy: number | null = null;
  for (let i = 0; i < anvils.length; i++) {
    const point = anvils[i];
    const at = segmentCircleHit(x, y, x + ux * fullLength, y + uy * fullLength, point.x, point.y, FOUNDRY.anvilRadius);
    if (at === null || at * fullLength >= length) continue;
    length = at * fullLength;
    blockedBy = i;
  }
  return { x, y, angle, length, blockedBy };
}

export function foundryFlowHits(ray: FoundryRay, target: FoundryPoint, radius = PLAYER.radius): boolean {
  if (ray.length <= 0) return false;
  const x = target.x - ray.x, y = target.y - ray.y;
  const ux = Math.cos(ray.angle), uy = Math.sin(ray.angle);
  const along = x * ux + y * uy;
  const across = x * -uy + y * ux;
  return circleOverlapsBounds(along, across, 0, ray.length, FOUNDRY.flowHalfWidth, FOUNDRY.flowHalfWidth, radius);
}

function circleOverlapsBounds(along: number, across: number, start: number, end: number, left: number, right: number, radius: number): boolean {
  const beyond = Math.max(start - along, along - end, 0);
  const side = Math.max(-left - across, across - right, 0);
  return beyond * beyond + side * side <= radius * radius;
}

export interface FoundryWave {
  x: number;
  y: number;
  angle: number;
  ux: number;
  uy: number;
  travel: number;
  left: number;
  right: number;
}

/** The wave's leading edge follows the aim to the wall. Trim its crossbar towards nearby walls. */
export function foundryWave(origin: FoundryPoint, angle: number, enraged: boolean): FoundryWave | null {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const margin = ARENA.inset;
  const end = wallDistance(origin.x, origin.y, ux, uy, margin) - FOUNDRY.waveThickness / 2;
  const travel = end - FOUNDRY.mouthOffset;
  if (travel <= 0) return null;
  const x = origin.x + ux * FOUNDRY.mouthOffset, y = origin.y + uy * FOUNDRY.mouthOffset;
  const endX = origin.x + ux * end, endY = origin.y + uy * end;
  const span = (enraged ? FOUNDRY.enragedWaveSpan : FOUNDRY.waveSpan) / 2;
  const left = Math.min(span, wallDistance(x, y, uy, -ux, margin), wallDistance(endX, endY, uy, -ux, margin));
  const right = Math.min(span, wallDistance(x, y, -uy, ux, margin), wallDistance(endX, endY, -uy, ux, margin));
  return { x, y, angle, ux, uy, travel, left, right };
}

export function foundryWaveHits(wave: FoundryWave, previous: number, current: number, target: FoundryPoint, radius = PLAYER.radius): boolean {
  const x = target.x - wave.x, y = target.y - wave.y;
  const along = x * wave.ux + y * wave.uy;
  const across = -x * wave.uy + y * wave.ux;
  const halfThickness = FOUNDRY.waveThickness / 2;
  return circleOverlapsBounds(along, across, previous - halfThickness, current + halfThickness, wave.left, wave.right, radius);
}

export function foundrySlagTarget(target: FoundryPoint): FoundryPoint {
  const margin = ARENA.inset + FOUNDRY.slagRadius;
  return {
    x: Math.max(margin, Math.min(ARENA.width - margin, target.x)),
    y: Math.max(margin, Math.min(ARENA.height - margin, target.y)),
  };
}
