import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';

type Ctx = CanvasRenderingContext2D;

const INK = '#191624';

function poly(c: Ctx, pts: number[], fill: string | CanvasGradient, stroke = INK, lw = 1.9): void {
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

function clipPoly(c: Ctx, pts: number[], paint: () => void): void {
  c.save();
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.clip();
  paint();
  c.restore();
}

function glowEye(c: Ctx, x: number, y: number, rx: number, ry: number, core: string, halo: string, slit = false): void {
  const g = c.createRadialGradient(x, y, 0.8, x, y, Math.max(rx, ry) * 2.4);
  g.addColorStop(0, halo);
  g.addColorStop(0.55, halo.replace(/[\d.]+\)$/, '0.18)'));
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, Math.max(rx, ry) * 2.4, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = INK;
  c.beginPath();
  c.ellipse(x, y, rx + 2.1, ry + 2.1, 0, 0, Math.PI * 2);
  c.fill();

  const eg = c.createRadialGradient(x - rx * 0.2, y - ry * 0.25, 0.5, x, y, Math.max(rx, ry) * 1.15);
  eg.addColorStop(0, '#ffffff');
  eg.addColorStop(0.32, core);
  eg.addColorStop(1, core);
  c.fillStyle = eg;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();

  if (slit) {
    c.fillStyle = '#33121e';
    c.beginPath();
    c.ellipse(x + rx * 0.08, y, Math.max(1.1, rx * 0.26), ry * 0.78, 0, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(x - rx * 0.32, y - ry * 0.34, Math.max(1.2, rx * 0.3), 0, Math.PI * 2);
  c.fill();
}

function jewel(c: Ctx, x: number, y: number, size: number, mid: string, light: string, halo?: string): void {
  if (halo) {
    const g = c.createRadialGradient(x, y, 0.8, x, y, size * 2.1);
    g.addColorStop(0, halo);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, size * 2.1, 0, Math.PI * 2);
    c.fill();
  }
  const jg = c.createLinearGradient(x - size * 0.7, y - size, x + size * 0.7, y + size);
  jg.addColorStop(0, light);
  jg.addColorStop(0.5, mid);
  jg.addColorStop(1, '#241a36');
  poly(c, [x, y - size, x + size * 0.68, y, x, y + size, x - size * 0.68, y], jg, INK, 1.65);
  // Upper-left bright facet
  poly(c, [x, y - size * 0.88, x + size * 0.16, y - size * 0.04, x - size * 0.56, y], light, INK, 0);
  // Lower-right shadow facet
  poly(c, [x + size * 0.16, y - size * 0.04, x + size * 0.6, y, x, y + size * 0.88], 'rgba(20, 12, 34, 0.35)', INK, 0);
  // Crisp inner refraction line
  c.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  c.lineWidth = 1.25;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(x - size * 0.28, y - size * 0.25);
  c.lineTo(x + size * 0.08, y - size * 0.64);
  c.stroke();
}

function rivet(c: Ctx, x: number, y: number, r = 1.9): void {
  c.fillStyle = '#201824';
  c.beginPath();
  c.arc(x, y + 0.7, r + 0.65, 0, Math.PI * 2);
  c.fill();
  const rg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0.3, x, y, r);
  rg.addColorStop(0, '#fff7de');
  rg.addColorStop(0.55, '#e8c07f');
  rg.addColorStop(1, '#8c6538');
  c.fillStyle = rg;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

/** Paint a single horizontal sandworm segment (64×64 logical space, facing +X, dorsal on -Y) for live articulated crawling & burrowing. */
export function paintWormSegmentCanvas(
  c: Ctx,
  part: 'head' | 'seg' | 'tail',
  variant: EnemyVariant = 'normal',
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const isSpine = variant === 'spine';

  if (part === 'tail') {
    // Tapered ringed worm tail pointing -X (rear), connecting smoothly on +X
    const tg = c.createLinearGradient(8, 22, 46, 44);
    tg.addColorStop(0, isSpine ? '#203845' : '#6e361c');
    tg.addColorStop(0.55, isSpine ? '#4c808a' : '#c9793d');
    tg.addColorStop(1, isSpine ? '#79b3b3' : '#f2be7c');
    poly(c, [8, 34, 24, 21, 46, 20, 48, 44, 24, 43], tg, INK, 2.0);
    // Subtle ring crease & dorsal highlight
    c.strokeStyle = isSpine ? 'rgba(180,255,244,0.45)' : 'rgba(255,232,190,0.45)';
    c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(18, 26); c.quadraticCurveTo(32, 23, 44, 24); c.stroke();
    if (isSpine) {
      poly(c, [24, 22, 16, 10, 34, 21], '#58e8c8', INK, 1.4);
    }
    return;
  }

  if (part === 'seg') {
    // Plump armored sandworm ring segment (dorsal on -Y, flat belly on +Y)
    const sg = c.createRadialGradient(28, 24, 3, 32, 32, 23);
    sg.addColorStop(0, isSpine ? '#84bdbb' : '#f7c88b');
    sg.addColorStop(0.52, isSpine ? '#396875' : '#be6e36');
    sg.addColorStop(0.88, isSpine ? '#1f3945' : '#68351c');
    sg.addColorStop(1, '#221414');
    c.fillStyle = sg;
    c.strokeStyle = INK;
    c.lineWidth = 2.1;
    c.beginPath();
    c.ellipse(32, 33, 18.5, 16.5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Forward-curving overlapping chitin collar crease
    c.strokeStyle = isSpine ? '#182b36' : '#4a2414';
    c.lineWidth = 2.0;
    c.beginPath();
    c.arc(27, 33, 15.5, -Math.PI * 0.42, Math.PI * 0.42);
    c.stroke();
    // Glossy dorsal highlight along top (-Y)
    c.strokeStyle = isSpine ? 'rgba(205,255,246,0.52)' : 'rgba(255,234,194,0.52)';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(32, 32, 12.5, Math.PI * 1.12, Math.PI * 1.82);
    c.stroke();
    // Ventral pale crawl-rib at bottom (+Y)
    c.fillStyle = isSpine ? 'rgba(130, 195, 198, 0.35)' : 'rgba(255, 224, 178, 0.35)';
    c.beginPath();
    c.ellipse(32, 44.5, 11, 3.2, 0, 0, Math.PI * 2);
    c.fill();
    if (isSpine) {
      // Glowing emerald-jade dorsal crystal ridge pointing -Y
      const cg = c.createLinearGradient(32, 20, 26, 4);
      cg.addColorStop(0, '#1e5c63');
      cg.addColorStop(0.55, '#59e8c8');
      cg.addColorStop(1, '#e8fff9');
      poly(c, [24, 19, 26, 4, 38, 18], cg, INK, 1.55);
    }
    return;
  }

  // Head segment: rounded neck ring on -X opening into fierce forward-facing toothed sandworm maw on +X!
  const hg = c.createRadialGradient(26, 25, 3, 30, 32, 25);
  hg.addColorStop(0, isSpine ? '#84bdbb' : '#f7c88b');
  hg.addColorStop(0.52, isSpine ? '#35606e' : '#bf7037');
  hg.addColorStop(0.9, isSpine ? '#1c3340' : '#5e2f19');
  hg.addColorStop(1, '#211314');
  c.fillStyle = hg;
  c.strokeStyle = INK;
  c.lineWidth = 2.1;
  c.beginPath();
  c.ellipse(29, 32, 20, 17.5, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Dark gaping mouth rim facing +X (nose)
  c.fillStyle = isSpine ? '#0d2229' : '#261012';
  c.strokeStyle = isSpine ? '#59e8c8' : '#e6a55c';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(44, 32, 8.5, 12.5, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  // Glowing gullet inside maw
  const gul = c.createRadialGradient(45, 32, 1, 45, 32, 8.5);
  gul.addColorStop(0, isSpine ? '#e8fff9' : '#fff0be');
  gul.addColorStop(0.55, isSpine ? '#46e2be' : '#ff9138');
  gul.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = gul;
  c.beginPath(); c.arc(45, 32, 8.5, 0, Math.PI * 2); c.fill();

  // Upper & lower curved predator jaw fangs pointing forward (+X)
  const fangFill = isSpine ? '#c4fff0' : '#fff0cc';
  poly(c, [41, 18, 59, 22, 46, 27], fangFill, INK, 1.5);
  poly(c, [41, 46, 59, 42, 46, 37], fangFill, INK, 1.5);
  poly(c, [46, 27, 57, 32, 46, 37], fangFill, INK, 1.35);

  // Dorsal sensory crest & glowing side ocelli eye (on dorsal half -Y)
  if (isSpine) {
    poly(c, [22, 17, 16, 4, 34, 15], '#59e8c8', INK, 1.5);
  }
  glowEye(c, 30, 24, 3.6, 2.9, isSpine ? '#7af5d8' : '#ffbe4a', isSpine ? 'rgba(104,245,212,0.85)' : 'rgba(255,168,58,0.85)', false);
}

/** Paint soft earthen burrow pit rim (96×48 logical space) shown while worm dives head-first or erupts head-first. */
export function paintWormHoleCanvas(c: Ctx): void {
  const outer = c.createRadialGradient(48, 24, 8, 48, 24, 44);
  outer.addColorStop(0, 'rgba(14, 9, 8, 0.94)');
  outer.addColorStop(0.55, 'rgba(54, 32, 20, 0.72)');
  outer.addColorStop(0.82, 'rgba(138, 86, 46, 0.32)');
  outer.addColorStop(1, 'rgba(138, 86, 46, 0)');
  c.fillStyle = outer;
  c.beginPath();
  c.ellipse(48, 24, 44, 21, 0, 0, Math.PI * 2);
  c.fill();
  // Dark pit center
  c.fillStyle = '#120b0c';
  c.beginPath();
  c.ellipse(48, 24, 24, 10.5, 0, 0, Math.PI * 2);
  c.fill();
  // Crumbled rim clods around opening
  c.fillStyle = '#9e6236';
  for (const [cx, cy, r] of [[24, 25, 3.5], [34, 33, 3.2], [62, 33, 3.6], [72, 24, 3.4], [52, 14, 2.8], [36, 15, 2.6]] as const) {
    c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill();
  }
}

/** Paint the articulated staff/orb/hook accessory in 128×128 logical space. */
export function paintCoreEnemyFocusCanvas(
  c: Ctx,
  kind: 'ranged' | 'artillery' | 'hook',
  variant: EnemyVariant = 'normal',
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'hook') {
    // Floating iron chain ring + 3-prong grappling hook claw pivoted around (98, 66)
    const isTether = variant === 'tether';
    // Glowing tension ring behind hook
    c.strokeStyle = isTether ? 'rgba(110, 236, 255, 0.72)' : 'rgba(255, 190, 108, 0.65)';
    c.lineWidth = 3.2;
    c.beginPath();
    c.arc(98, 66, 15, 0, Math.PI * 2);
    c.stroke();
    // Forged chain links leading from hand pivot to claw
    for (const [cx, cy] of [[92, 66], [98, 62], [104, 57]] as const) {
      c.strokeStyle = INK;
      c.lineWidth = 4.0;
      c.beginPath();
      c.ellipse(cx, cy, 4.6, 3.0, -0.5, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = isTether ? '#c8f6ff' : '#d2dae8';
      c.lineWidth = 1.7;
      c.stroke();
    }
    // 3-prong recurved grappling claw pointing upper-right
    const metal = c.createLinearGradient(96, 36, 122, 64);
    metal.addColorStop(0, isTether ? '#e8ffff' : '#f2f6ff');
    metal.addColorStop(0.5, isTether ? '#6ce0f5' : '#96a2ba');
    metal.addColorStop(1, '#394052');
    poly(c, [96, 56, 114, 34, 120, 48, 108, 53, 123, 56, 110, 68, 103, 59], metal, INK, 1.85);
    jewel(c, 106, 53, 5.2, isTether ? '#56e8ff' : '#ffad52', '#fff8e4', isTether ? 'rgba(104,240,255,0.8)' : 'rgba(255,180,90,0.75)');
    return;
  }

  if (kind === 'ranged') {
    // Ornate runic staff with gold ferrules & luminous amethyst finial (hand pivot ~100, 72)
    const shaftGrad = c.createLinearGradient(103, 30, 112, 111);
    shaftGrad.addColorStop(0, '#7c5c8c');
    shaftGrad.addColorStop(0.45, '#543c66');
    shaftGrad.addColorStop(1, '#2b1e38');
    poly(c, [104, 30, 111, 30, 110.5, 111, 104.5, 111], shaftGrad, INK, 1.85);
    // Shaft highlight edge
    c.strokeStyle = 'rgba(225, 198, 255, 0.42)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(105.6, 33);
    c.lineTo(105.8, 107);
    c.stroke();

    // Forged gold ferrules & wrap rings
    for (const sy of [46, 55, 76, 92]) {
      const fg = c.createLinearGradient(102, sy, 113, sy);
      fg.addColorStop(0, '#fff0c4');
      fg.addColorStop(0.5, '#d8b06a');
      fg.addColorStop(1, '#7a5832');
      poly(c, [102.5, sy - 2, 112.5, sy - 2, 112.5, sy + 2, 102.5, sy + 2], fg, INK, 1.1);
    }

    // Crescent bronze cradle holding the amethyst crystal
    const crGrad = c.createLinearGradient(94, 16, 121, 44);
    crGrad.addColorStop(0, '#f3d498');
    crGrad.addColorStop(0.5, '#a8814d');
    crGrad.addColorStop(1, '#5c4128');
    poly(c, [94, 27, 98.5, 15.5, 103, 29, 107.5, 36.5, 113.5, 29, 116.5, 16.5, 121, 27.5, 114, 43.5, 101, 42.5], crGrad, INK, 1.7);
    jewel(c, 107.5, 22.5, 13, '#b87df5', '#f5dfff', 'rgba(210, 140, 255, 0.82)');

    // Arcane halo ring around crystal
    c.strokeStyle = 'rgba(235, 196, 255, 0.55)';
    c.lineWidth = 1.25;
    c.beginPath();
    c.ellipse(107.5, 22.5, 16, 6.2, -0.32, 0, Math.PI * 2);
    c.stroke();

    if (variant === 'volley') {
      // Three orbiting magenta-rose volley crystals crowning the staff
      for (const [x, y] of [[90, 20], [107.5, 6.5], [121, 20]]) {
        jewel(c, x, y, 7.6, '#ff6ec4', '#ffe4f7', 'rgba(255, 126, 206, 0.78)');
      }
    }
    return;
  }

  // Artillery / Triple-Sigil overhead astral halo & orbiting crystals (pivot ~64, 22)
  if (variant === 'triple') {
    // Glowing triple orbital arc + 3 distinct chromatic sigil crystals
    c.strokeStyle = 'rgba(240, 202, 255, 0.72)';
    c.lineWidth = 1.9;
    c.beginPath();
    c.ellipse(64, 21, 44, 13, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(176, 132, 232, 0.35)';
    c.lineWidth = 4.2;
    c.beginPath();
    c.ellipse(64, 21, 44, 13, 0, 0, Math.PI * 2);
    c.stroke();
    for (const [x, y, mid, light, halo] of [
      [22, 23, '#f07ec2', '#ffe2f6', 'rgba(255, 146, 214, 0.78)'],
      [64, 10.5, '#b87df5', '#f4e0ff', 'rgba(198, 146, 255, 0.82)'],
      [106, 23, '#5ed6f7', '#e0fbff', 'rgba(118, 226, 255, 0.78)'],
    ] as const) {
      c.strokeStyle = light;
      c.lineWidth = 1.35;
      c.beginPath();
      c.arc(x, y, 12.2, 0, Math.PI * 2);
      c.stroke();
      jewel(c, x, y, 9.2, mid, light, halo);
    }
  } else {
    // Astrolabe brass & starlight halo ring + central radiant astral orb
    const ringGrad = c.createLinearGradient(44, 4, 84, 40);
    ringGrad.addColorStop(0, '#f3dcff');
    ringGrad.addColorStop(0.5, '#9b96d6');
    ringGrad.addColorStop(1, '#57528c');
    c.strokeStyle = ringGrad;
    c.lineWidth = 3.6;
    c.beginPath();
    c.arc(64, 21, 19.5, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = '#efe2ff';
    c.lineWidth = 1.5;
    c.beginPath();
    c.ellipse(64, 21, 26, 8.2, -0.18, 0, Math.PI * 2);
    c.stroke();

    // Four cardinal tick stars on halo
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI * 0.5;
      c.fillStyle = '#fff0ff';
      c.beginPath();
      c.arc(64 + Math.cos(a) * 19.5, 21 + Math.sin(a) * 19.5, 2, 0, Math.PI * 2);
      c.fill();
    }
    jewel(c, 64, 21, 14.2, '#9a7be8', '#f9ebff', 'rgba(186, 148, 255, 0.85)');
  }
}

/** Paint an articulated melee arm for chaser/splitter, swift/dasher, or brute/guardian in 128×128 logical space. */
export function paintMeleeArmCanvas(
  c: Ctx,
  kind: 'chaser' | 'swift' | 'brute' | 'whirlwind',
  variant: EnemyVariant,
  side: 'left' | 'right',
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const s = side === 'left' ? -1 : 1;

  if (kind === 'chaser') {
    // Plump scrappy imp forearm pivoted around (31, 66) / (97, 66) with 3 crisp slash-claws
    const px = 64 + s * 33;
    const armPts = [
      px - s * 5, 59,
      px + s * 9, 61,
      px + s * 15, 75,
      px + s * 10, 88,
      px - s * 4, 86,
      px - s * 7, 72,
    ];
    const ag = c.createRadialGradient(px + s * 2, 69, 2, px + s * 4, 75, 18);
    ag.addColorStop(0, '#f79fa3');
    ag.addColorStop(0.55, '#cf5269');
    ag.addColorStop(1, '#682138');
    poly(c, armPts, ag, INK, 1.85);
    // Rounded shoulder cap so wide overhead swings never gap
    c.fillStyle = '#d96277';
    c.beginPath();
    c.arc(px, 66, 6.2, 0, Math.PI * 2);
    c.fill();
    // Dark iron wrist cuff
    c.strokeStyle = '#382236';
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(px - s * 2, 81);
    c.quadraticCurveTo(px + s * 4, 83.5, px + s * 11, 80.5);
    c.stroke();
    c.strokeStyle = '#e6c6a0';
    c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(px - s * 1, 80);
    c.quadraticCurveTo(px + s * 4, 82.2, px + s * 10, 79.5);
    c.stroke();
    // Three expressive pale-ivory (or bioluminescent teal for splitter) slash claws
    const clawFill = variant === 'splitter' ? '#c8ffe8' : '#fff2d4';
    for (const [ox, len] of [[-4, 12], [1, 14.5], [6, 11.5]] as const) {
      const bx = px + s * (3 + ox);
      poly(c, [bx - 2.3, 85, bx + s * 2.4, 85 + len, bx + 2.5, 86], clawFill, INK, 1.3);
    }
    return;
  }

  if (kind === 'swift') {
    // Compact emerald blade-imp sickle arm pivoted around (35, 65) / (93, 65)
    const px = 64 + s * 29;
    // Upper nubby shoulder + muscular forearm
    const ag = c.createLinearGradient(px - s * 5, 58, px + s * 16, 76);
    ag.addColorStop(0, '#c8f282');
    ag.addColorStop(1, '#3b6e44');
    poly(c, [px - s * 5, 60, px + s * 9, 60, px + s * 15, 72, px + s * 6, 77, px - s * 4, 71], ag, INK, 1.7);
    // Compact curved mantis sickle blade
    const bladePts = [
      px + s * 10, 65,
      px + s * 24, 72,
      px + s * 20, 94,
      px + s * 6, 86,
      px + s * 12, 77,
      px + s * 4, 72,
    ];
    const bg = c.createLinearGradient(px + s * 8, 65, px + s * 24, 94);
    bg.addColorStop(0, variant === 'dasher' ? '#fff4c2' : '#f4ffd2');
    bg.addColorStop(0.45, variant === 'dasher' ? '#ff9942' : '#9ae66e');
    bg.addColorStop(1, variant === 'dasher' ? '#7a2b20' : '#254a36');
    poly(c, bladePts, bg, INK, 1.8);
    // Crisp razor edge highlight (superheated amber on dasher, luminous lime on swift)
    if (variant === 'dasher') {
      c.strokeStyle = 'rgba(255, 148, 56, 0.72)';
      c.lineWidth = 5.5;
      c.beginPath();
      c.moveTo(px + s * 12, 66.5);
      c.quadraticCurveTo(px + s * 24, 76, px + s * 19.5, 92.5);
      c.stroke();
    }
    c.strokeStyle = variant === 'dasher' ? '#fff4c8' : '#f8ffe6';
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(px + s * 12, 66.5);
    c.quadraticCurveTo(px + s * 24, 76, px + s * 19.5, 92.5);
    c.stroke();
    return;
  }

  if (kind === 'whirlwind') {
    // Burnished iron forearm + sweeping curved twin-cleaver war-blade pivoted around (32, 64) / (96, 64)
    const px = 64 + s * 32;
    const isGale = variant === 'gale';
    // Armored pauldrons & gauntlet forearm
    const armGrad = c.createLinearGradient(px - s * 6, 56, px + s * 14, 82);
    armGrad.addColorStop(0, isGale ? '#9bc9db' : '#969ead');
    armGrad.addColorStop(0.55, isGale ? '#486c82' : '#535a6b');
    armGrad.addColorStop(1, '#262936');
    poly(c, [px - s * 6, 58, px + s * 9, 58, px + s * 14, 74, px + s * 8, 84, px - s * 4, 81, px - s * 7, 68], armGrad, INK, 1.8);
    // Shoulder cap & bronze bracer band
    c.fillStyle = isGale ? '#6696ad' : '#6f778a';
    c.beginPath();
    c.arc(px, 64, 6.2, 0, Math.PI * 2);
    c.fill();
    rivet(c, px + s * 3, 73, 1.7);

    // Handle pommel + wide curved crescent war-cleaver blade extending outward & down
    poly(c, [px + s * 4, 76, px + s * 12, 76, px + s * 11, 86, px + s * 5, 86], '#784830', INK, 1.3);
    const bladePts = [
      px + s * 10, 72,
      px + s * 28, 76,
      px + s * 31, 95,
      px + s * 19, 108,
      px + s * 7, 100,
      px + s * 14, 90,
      px + s * 8, 82,
    ];
    const bg = c.createLinearGradient(px + s * 8, 72, px + s * 31, 108);
    bg.addColorStop(0, isGale ? '#e8ffff' : '#f7f9ff');
    bg.addColorStop(0.42, isGale ? '#6ce0f5' : '#b2bccd');
    bg.addColorStop(0.82, isGale ? '#2e6f8f' : '#586075');
    bg.addColorStop(1, '#232736');
    poly(c, bladePts, bg, INK, 1.85);

    // Incandescent or storm-cyan razor cutting edge along outer curve
    if (isGale) {
      c.strokeStyle = 'rgba(116, 240, 255, 0.72)';
      c.lineWidth = 5.4;
      c.beginPath();
      c.moveTo(px + s * 27, 77.5);
      c.quadraticCurveTo(px + s * 32, 95, px + s * 19.5, 106.5);
      c.stroke();
    } else {
      c.strokeStyle = 'rgba(255, 152, 72, 0.55)';
      c.lineWidth = 4.2;
      c.beginPath();
      c.moveTo(px + s * 27, 77.5);
      c.quadraticCurveTo(px + s * 32, 95, px + s * 19.5, 106.5);
      c.stroke();
    }
    c.strokeStyle = isGale ? '#f0ffff' : '#fff5de';
    c.lineWidth = 2.0;
    c.beginPath();
    c.moveTo(px + s * 27, 77.5);
    c.quadraticCurveTo(px + s * 32, 95, px + s * 19.5, 106.5);
    c.stroke();
    return;
  }

  // Brute / Guardian: colossal riveted siege gauntlets (and Frost-Steel Tower Shield on Guardian left arm)
  if (side === 'left') {
    const gg = c.createLinearGradient(12, 64, 42, 108);
    gg.addColorStop(0, '#c2945c');
    gg.addColorStop(0.6, '#8f683e');
    gg.addColorStop(1, '#543c29');
    poly(c, [14, 66, 38, 65, 43, 105, 18, 109, 9, 98], gg, INK, 1.95);
    poly(c, [17, 73, 36.5, 72.5, 38.5, 90, 15.5, 91], '#e6c286', '#7d5a37', 1.1);
    c.strokeStyle = '#4f3827';
    c.lineWidth = 2.5;
    for (const kx of [19, 29]) {
      c.beginPath(); c.moveTo(kx, 93); c.lineTo(kx, 103.5); c.stroke();
      rivet(c, kx, 93, 1.5);
    }
    rivet(c, 22, 82, 2.0);
    if (variant === 'guardian') {
      const shPts = [10, 61, 44, 53, 52, 83, 32, 113, 9, 93];
      const sh = c.createLinearGradient(10, 54, 50, 112);
      sh.addColorStop(0, '#e2f9ff');
      sh.addColorStop(0.4, '#79acc4');
      sh.addColorStop(1, '#2b4d69');
      poly(c, shPts, sh, INK, 2.2);
      clipPoly(c, shPts, () => {
        poly(c, [12, 74, 46, 56, 49, 64, 15, 84], 'rgba(255, 255, 255, 0.28)', INK, 0);
      });
      poly(c, [15, 65, 41, 59, 47, 82, 31, 105, 14, 90], '#5a8ca8', '#e0f6ff', 1.5);
      jewel(c, 30, 82, 11.8, '#7ce0f5', '#ebffff', 'rgba(146, 238, 255, 0.72)');
      for (const [rx, ry] of [[16, 67], [40, 63], [43, 83], [31, 103], [16, 90]]) rivet(c, rx, ry, 1.8);
    }
  } else {
    const gg = c.createLinearGradient(86, 64, 118, 108);
    gg.addColorStop(0, '#c2945c');
    gg.addColorStop(0.6, '#8f683e');
    gg.addColorStop(1, '#543c29');
    poly(c, [90, 65, 114, 66, 119, 98, 110, 109, 85, 105], gg, INK, 1.95);
    poly(c, [91.5, 72.5, 111, 73, 112.5, 91, 89.5, 90], '#e6c286', '#7d5a37', 1.1);
    c.strokeStyle = '#4f3827';
    c.lineWidth = 2.5;
    for (const kx of [97, 107]) {
      c.beginPath(); c.moveTo(kx, 93); c.lineTo(kx, 103.5); c.stroke();
      rivet(c, kx, 93, 1.5);
    }
    rivet(c, 106, 82, 2.0);
  }
}

/** Paint upgraded supersampled body artwork for core enemies in 128×128 logical space. */
export function paintCoreEnemyBodyCanvas(
  c: Ctx,
  kind: 'chaser' | 'swift' | 'ranged' | 'brute' | 'artillery' | 'whirlwind' | 'burrower' | 'hook',
  includeFocus = true,
): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'chaser') {
    // Classic compact scrappy crimson imp mob: squat round-pear body, stubby curved horns,
    // big mischievous fierce eyes, wide fanged grin & separate articulated clawed arms.
    // Legs kept cleanly inside ENEMY_LEGS.chaser (y>=94, left 30..62 pivot 46, right 66..98 pivot 82).
    for (const [cx, flip] of [[46, -1], [82, 1]] as const) {
      const lg = c.createLinearGradient(cx - 9, 91, cx + 10, 122);
      lg.addColorStop(0, '#d9647a');
      lg.addColorStop(0.55, '#96354e');
      lg.addColorStop(1, '#521b30');
      poly(c, [cx - 9, 91, cx + 9, 91, cx + 8.5, 111, cx + 12 * flip, 119, cx - 11 * flip, 120, cx - 8.5, 111], lg, INK, 1.85);
      poly(c, [cx - 5.5, 95, cx + 5, 95, cx + 4, 110, cx - 4.5, 111], '#eb8192', '#6e253d', 0.9);
      for (let i = -1; i <= 1; i++) {
        poly(c, [cx + i * 6.5 - 2.3, 114, cx + i * 6.5 + 0.3 * flip, 123.5, cx + i * 6.5 + 2.6, 115], '#fff2d6', INK, 1.25);
      }
    }

    // Stubby curved striated bone imp horns
    for (const side of [-1, 1] as const) {
      const bx = 64 + side * 24;
      const hornPts = [bx, 42, bx + side * 15, 14, bx + side * 2, 26, bx - side * 10, 32];
      const hg = c.createLinearGradient(bx - side * 6, 38, bx + side * 14, 14);
      hg.addColorStop(0, '#782d44');
      hg.addColorStop(0.36, '#d9b498');
      hg.addColorStop(0.8, '#faebd0');
      hg.addColorStop(1, '#fffaf0');
      poly(c, hornPts, hg, INK, 1.85);
      clipPoly(c, hornPts, () => {
        c.strokeStyle = 'rgba(116, 62, 62, 0.58)';
        c.lineWidth = 1.3;
        for (let r = 0; r < 3; r++) {
          const t = 0.25 + r * 0.2;
          const hx = bx - side * 4 + side * 18 * t;
          const hy = 35 - 19 * t;
          c.beginPath(); c.moveTo(hx - side * 3.5, hy + 3.5); c.lineTo(hx + side * 3.5, hy - 1.5); c.stroke();
        }
      });
    }

    // Compact squat crimson imp body (distinct round-pear mob silhouette, NOT a tall boss)
    const bodyPts = [29, 54, 34, 34, 64, 28, 94, 34, 99, 54, 95, 84, 79, 96, 49, 96, 33, 84];
    const bg = c.createRadialGradient(54, 46, 5, 64, 64, 46);
    bg.addColorStop(0, '#ff9aa0');
    bg.addColorStop(0.45, '#d6516a');
    bg.addColorStop(0.82, '#8c2b46');
    bg.addColorStop(1, '#4f182e');
    poly(c, bodyPts, bg, INK, 2.0);

    clipPoly(c, bodyPts, () => {
      const ao = c.createLinearGradient(64, 74, 64, 98);
      ao.addColorStop(0, 'rgba(38, 12, 28, 0)');
      ao.addColorStop(1, 'rgba(32, 10, 26, 0.58)');
      c.fillStyle = ao;
      c.fillRect(28, 72, 72, 28);
      // Warm crown rim highlight
      c.strokeStyle = 'rgba(255, 228, 224, 0.65)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(63, 56, 26, -Math.PI * 0.82, -Math.PI * 0.18);
      c.stroke();
      // Subtle lighter belly patch for classic mob charm
      const belly = c.createRadialGradient(64, 83, 2, 64, 84, 18);
      belly.addColorStop(0, 'rgba(255, 198, 192, 0.36)');
      belly.addColorStop(1, 'rgba(255, 198, 192, 0)');
      c.fillStyle = belly;
      c.beginPath(); c.ellipse(64, 84, 18, 12, 0, 0, Math.PI * 2); c.fill();
    });

    // Big expressive fierce golden eyes & chunky brow ridge
    glowEye(c, 50, 56, 5.4, 6.2, '#ffe076', 'rgba(255, 194, 76, 0.65)', true);
    glowEye(c, 78, 56, 5.4, 6.2, '#ffe076', 'rgba(255, 194, 76, 0.65)', true);
    c.strokeStyle = '#4f1a33';
    c.lineWidth = 4.0;
    c.beginPath();
    c.moveTo(37, 46); c.lineTo(56, 52);
    c.moveTo(91, 46); c.lineTo(72, 52);
    c.stroke();
    c.strokeStyle = '#ffd6d2';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(39, 44.2); c.lineTo(55, 49.4);
    c.moveTo(89, 44.2); c.lineTo(73, 49.4);
    c.stroke();

    // Cheeky snarling fang-mouth
    const mg = c.createLinearGradient(64, 67, 64, 83);
    mg.addColorStop(0, '#2a0f1f');
    mg.addColorStop(1, '#661d36');
    c.fillStyle = mg;
    c.strokeStyle = INK;
    c.lineWidth = 1.9;
    c.beginPath();
    c.ellipse(64, 75, 16.5, 6.8, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#b03c5a';
    c.beginPath(); c.ellipse(64, 79, 8.5, 2.4, 0, 0, Math.PI * 2); c.fill();
    for (const [fx, h] of [[50.5, 10], [60.8, 8.5], [71, 10]] as const) {
      poly(c, [fx, 69.5, fx + 3.2, 69.5 + h, fx + 6.4, 69.5], '#fff2d8', INK, 1.2);
    }
    if (includeFocus) {
      paintMeleeArmCanvas(c, 'chaser', 'normal', 'left');
      paintMeleeArmCanvas(c, 'chaser', 'normal', 'right');
    }
  } else if (kind === 'swift') {
    // Classic compact crouched emerald blade-imp mob: zippy teardrop/beetle-imp carapace,
    // swept little ear-fins, predatory yellow eyes & separate articulated curved sickle-arms.
    // Legs kept cleanly inside ENEMY_LEGS.swift (y>=95, left 20..64 pivot 44, right 64..108 pivot 84).
    for (const [px, side] of [[44, -1], [84, 1]] as const) {
      const lg = c.createLinearGradient(px - 10, 92, px + 12, 120);
      lg.addColorStop(0, '#a6e36d');
      lg.addColorStop(0.55, '#467a47');
      lg.addColorStop(1, '#203d30');
      poly(c, [px - 6 * side, 92, px + 6 * side, 92, px + 11 * side, 104, px + 14 * side, 117, px - 6 * side, 117, px - 8 * side, 106], lg, INK, 1.75);
      for (const ox of [-2, 4]) {
        poly(c, [px + ox * side, 114, px + (ox + 6) * side, 122, px + (ox - 2.5) * side, 119], '#f0fac8', INK, 1.15);
      }
    }

    // Swept little emerald ear-fins
    for (const side of [-1, 1] as const) {
      const eg = c.createLinearGradient(64 + side * 12, 36, 64 + side * 34, 12);
      eg.addColorStop(0, '#5a9949');
      eg.addColorStop(1, '#e8ffa8');
      poly(c, [64 + side * 10, 34, 64 + side * 32, 12, 64 + side * 24, 34, 64 + side * 16, 44], eg, INK, 1.75);
    }

    // Compact sleek emerald dart-imp carapace (keeps classic agile green-mob silhouette!)
    const bodyPts = [33, 76, 41, 44, 64, 24, 87, 44, 95, 76, 79, 96, 49, 96];
    const sg = c.createLinearGradient(34, 26, 94, 96);
    sg.addColorStop(0, '#dbf78c');
    sg.addColorStop(0.45, '#6cb550');
    sg.addColorStop(0.82, '#356640');
    sg.addColorStop(1, '#1d3b30');
    poly(c, bodyPts, sg, INK, 2.0);

    clipPoly(c, bodyPts, () => {
      // Segmented chitin bands + specular highlight
      c.strokeStyle = 'rgba(22, 48, 34, 0.52)';
      c.lineWidth = 1.5;
      for (const y of [48, 82]) {
        c.beginPath(); c.moveTo(32, y + 4); c.quadraticCurveTo(64, y - 4, 96, y + 4); c.stroke();
      }
      poly(c, [37, 74, 59, 28, 67, 42, 54, 92], 'rgba(220, 252, 148, 0.42)', INK, 0);
      poly(c, [75, 34, 96, 76, 80, 96, 68, 54], 'rgba(18, 38, 32, 0.36)', INK, 0);
    });

    // Compact forehead diamond crest & little dorsal spike
    poly(c, [53, 44, 64, 28, 75, 44, 64, 52], '#ebffb0', '#487a40', 1.2);
    poly(c, [60, 94, 64, 85, 68, 94], '#e8fcaa', INK, 1.2);

    // Dark mask stripe + bright mischievous predatory eyes & grin
    poly(c, [40, 54, 64, 59, 88, 54, 84, 69, 64, 67, 44, 69], 'rgba(20, 40, 32, 0.62)', INK, 0);
    glowEye(c, 51.5, 61.5, 4.8, 5.2, '#ffec78', 'rgba(255, 228, 86, 0.68)', true);
    glowEye(c, 76.5, 61.5, 4.8, 5.2, '#ffec78', 'rgba(255, 228, 86, 0.68)', true);
    c.strokeStyle = '#1b3329';
    c.lineWidth = 3.2;
    c.beginPath();
    c.moveTo(39, 51); c.lineTo(57, 57);
    c.moveTo(89, 51); c.lineTo(71, 57);
    c.stroke();

    c.fillStyle = INK;
    c.beginPath(); c.ellipse(64, 78, 12.5, 4.8, 0, 0, Math.PI * 2); c.fill();
    for (const tx of [56, 64, 72]) poly(c, [tx - 2.3, 74.5, tx, 82, tx + 2.3, 74.5], '#faf8cc', INK, 0.95);

    if (includeFocus) {
      paintMeleeArmCanvas(c, 'swift', 'normal', 'left');
      paintMeleeArmCanvas(c, 'swift', 'normal', 'right');
    }
  } else if (kind === 'ranged') {
    // Twilight-violet arcane acolyte with velvet pleated robes, gilded rune trim & shadowed cowl.
    // Dark inner robe back-hem
    poly(c, [24, 103, 94, 102, 78, 114, 58, 116, 36, 113], '#1b142e', INK, 1.5);

    const robePts = [34, 48, 79, 44, 99, 108, 71, 102, 58, 113, 40, 103, 20, 110];
    const rg = c.createLinearGradient(24, 44, 94, 110);
    rg.addColorStop(0, '#9d74cc');
    rg.addColorStop(0.45, '#62458c');
    rg.addColorStop(0.82, '#39275c');
    rg.addColorStop(1, '#22173a');
    poly(c, robePts, rg, INK, 2.0);

    clipPoly(c, robePts, () => {
      // Draped velvet folds
      const pl = c.createLinearGradient(32, 54, 58, 104);
      pl.addColorStop(0, 'rgba(202, 166, 245, 0.52)');
      pl.addColorStop(1, 'rgba(130, 94, 184, 0.08)');
      poly(c, [38, 54, 58, 66, 48, 104, 25, 106], pl, INK, 0);
      poly(c, [68, 60, 77, 50, 92, 104, 69, 99], 'rgba(26, 17, 46, 0.56)', INK, 0);
      // Central tabard strip
      poly(c, [51, 68, 67, 68, 65, 112, 53, 112], 'rgba(34, 22, 58, 0.45)', 'rgba(235, 202, 140, 0.42)', 1.1);
      // Gilded rune hem band
      c.strokeStyle = '#efd292';
      c.lineWidth = 2.1;
      c.beginPath();
      c.moveTo(24, 103);
      c.lineTo(41, 98);
      c.lineTo(58, 107);
      c.lineTo(72, 97);
      c.lineTo(94, 102);
      c.stroke();
      c.strokeStyle = 'rgba(255, 242, 204, 0.55)';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(27, 99.5);
      c.lineTo(41, 95);
      c.lineTo(58, 103.5);
      c.lineTo(72, 94);
      c.lineTo(91, 98.5);
      c.stroke();
    });

    // Layered shoulder mantle plates with specular trim & bronze rivets
    const ml = c.createLinearGradient(28, 60, 56, 82);
    ml.addColorStop(0, '#9674c4');
    ml.addColorStop(1, '#553d7d');
    poly(c, [32, 60, 58, 70, 48, 82, 27, 73], ml, INK, 1.75);
    const mr = c.createLinearGradient(66, 58, 92, 81);
    mr.addColorStop(0, '#7d5ea8');
    mr.addColorStop(1, '#443069');
    poly(c, [66, 69, 82, 58, 93, 71, 73, 81], mr, INK, 1.75);
    rivet(c, 42, 69, 1.9);
    rivet(c, 78, 69, 1.9);

    // Chest arcane filigree diamond & glowing amethyst clasp
    c.strokeStyle = '#efd292';
    c.lineWidth = 1.7;
    c.beginPath();
    c.moveTo(49, 88);
    c.lineTo(59, 78.5);
    c.lineTo(69, 88);
    c.lineTo(59, 97.5);
    c.closePath();
    c.stroke();
    jewel(c, 59, 88, 5.6, '#c296fa', '#f4e0ff', 'rgba(204, 156, 255, 0.52)');

    // Sculpted pointed arcane hood + abyssal shadow interior + glowing amethyst eyes
    const hoodPts = [26.5, 49, 38, 24.5, 62, 10.5, 83.5, 24, 92.5, 49, 78, 67, 41, 66];
    const hg = c.createLinearGradient(32, 14, 88, 66);
    hg.addColorStop(0, '#b58be6');
    hg.addColorStop(0.5, '#724fa3');
    hg.addColorStop(1, '#392659');
    poly(c, hoodPts, hg, INK, 2.0);
    clipPoly(c, hoodPts, () => {
      c.strokeStyle = 'rgba(244, 224, 255, 0.58)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(35, 39);
      c.quadraticCurveTo(44, 22, 62, 13.5);
      c.stroke();
    });
    poly(c, [37, 46, 46, 30, 64, 24, 78, 34, 82, 49, 72, 60, 44, 60], '#181428', '#d4b4f5', 1.75);
    glowEye(c, 52, 45, 4.0, 3.2, '#f2ceff', 'rgba(226, 168, 255, 0.78)');
    glowEye(c, 69, 45, 4.0, 3.2, '#f2ceff', 'rgba(226, 168, 255, 0.78)');

    // Gloved casting hand
    const handGrad = c.createRadialGradient(90, 70, 1, 92, 73, 10);
    handGrad.addColorStop(0, '#dbb8f2');
    handGrad.addColorStop(1, '#7c5c9c');
    c.fillStyle = handGrad;
    c.strokeStyle = INK;
    c.lineWidth = 1.7;
    c.beginPath();
    c.roundRect(85, 66, 14.5, 13.5, 5);
    c.fill();
    c.stroke();

    if (includeFocus) paintCoreEnemyFocusCanvas(c, 'ranged', 'normal');
  } else if (kind === 'brute') {
    // Monumental forged-sandstone & weathered-bronze war golem with cyan rune-furnace core.
    // Boots kept cleanly inside ENEMY_LEGS.brute (y>=110, left 34..60 pivot 46, right 73..99 pivot 85).
    for (const lx of [35, 74]) {
      const bg = c.createLinearGradient(lx, 103, lx + 23, 118);
      bg.addColorStop(0, '#54453d');
      bg.addColorStop(1, '#261f22');
      c.fillStyle = bg;
      c.strokeStyle = INK;
      c.lineWidth = 1.9;
      c.beginPath();
      c.roundRect(lx, 103, 23, 15, 4);
      c.fill();
      c.stroke();
      const toeGrad = c.createLinearGradient(lx + 2, 110, lx + 21, 117);
      toeGrad.addColorStop(0, '#d6b076');
      toeGrad.addColorStop(1, '#7a5937');
      poly(c, [lx + 2, 110.5, lx + 21, 110.5, lx + 20, 117, lx + 3, 117], toeGrad, INK, 1.25);
      c.strokeStyle = '#fff0c4';
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(lx + 4, 112.4);
      c.lineTo(lx + 19, 112.4);
      c.stroke();
    }

    // Massive chiseled sandstone torso
    const torsoPts = [12, 39, 28, 25, 100, 25, 116, 41, 118, 103, 100, 112, 28, 112, 9, 100];
    const tg = c.createLinearGradient(14, 22, 112, 110);
    tg.addColorStop(0, '#967652');
    tg.addColorStop(0.45, '#66503e');
    tg.addColorStop(0.85, '#42332d');
    tg.addColorStop(1, '#2a2020');
    poly(c, torsoPts, tg, INK, 2.2);

    // Subtle stone battle cracks on chest
    clipPoly(c, torsoPts, () => {
      c.strokeStyle = 'rgba(28, 20, 22, 0.55)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(38, 86);
      c.lineTo(44, 96);
      c.lineTo(39, 104);
      c.moveTo(92, 68);
      c.lineTo(86, 78);
      c.stroke();
    });

    // Forged bronze shoulder pauldrons with warm beveled sheen
    for (const [pts, topPts, rx] of [
      [[10, 44, 26, 30, 42, 38, 41, 66, 16, 77, 8, 65], [13, 44, 26, 33.5, 37.5, 40, 34, 52, 14, 56], 21],
      [[118, 44, 102, 30, 86, 38, 87, 66, 112, 77, 120, 65], [115, 44, 102, 33.5, 90.5, 40, 94, 52, 114, 56], 107],
    ] as const) {
      const pg = c.createLinearGradient(pts[0], 30, pts[8], 76);
      pg.addColorStop(0, '#c29864');
      pg.addColorStop(0.55, '#8a6642');
      pg.addColorStop(1, '#4f3829');
      poly(c, [...pts], pg, INK, 1.9);
      const hg = c.createLinearGradient(topPts[0], 33, topPts[6], 56);
      hg.addColorStop(0, '#f5d59c');
      hg.addColorStop(1, '#be955c');
      poly(c, [...topPts], hg, '#755333', 1.1);
      rivet(c, rx, 46, 2.0);
    }

    // Heavy beveled siege helm
    const headPts = [31, 24, 43, 12, 85, 12, 97, 25, 93, 68, 78, 81, 48, 81, 33, 66];
    const hdg = c.createLinearGradient(32, 12, 94, 80);
    hdg.addColorStop(0, '#d4aa6e');
    hdg.addColorStop(0.5, '#a87f4c');
    hdg.addColorStop(1, '#61452e');
    poly(c, headPts, hdg, INK, 2.0);
    const browGrad = c.createLinearGradient(36, 15, 90, 38);
    browGrad.addColorStop(0, '#f7d89e');
    browGrad.addColorStop(1, '#c99f65');
    poly(c, [35, 25, 45, 15.5, 83, 15.5, 92, 25, 82, 38, 46, 38], browGrad, '#87633b', 1.2);
    poly(c, [84, 38, 94, 27, 90, 65, 77, 76, 75, 46], 'rgba(72, 48, 32, 0.55)', INK, 0);

    // Glowing cyan furnace eyes & riveted jaw grate
    glowEye(c, 48, 49, 5, 6, '#9cf6ff', 'rgba(126, 236, 255, 0.72)');
    glowEye(c, 79, 49, 5, 6, '#9cf6ff', 'rgba(126, 236, 255, 0.72)');
    c.strokeStyle = '#4e3524';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(37, 36);
    c.lineTo(54, 41);
    c.moveTo(91, 36);
    c.lineTo(74, 41);
    c.stroke();

    poly(c, [43, 65, 85, 65, 80, 78, 48, 78], '#3b2b22', INK, 1.75);
    c.strokeStyle = '#dfb87d';
    c.lineWidth = 2.1;
    for (const gx of [51, 59, 67, 75]) {
      c.beginPath();
      c.moveTo(gx, 67.5);
      c.lineTo(gx, 75.5);
      c.stroke();
    }

    // Colossal riveted siege gauntlets (omitted on armless -torso so articulated arms move independently)
    if (includeFocus) {
      paintMeleeArmCanvas(c, 'brute', 'normal', 'left');
      paintMeleeArmCanvas(c, 'brute', 'normal', 'right');
    }

    // Reinforced war-belt buckle & glowing turquoise keystone core
    poly(c, [44, 83, 84, 83, 80, 106, 64, 111.5, 48, 106], '#594a3f', INK, 1.9);
    poly(c, [48, 86, 80, 86, 76, 102, 52, 102], '#c49b63', '#6b4e32', 1.25);
    jewel(c, 64, 95, 11.2, '#62ced9', '#dcfeff', 'rgba(118, 234, 250, 0.65)');
  } else if (kind === 'whirlwind') {
    // Compact armored blade-spinner mob: gunmetal-steel horned helm, burnt-orange war-sash,
    // riveted iron greaves & separate twin curved war-cleaver arms.
    // Legs kept cleanly inside ENEMY_LEGS.whirlwind (y>=98, left 31..61 pivot 46, right 67..97 pivot 82).
    for (const [cx, flip] of [[46, -1], [82, 1]] as const) {
      const lg = c.createLinearGradient(cx - 9, 95, cx + 9, 121);
      lg.addColorStop(0, '#8590a3');
      lg.addColorStop(0.55, '#464d5e');
      lg.addColorStop(1, '#232633');
      poly(c, [cx - 9, 95, cx + 9, 95, cx + 8.5, 113, cx + 11 * flip, 120, cx - 10 * flip, 120, cx - 8.5, 113], lg, INK, 1.85);
      // Warm bronze boot cuff
      poly(c, [cx - 7, 111, cx + 7, 111, cx + 7, 116, cx - 7, 116], '#c99459', INK, 1.2);
    }

    // Compact riveted iron-plate torso with fiery burnt-orange berserker sash
    const torsoPts = [30, 56, 36, 40, 92, 40, 98, 56, 93, 89, 79, 99, 49, 99, 35, 89];
    const tg = c.createLinearGradient(30, 40, 96, 98);
    tg.addColorStop(0, '#8d97ab');
    tg.addColorStop(0.45, '#52596b');
    tg.addColorStop(0.85, '#313545');
    tg.addColorStop(1, '#1e202c');
    poly(c, torsoPts, tg, INK, 2.0);

    clipPoly(c, torsoPts, () => {
      // Diagonal crimson-orange war-tabard sash across chest
      const sash = c.createLinearGradient(36, 54, 92, 92);
      sash.addColorStop(0, '#ff8e4a');
      sash.addColorStop(0.55, '#c94932');
      sash.addColorStop(1, '#6e2124');
      poly(c, [34, 62, 54, 56, 96, 82, 86, 96, 32, 74], sash, INK, 1.4);
      c.strokeStyle = '#ffd599';
      c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(38, 65); c.lineTo(90, 86); c.stroke();
      // Cool metallic specular edge on left chest
      poly(c, [35, 44, 52, 42, 48, 86, 34, 80], 'rgba(218, 232, 255, 0.22)', INK, 0);
    });

    // Forged steel belt buckle & shoulder collar bolts
    poly(c, [44, 85, 84, 85, 81, 96, 47, 96], '#3a3442', INK, 1.6);
    poly(c, [57, 84, 71, 84, 69, 97, 59, 97], '#e0b06e', INK, 1.3);
    rivet(c, 39, 54, 1.9);
    rivet(c, 89, 54, 1.9);

    // Twin short iron battle horns flanking the domed steel war-helm
    for (const side of [-1, 1] as const) {
      const bx = 64 + side * 22;
      const hg = c.createLinearGradient(bx, 34, bx + side * 18, 12);
      hg.addColorStop(0, '#464d5e');
      hg.addColorStop(0.5, '#b8c3d4');
      hg.addColorStop(1, '#f4f8ff');
      poly(c, [bx, 39, bx + side * 18, 14, bx + side * 6, 23, bx - side * 7, 30], hg, INK, 1.8);
    }

    // Domed burnished-steel berserker war-helm + glowing fiery visor slit
    const helmPts = [34, 48, 41, 25, 64, 18, 87, 25, 94, 48, 85, 64, 43, 64];
    const hdg = c.createRadialGradient(55, 30, 4, 64, 42, 34);
    hdg.addColorStop(0, '#c4cedf');
    hdg.addColorStop(0.45, '#6a7387');
    hdg.addColorStop(0.85, '#3b4052');
    hdg.addColorStop(1, '#232636');
    poly(c, helmPts, hdg, INK, 2.0);
    // Central bronze helm ridge
    poly(c, [59, 19, 69, 19, 67, 41, 61, 41], '#e6b873', INK, 1.3);
    // Recessed dark visor & blazing amber-orange berserker eyes
    poly(c, [41, 44, 64, 48, 87, 44, 83, 57, 64, 60, 45, 57], '#191622', '#aeb9cc', 1.4);
    glowEye(c, 52.5, 51, 4.6, 3.8, '#ffae4a', 'rgba(255, 144, 58, 0.8)', true);
    glowEye(c, 75.5, 51, 4.6, 3.8, '#ffae4a', 'rgba(255, 144, 58, 0.8)', true);

    if (includeFocus) {
      paintMeleeArmCanvas(c, 'whirlwind', 'normal', 'left');
      paintMeleeArmCanvas(c, 'whirlwind', 'normal', 'right');
    }
  } else if (kind === 'burrower') {
    // Horizontal ground-crawling segmented sandworm portrait (tail on left -> ringed body -> toothed head on right)
    c.fillStyle = 'rgba(26, 16, 12, 0.48)';
    c.beginPath();
    c.ellipse(64, 96, 48, 11, 0, 0, Math.PI * 2);
    c.fill();
    const parts: ['tail' | 'seg' | 'head', number, number, number][] = [
      ['tail', 22, 82, 0.78],
      ['seg', 40, 80, 0.88],
      ['seg', 58, 74, 0.96],
      ['seg', 76, 78, 1.0],
      ['head', 96, 78, 1.08],
    ];
    for (const [part, px, py, sc] of parts) {
      c.save();
      c.translate(px, py);
      c.scale(sc, sc);
      c.translate(-32, -32);
      paintWormSegmentCanvas(c, part, 'normal');
      c.restore();
    }
  } else if (kind === 'hook') {
    // Floating wrought-iron Chain Warden construct: forged indigo-iron mantle, shackle pauldrons,
    // glowing amber cage-lock chest core, hooded iron visor & floating chain-hook focus!
    c.fillStyle = 'rgba(16, 18, 30, 0.45)';
    c.beginPath();
    c.ellipse(64, 111, 28, 7.5, 0, 0, Math.PI * 2);
    c.fill();

    // Tattered dark-iron chain mantle floating above ground
    const bodyPts = [33, 98, 39, 44, 64, 26, 89, 44, 95, 98, 76, 108, 64, 101, 52, 108];
    const bg = c.createLinearGradient(34, 30, 94, 106);
    bg.addColorStop(0, '#727c96');
    bg.addColorStop(0.45, '#43495e');
    bg.addColorStop(0.82, '#272a3b');
    bg.addColorStop(1, '#151724');
    poly(c, bodyPts, bg, INK, 2.0);

    clipPoly(c, bodyPts, () => {
      // Vertical iron rib plates & metallic highlight
      poly(c, [42, 46, 56, 40, 52, 98, 36, 94], 'rgba(196, 210, 240, 0.2)', INK, 0);
      // Heavy iron chest harness straps
      c.strokeStyle = '#1f2230';
      c.lineWidth = 4.2;
      c.beginPath(); c.moveTo(36, 58); c.lineTo(92, 84); c.moveTo(92, 58); c.lineTo(36, 84); c.stroke();
      c.strokeStyle = '#9aa6bf';
      c.lineWidth = 1.4;
      c.stroke();
    });

    // Heavy iron shackle rings hanging from both shoulders
    for (const side of [-1, 1] as const) {
      const sx = 64 + side * 30;
      poly(c, [sx - 9, 48, sx + 9, 48, sx + 11, 66, sx - 11, 66], '#5a627a', INK, 1.8);
      rivet(c, sx, 56, 2.1);
      c.strokeStyle = INK;
      c.lineWidth = 4.4;
      c.beginPath();
      c.arc(sx, 71, 6.5, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = '#c8d2e6';
      c.lineWidth = 1.8;
      c.stroke();
    }

    // Iron cage-helm & blazing amber warden visor
    const helmPts = [40, 46, 46, 23, 64, 15, 82, 23, 88, 46, 78, 58, 50, 58];
    const hg = c.createRadialGradient(56, 28, 3, 64, 38, 30);
    hg.addColorStop(0, '#a4b0c9');
    hg.addColorStop(0.5, '#545c73');
    hg.addColorStop(1, '#222536');
    poly(c, helmPts, hg, INK, 2.0);
    poly(c, [46, 39, 82, 39, 78, 51, 50, 51], '#171522', '#aeb9cf', 1.45);
    glowEye(c, 56, 45, 4.2, 3.2, '#ffb552', 'rgba(255, 162, 64, 0.85)', true);
    glowEye(c, 72, 45, 4.2, 3.2, '#ffb552', 'rgba(255, 162, 64, 0.85)', true);

    // Central iron keyhole lock core glowing warm amber
    poly(c, [54, 67, 74, 67, 71, 86, 57, 86], '#3a3f54', INK, 1.65);
    jewel(c, 64, 76, 6.4, '#ff9e42', '#fff2cc', 'rgba(255, 168, 72, 0.78)');

    if (includeFocus) paintCoreEnemyFocusCanvas(c, 'hook', 'normal');
  } else {
    // Artillery: levitating astral chronomancer with layered sapphire vestments & twin hand foci.
    c.fillStyle = 'rgba(20, 16, 36, 0.45)';
    c.beginPath();
    c.ellipse(64, 108, 34, 8, 0, 0, Math.PI * 2);
    c.fill();

    // Layered ceremonial sapphire robes
    const robePts = [29, 101, 41, 47, 64, 29, 87, 47, 101, 101, 79, 111, 51, 111];
    const ag = c.createLinearGradient(30, 34, 98, 109);
    ag.addColorStop(0, '#9699db');
    ag.addColorStop(0.45, '#595c96');
    ag.addColorStop(0.85, '#343666');
    ag.addColorStop(1, '#1e2042');
    poly(c, robePts, ag, INK, 2.0);

    clipPoly(c, robePts, () => {
      poly(c, [42, 48, 64, 33, 79, 50, 68, 98, 49, 99], 'rgba(176, 180, 240, 0.45)', INK, 0);
      poly(c, [72, 48, 88, 52, 95, 102, 74, 108], 'rgba(22, 24, 52, 0.45)', INK, 0);
      // Starlight gold chevron embroidery
      c.strokeStyle = '#f2d89c';
      c.lineWidth = 2.0;
      c.beginPath();
      c.moveTo(45, 84);
      c.lineTo(64, 102);
      c.lineTo(83, 84);
      c.stroke();
      c.strokeStyle = 'rgba(242, 216, 156, 0.45)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(48, 92);
      c.lineTo(64, 107);
      c.lineTo(80, 92);
      c.stroke();
    });

    // Structured astral shoulder plates
    poly(c, [37, 56, 53, 60, 48, 79, 31, 75], '#6367a0', INK, 1.75);
    poly(c, [75, 60, 91, 56, 97, 75, 80, 79], '#4d5185', INK, 1.75);
    rivet(c, 44, 63, 1.8);
    rivet(c, 84, 63, 1.8);
    rivet(c, 64, 99, 1.8);

    // Deep starry hood interior & luminous starlight eyes
    c.fillStyle = '#19172e';
    c.strokeStyle = '#d4c4ff';
    c.lineWidth = 1.65;
    c.beginPath();
    c.ellipse(64, 48, 18, 13, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    glowEye(c, 56, 48, 3.6, 3.2, '#f2e2ff', 'rgba(208, 186, 255, 0.78)');
    glowEye(c, 72, 48, 3.6, 3.2, '#f2e2ff', 'rgba(208, 186, 255, 0.78)');
    jewel(c, 64, 78, 7.2, '#ab8ef0', '#f0e4ff', 'rgba(186, 156, 255, 0.52)');

    // Twin levitating hand crystal foci
    for (const hx of [24.5, 103.5]) {
      c.strokeStyle = '#e6d2ff';
      c.lineWidth = 1.55;
      c.beginPath();
      c.ellipse(hx, 67, 13, 6.2, 0, 0, Math.PI * 2);
      c.stroke();
      jewel(c, hx, 67, 9.2, '#9e82de', '#f2e4ff', 'rgba(190, 158, 255, 0.62)');
    }

    if (includeFocus) paintCoreEnemyFocusCanvas(c, 'artillery', 'normal');
  }
}

/** Paint full core enemy artwork (body + any static focus) for previews and portraits. */
export function paintCoreEnemyCanvas(c: Ctx, kind: 'chaser' | 'swift' | 'ranged' | 'brute' | 'artillery' | 'whirlwind' | 'burrower' | 'hook'): void {
  paintCoreEnemyBodyCanvas(c, kind, true);
}

/** Paint Triple-Sigil Artillery body without the animated overhead triple-crystal focus. */
export function paintTripleArtilleryBodyCanvas(c: Ctx, includeFocus = true): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  c.fillStyle = 'rgba(20, 14, 34, 0.5)';
  c.beginPath();
  c.ellipse(64, 108, 35, 8.2, 0, 0, Math.PI * 2);
  c.fill();

  // Deep royal-plum ceremonial vestments
  const robePts = [30, 101, 42, 48, 64, 34, 86, 48, 100, 101, 78, 111, 50, 111];
  const rg = c.createLinearGradient(30, 36, 98, 109);
  rg.addColorStop(0, '#aa74c9');
  rg.addColorStop(0.5, '#60418a');
  rg.addColorStop(0.85, '#372459');
  rg.addColorStop(1, '#21153b');
  poly(c, robePts, rg, INK, 2.0);

  clipPoly(c, robePts, () => {
    poly(c, [42, 52, 62, 38, 64, 98, 46, 104], 'rgba(210, 162, 236, 0.45)', INK, 0);
    poly(c, [66, 40, 84, 53, 91, 104, 70, 103], 'rgba(30, 18, 52, 0.52)', INK, 0);
    c.strokeStyle = '#f5d29c';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(46, 81);
    c.lineTo(64, 97);
    c.lineTo(82, 81);
    c.stroke();
  });

  // Forged gilded 3-pronged astral crown
  const cg = c.createLinearGradient(36, 15, 92, 42);
  cg.addColorStop(0, '#ffe8b0');
  cg.addColorStop(0.55, '#cf9f5f');
  cg.addColorStop(1, '#7a5632');
  poly(c, [42, 41, 35, 22, 52, 30, 64, 14.5, 76, 30, 93, 22, 86, 41, 64, 36], cg, INK, 1.85);
  poly(c, [46, 38, 40, 26, 54, 33, 64, 19.5, 74, 33, 88, 26, 82, 38], '#ffebb8', INK, 0);

  // Hood shadow & rose-starlight eyes
  c.fillStyle = '#19132a';
  c.strokeStyle = '#f5c2ec';
  c.lineWidth = 1.6;
  c.beginPath();
  c.ellipse(64, 53, 17, 12, 0, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  glowEye(c, 56, 53, 3.6, 3.1, '#ffd8f4', 'rgba(255, 168, 226, 0.82)');
  glowEye(c, 72, 53, 3.6, 3.1, '#ffd8f4', 'rgba(255, 168, 226, 0.82)');

  for (const hx of [25.5, 102.5]) {
    jewel(c, hx, 68, 8.5, '#c890e6', '#f9e4ff', 'rgba(212, 154, 245, 0.52)');
  }
  jewel(c, 64, 78, 7.6, '#e2a0f4', '#fff2ff', 'rgba(234, 168, 255, 0.56)');

  if (includeFocus) paintCoreEnemyFocusCanvas(c, 'artillery', 'triple');
}

/** Paint upgraded Triple-Sigil Artillery composite on a fresh logical 128×128 Canvas. */
export function paintTripleArtilleryCanvas(c: Ctx): void {
  paintTripleArtilleryBodyCanvas(c, true);
}

/** Paint upgraded variant overlays directly onto the cloned base Canvas (128×128 logical space). */
export function paintVariantDetails(ctx: Ctx, variant: EnemyVariant, includeFocus = true): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (variant === 'splitter') {
    // Glowing bioluminescent teal spore bulbs on compact imp crown + radiant vertical fission crack
    for (const [x, y] of [[42, 24], [86, 24]] as const) {
      const aura = ctx.createRadialGradient(x, y, 2, x, y, 16);
      aura.addColorStop(0, 'rgba(116, 255, 214, 0.78)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();

      const bulb = ctx.createRadialGradient(x - 2.6, y - 3.4, 1, x, y, 9.8);
      bulb.addColorStop(0, '#f4fffb');
      bulb.addColorStop(0.5, '#64ecc6');
      bulb.addColorStop(1, '#1c665d');
      ctx.fillStyle = bulb;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      ctx.arc(x, y, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.beginPath();
      ctx.ellipse(x - 3.2, y - 3.6, 2.7, 1.5, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(64, 30);
    ctx.lineTo(60, 50);
    ctx.lineTo(67, 72);
    ctx.lineTo(63, 94);
    ctx.strokeStyle = 'rgba(116, 255, 214, 0.65)';
    ctx.lineWidth = 8.2;
    ctx.stroke();
    ctx.strokeStyle = '#194540';
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.strokeStyle = '#c8ffe8';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    for (const [x, y] of [[46, 103], [82, 103]]) {
      ctx.fillStyle = '#92fae0';
      ctx.beginPath();
      ctx.ellipse(x, y, 4.2, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (includeFocus) {
      paintMeleeArmCanvas(ctx, 'chaser', 'splitter', 'left');
      paintMeleeArmCanvas(ctx, 'chaser', 'splitter', 'right');
    }
  } else if (variant === 'dasher') {
    // Blazing forged-amber charging horn on compact dart-imp brow + kinetic speed chevrons
    const hg = ctx.createLinearGradient(52, 4, 76, 30);
    hg.addColorStop(0, '#fff7cc');
    hg.addColorStop(0.45, '#ff943d');
    hg.addColorStop(1, '#9e3522');
    poly(ctx, [51, 28, 64, 4, 77, 28, 64, 34], hg, INK, 1.9);
    poly(ctx, [57, 26, 64, 8.5, 71, 26], '#ffebb3', INK, 0);
    for (const y of [76, 89]) {
      ctx.strokeStyle = 'rgba(255, 146, 62, 0.72)';
      ctx.lineWidth = 6.0;
      ctx.beginPath();
      ctx.moveTo(49, y);
      ctx.lineTo(64, y - 8);
      ctx.lineTo(79, y);
      ctx.stroke();
      ctx.strokeStyle = '#ffebb3';
      ctx.lineWidth = 2.3;
      ctx.stroke();
    }
    if (includeFocus) {
      paintMeleeArmCanvas(ctx, 'swift', 'dasher', 'left');
      paintMeleeArmCanvas(ctx, 'swift', 'dasher', 'right');
    }
  } else if (variant === 'volley') {
    if (includeFocus) {
      for (const [x, y] of [[90, 20], [107.5, 6.5], [121, 20]]) {
        jewel(ctx, x, y, 7.6, '#ff6ec4', '#ffe4f7', 'rgba(255, 126, 206, 0.78)');
      }
    }
    ctx.strokeStyle = '#ffb8e8';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(33, 86);
    ctx.lineTo(46, 92);
    ctx.lineTo(59, 86);
    ctx.stroke();
    for (const x of [39, 46, 53]) {
      ctx.fillStyle = '#ffe4f6';
      ctx.beginPath();
      ctx.arc(x, 93, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (variant === 'guardian') {
    if (includeFocus) {
      paintMeleeArmCanvas(ctx, 'brute', 'guardian', 'left');
    }
    // Reinforced steel brow crest
    const bp = ctx.createLinearGradient(45, 12, 83, 19);
    bp.addColorStop(0, '#d2f2ff');
    bp.addColorStop(1, '#6f9cb5');
    poly(ctx, [45, 12, 83, 12, 79, 19, 49, 19], bp, INK, 1.75);
    ctx.strokeStyle = '#f0fcff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(49, 14.5);
    ctx.lineTo(79, 14.5);
    ctx.stroke();
  } else if (variant === 'gale') {
    // Storm-cyan tempest crest crowning the helm + glowing gale chest rune
    const cg = ctx.createLinearGradient(48, 3, 80, 26);
    cg.addColorStop(0, '#ebffff');
    cg.addColorStop(0.5, '#62e0f5');
    cg.addColorStop(1, '#266987');
    poly(ctx, [49, 23, 64, 3, 79, 23, 64, 28], cg, INK, 1.85);
    poly(ctx, [56, 21, 64, 8, 72, 21], '#e6ffff', INK, 0);
    jewel(ctx, 64, 74, 7.2, '#5ce0f5', '#ebffff', 'rgba(116, 240, 255, 0.78)');
    if (includeFocus) {
      paintMeleeArmCanvas(ctx, 'whirlwind', 'gale', 'left');
      paintMeleeArmCanvas(ctx, 'whirlwind', 'gale', 'right');
    }
  } else if (variant === 'spine') {
    // Repaint portrait cleanly as horizontal crystalline jade-spine sandworm
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(14, 22, 28, 0.5)';
    ctx.beginPath();
    ctx.ellipse(64, 96, 48, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    const parts: ['tail' | 'seg' | 'head', number, number, number][] = [
      ['tail', 22, 82, 0.78],
      ['seg', 40, 80, 0.88],
      ['seg', 58, 74, 0.96],
      ['seg', 76, 78, 1.0],
      ['head', 96, 78, 1.08],
    ];
    for (const [part, px, py, sc] of parts) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(sc, sc);
      ctx.translate(-32, -32);
      paintWormSegmentCanvas(ctx, part, 'spine');
      ctx.restore();
    }
  } else if (variant === 'tether') {
    // Twin lightning-coil conductor pylons crowning the helm + electric cyan chest core
    for (const side of [-1, 1] as const) {
      const bx = 64 + side * 16;
      const cg = ctx.createLinearGradient(bx, 22, bx + side * 12, 4);
      cg.addColorStop(0, '#364d6e');
      cg.addColorStop(0.55, '#6ce8ff');
      cg.addColorStop(1, '#edffff');
      poly(ctx, [bx - 4, 24, bx + side * 12, 5, bx + 5, 22], cg, INK, 1.6);
    }
    // Electric arc bridging the twin helm pylons
    ctx.strokeStyle = '#9cf5ff';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(49, 10); ctx.lineTo(58, 15); ctx.lineTo(66, 9); ctx.lineTo(79, 10);
    ctx.stroke();
    jewel(ctx, 64, 76, 6.8, '#58e8ff', '#ebffff', 'rgba(104, 240, 255, 0.85)');
    if (includeFocus) paintCoreEnemyFocusCanvas(ctx, 'hook', 'tether');
  }
}

/** Retained for compatibility; CharacterTextures now invokes paintCoreEnemyCanvas directly. */
export function paintEnemyDetails(_g: Phaser.GameObjects.Graphics, _kind: EnemyKind): void {
  // No-op: core enemy artwork is painted via Canvas 2D in paintCoreEnemyCanvas.
}
