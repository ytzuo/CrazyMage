import { isBoss, type EnemyKind } from './roster.ts';
import type { EnemyVariant } from './variants';

/** Supersampling multiplier for regular enemy Canvas 2D textures (256×256 source, 128×128 logical space). */
export const ENEMY_ART_RES = 2;

export const ENEMY_LEGS = {
  chaser: { y: 94, left: 29, right: 68, width: 32, pivotLeft: 45, pivotRight: 82 },
  swift: { y: 95, left: 18, right: 64, width: 46, pivotLeft: 45, pivotRight: 83 },
  brute: { y: 110, left: 34, right: 73, width: 26, pivotLeft: 46, pivotRight: 85 },
  bomber: { y: 104, left: 33, right: 72, width: 25, pivotLeft: 46, pivotRight: 84 },
} as const;
export const LEG_OVERLAP = 8;

export interface EnemyFocusLayout {
  readonly pivotX: number;
  readonly pivotY: number;
  readonly behind: boolean;
}

export function enemyLegLayout(kind: EnemyKind) {
  return kind === 'chaser' || kind === 'swift' || kind === 'brute' || kind === 'bomber' ? ENEMY_LEGS[kind] : null;
}

export function enemyFocusLayout(kind: EnemyKind, variant: EnemyVariant = 'normal'): EnemyFocusLayout | null {
  if (kind === 'ranged') return { pivotX: 100, pivotY: 72, behind: false };
  if (kind === 'artillery') return { pivotX: 64, pivotY: 21, behind: false };
  if (kind === 'priest') return variant === 'ward' ? { pivotX: 64, pivotY: 38, behind: true } : { pivotX: 98, pivotY: 40, behind: false };
  return null;
}

/** Regular enemies use 2× supersampled 256×256 source art while keeping logical size and hit radius unchanged. */
export const enemyArtScale = (kind: EnemyKind, radius: number): number => {
  const logical = radius / (kind === 'brute' ? 58 : 40);
  return isBoss(kind) ? logical : logical / ENEMY_ART_RES;
};

export const CASTER_FOCUS_KINDS = new Set<EnemyKind>(['ranged', 'artillery', 'priest']);
export const isFloatingCaster = (kind: EnemyKind): boolean => CASTER_FOCUS_KINDS.has(kind);

export interface EnemyPoseInput {
  kind: EnemyKind;
  variant: EnemyVariant;
  baseScale: number;
  facing: number;
  aimX: number;
  aimY: number;
  idlePhase: number;
  walkPhase: number;
  walkAmount: number;
  moveDx: number;
  moveDy: number;
  charge: number;
  strike: number;
  dashing: boolean;
  flash: number;
  windupMs: number;
}

export interface EnemyPoseOutput {
  bodyX: number;
  bodyY: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  flipX: boolean;
  bob: number;
  shadowScaleX: number;
  shadowScaleY: number;
  legSwingScale: number;
  legLiftScale: number;
  legStrideX: number;
  legStrideY: number;
  legsLocked: boolean;
  legSpread: number;
  focusX: number;
  focusY: number;
  focusRotation: number;
  focusScaleX: number;
  focusScaleY: number;
}

/**
 * Pure active-time pose solver for all seven regular enemy archetypes and variants.
 * Affects display transforms only; collision bounds, speeds, and attack timings stay untouched.
 */
export function computeEnemyPose(input: EnemyPoseInput): EnemyPoseOutput {
  const { kind, variant, baseScale, facing, aimX, aimY, idlePhase, walkPhase, walkAmount, moveDx, charge, strike, dashing, flash, windupMs } = input;
  const attacking = charge > 0 || strike > 0 || dashing;
  const activeWalk = attacking ? 0 : walkAmount;
  const flipX = kind === 'bomber'
    ? facing < 0
    : attacking
      ? aimX < 0
      : facing < 0;
  const dirSign = flipX ? -1 : 1;

  const breath = Math.sin(idlePhase * 2.2);
  const step = Math.sin(walkPhase);
  const bounce = Math.abs(Math.cos(walkPhase));
  const impact = Math.max(0, 1 - bounce * 3.2); // crisp squash right when foot plants

  let bodyX = 0;
  let bodyY = -3;
  let sx = 1;
  let sy = 1;
  let rotation = 0;
  let bob = 0;
  let shadowScaleX = 1;
  let shadowScaleY = 1;
  let legSwingScale = 0.18;
  let legLiftScale = 3.2;
  let legStrideX = 5;
  let legStrideY = 2;
  let legsLocked = attacking;
  let legSpread = 0;

  let focusX = 0;
  let focusY = 0;
  let focusRotation = 0;
  let focusScaleX = 1;
  let focusScaleY = 1;

  if (kind === 'chaser') {
    // Energetic bounding imp gait + coiled feral bite/claw lunge
    legSwingScale = 0.24;
    legLiftScale = 3.8;
    legStrideX = 5.5;
    legStrideY = 2.2;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 3.0;
      bodyY -= bob;
      rotation += step * activeWalk * 0.095 + moveDx * activeWalk * 0.06;
      sx *= 1 + impact * activeWalk * 0.045 - bounce * activeWalk * 0.025;
      sy *= 1 - impact * activeWalk * 0.045 + bounce * activeWalk * 0.03;
    } else if (!attacking) {
      sx *= 1 - breath * 0.028;
      sy *= 1 + breath * 0.032;
    }
    if (attacking) {
      const coil = charge * charge;
      const thrust = strike * 15 - coil * 7;
      bodyX += aimX * thrust;
      bodyY += aimY * thrust + coil * 2.5 - strike * 4;
      sx *= 1 + coil * 0.14 + strike * 0.14;
      sy *= 1 - coil * 0.14 - strike * 0.08;
      rotation += (aimX < 0 ? -1 : 1) * (-coil * 0.2 + strike * 0.28);
      legSpread = coil * 2.5;
    }
    shadowScaleX = 1 - activeWalk * bounce * 0.08 + charge * 0.08;
  } else if (kind === 'swift') {
    // Low predatory mantis sprint + coiled trembling dash / razor slash
    legSwingScale = 0.36;
    legLiftScale = 4.2;
    legStrideX = 6.5;
    legStrideY = 2.4;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.6;
      bodyY -= bob;
      rotation += moveDx * activeWalk * 0.12 + step * activeWalk * 0.07;
      sx *= 1 + activeWalk * 0.045;
      sy *= 1 - activeWalk * 0.04 - bounce * activeWalk * 0.02;
    } else if (!attacking) {
      sx *= 1 + breath * 0.03;
      sy *= 1 - breath * 0.035;
    }
    if (dashing) {
      bodyX += aimX * 6;
      bodyY += aimY * 3 - 2;
      sx *= 1.18;
      sy *= 0.84;
      rotation += (aimX < 0 ? -1 : 1) * 0.24;
      legSpread = 4;
    } else if (attacking) {
      const jitter = variant === 'dasher' && charge > 0 ? Math.sin(windupMs * 0.09) * 1.8 * charge : 0;
      const thrust = strike * 17 - charge * 9;
      bodyX += aimX * thrust + jitter;
      bodyY += aimY * thrust + charge * 3.5 - strike * 3;
      sx *= 1 + charge * 0.15 + strike * 0.16;
      sy *= 1 - charge * 0.16 - strike * 0.1;
      rotation += (aimX < 0 ? -1 : 1) * (-charge * 0.22 + strike * 0.3);
      legSpread = charge * 3.5;
    }
    shadowScaleX = dashing ? 1.18 : 1 - activeWalk * bounce * 0.09 + charge * 0.1;
  } else if (kind === 'brute') {
    // Heavy stomping siege march with crisp landing squash + towering overhead slam
    legSwingScale = 0.15;
    legLiftScale = 2.6;
    legStrideX = 4.2;
    legStrideY = 1.8;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.0;
      bodyY -= bob;
      rotation += step * activeWalk * 0.055;
      sx *= 1 + impact * activeWalk * 0.065;
      sy *= 1 - impact * activeWalk * 0.06;
    } else if (!attacking) {
      sx *= 1 - breath * 0.018;
      sy *= 1 + breath * 0.022;
    }
    if (attacking) {
      const lift = Math.sin(charge * Math.PI * 0.5);
      const thrust = strike * 20 - lift * 7;
      bodyX += aimX * thrust;
      bodyY += aimY * thrust - lift * 13 + strike * 4;
      sx *= 1 - lift * 0.11 + strike * 0.18;
      sy *= 1 + lift * 0.14 - strike * 0.16;
      rotation += (aimX < 0 ? -1 : 1) * (-lift * 0.18 + strike * 0.24);
      legSpread = lift * 3;
    }
    shadowScaleX = 1 + impact * activeWalk * 0.06 - charge * 0.06 + strike * 0.12;
  } else if (kind === 'bomber') {
    // Top-heavy piston waddle + escalating overpressurized furnace shudder
    legSwingScale = 0.19;
    legLiftScale = 2.4;
    legStrideX = 3.8;
    legStrideY = 1.6;
    const furnace = Math.sin(idlePhase * 4.5);
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 1.9;
      bodyY -= bob;
      rotation += step * activeWalk * 0.085;
      sx *= 1 + impact * activeWalk * 0.04;
      sy *= 1 - impact * activeWalk * 0.035;
    } else if (!attacking) {
      sx *= 1 + furnace * 0.026;
      sy *= 1 - furnace * 0.022;
    }
    if (charge > 0) {
      const pulse = Math.sin(windupMs / 46) * 0.055 * charge;
      const shudder = Math.sin(windupMs * 0.14) * 2.6 * charge;
      const swell = 1 + charge * 0.24 + pulse;
      bodyX += shudder;
      bodyY -= charge * 3.5;
      sx *= swell;
      sy *= swell - pulse * 0.4;
      rotation += Math.sin(windupMs * 0.11) * 0.07 * charge;
      legSpread = charge * 4;
    }
    shadowScaleX = 1 + charge * 0.18 - activeWalk * bounce * 0.05;
  } else if (kind === 'ranged') {
    // Gliding arcane acolyte + independent floating/aiming amethyst crystal staff
    const hover = Math.sin(idlePhase * 2.6);
    const hoverHeight = 2.5 + hover * 2.6;
    bodyY -= hoverHeight + activeWalk * 1.2;
    rotation += moveDx * activeWalk * 0.1 + Math.sin(idlePhase * 1.3) * 0.025 * (1 - activeWalk);
    sx *= 1 - hover * 0.018;
    sy *= 1 + hover * 0.02;

    if (attacking) {
      const recoil = strike * 9;
      bodyX -= aimX * (charge * 4 + recoil);
      bodyY -= charge * 3.5 + aimY * recoil * 0.6;
      sx *= 1 - charge * 0.07 + strike * 0.1;
      sy *= 1 + charge * 0.09 - strike * 0.08;
      rotation += (aimX < 0 ? -1 : 1) * (-charge * 0.1 + strike * -0.18);
    }

    // Articulated staff floats gently beside hand, leans forward on aim, kicks back on fire
    focusX = dirSign * (charge * 5 - strike * 6);
    focusY = Math.sin(idlePhase * 2.6 - 0.8) * 2.8 - charge * 4.5 + strike * 2;
    focusRotation = dirSign * (Math.sin(idlePhase * 2.1) * 0.05 + activeWalk * 0.08 + charge * 0.26 - strike * 0.34);
    focusScaleX = 1 + charge * 0.08 + strike * 0.12;
    focusScaleY = 1 + charge * 0.08 + strike * 0.12;
    shadowScaleX = 0.94 - hover * 0.06;
  } else if (kind === 'artillery') {
    // Serene astral levitation + independently orbiting/swelling overhead halo orb / triple crown
    const hover = Math.sin(idlePhase * 2.1);
    const channelRise = charge * 8.5;
    const hoverHeight = 4 + hover * 3.4 + channelRise;
    bodyY -= hoverHeight;
    rotation += moveDx * activeWalk * 0.08 + Math.cos(idlePhase * 1.4) * 0.03;
    sx *= 1 - charge * 0.06 + strike * 0.11;
    sy *= 1 + charge * 0.08 - strike * 0.08;
    if (charge > 0) {
      bodyX += Math.sin(windupMs * 0.06) * 1.2 * charge;
    }
    if (strike > 0) {
      bodyY += strike * 5;
    }

    const orbBob = Math.sin(idlePhase * 3.1) * 3.2;
    const orbSway = Math.cos(idlePhase * 1.9) * (variant === 'triple' ? 2.4 : 1.6);
    focusX = orbSway;
    focusY = orbBob - charge * 7.5 + strike * 3.5;
    focusRotation = Math.sin(idlePhase * 1.9) * (variant === 'triple' ? 0.09 : 0.14) + charge * dirSign * 0.12;
    const focusPulse = 1 + Math.sin(idlePhase * 4.2) * 0.04 + charge * 0.16 + strike * 0.14;
    focusScaleX = focusPulse;
    focusScaleY = focusPulse;
    shadowScaleX = 0.9 - hover * 0.07 - charge * 0.1;
  } else if (kind === 'priest') {
    // Buoyant sanctuary hover + orbiting jade reliquary orb / golden ward arch
    const hover = Math.sin(idlePhase * 2.3);
    const blessRise = charge * 6 + strike * 5;
    bodyY -= 3.5 + hover * 3.0 + blessRise;
    rotation += moveDx * activeWalk * 0.07 + Math.sin(idlePhase * 1.2) * 0.028;
    sx *= 1 - hover * 0.015 + strike * 0.1;
    sy *= 1 + hover * 0.02 + charge * 0.07 - strike * 0.05;

    const orbit = Math.sin(idlePhase * 2.8);
    focusX = variant === 'ward' ? 0 : Math.cos(idlePhase * 2.2) * 2.4 * dirSign;
    focusY = orbit * (variant === 'ward' ? 2.6 : 3.6) - charge * 5 - strike * 4;
    focusRotation = variant === 'ward'
      ? Math.sin(idlePhase * 1.6) * 0.05
      : Math.sin(idlePhase * 2.2) * 0.09;
    const haloScale = 1 + Math.sin(idlePhase * 3.6) * 0.035 + charge * 0.12 + strike * 0.18;
    focusScaleX = haloScale;
    focusScaleY = haloScale;
    shadowScaleX = 0.92 - hover * 0.06 - blessRise * 0.01;
  }

  // Brief crisp impact squash on hit without shifting collision center
  if (flash > 0) {
    const flinch = Math.min(1, flash);
    sx *= 1 + flinch * 0.12;
    sy *= 1 - flinch * 0.11;
    bodyY += flinch * 1.5;
  }

  return {
    bodyX,
    bodyY,
    scaleX: baseScale * sx,
    scaleY: baseScale * sy,
    rotation,
    flipX,
    bob,
    shadowScaleX,
    shadowScaleY,
    legSwingScale,
    legLiftScale,
    legStrideX,
    legStrideY,
    legsLocked,
    legSpread,
    focusX,
    focusY,
    focusRotation,
    focusScaleX,
    focusScaleY,
  };
}
