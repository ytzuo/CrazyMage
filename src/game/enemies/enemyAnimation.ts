import { isBoss, type EnemyKind } from './roster.ts';
import type { EnemyVariant } from './variants';

/** Supersampling multiplier for regular enemy Canvas 2D textures (256×256 source, 128×128 logical space). */
export const ENEMY_ART_RES = 2;

export const ENEMY_LEGS = {
  chaser: { y: 94, left: 30, right: 66, width: 32, pivotLeft: 46, pivotRight: 82 },
  swift: { y: 95, left: 20, right: 64, width: 44, pivotLeft: 44, pivotRight: 84 },
  brute: { y: 110, left: 34, right: 73, width: 26, pivotLeft: 46, pivotRight: 85 },
  bomber: { y: 104, left: 33, right: 72, width: 25, pivotLeft: 46, pivotRight: 84 },
  whirlwind: { y: 98, left: 31, right: 67, width: 30, pivotLeft: 46, pivotRight: 82 },
} as const;
export const LEG_OVERLAP = 8;

export interface EnemyArmLayout {
  readonly leftPivotX: number;
  readonly leftPivotY: number;
  readonly rightPivotX: number;
  readonly rightPivotY: number;
}

export const ENEMY_ARMS: Readonly<Record<'chaser' | 'swift' | 'brute' | 'whirlwind', EnemyArmLayout>> = {
  chaser: { leftPivotX: 31, leftPivotY: 66, rightPivotX: 97, rightPivotY: 66 },
  swift: { leftPivotX: 35, leftPivotY: 65, rightPivotX: 93, rightPivotY: 65 },
  brute: { leftPivotX: 28, leftPivotY: 68, rightPivotX: 100, rightPivotY: 68 },
  whirlwind: { leftPivotX: 32, leftPivotY: 64, rightPivotX: 96, rightPivotY: 64 },
};

export interface EnemyFocusLayout {
  readonly pivotX: number;
  readonly pivotY: number;
  readonly behind: boolean;
}

export function enemyLegLayout(kind: EnemyKind) {
  return kind === 'chaser' || kind === 'swift' || kind === 'brute' || kind === 'bomber' || kind === 'whirlwind' ? ENEMY_LEGS[kind] : null;
}

export function enemyArmLayout(kind: EnemyKind): EnemyArmLayout | null {
  return kind === 'chaser' || kind === 'swift' || kind === 'brute' || kind === 'whirlwind' ? ENEMY_ARMS[kind] : null;
}

export function enemyFocusLayout(kind: EnemyKind, variant: EnemyVariant = 'normal'): EnemyFocusLayout | null {
  if (kind === 'ranged') return { pivotX: 92, pivotY: 80, behind: false };
  if (kind === 'artillery') return { pivotX: 64, pivotY: 21, behind: false };
  if (kind === 'priest') return variant === 'ward' ? { pivotX: 64, pivotY: 38, behind: true } : { pivotX: 64, pivotY: 31, behind: false };
  if (kind === 'hook') return { pivotX: 98, pivotY: 66, behind: false };
  return null;
}

/** Regular enemies use 2× supersampled 256×256 source art while keeping logical size and hit radius unchanged. */
export const enemyArtScale = (kind: EnemyKind, radius: number): number => {
  const logical = radius / (kind === 'brute' ? 58 : 40);
  return isBoss(kind) ? logical : logical / ENEMY_ART_RES;
};

export const CASTER_FOCUS_KINDS = new Set<EnemyKind>(['ranged', 'artillery', 'priest', 'hook']);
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
  spinning?: boolean;
  spinPhase?: number;
  burrowPhase?: 'surface' | 'diving' | 'under' | 'emerging';
  burrowProgress?: number;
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
  leftArmX: number;
  leftArmY: number;
  leftArmRotation: number;
  rightArmX: number;
  rightArmY: number;
  rightArmRotation: number;
  armScaleX: number;
  armScaleY: number;
  focusX: number;
  focusY: number;
  focusRotation: number;
  focusScaleX: number;
  focusScaleY: number;
}

export function createEnemyPoseOutput(): EnemyPoseOutput {
  return {
    bodyX: 0, bodyY: -3, scaleX: 1, scaleY: 1, rotation: 0, flipX: false, bob: 0,
    shadowScaleX: 1, shadowScaleY: 1,
    legSwingScale: 0.18, legLiftScale: 3.2, legStrideX: 5, legStrideY: 2, legsLocked: false, legSpread: 0,
    leftArmX: 0, leftArmY: 0, leftArmRotation: 0,
    rightArmX: 0, rightArmY: 0, rightArmRotation: 0,
    armScaleX: 1, armScaleY: 1,
    focusX: 0, focusY: 0, focusRotation: 0, focusScaleX: 1, focusScaleY: 1,
  };
}

/**
 * Pure active-time pose solver for regular enemy archetypes and variants.
 * Affects display transforms only; collision bounds, speeds, and attack timings stay untouched.
 */
export function computeEnemyPose(input: EnemyPoseInput, out?: EnemyPoseOutput): EnemyPoseOutput {
  const { kind, variant, baseScale, facing, aimX, aimY, idlePhase, walkPhase, walkAmount, moveDx, charge, strike, dashing, spinning = false, spinPhase = 0, burrowPhase = 'surface', burrowProgress = 0, flash, windupMs } = input;
  const attacking = charge > 0 || strike > 0 || dashing || spinning || burrowPhase !== 'surface';
  const activeWalk = attacking ? 0 : walkAmount;
  const flipX = kind === 'whirlwind' && spinning
    ? Math.cos(spinPhase) < 0
    : kind === 'bomber'
      ? facing < 0
      : attacking
        ? aimX < 0
        : facing < 0;
  const dirSign = flipX ? -1 : 1;

  const breath = Math.sin(idlePhase * 2.2);
  const step = Math.sin(walkPhase);
  const bounce = Math.abs(Math.cos(walkPhase));
  const impact = Math.max(0, 1 - bounce * 3.2);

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

  // Articulated melee arm offsets (in logical 128-space pixels, auto-mirrored by flipX in EnemyLocomotion)
  let leftArmX = 0;
  let leftArmY = 0;
  let leftArmRotation = 0;
  let rightArmX = 0;
  let rightArmY = 0;
  let rightArmRotation = 0;
  let armScaleX = 1;
  let armScaleY = 1;

  let focusX = 0;
  let focusY = 0;
  let focusRotation = 0;
  let focusScaleX = 1;
  let focusScaleY = 1;

  if (kind === 'chaser') {
    // Scrappy bounding imp gait + expressive overhead-raise -> ripping claw swipe
    legSwingScale = 0.24;
    legLiftScale = 3.6;
    legStrideX = 5.2;
    legStrideY = 2.0;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.8;
      bodyY -= bob;
      rotation += step * activeWalk * 0.09 + moveDx * activeWalk * 0.055;
      sx *= 1 + impact * activeWalk * 0.045 - bounce * activeWalk * 0.025;
      sy *= 1 - impact * activeWalk * 0.045 + bounce * activeWalk * 0.03;
      // Counter-phase energetic arm pumping while running (-rot swings forward toward +x)
      leftArmRotation = -step * activeWalk * 0.44;
      rightArmRotation = step * activeWalk * 0.44;
      leftArmY = -Math.max(0, step) * activeWalk * 3.0;
      rightArmY = -Math.max(0, -step) * activeWalk * 3.0;
    } else if (!attacking) {
      sx *= 1 - breath * 0.028;
      sy *= 1 + breath * 0.032;
      leftArmRotation = breath * 0.08;
      rightArmRotation = -breath * 0.08;
      leftArmY = breath * 1.1;
      rightArmY = breath * 1.1;
    }
    if (attacking) {
      const coil = charge * charge;
      const thrust = strike * 14 - coil * 6.5;
      bodyX += aimX * thrust;
      bodyY += aimY * thrust + coil * 2.2 - strike * 3.5;
      sx *= 1 + coil * 0.12 + strike * 0.13;
      sy *= 1 - coil * 0.12 - strike * 0.08;
      rotation += (aimX < 0 ? -1 : 1) * (-coil * 0.18 + strike * 0.24);
      legSpread = coil * 2.4;

      // Leading claw rears high & back (+2.15 rad CW -> up-left) in windup, then whips violently forward (-1.35 rad CCW -> +x)!
      rightArmRotation = coil * 2.15 - strike * 1.35;
      rightArmX = -coil * 7 + strike * 15;
      rightArmY = -coil * 11 + strike * 4;
      // Off-hand claw draws back (+1.25 rad), then rakes forward (-1.05 rad) in follow-through!
      leftArmRotation = coil * 1.25 - strike * 1.05;
      leftArmX = -coil * 5 + strike * 11;
      leftArmY = -coil * 6 + strike * 3;
      armScaleX = 1 + strike * 0.16;
      armScaleY = 1 + strike * 0.16;
    }
    shadowScaleX = 1 - activeWalk * bounce * 0.08 + charge * 0.08;
  } else if (kind === 'swift') {
    // Low darting blade-imp sprint + twin scythe cross-slash / aerodynamic dash tuck
    legSwingScale = 0.34;
    legLiftScale = 4.0;
    legStrideX = 6.2;
    legStrideY = 2.2;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.4;
      bodyY -= bob;
      rotation += moveDx * activeWalk * 0.11 + step * activeWalk * 0.065;
      sx *= 1 + activeWalk * 0.04;
      sy *= 1 - activeWalk * 0.035 - bounce * activeWalk * 0.02;
      // Aerodynamic swept-back blade-arm stride (+0.45 bias trails blades back behind body)
      leftArmRotation = 0.45 - step * activeWalk * 0.42;
      rightArmRotation = 0.45 + step * activeWalk * 0.42;
      leftArmY = -Math.abs(step) * activeWalk * 2;
      rightArmY = -Math.abs(step) * activeWalk * 2;
    } else if (!attacking) {
      sx *= 1 + breath * 0.03;
      sy *= 1 - breath * 0.035;
      leftArmRotation = breath * 0.1;
      rightArmRotation = -breath * 0.1;
    }
    if (dashing) {
      bodyX += aimX * 6;
      bodyY += aimY * 3 - 2;
      sx *= 1.16;
      sy *= 0.85;
      rotation += (aimX < 0 ? -1 : 1) * 0.22;
      legSpread = 3.5;
      // Both molten blade-arms sweep sharply back (+1.15 rad -> trailing back like jet fins!)
      leftArmRotation = 1.15;
      rightArmRotation = 1.1;
      leftArmX = -6;
      rightArmX = -6;
      leftArmY = -3;
      rightArmY = -3;
      armScaleX = 1.15;
    } else if (attacking) {
      const jitter = variant === 'dasher' && charge > 0 ? Math.sin(windupMs * 0.09) * 1.8 * charge : 0;
      const thrust = strike * 16 - charge * 8;
      bodyX += aimX * thrust + jitter;
      bodyY += aimY * thrust + charge * 3 - strike * 2.5;
      sx *= 1 + charge * 0.14 + strike * 0.15;
      sy *= 1 - charge * 0.14 - strike * 0.09;
      rotation += (aimX < 0 ? -1 : 1) * (-charge * 0.2 + strike * 0.26);
      legSpread = charge * 3.2;

      // Both sickle-arms coil back & high (+1.95/+1.65 rad) during windup, then snap forward (-1.45/-1.25 rad) in twin X-slash!
      rightArmRotation = charge * 1.95 - strike * 1.45;
      rightArmX = -charge * 7 + strike * 16;
      rightArmY = -charge * 9 + strike * 3;
      leftArmRotation = charge * 1.65 - strike * 1.25;
      leftArmX = -charge * 6 + strike * 14;
      leftArmY = -charge * 7 + strike * 3;
      armScaleX = 1 + strike * 0.2;
      armScaleY = 1 + strike * 0.12;
    }
    shadowScaleX = dashing ? 1.18 : 1 - activeWalk * bounce * 0.09 + charge * 0.1;
  } else if (kind === 'brute') {
    // Heavy stomping siege march + towering dual-gauntlet (or shield-brace + fist) overhead slam
    legSwingScale = 0.15;
    legLiftScale = 2.6;
    legStrideX = 4.2;
    legStrideY = 1.8;
    const isGuardian = variant === 'guardian';
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.0;
      bodyY -= bob;
      rotation += step * activeWalk * 0.055;
      sx *= 1 + impact * activeWalk * 0.06;
      sy *= 1 - impact * activeWalk * 0.055;
      // Heavy alternating golem arm swing (shield arm stays steadier on Guardian)
      leftArmRotation = -step * activeWalk * (isGuardian ? 0.14 : 0.36);
      rightArmRotation = step * activeWalk * 0.36;
      leftArmY = -Math.max(0, step) * activeWalk * (isGuardian ? 1.5 : 3.5);
      rightArmY = -Math.max(0, -step) * activeWalk * 3.5;
    } else if (!attacking) {
      sx *= 1 - breath * 0.018;
      sy *= 1 + breath * 0.022;
      leftArmY = breath * 1.4;
      rightArmY = breath * 1.4;
      leftArmRotation = breath * 0.04;
      rightArmRotation = -breath * 0.04;
    }
    if (attacking) {
      const lift = Math.sin(charge * Math.PI * 0.5);
      const thrust = strike * 18 - lift * 6.5;
      bodyX += aimX * thrust;
      bodyY += aimY * thrust - lift * 10 + strike * 4.5;
      sx *= 1 - lift * 0.09 + strike * 0.16;
      sy *= 1 + lift * 0.11 - strike * 0.14;
      rotation += (aimX < 0 ? -1 : 1) * (-lift * 0.14 + strike * 0.2);
      legSpread = lift * 3;

      if (isGuardian) {
        // Guardian: shield arm braces forward (-0.35 -> -0.65 rad) while right siege fist hoists HIGH overhead (+2.35 rad) & SMASHES forward (-1.3 rad)!
        leftArmRotation = -lift * 0.32 - strike * 0.65;
        leftArmX = lift * 5 + strike * 12;
        leftArmY = -lift * 3 + strike * 2;
        rightArmRotation = lift * 2.35 - strike * 1.3;
        rightArmX = -lift * 5 + strike * 16;
        rightArmY = -lift * 16 + strike * 9;
      } else {
        // Brute: BOTH colossal gauntlets hoist HIGH overhead (+2.25/+2.35 rad) during windup, then SLAM violently forward (-1.2/-1.3 rad)!
        leftArmRotation = lift * 2.25 - strike * 1.2;
        leftArmX = -lift * 4 + strike * 13;
        leftArmY = -lift * 15 + strike * 8;
        rightArmRotation = lift * 2.35 - strike * 1.3;
        rightArmX = -lift * 5 + strike * 15;
        rightArmY = -lift * 16 + strike * 9;
      }
      armScaleX = 1 + strike * 0.14;
      armScaleY = 1 + strike * 0.14;
    }
    shadowScaleX = 1 + impact * activeWalk * 0.06 - charge * 0.06 + strike * 0.12;
  } else if (kind === 'whirlwind') {
    // Sturdy armored twin-blade spinner: energetic war-march -> coiled blade windup -> rapid full-body whirlwind spin!
    legSwingScale = 0.25;
    legLiftScale = 3.4;
    legStrideX = 5.0;
    legStrideY = 2.0;
    if (activeWalk > 0) {
      bob = bounce * activeWalk * 2.5;
      bodyY -= bob;
      rotation += step * activeWalk * 0.08 + moveDx * activeWalk * 0.05;
      sx *= 1 + impact * activeWalk * 0.045;
      sy *= 1 - impact * activeWalk * 0.04;
      leftArmRotation = -step * activeWalk * 0.46;
      rightArmRotation = step * activeWalk * 0.46;
      leftArmY = -Math.max(0, step) * activeWalk * 3.0;
      rightArmY = -Math.max(0, -step) * activeWalk * 3.0;
    } else if (!attacking) {
      sx *= 1 - breath * 0.025;
      sy *= 1 + breath * 0.028;
      leftArmRotation = breath * 0.08;
      rightArmRotation = -breath * 0.08;
    }
    if (spinning) {
      // Rapid 360-degree illusion: horizontal squash-turn + arms flung wide horizontally spinning!
      const turn = Math.cos(spinPhase);
      const wobble = Math.sin(spinPhase * 2);
      bodyY -= 4 + Math.abs(wobble) * 2.5;
      sx *= 0.88 + Math.abs(turn) * 0.24;
      sy *= 0.96 + Math.abs(wobble) * 0.05;
      rotation += Math.sin(spinPhase) * 0.16;
      // Both curved twin-blades fling straight out horizontally (±1.52 rad) to form the spinning razor ring!
      leftArmRotation = 1.48 + Math.sin(spinPhase) * 0.18;
      rightArmRotation = -1.48 + Math.sin(spinPhase) * 0.18;
      leftArmX = -8;
      rightArmX = 8;
      leftArmY = -4;
      rightArmY = -4;
      armScaleX = 1.18;
      armScaleY = 1.12;
      legSpread = 3.5;
      shadowScaleX = 1.16;
    } else if (charge > 0) {
      // Coiled crouch before launching whirlwind: blades twist sharply to one side building torque!
      const coil = Math.sin(charge * Math.PI * 0.5);
      const jitter = Math.sin(windupMs * 0.08) * 1.4 * charge;
      bodyX += jitter;
      bodyY += coil * 3.5;
      sx *= 1 + coil * 0.14;
      sy *= 1 - coil * 0.14;
      rotation += (aimX < 0 ? -1 : 1) * (-coil * 0.24);
      leftArmRotation = coil * 1.55;
      rightArmRotation = coil * 1.85;
      leftArmX = -coil * 7;
      rightArmX = -coil * 8;
      leftArmY = -coil * 5;
      rightArmY = -coil * 8;
      legSpread = coil * 4;
      shadowScaleX = 1 + coil * 0.12;
    } else if (strike > 0) {
      // Crisp spin follow-through deceleration
      leftArmRotation = strike * 0.72;
      rightArmRotation = -strike * 0.85;
      leftArmX = -strike * 4;
      rightArmX = strike * 5;
      rotation += (aimX < 0 ? -1 : 1) * strike * 0.16;
      sx *= 1 + strike * 0.08;
      sy *= 1 - strike * 0.06;
    }
  } else if (kind === 'burrower') {
    // Segmented subterranean sandworm: legless peristaltic slither -> head-first corkscrew burrow plunge -> towering maw-flare eruption!
    const sway = Math.sin(idlePhase * 2.6);
    if (activeWalk > 0) {
      // Peristaltic inchworm compression/extension wave + S-curve wriggle
      const wave = Math.sin(walkPhase);
      const waveCos = Math.cos(walkPhase);
      sx *= 1 + wave * activeWalk * 0.11;
      sy *= 1 - wave * activeWalk * 0.1;
      rotation += waveCos * activeWalk * 0.14 + moveDx * activeWalk * 0.06;
      bodyY -= Math.max(0, -wave) * activeWalk * 2.2;
      // Head/maw leads the S-curve slightly out of phase
      focusX = waveCos * activeWalk * 4.5 * dirSign;
      focusY = -Math.max(0, wave) * activeWalk * 2.5;
      focusRotation = wave * activeWalk * 0.22 * dirSign;
    } else if (!attacking) {
      sx *= 1 + breath * 0.032;
      sy *= 1 - breath * 0.03;
      focusX = sway * 2.6;
      focusY = Math.cos(idlePhase * 2.6) * 1.6;
      focusRotation = sway * 0.11;
    }
    if (burrowPhase === 'diving') {
      // Arch head-first straight down into the soil with rapid corkscrew tremor
      const p = Math.max(0, Math.min(1, burrowProgress));
      const drillVib = Math.sin(p * Math.PI * 10) * 0.16;
      bodyY += p * 19;
      sx *= 1 - p * 0.36;
      sy *= 1 + p * 0.22 - p * p * 0.65;
      rotation += (aimX < 0 ? -1 : 1) * (p * 0.48) + drillVib * 0.6;
      focusX = dirSign * p * 5;
      focusY = p * 14;
      focusRotation = dirSign * (p * 0.85) + drillVib;
      focusScaleX = 1 - p * 0.2;
      focusScaleY = 1 + p * 0.12;
      shadowScaleX = 1 + p * 0.22;
    } else if (strike > 0) {
      // Towering sandworm eruption: body stretches skyward & circular toothed maw flares wide open!
      bodyY -= strike * 17;
      sx *= 1 - strike * 0.06;
      sy *= 1 + strike * 0.24;
      rotation += (aimX < 0 ? -1 : 1) * strike * 0.12;
      focusY = -strike * 10;
      focusRotation = (aimX < 0 ? -1 : 1) * strike * 0.18;
      focusScaleX = 1 + strike * 0.3;
      focusScaleY = 1 + strike * 0.28;
      shadowScaleX = 1.24;
    }
  } else if (kind === 'bomber') {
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
      const pulse = Math.sin(windupMs / 60 + charge * charge * 8) * 0.055 * charge;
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

    const volley = variant === 'volley' ? Math.sin(charge * Math.PI * 3) : 0;
    focusX = dirSign * (charge * 2 - strike * 3 + volley);
    focusY = Math.sin(idlePhase * 2.6 - 0.8) * 1.4 - charge * 2 + strike * 2;
    focusRotation = dirSign * (Math.sin(idlePhase * 2.1) * 0.05 + activeWalk * 0.08 + charge * (0.26 + aimY * 0.46) + volley * 0.18 - strike * 0.34);
    focusScaleX = 1 + charge * 0.08 + strike * 0.12;
    focusScaleY = 1 + charge * 0.08 + strike * 0.12;
    shadowScaleX = 0.94 - hover * 0.06;
  } else if (kind === 'artillery') {
    const hover = Math.sin(idlePhase * 2.1);
    const channelRise = charge * 8.5;
    const hoverHeight = 4 + hover * 3.4 + channelRise;
    bodyY -= hoverHeight;
    rotation += moveDx * activeWalk * 0.08 + Math.cos(idlePhase * 1.4) * 0.03;
    sx *= 1 - charge * 0.06 + strike * 0.11;
    sy *= 1 + charge * 0.08 - strike * 0.08;
    if (charge > 0) bodyX += Math.sin(windupMs * 0.06) * 1.2 * charge;
    if (strike > 0) bodyY += strike * 5;

    const orbBob = Math.sin(idlePhase * 3.1) * 3.2;
    const orbSway = Math.cos(idlePhase * 1.9) * (variant === 'triple' ? 2.4 : 1.6);
    focusX = orbSway;
    focusY = orbBob - charge * 7.5 + strike * 3.5;
    focusRotation = Math.sin(idlePhase * 1.9) * (variant === 'triple' ? 0.09 : 0.14) + charge * dirSign * (variant === 'triple' ? Math.PI * 2 / 3 : 0.12);
    const focusPulse = 1 + Math.sin(idlePhase * 4.2) * 0.04 + charge * 0.16 + strike * 0.14;
    focusScaleX = focusPulse;
    focusScaleY = focusPulse;
    shadowScaleX = 0.9 - hover * 0.07 - charge * 0.1;
  } else if (kind === 'priest') {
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
  } else if (kind === 'hook') {
    // Floating wrought-iron chain warden: menacing hover -> rapid lasso-whirl windup -> sharp forward cast thrust!
    const hover = Math.sin(idlePhase * 2.4);
    bodyY -= 3.2 + hover * 2.6 + activeWalk * 1.2;
    rotation += moveDx * activeWalk * 0.09 + Math.sin(idlePhase * 1.5) * 0.025;
    sx *= 1 - hover * 0.02;
    sy *= 1 + hover * 0.022;

    if (attacking) {
      const lean = strike * 11 - charge * 6;
      bodyX += aimX * lean;
      bodyY += aimY * lean * 0.5 - charge * 2.5;
      sx *= 1 - charge * 0.05 + strike * 0.12;
      sy *= 1 + charge * 0.06 - strike * 0.08;
      rotation += (aimX < 0 ? -1 : 1) * (-charge * 0.16 + strike * 0.24);
    }

    // Grappling hook focus whirls rapidly in lasso circles during windup, then snaps forward on throw!
    const whirlAngle = charge > 0 ? charge * Math.PI * 5 : 0;
    focusX = charge > 0
      ? Math.cos(whirlAngle) * 7 * dirSign
      : dirSign * (strike * 14 + Math.cos(idlePhase * 2.1) * 1.6);
    focusY = charge > 0
      ? Math.sin(whirlAngle) * 7 - charge * 4
      : Math.sin(idlePhase * 2.4 - 0.7) * 2.6 + strike * 2;
    focusRotation = charge > 0
      ? dirSign * whirlAngle
      : dirSign * (Math.sin(idlePhase * 2.0) * 0.08 - strike * 0.85);
    focusScaleX = 1 + charge * 0.1 + strike * 0.15;
    focusScaleY = 1 + charge * 0.1 + strike * 0.15;
    shadowScaleX = 0.94 - hover * 0.05;
  }

  // Short paper shoulder tabs must stay inside the torso even at full extension.
  if (enemyArmLayout(kind)) {
    leftArmX *= 0.32;
    leftArmY *= 0.32;
    rightArmX *= 0.32;
    rightArmY *= 0.32;
  }

  if (flash > 0) {
    const flinch = Math.min(1, flash);
    sx *= 1 + flinch * 0.12;
    sy *= 1 - flinch * 0.11;
    bodyY += flinch * 1.5;
  }

  const res = out ?? createEnemyPoseOutput();
  res.bodyX = bodyX;
  res.bodyY = bodyY;
  res.scaleX = baseScale * sx;
  res.scaleY = baseScale * sy;
  res.rotation = rotation;
  res.flipX = flipX;
  res.bob = bob;
  res.shadowScaleX = shadowScaleX;
  res.shadowScaleY = shadowScaleY;
  res.legSwingScale = legSwingScale;
  res.legLiftScale = legLiftScale;
  res.legStrideX = legStrideX;
  res.legStrideY = legStrideY;
  res.legsLocked = legsLocked;
  res.legSpread = legSpread;
  res.leftArmX = leftArmX;
  res.leftArmY = leftArmY;
  res.leftArmRotation = leftArmRotation;
  res.rightArmX = rightArmX;
  res.rightArmY = rightArmY;
  res.rightArmRotation = rightArmRotation;
  res.armScaleX = armScaleX;
  res.armScaleY = armScaleY;
  res.focusX = focusX;
  res.focusY = focusY;
  res.focusRotation = focusRotation;
  res.focusScaleX = focusScaleX;
  res.focusScaleY = focusScaleY;
  return res;
}
