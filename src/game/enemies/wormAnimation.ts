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

const sampleBuf: PathSample = { x: 0, y: 0, angle: 0, visible: false, shrink: 0 };
const rawXBuf = new Float64Array(WORM_SEGMENT_COUNT);
const rawYBuf = new Float64Array(WORM_SEGMENT_COUNT);
const stretchBuf = new Float64Array(WORM_SEGMENT_COUNT);

export function createWormPoseOutput(): WormPoseOutput {
  const seg = (): WormSegmentTransform => ({ visible: false, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, flipY: false });
  return {
    holeVisible: false, holeX: 0, holeY: 0, holeScale: 0,
    shadowVisible: true, shadowScaleX: 1, shadowScaleY: 1,
    segments: [seg(), seg(), seg(), seg(), seg()],
  };
}

/** Smooth flat-ground -> 90° downward arc -> vertical tunnel path for HEAD-FIRST burrowing. */
function sampleDivePath(u: number, dir: 1 | -1, holeX: number, holeY: number, out: PathSample): PathSample {
  const R = 10;
  const arcLen = (Math.PI / 2) * R;
  const cx = holeX - dir * R;
  if (u <= 0) {
    const rimLift = Math.exp(u / 14) * 5;
    out.x = cx + dir * u;
    out.y = GROUND_Y - rimLift;
    out.angle = dir > 0 ? 0 : Math.PI;
    out.visible = true;
    out.shrink = 1;
    return out;
  }
  if (u <= arcLen) {
    const theta = (u / arcLen) * (Math.PI / 2);
    out.x = cx + dir * Math.sin(theta) * R;
    out.y = (holeY - R) + (1 - Math.cos(theta)) * R;
    out.angle = dir > 0 ? theta : Math.PI - theta;
    out.visible = true;
    out.shrink = 1;
    return out;
  }
  const depth = u - arcLen;
  const shrink = Math.max(0, 1 - Math.max(0, depth - 1) / 8.5);
  out.x = holeX;
  out.y = holeY + depth * 0.65;
  out.angle = Math.PI / 2;
  out.visible = shrink > 0.04;
  out.shrink = shrink;
  return out;
}

/** Smooth vertical eruption -> forward arc -> flat ground landing path for HEAD-FIRST emergence. */
function sampleEmergePath(u: number, dir: 1 | -1, holeX: number, holeY: number, out: PathSample): PathSample {
  if (u <= 0) {
    out.x = holeX; out.y = holeY + 6; out.angle = -Math.PI / 2; out.visible = false; out.shrink = 0;
    return out;
  }
  const riseLen = 17;
  const R = 12;
  const arcLen = (Math.PI / 2) * R;
  if (u <= riseLen) {
    const pop = Math.min(1, u / 6);
    out.x = holeX; out.y = holeY - u; out.angle = -Math.PI / 2; out.visible = true; out.shrink = 0.48 + 0.52 * pop;
    return out;
  }
  if (u <= riseLen + arcLen) {
    const theta = ((u - riseLen) / arcLen) * (Math.PI / 2);
    const cx = holeX + dir * R;
    const cy = holeY - riseLen;
    out.x = cx - dir * Math.cos(theta) * R;
    out.y = cy - Math.sin(theta) * R;
    out.angle = dir > 0 ? -Math.PI / 2 + theta : -Math.PI / 2 - theta;
    out.visible = true; out.shrink = 1;
    return out;
  }
  const d = u - (riseLen + arcLen);
  const peakY = holeY - riseLen - R;
  const settle = Math.min(1, d / 32);
  const eased = settle * settle * (3 - 2 * settle);
  const y = peakY + (GROUND_Y - peakY) * eased;
  const slopeAngle = Math.atan2((GROUND_Y - peakY) * (1 - settle) * 0.055, dir * 1.4);
  out.x = holeX + dir * (R + d);
  out.y = y;
  out.angle = settle >= 0.96 ? (dir > 0 ? 0 : Math.PI) : slopeAngle;
  out.visible = true; out.shrink = 1;
  return out;
}

/**
 * Pure active-time 5-segment worm kinematics solver:
 * - Surface crawl: horizontal traveling inchworm arch + peristaltic muscle wave + tangent pitch.
 * - Diving: HEAD plunges vertically first into burrow hole while trailing body feeds in behind it.
 * - Emerging: HEAD bursts vertically first out of burrow hole while trailing body pulls out last.
 */
export function computeWormSegments(input: WormPoseInput, out?: WormPoseOutput): WormPoseOutput {
  const { facing, aimX, idlePhase, walkPhase, walkAmount, burrowPhase, phaseProgress, flash, sizeScale } = input;
  const res = out ?? createWormPoseOutput();
  const segs = res.segments;
  const p = clamp01(phaseProgress);
  const useAim = burrowPhase !== 'surface';
  const dir: 1 | -1 = (useAim ? aimX : facing) < 0 ? -1 : 1;
  const flipY = dir < 0;
  const flinch = flash > 0 ? Math.min(1, flash) : 0;

  if (burrowPhase === 'under' || burrowPhase === 'emerging') {
    for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
      const s = segs[i];
      s.visible = false; s.x = 0; s.y = 8; s.rotation = Math.PI / 2; s.scaleX = 0; s.scaleY = 0; s.flipY = flipY;
    }
    res.holeVisible = burrowPhase === 'emerging';
    res.holeX = 0; res.holeY = 6;
    res.holeScale = burrowPhase === 'emerging' ? (0.55 + 0.45 * p) * sizeScale : 0;
    res.shadowVisible = false; res.shadowScaleX = 0.6; res.shadowScaleY = 0.6;
    return res;
  }

  if (burrowPhase === 'diving') {
    const holeX = dir * 16 * sizeScale;
    const holeY = (GROUND_Y + 4) * sizeScale;
    const R = 10;
    const arcLen = (Math.PI / 2) * R;
    const totalPath = arcLen + (WORM_SEGMENT_COUNT - 1) * SPACING + 16;
    const headU = -3 + p * totalPath;
    const invScale = 1 / sizeScale;
    for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
      const sample = sampleDivePath(headU - i * SPACING, dir, holeX * invScale, holeY * invScale, sampleBuf);
      const base = SEG_BASE_SCALE[i] * sizeScale * sample.shrink;
      const drillVib = i === 0 ? Math.sin(p * Math.PI * 14) * 0.08 : 0;
      const s = segs[i];
      s.visible = sample.visible;
      s.x = sample.x * sizeScale;
      s.y = sample.y * sizeScale;
      s.rotation = sample.angle + drillVib;
      s.scaleX = base * (1 + flinch * 0.1);
      s.scaleY = base * (1 - flinch * 0.08);
      s.flipY = flipY;
    }
    res.holeVisible = true; res.holeX = holeX; res.holeY = holeY;
    res.holeScale = Math.min(1, 0.25 + p * 2.2) * sizeScale;
    res.shadowVisible = p < 0.85;
    res.shadowScaleX = Math.max(0.2, 1 - p * 0.75);
    res.shadowScaleY = Math.max(0.2, 1 - p * 0.75);
    return res;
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
    const invScale = 1 / sizeScale;
    for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
      const sample = sampleEmergePath(headU - i * SPACING, dir, holeX * invScale, holeY * invScale, sampleBuf);
      const base = SEG_BASE_SCALE[i] * sizeScale * sample.shrink;
      const flare = i === 0 ? 1 + mawFlare : 1;
      const s = segs[i];
      s.visible = sample.visible;
      s.x = sample.x * sizeScale;
      s.y = sample.y * sizeScale;
      s.rotation = sample.angle;
      s.scaleX = base * flare * (1 + flinch * 0.1);
      s.scaleY = base * flare * (1 - flinch * 0.08);
      s.flipY = flipY;
    }
    const holeFade = p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
    res.holeVisible = holeFade > 0.02; res.holeX = holeX; res.holeY = holeY;
    res.holeScale = holeFade * sizeScale;
    res.shadowVisible = p > 0.3;
    res.shadowScaleX = 0.4 + Math.min(1, p) * 0.65;
    res.shadowScaleY = 0.4 + Math.min(1, p) * 0.65;
    return res;
  }

  // Surface: flat ground-hugging peristaltic earthworm crawl (趴在地上爬行)!
  const w = clamp01(walkAmount);
  for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
    const phi = walkPhase - (WORM_SEGMENT_COUNT - 1 - i) * 0.9;
    const crest = Math.max(0, Math.sin(phi));
    const env = i === 0 ? 0.2 : i === 4 ? 0.1 : 1.0;
    const lowArch = crest ** 1.45 * 5.2 * env * w;
    const idleRipple = (1 - w) * Math.sin(idlePhase * 2.4 - i * 0.68) * 0.9;
    const bunch = Math.cos(phi) * 4.4 * w;
    const headReach = i === 0 ? Math.max(0, Math.cos(walkPhase)) * 4.8 * w : 0;
    const baseOffset = (2 - i) * SPACING;
    rawXBuf[i] = dir * (baseOffset + bunch + headReach);
    const peek = Math.max(0, Math.sin(idlePhase * 1.5)) * (1 - w) * Math.max(0, 2 - i);
    rawYBuf[i] = GROUND_Y - lowArch - idleRipple - peek * 1.4;
    stretchBuf[i] = 1 + Math.cos(phi) * 0.16 * w + (1 - w) * Math.sin(idlePhase * 2.2 - i * 0.5) * 0.035;
  }

  for (let i = 0; i < WORM_SEGMENT_COUNT; i++) {
    const prev = i > 0 ? i - 1 : 0;
    const next = i < WORM_SEGMENT_COUNT - 1 ? i + 1 : WORM_SEGMENT_COUNT - 1;
    const tx = rawXBuf[prev] - rawXBuf[next];
    const ty = rawYBuf[prev] - rawYBuf[next];
    let angle = Math.hypot(tx, ty) > 1e-4 ? Math.atan2(ty, tx) : (dir > 0 ? 0 : Math.PI);
    if (i === 0 && w < 0.2) {
      angle += dir * Math.sin(idlePhase * 2.2) * 0.05 * (1 - w);
    }
    const base = SEG_BASE_SCALE[i] * sizeScale;
    const sx = stretchBuf[i];
    const sy = 1 / Math.sqrt(sx);
    const s = segs[i];
    s.visible = true;
    s.x = rawXBuf[i] * sizeScale;
    s.y = rawYBuf[i] * sizeScale;
    s.rotation = angle;
    s.scaleX = base * sx * (1 + flinch * 0.12);
    s.scaleY = base * sy * (1 - flinch * 0.1);
    s.flipY = flipY;
  }

  res.holeVisible = false; res.holeX = 0; res.holeY = (GROUND_Y + 4) * sizeScale; res.holeScale = 0;
  res.shadowVisible = true;
  res.shadowScaleX = 1.4 - w * Math.max(0, Math.sin(walkPhase - 1.7)) * 0.14;
  res.shadowScaleY = 0.72;
  return res;
}
