type Ctx = CanvasRenderingContext2D;

/** Deterministic pseudo-random in [0, 1) from integer/float seed (no Math.random so textures stay reproducible). */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Seamless 2π-periodic multi-octave organic wave in roughly [-1, 1]. */
export function periodicNoise(angle: number, seed: number): number {
  const p1 = seed * 1.37;
  const p2 = seed * 2.91 + 1.1;
  const p3 = seed * 4.53 + 2.4;
  const p4 = seed * 7.19 + 0.7;
  return (
    Math.sin(angle * 3 + p1) * 0.42 +
    Math.sin(angle * 5 + p2) * 0.28 +
    Math.sin(angle * 8 + p3) * 0.18 +
    Math.sin(angle * 13 + p4) * 0.12
  );
}

/** Trace a smooth closed organic loop around (cx, cy) using quadratic midpoints. */
export function traceOrganicLoop(
  c: Ctx,
  cx: number,
  cy: number,
  radius: number,
  wobble: number,
  seed: number,
  steps = 64,
  reverse = false,
): void {
  const pts: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    const idx = reverse ? (steps - i) % steps : i;
    const a = (idx / steps) * Math.PI * 2;
    const r = radius + periodicNoise(a, seed) * wobble;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  const last = pts[steps - 1];
  const first = pts[0];
  c.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < steps; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % steps];
    c.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) * 0.5, (cur[1] + next[1]) * 0.5);
  }
  c.closePath();
}

/** Paint layered irregular volumetric radial aura (3 slightly offset organic passes -> zero perfect circle). */
export function fillOrganicAura(
  c: Ctx,
  cx: number,
  cy: number,
  radius: number,
  wobble: number,
  seed: number,
  stops: readonly [number, string][],
  layers = 3,
): void {
  for (let l = 0; l < layers; l++) {
    const scale = 1 - l * 0.06;
    const r = radius * scale;
    const w = wobble * (1.15 - l * 0.15);
    const g = c.createRadialGradient(cx, cy, Math.max(2, r * 0.05), cx, cy, r + w);
    for (const [pos, col] of stops) g.addColorStop(pos, col);
    c.save();
    c.globalAlpha = l === 0 ? 0.52 : l === 1 ? 0.42 : 0.36;
    c.fillStyle = g;
    c.beginPath();
    traceOrganicLoop(c, cx, cy, r, w, seed + l * 3.7);
    c.fill();
    c.restore();
  }
}

/** Paint layered irregular organic annulus (wavy outer & wavy inner edges -> zero sterile rings). */
export function fillOrganicAnnulus(
  c: Ctx,
  cx: number,
  cy: number,
  rIn: number,
  rOut: number,
  wobbleIn: number,
  wobbleOut: number,
  seed: number,
  stops: readonly [number, string][],
  layers = 3,
): void {
  for (let l = 0; l < layers; l++) {
    const pad = l * 3.5;
    const g = c.createRadialGradient(cx, cy, Math.max(4, rIn - wobbleIn - 6), cx, cy, rOut + wobbleOut);
    for (const [pos, col] of stops) g.addColorStop(pos, col);
    c.save();
    c.globalAlpha = l === 0 ? 0.54 : l === 1 ? 0.44 : 0.38;
    c.fillStyle = g;
    c.beginPath();
    traceOrganicLoop(c, cx, cy, rOut - pad, wobbleOut * (1.1 - l * 0.12), seed + l * 4.3, 64, false);
    traceOrganicLoop(c, cx, cy, rIn + pad * 0.7, wobbleIn * (1.1 - l * 0.12), seed + 17 + l * 5.1, 48, true);
    c.fill('evenodd');
    c.restore();
  }
}

/** Paint layered organic undulating horizontal energy ribbon with feathered left/right ends. */
export function fillOrganicRibbon(
  c: Ctx,
  w: number,
  h: number,
  halfH: number,
  wobble: number,
  seed: number,
  stops: readonly [number, string][],
  layers = 3,
  endFadeLeft = 0.12,
  endFadeRight = 0.88,
): void {
  const cy = h * 0.5;
  const steps = 36;
  for (let l = 0; l < layers; l++) {
    const lh = halfH * (1 - l * 0.14);
    const lw = wobble * (1.15 - l * 0.18);
    const g = c.createLinearGradient(0, cy - lh - lw, 0, cy + lh + lw);
    for (const [pos, col] of stops) g.addColorStop(pos, col);
    c.save();
    c.globalAlpha = l === 0 ? 0.52 : l === 1 ? 0.46 : 0.42;
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = t * w;
      const n =
        Math.sin(t * Math.PI * 5 + seed + l * 2.1) * 0.45 +
        Math.sin(t * Math.PI * 9 + seed * 1.7 + l) * 0.32 +
        Math.sin(t * Math.PI * 15 + seed * 2.9) * 0.23;
      const y = cy - lh + n * lw;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = t * w;
      const n =
        Math.sin(t * Math.PI * 5 + seed + 3.4 + l * 1.9) * 0.45 +
        Math.sin(t * Math.PI * 11 + seed * 1.3 + l) * 0.32 +
        Math.sin(t * Math.PI * 17 + seed * 2.3) * 0.23;
      const y = cy + lh + n * lw;
      c.lineTo(x, y);
    }
    c.closePath();
    c.fill();
    c.restore();
  }

  // Soft wispy puffs peeling off the ribbon flanks
  for (let i = 0; i < 14; i++) {
    const t = 0.1 + hash(seed * 19 + i * 7.3) * 0.8;
    const side = i % 2 === 0 ? 1 : -1;
    const px = t * w;
    const py = cy + side * (halfH * (0.35 + hash(seed * 11 + i * 5.1) * 0.55));
    const pr = 6 + hash(seed * 23 + i * 3.7) * 9;
    const midCol = stops[Math.floor(stops.length / 2)][1];
    const pg = c.createRadialGradient(px, py, 1, px, py, pr);
    pg.addColorStop(0, midCol);
    pg.addColorStop(1, 'rgba(255,255,255,0)');
    c.save();
    c.globalAlpha = 0.28;
    c.fillStyle = pg;
    c.beginPath();
    c.arc(px, py, pr, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Feather horizontal ends organically
  c.save();
  c.globalCompositeOperation = 'destination-in';
  const mask = c.createLinearGradient(0, 0, w, 0);
  mask.addColorStop(0, 'rgba(255,255,255,0)');
  mask.addColorStop(endFadeLeft, 'rgba(255,255,255,1)');
  mask.addColorStop(endFadeRight, 'rgba(255,255,255,1)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = mask;
  c.fillRect(0, 0, w, h);
  c.restore();
}

/** Paint layered organic irregular flame/wave sector (uneven rim & wavy flanks). */
export function fillOrganicSector(
  c: Ctx,
  cx: number,
  cy: number,
  radius: number,
  startA: number,
  endA: number,
  wobbleR: number,
  seed: number,
  stops: readonly [number, string][],
  layers = 3,
): void {
  const steps = 32;
  for (let l = 0; l < layers; l++) {
    const inset = 0.03 + l * 0.055;
    const a0 = startA + inset;
    const a1 = endA - inset;
    const baseR = radius * (1 - l * 0.055);
    const wR = wobbleR * (1.15 - l * 0.15);
    const g = c.createRadialGradient(cx, cy, 12, cx, cy, baseR + wR);
    for (const [pos, col] of stops) g.addColorStop(pos, col);

    c.save();
    c.globalAlpha = l === 0 ? 0.52 : l === 1 ? 0.46 : 0.42;
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(cx, cy);
    // Wavy upper flank from center to outer rim
    for (let i = 1; i <= 8; i++) {
      const f = i / 8;
      const r = baseR * f;
      const da = Math.sin(f * Math.PI * 3 + seed + l) * 0.035 * f;
      c.lineTo(cx + Math.cos(a0 + da) * r, cy + Math.sin(a0 + da) * r);
    }
    // Irregular outer flame/shock rim
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const a = a0 + (a1 - a0) * f;
      const taper = Math.sin(f * Math.PI);
      const r = baseR + periodicNoise(a * 2.2, seed + l * 3.1) * wR * (0.45 + 0.55 * taper);
      c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    // Wavy lower flank returning to center
    for (let i = 7; i >= 1; i--) {
      const f = i / 8;
      const r = baseR * f;
      const da = Math.sin(f * Math.PI * 3 + seed + 2.4 + l) * 0.035 * f;
      c.lineTo(cx + Math.cos(a1 + da) * r, cy + Math.sin(a1 + da) * r);
    }
    c.closePath();
    c.fill();
    c.restore();
  }
}

/** Scatter irregular soft glowing mist/ember puffs around a ring or sector edge. */
export function paintOrganicPuffs(
  c: Ctx,
  cx: number,
  cy: number,
  count: number,
  rMin: number,
  rMax: number,
  puffMin: number,
  puffMax: number,
  innerColor: string,
  outerColor: string,
  seed: number,
  startA = 0,
  endA = Math.PI * 2,
): void {
  const span = endA - startA;
  for (let i = 0; i < count; i++) {
    const a = startA + ((i + (hash(seed + i * 7.1) - 0.5) * 0.85) / count) * span;
    const r = rMin + hash(seed * 3.1 + i * 11.3) * (rMax - rMin);
    const pr = puffMin + hash(seed * 5.7 + i * 13.7) * (puffMax - puffMin);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    const g = c.createRadialGradient(px, py, 0.5, px, py, pr);
    g.addColorStop(0, innerColor);
    g.addColorStop(1, outerColor);
    c.fillStyle = g;
    c.beginPath();
    c.arc(px, py, pr, 0, Math.PI * 2);
    c.fill();
  }
}
