export type WormBurrowPhase = 'surface' | 'diving' | 'under' | 'emerging' | 'emerge';

export interface WormPoseInput {
  facing: number;
  aimX: number;
  idlePhase: number;
  walkPhase: number;
  walkAmount: number;
  burrowPhase: WormBurrowPhase;
  /** 0..1 progress inside 'diving', 'emerging' warning, or 'emerge' eruption. */
  phaseProgress: number;
  flash: number;
  /** World-space scale multiplier based on enemy radius (radius / 19). */
  sizeScale: number;
}

export interface WormSegmentTransform {
  visible: boolean;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  flipY: boolean;
}

export interface WormPoseOutput {
  holeVisible: boolean;
  holeX: number;
  holeY: number;
  holeScale: number;
  shadowVisible: boolean;
  shadowScaleX: number;
  shadowScaleY: number;
  /** Ordered 0 = head (front) .. 4 = tail (rear). Render 4 -> 0 so front rings overlap rear rings. */
  segments: [
    WormSegmentTransform,
    WormSegmentTransform,
    WormSegmentTransform,
    WormSegmentTransform,
    WormSegmentTransform,
  ];
}

export const WORM_SEGMENT_COUNT = 5;
const SPACING = 10.5;
const GROUND_Y = 7;
const SEG_BASE_SCALE = [1.08, 1.0, 0.96, 0.88, 0.78] as const;

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

interface PathSample {
  x: number;
  y: number;
  angle: number;
  visible: boolean;
  shrink: number;
}

/** Smooth flat-ground -> 90° downward arc -> vertical tunnel path for HEAD-FIRST burrowing. */
function sampleDivePath(u: number, dir: 1 | -1, holeX: number, holeY: number): PathSample {
  const R = 10;
  const arcLen = (Math.PI / 2) * R;
  const cx = holeX - dir * R;
  if (u <= 0) {
    // Flat crawling approach lifting slightly only right at the rim before plunging head-first
    const rimLift = Math.exp(u / 14) * 5;
    return {
      x: cx + dir * u,
      y: GROUND_Y - rimLift,
      angle: dir > 0 ? 0 : Math.PI,
      visible: true,
      shrink: 1,
    };
  }
  if (u <= arcLen) {
    const theta = (u / arcLen) * (Math.PI / 2);
    return {
      x: cx + dir * Math.sin(theta) * R,
      y: (holeY - R) + (1 - Math.cos(theta)) * R,
      angle: dir > 0 ? theta : Math.PI - theta,
      visible: true,
      shrink: 1,
    };
  }
  // Vertical straight down underground into the burrow hole
  const depth = u - arcLen;
  const shrink = Math.max(0, 1 - Math.max(0, depth - 1) / 8.5);
  return {
    x: holeX,
    y: holeY + depth * 0.65,
    angle: Math.PI / 2,
    visible: shrink > 0.04,
    shrink,
  };
}

/** Smooth vertical eruption -> forward arc -> flat ground landing path for HEAD-FIRST emergence. */
function sampleEmergePath(u: number, dir: 1 | -1, holeX: number, holeY: number): PathSample {
  if (u <= 0) {
    return { x: holeX, y: holeY + 6, angle: -Math.PI / 2, visible: false, shrink: 0 };
  }
  const riseLen = 17;
  const R = 12;
  const arcLen = (Math.PI / 2) * R;
  if (u <= riseLen) {
    const pop = Math.min(1, u / 6);
    return {
      x: holeX,
      y: holeY - u,
      angle: -Math.PI / 2,
      visible: true,
      shrink: 0.48 + 0.52 * pop,
    };
  }
  if (u <= riseLen + arcLen) {
    const theta = ((u - riseLen) / arcLen) * (Math.PI / 2);
    const cx = holeX + dir * R;
    const cy = holeY - riseLen;
    return {
      x: cx - dir * Math.cos(theta) * R,
      y: cy - Math.sin(theta) * R,
      angle: dir > 0 ? -Math.PI / 2 + theta : -Math.PI / 2 - theta,
      visible: true,
      shrink: 1,
    };
  }
  // Glide down smoothly to lie flat on the ground (y = GROUND_Y)
  const d = u - (riseLen + arcLen);
  const peakY = holeY - riseLen - R;
  const settle = Math.min(1, d / 32);
  const eased = settle * settle * (3 - 2 * settle);
  const y = peakY + (GROUND_Y - peakY) * eased;
  const slopeAngle = Math.atan2((GROUND_Y - peakY) * (1 - settle) * 0.055, dir * 1.4);
  return {
    x: holeX + dir * (R + d),
    y,
    angle: settle >= 0.96 ? (dir > 0 ? 0 : Math.PI) : slopeAngle,
    visible: true,
    shrink: 1,
  };
}

/**
 * Pure active-time 5-segment worm kinematics solver:
 * - Surface crawl: horizontal traveling inchworm arch + peristaltic muscle wave + tangent pitch.
 * - Diving: HEAD plunges vertically first into burrow hole while trailing body feeds in behind it.
 * - Emerging: HEAD bursts vertically first out of burrow hole while trailing body pulls out last.
 */
export function computeWormSegments(input: WormPoseInput): WormPoseOutput {
  const { facing, aimX, idlePhase, walkPhase, walkAmount, burrowPhase, phaseProgress, flash, sizeScale } = input;
  const p = clamp01(phaseProgress);
  const useAim = burrowPhase !== 'surface';
  const dir: 1 | -1 = (useAim ? aimX : facing) < 0 ? -1 : 1;
  const flipY = dir < 0;
  const flinch = flash > 0 ? Math.min(1, flash) : 0;

  if (burrowPhase === 'under' || burrowPhase === 'emerging') {
    const hiddenSeg = (): WormSegmentTransform => ({
      visible: false,
      x: 0,
      y: 8,
      rotation: Math.PI / 2,
      scaleX: 0,
      scaleY: 0,
      flipY,
    });
    return {
      holeVisible: burrowPhase === 'emerging',
      holeX: 0,
      holeY: 6,
      holeScale: burrowPhase === 'emerging' ? (0.55 + 0.45 * p) * sizeScale : 0,
      shadowVisible: false,
      shadowScaleX: 0.6,
      shadowScaleY: 0.6,
      segments: [hiddenSeg(), hiddenSeg(), hiddenSeg(), hiddenSeg(), hiddenSeg()],
    };
  }

  if (burrowPhase === 'diving') {
    const holeX = dir * 16 * sizeScale;
    const holeY = (GROUND_Y + 4) * sizeScale;
    const R = 10;
    const arcLen = (Math.PI / 2) * R;
    const totalPath = arcLen + (WORM_SEGMENT_COUNT - 1) * SPACING + 16;
    const headU = -3 + p * totalPath;
    const segs = Array.from({ length: WORM_SEGMENT_COUNT }, (_, i): WormSegmentTransform => {
      const sample = sampleDivePath(headU - i * SPACING, dir, holeX / sizeScale, holeY / sizeScale);
      const base = SEG_BASE_SCALE[i] * sizeScale * sample.shrink;
      const drillVib = i === 0 ? Math.sin(p * Math.PI * 14) * 0.08 : 0;
      return {
        visible: sample.visible,
        x: sample.x * sizeScale,
        y: sample.y * sizeScale,
        rotation: sample.angle + drillVib,
        scaleX: base * (1 + flinch * 0.1),
        scaleY: base * (1 - flinch * 0.08),
        flipY,
      };
    }) as WormPoseOutput['segments'];
    return {
      holeVisible: true,
      holeX,
      holeY,
      holeScale: Math.min(1, 0.25 + p * 2.2) * sizeScale,
      shadowVisible: p < 0.85,
      shadowScaleX: Math.max(0.2, 1 - p * 0.75),
      shadowScaleY: Math.max(0.2, 1 - p * 0.75),
      segments: segs,
    };
  }

  if (burrowPhase === 'emerge') {
    const holeX = -dir * 14 * sizeScale;
    const holeY = (GROUND_Y + 4) * sizeScale;
    const riseLen = 17;
    const R = 12;
    const arcLen = (Math.PI / 2) * R;
    const headStart = 7;
    const headEnd = riseLen + arcLen + (WORM_SEGMENT_COUNT - 1) * SPACING + 4;
    const headU = headStart + p * (headEnd - headStart);
    const mawFlare = Math.sin(Math.min(1, p * 2.1) * Math.PI) * 0.26;
    const segs = Array.from({ length: WORM_SEGMENT_COUNT }, (_, i): WormSegmentTransform => {
      const sample = sampleEmergePath(headU - i * SPACING, dir, holeX / sizeScale, holeY / sizeScale);
      const base = SEG_BASE_SCALE[i] * sizeScale * sample.shrink;
      const flare = i === 0 ? 1 + mawFlare : 1;
      return {
        visible: sample.visible,
        x: sample.x * sizeScale,
        y: sample.y * sizeScale,
        rotation: sample.angle,
        scaleX: base * flare * (1 + flinch * 0.1),
        scaleY: base * flare * (1 - flinch * 0.08),
        flipY,
      };
    }) as WormPoseOutput['segments'];
    const holeFade = p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
    return {
      holeVisible: holeFade > 0.02,
      holeX,
      holeY,
      holeScale: holeFade * sizeScale,
      shadowVisible: p > 0.3,
      shadowScaleX: 0.4 + Math.min(1, p) * 0.65,
      shadowScaleY: 0.4 + Math.min(1, p) * 0.65,
      segments: segs,
    };
  }

  // Surface: flat ground-hugging peristaltic earthworm crawl (趴在地上爬行)!
  const w = clamp01(walkAmount);
  const rawX: number[] = [];
  const rawY: number[] = [];
  const stretch: number[] = [];
  for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
    // Peristaltic contraction wave travels from tail (i=4) forward to head (i=0) along the ground!
    const phi = walkPhase - (WORM_SEGMENT_COUNT - 1 - i) * 0.9;
    const crest = Math.max(0, Math.sin(phi));
    const env = i === 0 ? 0.2 : i === 4 ? 0.1 : 1.0;
    const lowArch = crest ** 1.45 * 5.2 * env * w;
    const idleRipple = (1 - w) * Math.sin(idlePhase * 2.4 - i * 0.68) * 0.9;
    const bunch = Math.cos(phi) * 4.4 * w;
    const headReach = i === 0 ? Math.max(0, Math.cos(walkPhase)) * 4.8 * w : 0;
    const baseOffset = (2 - i) * SPACING;
    rawX.push(dir * (baseOffset + bunch + headReach));
    // Lift the head to look around while the tail remains planted.
    const peek = Math.max(0, Math.sin(idlePhase * 1.5)) * (1 - w) * Math.max(0, 2 - i);
    rawY.push(GROUND_Y - lowArch - idleRipple - peek * 1.4);
    stretch.push(1 + Math.cos(phi) * 0.16 * w + (1 - w) * Math.sin(idlePhase * 2.2 - i * 0.5) * 0.035);
  }

  const segs = Array.from({ length: WORM_SEGMENT_COUNT }, (_, i): WormSegmentTransform => {
    const prev = i > 0 ? i - 1 : 0;
    const next = i < WORM_SEGMENT_COUNT - 1 ? i + 1 : WORM_SEGMENT_COUNT - 1;
    const tx = rawX[prev] - rawX[next];
    const ty = rawY[prev] - rawY[next];
    let angle = Math.hypot(tx, ty) > 1e-4 ? Math.atan2(ty, tx) : (dir > 0 ? 0 : Math.PI);
    if (i === 0 && w < 0.2) {
      angle += dir * Math.sin(idlePhase * 2.2) * 0.05 * (1 - w);
    }
    const base = SEG_BASE_SCALE[i] * sizeScale;
    const sx = stretch[i];
    const sy = 1 / Math.sqrt(sx);
    return {
      visible: true,
      x: rawX[i] * sizeScale,
      y: rawY[i] * sizeScale,
      rotation: angle,
      scaleX: base * sx * (1 + flinch * 0.12),
      scaleY: base * sy * (1 - flinch * 0.1),
      flipY,
    };
  }) as WormPoseOutput['segments'];

  return {
    holeVisible: false,
    holeX: 0,
    holeY: (GROUND_Y + 4) * sizeScale,
    holeScale: 0,
    shadowVisible: true,
    shadowScaleX: 1.4 - w * Math.max(0, Math.sin(walkPhase - 1.7)) * 0.14,
    shadowScaleY: 0.72,
    segments: segs,
  };
}
