import type { EnemyKind } from '../enemies/roster.ts';
import type { EnemyVariant } from '../enemies/variants.ts';
import type { School } from '../upgrades/definitions.ts';
import { enemyArtScale } from '../enemies/enemyAnimation.ts';

export { enemyArtScale };

export const MAGE_ART = {
  res: 2,
  width: 128,
  height: 192,
  staffWidth: 64,
  staffHeight: 112,
  scale: 0.25,
  /** Logical pivots in 128x192 space; Player converts to world offsets via (p - center) * 0.5. */
  pivots: {
    torso: { x: 64, y: 128 },
    cape: { x: 63, y: 114 },
    head: { x: 63, y: 111 },
    leftArm: { x: 43, y: 116 },
  },
} as const;

/** Supersampled 2x boot canvas preserves original logical layout and world scale (0.25 in Player). */
export const MAGE_LEGS = { y: 167, overlap: 8, width: 26, height: 33, left: 39, right: 64, res: 2 } as const;

export type CharacterGender = 'male' | 'female';
export type SchoolArtwork = Record<School, { body: string; staff: string }>;

export const mageBodyTexture = (school: School, gender: CharacterGender = 'male'): string =>
  gender === 'female' ? `mage-body-${school}-female-detail` : school === 'fire' ? 'mage-body-detail' : `mage-body-${school}-detail`;

export const mageStaffTexture = (school: School): string =>
  school === 'fire' ? 'mage-staff-detail' : `mage-staff-${school}-detail`;

export const enemyTexture = (kind: EnemyKind, variant: EnemyVariant = 'normal'): string =>
  `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;

export const FOUNDRY_ART = {
  normal: 'enemy-foundry-detail',
  enraged: 'enemy-foundry-enraged-detail',
  hull: 'foundry-hull',
  foot: 'foundry-foot',
  bellows: 'foundry-bellows',
  brokenBellows: 'foundry-bellows-broken',
  grateGlow: 'foundry-grate-glow',
} as const;

export const FOUNDRY_FEET = [
  { x: -48, y: -45, phase: 0 },
  { x: 48, y: -45, phase: Math.PI },
  { x: -49, y: 43, phase: Math.PI },
  { x: 49, y: 43, phase: 0 },
] as const;
