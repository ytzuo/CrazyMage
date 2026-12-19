import type Phaser from 'phaser';
import { GUARDIAN } from '../enemies/GuardianRules';
import { fillOrganicAnnulus, fillOrganicAura, fillOrganicRibbon, fillOrganicSector, hash, paintOrganicPuffs, periodicNoise } from './OrganicVfx';

type Context = CanvasRenderingContext2D;

function make(scene: Phaser.Scene, key: string, w: number, h: number, paint: (c: Context) => void): void {
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  paint(t.context);
  t.refresh();
}

function poly(c: Context, pts: number[], fill: string, stroke = '#201f2d', lw = 2): void {
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fill();
  if (lw > 0) c.stroke();
}

/** Non-atlas Guardian attack VFX textures (sweep/lane warnings & impacts). */
export function prepareGuardianVfxTextures(scene: Phaser.Scene): void {
  make(scene, 'guardian-sweep-warning', 256, 256, (c) => {
    const start = -GUARDIAN.sweepHalfAngle, end = GUARDIAN.sweepHalfAngle;
    const g = c.createRadialGradient(128, 128, 10, 128, 128, 127);
    g.addColorStop(0, 'rgba(255, 128, 72, 0.04)');
    g.addColorStop(0.68, 'rgba(255, 146, 82, 0.18)');
    g.addColorStop(0.9, 'rgba(255, 184, 112, 0.3)');
    g.addColorStop(0.97, 'rgba(255, 170, 96, 0.14)');
    g.addColorStop(1, 'rgba(255, 158, 88, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(128, 128);
    c.arc(128, 128, 127, start, end);
    c.closePath();
    c.fill();

    c.strokeStyle = 'rgba(255, 214, 158, 0.18)';
    c.lineWidth = 8;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(128, 128, 108, start + 0.06, end - 0.06);
    c.stroke();
  });

  make(scene, 'guardian-sweep-impact', 256, 256, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const start = -GUARDIAN.sweepHalfAngle, end = GUARDIAN.sweepHalfAngle;
    const seed = 63.1;

    fillOrganicSector(
      c,
      128,
      128,
      112,
      start,
      end,
      14,
      seed,
      [
        [0, 'rgba(255, 118, 48, 0)'],
        [0.28, 'rgba(255, 134, 58, 0.56)'],
        [0.72, 'rgba(255, 206, 118, 0.92)'],
        [0.9, 'rgba(255, 246, 206, 0.65)'],
        [1, 'rgba(255, 168, 86, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(c, 128, 128, 14, 66, 114, 9, 19, 'rgba(255, 206, 118, 0.45)', 'rgba(255, 120, 48, 0)', seed + 4, start + 0.08, end - 0.08);

    for (const [r, lw, col, pSeed] of [
      [100, 18, 'rgba(255, 138, 56, 0.34)', 2.1],
      [102, 8, 'rgba(255, 224, 146, 0.72)', 5.4],
      [80, 10, 'rgba(255, 178, 92, 0.38)', 8.7],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.beginPath();
      for (let i = 0; i <= 20; i++) {
        const f = i / 20;
        const a = start + 0.14 + (end - start - 0.28) * f;
        const rr = r + periodicNoise(a * 3.2, seed + pSeed) * 8 * Math.sin(f * Math.PI);
        const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }

    for (let i = 0; i < 7; i++) {
      const a = start + 0.18 + ((end - start - 0.36) * (i + (hash(seed + i * 5.1) - 0.5) * 0.5)) / 6;
      const ca = Math.cos(a), sa = Math.sin(a);
      const kink = (hash(seed + i * 8.3) - 0.5) * 0.16;
      const rMax = 88 + hash(seed + i * 3.7) * 32;
      const lg = c.createLinearGradient(128 + ca * 22, 128 + sa * 22, 128 + ca * rMax, 128 + sa * rMax);
      lg.addColorStop(0, 'rgba(255, 180, 96, 0)');
      lg.addColorStop(0.45, 'rgba(255, 232, 174, 0.85)');
      lg.addColorStop(1, 'rgba(255, 142, 62, 0)');
      c.strokeStyle = lg;
      c.lineWidth = 2.4 + hash(seed + i * 6.7) * 2.6;
      c.beginPath();
      c.moveTo(128 + ca * 22, 128 + sa * 22);
      c.lineTo(128 + Math.cos(a + kink) * (rMax * 0.6), 128 + Math.sin(a + kink) * (rMax * 0.6));
      c.lineTo(128 + ca * rMax, 128 + sa * rMax);
      c.stroke();
    }
  });

  make(scene, 'guardian-lane-warning', 256, 64, (c) => {
    const grad = c.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(255, 132, 74, 0)');
    grad.addColorStop(0.16, 'rgba(255, 148, 84, 0.22)');
    grad.addColorStop(0.5, 'rgba(255, 198, 124, 0.3)');
    grad.addColorStop(0.84, 'rgba(255, 148, 84, 0.22)');
    grad.addColorStop(1, 'rgba(255, 132, 74, 0)');
    c.fillStyle = grad;
    c.beginPath();
    c.roundRect(4, 2, 248, 60, 28);
    c.fill();

    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 228, 178, 0.28)';
    c.lineWidth = 2.4;
    for (const cx of [54, 104, 154, 204]) {
      c.beginPath();
      c.moveTo(cx - 8, 21);
      c.lineTo(cx + 4, 32);
      c.lineTo(cx - 8, 43);
      c.stroke();
    }

    c.save();
    c.globalCompositeOperation = 'destination-in';
    const mask = c.createLinearGradient(0, 0, 256, 0);
    mask.addColorStop(0, 'rgba(255,255,255,0)');
    mask.addColorStop(0.08, 'rgba(255,255,255,1)');
    mask.addColorStop(0.92, 'rgba(255,255,255,1)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = mask;
    c.fillRect(0, 0, 256, 64);
    c.restore();
  });

  make(scene, 'guardian-lane-impact', 256, 64, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const seed = 71.2;

    fillOrganicRibbon(
      c,
      256,
      64,
      23,
      8,
      seed,
      [
        [0, 'rgba(255, 92, 42, 0)'],
        [0.24, 'rgba(255, 118, 52, 0.52)'],
        [0.44, 'rgba(255, 212, 132, 0.88)'],
        [0.5, 'rgba(255, 250, 220, 0.98)'],
        [0.56, 'rgba(255, 212, 132, 0.88)'],
        [0.76, 'rgba(255, 118, 52, 0.52)'],
        [1, 'rgba(255, 92, 42, 0)'],
      ],
      3,
      0.13,
      0.87,
    );

    c.strokeStyle = 'rgba(255, 250, 224, 0.88)';
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(22, 32);
    for (let x = 36; x <= 224; x += 20) {
      c.lineTo(x, 32 + (hash(seed + x * 0.37) - 0.5) * 10);
    }
    c.lineTo(236, 32);
    c.stroke();

    for (let i = 0; i < 8; i++) {
      const x = 36 + i * 24 + (hash(seed + i * 5.7) - 0.5) * 14;
      const dir = hash(seed + i * 9.3) > 0.5 ? 1 : -1;
      const reach = 14 + hash(seed + i * 3.1) * 12;
      c.strokeStyle = 'rgba(255, 138, 58, 0.55)';
      c.lineWidth = 4.2;
      c.beginPath();
      c.moveTo(x, 32);
      c.lineTo(x + (hash(seed + i * 2.3) - 0.3) * 14, 32 + dir * reach * 0.55);
      c.lineTo(x + (hash(seed + i * 7.9) - 0.2) * 20, 32 + dir * reach);
      c.stroke();
      c.strokeStyle = 'rgba(255, 240, 194, 0.78)';
      c.lineWidth = 1.5;
      c.stroke();
    }
  });
}

/** Non-atlas Rift Weaver attack VFX textures (sigil, line warnings/cuts, star-core orb). */
export function prepareWeaverVfxTextures(scene: Phaser.Scene): void {
  make(scene, 'weaver-sigil', 96, 96, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    fillOrganicAura(
      c,
      48,
      48,
      36,
      9,
      81.2,
      [
        [0, 'rgba(255, 244, 255, 0.94)'],
        [0.3, 'rgba(222, 152, 255, 0.65)'],
        [0.68, 'rgba(154, 86, 255, 0.24)'],
        [1, 'rgba(140, 72, 255, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(c, 48, 48, 10, 18, 36, 5, 11, 'rgba(232,172,255,0.45)', 'rgba(140,72,255,0)', 83.4);

    c.save();
    c.translate(48, 48);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2 + (hash(85.1 + i * 3.7) - 0.5) * 0.12);
      const len = 34 + hash(87.3 + i * 5.1) * 12;
      const wg = c.createLinearGradient(0, -4, 0, -len);
      wg.addColorStop(0, 'rgba(255, 246, 255, 0.92)');
      wg.addColorStop(0.55, 'rgba(218, 154, 255, 0.48)');
      wg.addColorStop(1, 'rgba(180, 108, 255, 0)');
      c.fillStyle = wg;
      c.beginPath();
      c.moveTo(0, -len);
      c.lineTo(5 + hash(89.1 + i) * 2.5, -len * 0.42);
      c.lineTo(0, -5);
      c.lineTo(-(5 + hash(91.3 + i) * 2.5), -len * 0.42);
      c.closePath();
      c.fill();
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(0, 0, 5.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  });

  make(scene, 'weaver-line-warning', 256, 64, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, 'rgba(186, 133, 255, 0)');
    bg.addColorStop(0.2, 'rgba(186, 133, 255, 0.18)');
    bg.addColorStop(0.5, 'rgba(232, 188, 255, 0.34)');
    bg.addColorStop(0.8, 'rgba(186, 133, 255, 0.18)');
    bg.addColorStop(1, 'rgba(186, 133, 255, 0)');
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 64);

    c.strokeStyle = 'rgba(244, 218, 255, 0.32)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(10, 32);
    c.lineTo(246, 32);
    c.stroke();

    c.save();
    c.globalCompositeOperation = 'destination-in';
    const mask = c.createLinearGradient(0, 0, 256, 0);
    mask.addColorStop(0, 'rgba(255,255,255,0)');
    mask.addColorStop(0.06, 'rgba(255,255,255,1)');
    mask.addColorStop(0.94, 'rgba(255,255,255,1)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = mask;
    c.fillRect(0, 0, 256, 64);
    c.restore();
  });

  make(scene, 'weaver-line-active', 256, 64, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const seed = 95.6;
    fillOrganicRibbon(
      c,
      256,
      64,
      22,
      9,
      seed,
      [
        [0, 'rgba(166, 92, 255, 0)'],
        [0.24, 'rgba(186, 102, 255, 0.52)'],
        [0.42, 'rgba(240, 178, 255, 0.88)'],
        [0.5, 'rgba(255, 250, 255, 1)'],
        [0.58, 'rgba(240, 178, 255, 0.88)'],
        [0.76, 'rgba(186, 102, 255, 0.52)'],
        [1, 'rgba(166, 92, 255, 0)'],
      ],
      3,
      0.08,
      0.92,
    );

    c.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    c.lineWidth = 4.2;
    c.beginPath();
    for (let x = 14; x <= 242; x += 14) {
      const y = 32 + (hash(seed + x * 0.21) - 0.5) * 6;
      if (x === 14) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();

    c.strokeStyle = 'rgba(255, 178, 252, 0.78)';
    c.lineWidth = 2.2;
    c.beginPath();
    for (let x = 16; x <= 240; x += 16) {
      const y = 32 + (hash(seed + 4.3 + x * 0.37) - 0.5) * 32;
      if (x === 16) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();
  });

  make(scene, 'weaver-orb', 96, 96, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    fillOrganicAura(
      c,
      48,
      48,
      36,
      9,
      103.5,
      [
        [0, '#ffffff'],
        [0.28, 'rgba(244, 198, 255, 0.92)'],
        [0.6, 'rgba(176, 102, 255, 0.62)'],
        [1, 'rgba(136, 62, 240, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(c, 48, 48, 8, 20, 36, 5, 11, 'rgba(236,184,255,0.48)', 'rgba(136,62,240,0)', 106.1);

    for (let side = 0; side < 2; side++) {
      c.save();
      c.translate(48, 48);
      c.rotate(side * Math.PI + side * 0.25);
      c.strokeStyle = 'rgba(202, 134, 255, 0.36)';
      c.lineWidth = 9;
      c.beginPath();
      c.arc(0, 0, 29 + side * 3, -0.25, 1.35 + side * 0.2);
      c.stroke();
      c.strokeStyle = 'rgba(255, 232, 255, 0.78)';
      c.lineWidth = 2.8;
      c.beginPath();
      c.arc(0, 0, 29 + side * 3, -0.28, 1.42 + side * 0.15);
      c.stroke();
      c.restore();
    }

    poly(c, [48, 18, 62, 42, 76, 48, 62, 54, 48, 78, 34, 54, 20, 48, 34, 42], 'rgba(218, 168, 255, 0.85)', '#fff2ff', 0);
    poly(c, [48, 25, 58, 48, 48, 71, 38, 48], '#ffffff', '#ffffff', 0);
  });
}

/** Non-atlas Astrolabe attack VFX textures (annulus, beam warning/active, turn cue). */
export function prepareAstrolabeVfxTextures(scene: Phaser.Scene): void {
  make(scene, 'astro-annulus-warning', 256, 256, (c) => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 42, cx, cy, 128);
    g.addColorStop(0, 'rgba(126, 247, 207, 0)');
    g.addColorStop(0.11, 'rgba(126, 247, 207, 0.16)');
    g.addColorStop(0.24, 'rgba(255, 122, 92, 0.24)');
    g.addColorStop(0.68, 'rgba(255, 138, 102, 0.26)');
    g.addColorStop(0.9, 'rgba(255, 168, 122, 0.28)');
    g.addColorStop(0.96, 'rgba(255, 152, 112, 0.12)');
    g.addColorStop(1, 'rgba(255, 148, 112, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 128, 0, Math.PI * 2);
    c.fill();
  });

  make(scene, 'astro-annulus-impact', 256, 256, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const cx = 128, cy = 128, rIn = 52;
    const seed = 115.7;

    fillOrganicAnnulus(
      c,
      cx,
      cy,
      rIn,
      112,
      7,
      13,
      seed,
      [
        [0, 'rgba(255, 168, 102, 0)'],
        [0.2, 'rgba(255, 224, 152, 0.78)'],
        [0.48, 'rgba(255, 248, 212, 0.96)'],
        [0.78, 'rgba(255, 118, 76, 0.72)'],
        [1, 'rgba(255, 92, 68, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(c, cx, cy, 22, rIn + 6, 114, 9, 20, 'rgba(255, 224, 152, 0.46)', 'rgba(255, 102, 74, 0)', seed + 6);

    for (let i = 0; i < 13; i++) {
      const a = (i * Math.PI * 2) / 13 + (hash(seed + i * 4.7) - 0.5) * 0.26;
      const ca = Math.cos(a), sa = Math.sin(a);
      const r0 = rIn + 2 + hash(seed + i * 2.3) * 12;
      const r1 = 92 + hash(seed + i * 7.9) * 30;
      const rg = c.createLinearGradient(cx + ca * r0, cy + sa * r0, cx + ca * r1, cy + sa * r1);
      rg.addColorStop(0, 'rgba(255, 240, 200, 0)');
      rg.addColorStop(0.5, 'rgba(255, 248, 220, 0.78)');
      rg.addColorStop(1, 'rgba(255, 180, 134, 0)');
      c.strokeStyle = rg;
      c.lineWidth = 2.4 + hash(seed + i * 5.9) * 2;
      c.beginPath();
      c.moveTo(cx + ca * r0, cy + sa * r0);
      c.lineTo(cx + ca * r1, cy + sa * r1);
      c.stroke();

      const rm = r0 + (r1 - r0) * (0.35 + hash(seed + i * 8.3) * 0.4);
      const px = cx + ca * rm, py = cy + sa * rm;
      const mr = 6 + hash(seed + i * 3.1) * 5;
      const mg = c.createRadialGradient(px, py, 0.5, px, py, mr);
      mg.addColorStop(0, 'rgba(255, 255, 240, 0.92)');
      mg.addColorStop(1, 'rgba(255, 196, 146, 0)');
      c.fillStyle = mg;
      c.beginPath();
      c.arc(px, py, mr, 0, Math.PI * 2);
      c.fill();
    }
  });

  make(scene, 'astro-beam-warning', 256, 64, (c) => {
    const bg = c.createLinearGradient(0, 0, 0, 64);
    bg.addColorStop(0, 'rgba(255, 114, 92, 0)');
    bg.addColorStop(0.2, 'rgba(255, 128, 96, 0.18)');
    bg.addColorStop(0.5, 'rgba(255, 204, 148, 0.32)');
    bg.addColorStop(0.8, 'rgba(255, 128, 96, 0.18)');
    bg.addColorStop(1, 'rgba(255, 114, 92, 0)');
    c.fillStyle = bg;
    c.fillRect(0, 0, 256, 64);

    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 232, 192, 0.28)';
    c.lineWidth = 2;
    for (const cx of [48, 108, 168, 220]) {
      c.beginPath();
      c.moveTo(cx - 7, 23);
      c.lineTo(cx + 4, 32);
      c.lineTo(cx - 7, 41);
      c.stroke();
    }

    c.save();
    c.globalCompositeOperation = 'destination-in';
    const mask = c.createLinearGradient(0, 0, 256, 0);
    mask.addColorStop(0, 'rgba(255,255,255,0)');
    mask.addColorStop(0.05, 'rgba(255,255,255,1)');
    mask.addColorStop(0.92, 'rgba(255,255,255,1)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = mask;
    c.fillRect(0, 0, 256, 64);
    c.restore();
  });

  make(scene, 'astro-beam-active', 256, 64, (c) => {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const seed = 123.4;

    fillOrganicRibbon(
      c,
      256,
      64,
      22,
      9,
      seed,
      [
        [0, 'rgba(255, 104, 77, 0)'],
        [0.24, 'rgba(255, 118, 84, 0.52)'],
        [0.42, 'rgba(255, 214, 138, 0.88)'],
        [0.5, 'rgba(255, 252, 236, 1)'],
        [0.58, 'rgba(255, 214, 138, 0.88)'],
        [0.76, 'rgba(255, 118, 84, 0.52)'],
        [1, 'rgba(255, 104, 77, 0)'],
      ],
      3,
      0.05,
      0.92,
    );

    c.strokeStyle = 'rgba(255, 255, 245, 0.94)';
    c.lineWidth = 4.6;
    c.beginPath();
    for (let x = 8; x <= 246; x += 12) {
      const y = 32 + (hash(seed + x * 0.23) - 0.5) * 4.5;
      if (x === 8) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.stroke();

    for (const [phase, color, lw] of [
      [0, 'rgba(138, 255, 224, 0.72)', 2.4],
      [Math.PI, 'rgba(255, 224, 152, 0.78)', 2.4],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = lw;
      c.beginPath();
      for (let x = 10; x <= 244; x += 8) {
        const y = 32 + Math.sin(x * 0.098 + phase) * (10 + hash(seed + x * 0.41 + phase) * 6);
        if (x === 10) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
  });

  make(scene, 'astro-turn-cue', 64, 64, (c) => {
    const glow = c.createRadialGradient(32, 32, 6, 32, 32, 30);
    glow.addColorStop(0, 'rgba(255, 224, 146, 0.34)');
    glow.addColorStop(1, 'rgba(255, 224, 146, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(32, 32, 30, 0, Math.PI * 2);
    c.fill();

    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 178, 96, 0.45)';
    c.lineWidth = 9;
    c.beginPath();
    c.arc(32, 32, 20, -Math.PI * 0.72, Math.PI * 0.35);
    c.stroke();

    c.strokeStyle = '#fff0be';
    c.lineWidth = 3.2;
    c.stroke();

    const ax = 32 + Math.cos(Math.PI * 0.35) * 20;
    const ay = 32 + Math.sin(Math.PI * 0.35) * 20;
    poly(c, [ax + 6, ay - 8, ax - 9, ay + 6, ax + 8, ay + 8], '#fff2c4', '#fff2c4', 0);
  });
}

export function prepareBossVfxTextures(scene: Phaser.Scene): void {
  prepareGuardianVfxTextures(scene);
  prepareWeaverVfxTextures(scene);
  prepareAstrolabeVfxTextures(scene);
}
