import { ARENA, PLAYER } from '../config.ts';

export type AstrolabeMove = 'ring' | 'sweep' | 'prism' | 'cross';

export const ASTROLABE = {
  initialRest: 1800,
  rest: 5000,
  vent: 1400,
  enragedVent: 1800,
  preferredMin: 220,
  preferredMax: 400,
  // Move 1: Ring Tide (outer annulus -> inner core -> enraged outer annulus)
  ringOuterWarning: 1150,
  ringInnerWarning: 1100,
  ringThirdWarning: 1100,
  ringSafeInner: 170,
  ringOuterRadius: 420,
  ringEnragedSafeInner: 175,
  ringEnragedOuterRadius: 440,
  ringCoreRadius: 195,
  feedback: 300,
  // Move 2: Orbital Sweep (locked-start rotating beams)
  sweepWarning: 1200,
  sweepDuration: 2400,
  sweepArc: Math.PI / 2,
  sweepLength: 520,
  sweepRadius: 18,
  sweepSlowCap: 0.4,
  sweepHitCooldown: 450,
  // Move 3: Prism Matrix (drop anchors -> breakable prism nodes + converging refraction beams)
  anchorDropWarning: 1100,
  anchorDropRadius: 64,
  anchorOrbit: 210,
  anchorRadius: 22,
  anchorHpRatio: 0.045,
  anchorMinHp: 30,
  prismBeamWarning: 1350,
  prismBeamLength: 420,
  prismBeamRadius: 16,
  anchorsNormal: 3,
  anchorsEnraged: 4,
  // Move 4: Celestial Cross (cardinal + -> diagonal × -> enraged hex-star ✳ volleys)
  crossWarning: 1150,
  crossSecondWarning: 1050,
  crossThirdWarning: 1050,
  crossLength: 560,
  crossRadius: 18,
  crossBeamsNormal: 4,
  crossBeamsEnragedThird: 6,
  // Global bounded budgets
  maximumFights: 6,
  maximumAnchors: 24,
} as const;

export const astrolabeMove = (last: AstrolabeMove | null): AstrolabeMove =>
  last === 'ring' ? 'sweep' : last === 'sweep' ? 'prism' : last === 'prism' ? 'cross' : 'ring';

/** Clip a ray cleanly at the playable arena walls without altering its direction. */
export function astrolabeRay(x: number, y: number, angle: number, length: number, margin: number) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let reach = length;
  if (dx > 1e-8) reach = Math.min(reach, (ARENA.width - margin - x) / dx);
  if (dx < -1e-8) reach = Math.min(reach, (margin - x) / dx);
  if (dy > 1e-8) reach = Math.min(reach, (ARENA.height - margin - y) / dy);
  if (dy < -1e-8) reach = Math.min(reach, (margin - y) / dy);
  reach = Math.max(0, reach);
  return { x: x + dx * reach, y: y + dy * reach, length: reach };
}

/** Annulus hit check: safe inside innerRadius - padding and outside outerRadius + padding. */
export function astrolabeAnnulusHit(
  cx: number,
  cy: number,
  innerRadius: number,
  outerRadius: number,
  px: number,
  py: number,
  padding = PLAYER.radius,
): boolean {
  const distance = Math.hypot(px - cx, py - cy);
  return distance + padding >= innerRadius && distance - padding <= outerRadius;
}

/** Place the player centered inside a safe wedge at sweep cast start (45° normal, 60° enraged). */
export function astrolabeSweepStartAngle(aimAngle: number, enraged: boolean): number {
  return aimAngle + (enraged ? Math.PI / 3 : Math.PI / 4);
}

/** Place the player centered inside a safe wedge at Celestial Cross cast start (π / beamCount offset). */
export function astrolabeCrossStartAngle(aimAngle: number, beamCount: number): number {
  return aimAngle + Math.PI / beamCount;
}

/** Arrange breakable prism anchors evenly around the target position, clamped cleanly inside arena bounds. */
export function astrolabeAnchorPositions(
  px: number,
  py: number,
  count: number,
  baseAngle: number,
): { x: number; y: number }[] {
  const margin = ARENA.inset + ASTROLABE.anchorDropRadius + 16;
  const result: { x: number; y: number }[] = [];
  for (let i = 0; i < count; i++) {
    const a = baseAngle + (i * Math.PI * 2) / count;
    const x = Math.max(margin, Math.min(ARENA.width - margin, px + Math.cos(a) * ASTROLABE.anchorOrbit));
    const y = Math.max(margin, Math.min(ARENA.height - margin, py + Math.sin(a) * ASTROLABE.anchorOrbit));
    result.push({ x, y });
  }
  return result;
}

/** Scale breakable prism anchor HP from Boss max HP so it stays ~2-3 hits across waves and modes. */
export function astrolabeAnchorHealth(bossMaxHp: number): number {
  return Math.max(ASTROLABE.anchorMinHp, Math.round(bossMaxHp * ASTROLABE.anchorHpRatio));
}
