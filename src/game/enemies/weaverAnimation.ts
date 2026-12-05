export type WeaverPhase = 'idle' | 'teleport' | 'landing' | 'lines' | 'orb-warning' | 'orbs' | 'collapse';
export type WeaverOrbStage = 'out' | 'pause' | 'return';

export interface WeaverPose {
  phase: WeaverPhase;
  /** 0..1 progress inside warning/charge phases. */
  charge: number;
  /** 0..1 progress inside active execution phases (landing / active lines / orb stage). */
  actionProgress: number;
  /** True once at least one dimensional cut line has ignited. */
  linesActive: boolean;
  /** Current stage of boomerang orbs during the 'orbs' phase. */
  orbStage: WeaverOrbStage;
  /** True below 50% HP (reveals third lower arm pair and enraged torso). */
  enraged: boolean;
}

export interface WeaverArmTransform {
  visible: boolean;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
}

export interface WeaverShardTransform {
  x: number;
  y: number;
  rotation: number;
  scale: number;
}

export interface WeaverPoseOutput {
  torsoX: number;
  torsoY: number;
  torsoScaleX: number;
  torsoScaleY: number;
  torsoRotation: number;
  torsoAlpha: number;
  coreY: number;
  coreScale: number;
  coreAlpha: number;
  arms: [
    WeaverArmTransform,
    WeaverArmTransform,
    WeaverArmTransform,
    WeaverArmTransform,
    WeaverArmTransform,
    WeaverArmTransform,
  ];
  shards: [WeaverShardTransform, WeaverShardTransform, WeaverShardTransform];
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
};

/** Pure multi-arm choreography solver for Rift Weaver.
 * Arm indices: 0=Top-Left, 1=Top-Right, 2=Mid-Left, 3=Mid-Right, 4=Low-Left (enraged), 5=Low-Right (enraged).
 * Convention: positive `lift` raises the arm skyward; Phaser rotation = -side * lift.
 */
export function computeWeaverPose(
  pose: WeaverPose,
  timeMs: number,
  drift: number,
  scale: number,
): WeaverPoseOutput {
  const charge = clamp01(pose.charge);
  const act = clamp01(pose.actionProgress);
  const enraged = pose.enraged;
  const bob = Math.sin(timeMs / 430) * 3;

  let torsoX = 0;
  let torsoY = -15 + bob;
  let torsoScaleX = scale;
  let torsoScaleY = scale;
  let torsoRotation = Math.sin(timeMs / 700) * 0.025;
  let torsoAlpha = 1;
  let coreScale = scale * (0.82 + Math.sin(timeMs / 240) * 0.05);
  let coreAlpha = 0.82 + Math.sin(timeMs / 190) * 0.14;

  // Base per-arm state: lift (+ up / - down), x/y offset in logical units, stretch multiplier
  const lifts = [0, 0, 0, 0, 0, 0];
  const offX = [0, 0, 0, 0, 0, 0];
  const offY = [0, 0, 0, 0, 0, 0];
  const stretchX = [1, 1, 1, 1, 1, 1];
  const stretchY = [1, 1, 1, 1, 1, 1];

  // Organic staggered idle baseline (every arm breathes slightly out of phase)
  const idlePhases = [0, 1.15, 2.2, 3.35, 4.1, 5.25];
  const idleBaseLift = [0.42, 0.42, -0.04, -0.04, -0.52, -0.52];
  for (let i = 0; i < 6; i++) {
    const row = Math.floor(i / 2);
    const amp = row === 0 ? 0.1 : row === 1 ? 0.085 : 0.075;
    lifts[i] = idleBaseLift[i] + Math.sin(timeMs / (520 - row * 45) + idlePhases[i]) * amp;
    offY[i] = Math.cos(timeMs / (560 - row * 40) + idlePhases[i]) * 2.2;
  }

  let shardSpread = 25;
  let shardYOffset = 0;
  let shardOrbit = 0;

  if (pose.phase === 'teleport') {
    // Rift fold-in: torso compresses into a tall vertical void slit;
    // Top arms tear/part high overhead, Mid arms X-cross tightly over the core, Lower arms anchor wide down.
    const e = easeInOut(charge);
    const quiver = Math.sin(timeMs * 0.04) * 0.045 * charge;
    torsoY = -15 + bob * (1 - e * 0.6) - e * 11;
    torsoScaleX = scale * (1 - e * 0.46);
    torsoScaleY = scale * (1 + e * 0.18);
    torsoRotation = quiver * 0.6;
    torsoAlpha = 1 - e * 0.22;
    coreScale = scale * (0.85 + e * 0.32);
    coreAlpha = 0.95;

    // Row 0 (Top): reach high overhead & pull inward parting space
    lifts[0] = 0.42 + e * 0.78 + quiver;
    lifts[1] = 0.42 + e * 0.72 - quiver;
    offX[0] = e * 10;
    offX[1] = -e * 10;
    offY[0] = -e * 11;
    offY[1] = -e * 11;
    stretchX[0] = stretchX[1] = 1 - e * 0.24;

    // Row 1 (Mid): asymmetric X-cross tightly over chest core
    lifts[2] = -0.04 - e * 0.34;
    lifts[3] = -0.04 + e * 0.36;
    offX[2] = e * 15;
    offX[3] = -e * 15;
    offY[2] = e * 4;
    offY[3] = -e * 3;
    stretchX[2] = stretchX[3] = 1 - e * 0.38;

    // Row 2 (Lower, enraged): splay wide downward stabilizing the tear
    lifts[4] = -0.52 - e * 0.52 + quiver;
    lifts[5] = -0.52 - e * 0.48 - quiver;
    offX[4] = -e * 6;
    offX[5] = e * 6;
    stretchX[4] = stretchX[5] = 1 + e * 0.1;

    shardSpread = 25 * (1 - e * 0.62);
    shardYOffset = -e * 14;
    shardOrbit = e * 0.55;
  } else if (pose.phase === 'landing') {
    // Void bloom unfurl: dramatic outward flourish on arrival, then smooth settle into idle
    const bloom = Math.sin(Math.min(1, act * 1.4) * Math.PI);
    const unfold = easeOutCubic(Math.min(1, act * 3.2));
    torsoScaleX = scale * (0.42 + unfold * 0.58 + bloom * 0.08);
    torsoScaleY = scale * (1.14 - unfold * 0.14 - bloom * 0.05);
    torsoY = -15 + bob - bloom * 6;
    torsoRotation = (enraged ? 0.09 : 0.05) * bloom;
    coreScale = scale * (1.12 - act * 0.28);
    coreAlpha = 0.96 - act * 0.12;

    // Row 0: triumphant high flourish
    lifts[0] = 0.42 + bloom * 0.68;
    lifts[1] = 0.42 + bloom * 0.52;
    offY[0] = -bloom * 8;
    offY[1] = -bloom * 6;
    stretchX[0] = stretchX[1] = 1 + bloom * 0.14;

    // Row 1: regal sweep (enraged right arm holds extended commanding the residual rift line)
    lifts[2] = -0.04 + bloom * 0.14;
    lifts[3] = -0.04 + (enraged ? 0.28 * (1 - act * 0.5) : bloom * 0.18);
    offX[2] = -bloom * 8;
    offX[3] = bloom * 10 + (enraged ? 6 * (1 - act) : 0);
    stretchX[2] = 1 + bloom * 0.16;
    stretchX[3] = 1 + bloom * 0.2 + (enraged ? 0.12 * (1 - act) : 0);

    // Row 2 (Lower): flare wide low
    lifts[4] = -0.52 - bloom * 0.36;
    lifts[5] = -0.52 - bloom * 0.42;
    offX[4] = -bloom * 7;
    offX[5] = bloom * 7;

    shardSpread = 25 + bloom * 18;
    shardYOffset = bloom * 5;
  } else if (pose.phase === 'lines') {
    if (!pose.linesActive) {
      // Warning — Asymmetric Puppeteer Thread-Draw:
      // Left-Top (0) & Right-Mid (3) draw HIGH & BACK; Right-Top (1) & Left-Mid (2) anchor LOW & OUT!
      const e = easeOutCubic(charge);
      const vib = Math.sin(timeMs * 0.045) * 0.05 * charge;
      torsoY = -15 + bob - e * 7;
      torsoRotation = -0.14 * e + vib * 0.35;
      torsoScaleX = scale * (1 - e * 0.06);
      torsoScaleY = scale * (1 + e * 0.08);
      coreScale = scale * (0.86 + e * 0.24);
      coreAlpha = 0.92;

      // Upper-left + Mid-right pull high taut
      lifts[0] = 0.42 + e * 0.78 + vib;
      offX[0] = -e * 6;
      offY[0] = -e * 10;
      stretchX[0] = 1 + e * 0.14;

      lifts[3] = -0.04 + e * 0.74 - vib;
      offX[3] = e * 8;
      offY[3] = -e * 7;
      stretchX[3] = 1 + e * 0.16;

      // Upper-right + Mid-left anchor low diagonal
      lifts[1] = 0.42 - e * 0.84 - vib;
      offX[1] = e * 6;
      offY[1] = e * 7;
      stretchX[1] = 1 + e * 0.12;

      lifts[2] = -0.04 - e * 0.72 + vib;
      offX[2] = -e * 8;
      offY[2] = e * 8;
      stretchX[2] = 1 + e * 0.14;

      // Row 2 (Lower, enraged): taut horizontal resonance
      lifts[4] = -0.52 + e * 0.34 + vib;
      lifts[5] = -0.52 + e * 0.28 - vib;
      offX[4] = -e * 9;
      offX[5] = e * 9;

      shardSpread = 25 + e * 12;
      shardYOffset = -e * 4;
    } else {
      // Active Slice — Explosive Cross-Shear Snap to opposite diagonal, then humming conductor hold!
      const snap = easeOutCubic(Math.min(1, act * 4.5));
      const hum = Math.sin(timeMs * 0.036) * 0.045 * (1 - act * 0.35);
      const decay = 1 - Math.max(0, (act - 0.72) / 0.28) * 0.65;
      torsoY = -15 + bob - 5 * decay;
      torsoRotation = (-0.14 + snap * 0.3) * decay;
      torsoScaleX = scale * (1 + Math.sin(Math.min(1, act * 4) * Math.PI) * 0.14);
      torsoScaleY = scale * (1 - Math.sin(Math.min(1, act * 4) * Math.PI) * 0.08);
      coreScale = scale * (1.2 - act * 0.22);
      coreAlpha = 1;

      // Left-Top (0) & Right-Mid (3) WHIP VIOLENTLY DOWNWARD
      lifts[0] = (1.2 - snap * 1.92) * decay + (1 - decay) * 0.42 + hum;
      offX[0] = (-6 + snap * 14) * decay;
      offY[0] = (-10 + snap * 20) * decay;
      stretchX[0] = 1 + snap * 0.24 * decay;

      lifts[3] = (0.7 - snap * 1.42) * decay + (1 - decay) * -0.04 - hum;
      offX[3] = (8 + snap * 8) * decay;
      offY[3] = (-7 + snap * 18) * decay;
      stretchX[3] = 1 + snap * 0.24 * decay;

      // Right-Top (1) & Left-Mid (2) RIP SHARPLY SKYWARD
      lifts[1] = (-0.42 + snap * 1.54) * decay + (1 - decay) * 0.42 - hum;
      offX[1] = (6 + snap * 8) * decay;
      offY[1] = (7 - snap * 19) * decay;
      stretchX[1] = 1 + snap * 0.22 * decay;

      lifts[2] = (-0.76 + snap * 1.46) * decay + (1 - decay) * -0.04 + hum;
      offX[2] = (-8 - snap * 8) * decay;
      offY[2] = (8 - snap * 16) * decay;
      stretchX[2] = 1 + snap * 0.22 * decay;

      // Row 2 (Lower, enraged): flare sharply down & wide anchoring the shear
      lifts[4] = (-0.18 - snap * 0.72) * decay + (1 - decay) * -0.52 + hum;
      lifts[5] = (-0.24 - snap * 0.68) * decay + (1 - decay) * -0.52 - hum;
      offX[4] = (-9 - snap * 6) * decay;
      offX[5] = (9 + snap * 6) * decay;
      stretchX[4] = stretchX[5] = 1 + snap * 0.14 * decay;

      shardSpread = 25 + 22 * decay;
      shardYOffset = 4 * decay;
    }
  } else if (pose.phase === 'orb-warning') {
    // Orb Conjure: Top arms arch into high crown, Mid arms cup INWARD cradling the swelling core, Lower arms coil back
    const e = easeInOut(charge);
    const pulse = Math.sin(timeMs * 0.024) * 0.04 * e;
    torsoY = -15 + bob - e * 6;
    torsoScaleX = scale * (1 - e * 0.05);
    torsoScaleY = scale * (1 + e * 0.06);
    coreScale = scale * (0.85 + e * 0.4 + Math.sin(timeMs * 0.03) * 0.06 * e);
    coreAlpha = 0.92 + e * 0.08;

    // Row 0: high ceremonial halo crown
    lifts[0] = 0.42 + e * 0.56 + pulse;
    lifts[1] = 0.42 + e * 0.52 - pulse;
    offX[0] = -e * 3;
    offX[1] = e * 3;
    offY[0] = -e * 8;
    offY[1] = -e * 8;

    // Row 1: cup inward around the chest core channeling the 3 orbs
    lifts[2] = -0.04 - e * 0.18 + pulse;
    lifts[3] = -0.04 - e * 0.18 - pulse;
    offX[2] = e * 12;
    offX[3] = -e * 12;
    offY[2] = e * 3;
    offY[3] = e * 3;
    stretchX[2] = stretchX[3] = 1 - e * 0.28;

    // Row 2 (Lower, enraged): sweep low & back like coiled springs
    lifts[4] = -0.52 - e * 0.42;
    lifts[5] = -0.52 - e * 0.42;
    offX[4] = e * 5;
    offX[5] = -e * 5;

    shardSpread = 25 - e * 8;
    shardYOffset = -e * 10;
    shardOrbit = -e * 0.25;
  } else if (pose.phase === 'orbs') {
    if (pose.orbStage === 'out') {
      // Staggered Conductor Release: Mid arms thrust wide forward, Top arms sweep outward in staggered wave
      const thrust = easeOutCubic(Math.min(1, act * 2.6));
      const leftWave = easeOutCubic(Math.min(1, act * 2.2));
      const rightWave = easeOutCubic(Math.min(1, Math.max(0, act - 0.14) * 2.2));
      torsoY = -15 + bob - 4 + Math.sin(act * Math.PI) * 3;
      torsoRotation = Math.sin(act * Math.PI * 2) * 0.05;
      torsoScaleX = scale * (1 + Math.sin(Math.min(1, act * 2.5) * Math.PI) * 0.1);
      coreScale = scale * (1.16 - act * 0.24);
      coreAlpha = 0.96;

      // Row 0: staggered left-then-right sweeping gesture
      lifts[0] = 0.98 - leftWave * 0.72;
      lifts[1] = 0.94 - rightWave * 0.68;
      offX[0] = -leftWave * 10;
      offX[1] = rightWave * 10;
      stretchX[0] = 1 + leftWave * 0.18;
      stretchX[1] = 1 + rightWave * 0.18;

      // Row 1: strong outward push launching the orbs
      lifts[2] = -0.22 + thrust * 0.34;
      lifts[3] = -0.22 + thrust * 0.38;
      offX[2] = 12 - thrust * 24;
      offX[3] = -12 + thrust * 24;
      stretchX[2] = stretchX[3] = 0.72 + thrust * 0.5;

      // Row 2: low forward follow-through
      lifts[4] = -0.94 + thrust * 0.58;
      lifts[5] = -0.94 + thrust * 0.52;
      offX[4] = -thrust * 8;
      offX[5] = thrust * 8;

      shardSpread = 17 + thrust * 22;
      shardYOffset = -10 + thrust * 10;
    } else if (pose.orbStage === 'pause') {
      // Apex Suspension Hold: Top arms snap HIGH catching orbs at apex; Mid arms stretched trembling
      const hold = easeOutCubic(Math.min(1, act * 3));
      const trem = Math.sin(timeMs * 0.05) * 0.055;
      torsoY = -15 + bob - 6 * hold;
      coreScale = scale * (0.95 + Math.sin(timeMs * 0.035) * 0.16);
      coreAlpha = 1;

      lifts[0] = 0.26 + hold * 0.82 + trem;
      lifts[1] = 0.26 + hold * 0.76 - trem;
      offX[0] = -10;
      offX[1] = 10;
      offY[0] = -hold * 9;
      offY[1] = -hold * 8;
      stretchX[0] = stretchX[1] = 1.15;

      lifts[2] = 0.12 + hold * 0.12 - trem;
      lifts[3] = 0.16 + hold * 0.08 + trem;
      offX[2] = -12;
      offX[3] = 12;
      stretchX[2] = stretchX[3] = 1.18;

      lifts[4] = -0.36 - hold * 0.34 + trem;
      lifts[5] = -0.42 - hold * 0.3 - trem;
      offX[4] = -8;
      offX[5] = 8;

      shardSpread = 39;
    } else {
      // Magnetic Pull-Back: Mid & Top arms visibly REEL INWARD in alternating pull cadence; Lower arms brace wide!
      const pull = easeInOut(act);
      const reelL = Math.sin(act * Math.PI * 3) * 0.14;
      const reelR = Math.sin(act * Math.PI * 3 + Math.PI) * 0.14;
      torsoY = -15 + bob - 3 + pull * 5;
      torsoRotation = -0.06 * Math.sin(act * Math.PI);
      torsoScaleX = scale * (1 - pull * 0.06);
      coreScale = scale * (0.92 + pull * 0.24);
      coreAlpha = 0.94;

      // Row 0: alternating reeling pull downward & inward
      lifts[0] = 1.06 - pull * 0.74 + reelL;
      lifts[1] = 1.02 - pull * 0.7 + reelR;
      offX[0] = -10 + pull * 16;
      offX[1] = 10 - pull * 16;
      stretchX[0] = 1.15 - pull * 0.34 + reelL * 0.25;
      stretchX[1] = 1.15 - pull * 0.34 + reelR * 0.25;

      // Row 1: strong magnetic tug inward toward chest
      lifts[2] = 0.24 - pull * 0.44 - reelL * 0.6;
      lifts[3] = 0.24 - pull * 0.44 - reelR * 0.6;
      offX[2] = -12 + pull * 24;
      offX[3] = 12 - pull * 24;
      stretchX[2] = 1.18 - pull * 0.46;
      stretchX[3] = 1.18 - pull * 0.46;

      // Row 2 (Lower, enraged): brace wide low against the magnetic pull
      lifts[4] = -0.7 - pull * 0.14;
      lifts[5] = -0.72 - pull * 0.14;
      offX[4] = -8 - pull * 4;
      offX[5] = 8 + pull * 4;
      stretchX[4] = stretchX[5] = 1.08;

      shardSpread = 39 - pull * 18;
      shardYOffset = pull * 6;
    }
  } else if (pose.phase === 'collapse') {
    // Rift Collapse — Void Conductor:
    // Top arms alternate sharp downward snaps opening staggered rift wells,
    // Mid arms cradle & squeeze an inward gravity sphere, Lower arms flare upward like void horns!
    const snapWave = Math.sin(act * Math.PI * 4);
    const leftSnap = Math.max(0, snapWave);
    const rightSnap = Math.max(0, -snapWave);
    const squeeze = easeInOut(charge);
    const tremor = Math.sin(timeMs * 0.042) * 0.045;
    torsoY = -15 + bob - 8 - squeeze * 4;
    torsoRotation = (rightSnap - leftSnap) * 0.11;
    torsoScaleX = scale * (1 - squeeze * 0.12);
    torsoScaleY = scale * (1 + squeeze * 0.1);
    coreScale = scale * (0.94 + squeeze * 0.34 + Math.abs(snapWave) * 0.1);
    coreAlpha = 0.98;

    // Row 0 (Top): alternating left/right conductor snaps downward
    lifts[0] = 0.95 - leftSnap * 1.35 + tremor;
    lifts[1] = 0.95 - rightSnap * 1.35 - tremor;
    offX[0] = -6 + leftSnap * 10;
    offX[1] = 6 - rightSnap * 10;
    offY[0] = -8 + leftSnap * 14;
    offY[1] = -8 + rightSnap * 14;
    stretchX[0] = 1.06 + leftSnap * 0.18;
    stretchX[1] = 1.06 + rightSnap * 0.18;

    // Row 1 (Mid): wide framing cradle squeezing inward as the wells implode
    lifts[2] = 0.14 - squeeze * 0.34 - tremor;
    lifts[3] = 0.14 - squeeze * 0.34 + tremor;
    offX[2] = -10 + squeeze * 22;
    offX[3] = 10 - squeeze * 22;
    stretchX[2] = stretchX[3] = 1.12 - squeeze * 0.42;

    // Row 2 (Lower, enraged): lift upward outward like void horns resonating
    lifts[4] = -0.18 + squeeze * 0.56 + tremor;
    lifts[5] = -0.18 + squeeze * 0.52 - tremor;
    offX[4] = -9 - squeeze * 5;
    offX[5] = 9 + squeeze * 5;
    stretchX[4] = stretchX[5] = 1.08 + squeeze * 0.12;

    shardSpread = 34 - squeeze * 18;
    shardYOffset = -6 + Math.abs(snapWave) * 8;
    shardOrbit = 0.45 * squeeze;
  }

  const arms = Array.from({ length: 6 }, (_, i): WeaverArmTransform => {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    return {
      visible: row < 2 || enraged,
      x: (side * 20 + offX[i]) * scale,
      y: (-42 + row * 18 + offY[i]) * scale + (torsoY + 15),
      rotation: -side * lifts[i],
      scaleX: scale * stretchX[i],
      scaleY: scale * stretchY[i],
    };
  }) as WeaverPoseOutput['arms'];

  const shards = Array.from({ length: 3 }, (_, i): WeaverShardTransform => ({
    x: (i - 1) * shardSpread * scale + drift,
    y: (37 + (i % 2) * 11 + shardYOffset) * scale + Math.sin(timeMs / 480 - i * 0.7) * 5,
    rotation: (i - 1) * (0.3 + shardOrbit) + Math.sin(timeMs / 610 - i) * 0.08,
    scale: scale * 0.8,
  })) as WeaverPoseOutput['shards'];

  return {
    torsoX,
    torsoY,
    torsoScaleX,
    torsoScaleY,
    torsoRotation,
    torsoAlpha,
    coreY: torsoY + 9,
    coreScale,
    coreAlpha,
    arms,
    shards,
  };
}
