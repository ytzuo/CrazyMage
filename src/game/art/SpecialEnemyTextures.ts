import type Phaser from 'phaser';

type Ctx = CanvasRenderingContext2D;
const INK = '#1b1926';

function poly(c: Ctx, pts: number[], fill: string | CanvasGradient, stroke = INK, lw = 2): void {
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

function rivet(c: Ctx, x: number, y: number, r = 1.9): void {
  c.fillStyle = '#241d26';
  c.beginPath();
  c.arc(x, y + 0.6, r + 0.5, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ecc88d';
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function plasmaCore(c: Ctx, x: number, y: number, r: number, inner: string, mid: string, outerGlow: string): void {
  const halo = c.createRadialGradient(x, y, r * 0.2, x, y, r + 13);
  halo.addColorStop(0, outerGlow);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = halo;
  c.beginPath();
  c.arc(x, y, r + 13, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = INK;
  c.beginPath();
  c.arc(x, y, r + 3.2, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#ecc88d';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, r + 2, 0, Math.PI * 2);
  c.stroke();

  const orb = c.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.35, inner);
  orb.addColorStop(1, mid);
  c.fillStyle = orb;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function magmaCrack(c: Ctx, pts: number[]): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = 'rgba(255, 92, 48, 0.6)';
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = '#ff9d57';
  c.lineWidth = 2.2;
  c.stroke();
  c.strokeStyle = '#fff2c2';
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

/** Paint upgraded Canvas 2D artwork for Bomber / Chain Bomber / Priest / Ward Priest (128×128). */
export function paintSpecialEnemyCanvas(c: Ctx, kind: 'bomber' | 'priest', variant: 'normal' | 'chain' | 'ward'): void {
  c.lineJoin = 'round';
  c.lineCap = 'round';

  if (kind === 'bomber') {
    // Chain variant: flared molten blast fins along shoulders
    if (variant === 'chain') {
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const x = 64 + side * (31 + i * 5.5), y = 30 + i * 12;
          poly(c, [x, y, x + side * 17, y - 13, x + side * 14, y + 9, x, y + 15], '#59423d', INK, 2);
          c.strokeStyle = '#ff9852';
          c.lineWidth = 2.4;
          c.beginPath();
          c.moveTo(x + side * 2, y + 2);
          c.lineTo(x + side * 12, y - 6);
          c.stroke();
        }
      }
    }

    // Sturdy boiler feet kept inside ENEMY_LEGS.bomber (y>=104, left 33..58 pivot 46, right 72..97 pivot 84)
    for (const x of [35, 74]) {
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(x, 96, 21, 23, 5);
      c.fill();
      const fg = c.createLinearGradient(x, 98, x + 19, 116);
      fg.addColorStop(0, '#c2936b');
      fg.addColorStop(1, '#6b4d3e');
      c.fillStyle = fg;
      c.beginPath();
      c.roundRect(x + 2, 98, 17, 17, 3);
      c.fill();
      c.strokeStyle = '#f0cc96';
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(x + 4, 110);
      c.lineTo(x + 17, 110);
      c.stroke();
    }

    // Heavy riveted bronze-iron boiler hull
    const hg = c.createLinearGradient(32, 34, 96, 102);
    hg.addColorStop(0, '#cf9b6e');
    hg.addColorStop(0.5, '#966446');
    hg.addColorStop(1, '#543831');
    poly(c, [31, 42, 47, 32, 81, 32, 97, 42, 94, 93, 79, 105, 49, 105, 34, 92], hg, INK, 2.4);
    poly(c, [37, 45, 51, 38, 51, 94, 38, 86], '#e0b082', '#704b38', 1.2);
    poly(c, [81, 39, 92, 47, 88, 90, 75, 98], '#5e3f35', '#422c26', 1.2);

    // Armored piston arms with bronze shoulder bolts
    for (const x of [17, 91]) {
      c.fillStyle = INK;
      c.beginPath();
      c.roundRect(x, 51, 20, 44, 7);
      c.fill();
      const ag = c.createLinearGradient(x + 2, 53, x + 18, 92);
      ag.addColorStop(0, '#d9ab7b');
      ag.addColorStop(0.6, '#9c6d4e');
      ag.addColorStop(1, '#593d35');
      c.fillStyle = ag;
      c.beginPath();
      c.roundRect(x + 2, 53, 16, 38, 5);
      c.fill();
      c.strokeStyle = '#3b2c2a';
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(x + 2, 69);
      c.lineTo(x + 18, 69);
      c.stroke();
      rivet(c, x + 10, 60, 2.4);
    }

    // Iron furnace helm & glowing visor eyes
    poly(c, [42, 23, 50, 11, 78, 11, 86, 23, 82, 40, 46, 40], '#7a5846', INK, 2.2);
    poly(c, [47, 15, 76, 15, 81, 21, 47, 21], '#b88c66', INK, 0);
    c.fillStyle = '#18141e';
    c.beginPath();
    c.roundRect(49, 21, 30, 10, 3);
    c.fill();
    for (const ex of [56, 72]) {
      const eg = c.createRadialGradient(ex, 26, 1, ex, 26, 8);
      eg.addColorStop(0, '#fff2b5');
      eg.addColorStop(0.5, 'rgba(255, 162, 72, 0.65)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = eg;
      c.beginPath();
      c.arc(ex, 26, 8, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffe599';
      c.fillRect(ex - 3.5, 24, 7, 4);
    }

    // Glowing heat fractures across hull
    magmaCrack(c, [44, 49, 39, 64, 46, 75]);
    magmaCrack(c, [81, 85, 86, 95]);
    for (const [rx, ry] of [[44, 41], [84, 41], [44, 95], [84, 95]]) rivet(c, rx, ry, 1.8);

    // Volatile plasma core(s)
    if (variant === 'chain') {
      plasmaCore(c, 64, 54, 10, '#ffe89c', '#ff6a33', 'rgba(255, 118, 56, 0.72)');
      plasmaCore(c, 64, 83, 10, '#ffe89c', '#ff6a33', 'rgba(255, 118, 56, 0.72)');
    } else {
      plasmaCore(c, 64, 69, 16.5, '#ffeaa6', '#ff6c36', 'rgba(255, 126, 58, 0.8)');
    }
  } else {
    // Priest & Ward Priest: jade-emerald & antique-gold ceremonial arcane priest
    if (variant === 'ward') {
      const wg = c.createLinearGradient(12, 10, 116, 58);
      wg.addColorStop(0, '#f2d590');
      wg.addColorStop(0.5, '#c49b56');
      wg.addColorStop(1, '#856436');
      poly(c, [10, 51, 64, 7, 118, 51, 98, 60, 64, 29, 30, 60], wg, INK, 2.2);
      poly(c, [19, 50, 64, 14, 109, 50, 99, 54, 64, 24, 29, 54], '#fae2a7', INK, 0);
    }

    // Flowing teal-emerald robes
    const rg = c.createLinearGradient(34, 42, 94, 114);
    rg.addColorStop(0, '#4ca393');
    rg.addColorStop(0.5, '#256163');
    rg.addColorStop(1, '#14343f');
    poly(c, [46, 42, 82, 42, 89, 79, 98, 108, 78, 102, 64, 118, 50, 102, 30, 108, 40, 78], rg, INK, 2.2);
    poly(c, [44, 48, 61, 61, 55, 100, 39, 105], '#6bc4ab', '#2a6b68', 1.3);
    poly(c, [74, 52, 83, 50, 87, 97, 69, 107, 65, 76], '#173b47', '#102933', 1.1);

    // Antique gold ceremonial stole & hem
    c.strokeStyle = '#ebd08f';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(46, 62);
    c.lineTo(41, 100);
    c.moveTo(80, 64);
    c.lineTo(86, 100);
    c.stroke();

    // Shoulder mantle pieces
    poly(c, [28, 57, 43, 52, 46, 75, 34, 80, 23, 68], '#4f9c8e', INK, 2);
    poly(c, [85, 52, 100, 57, 105, 68, 94, 80, 82, 75], '#42877c', INK, 2);

    // Hood & sculpted ivory-gold ritual mask
    const hg = c.createLinearGradient(42, 12, 88, 58);
    hg.addColorStop(0, '#5bb5a2');
    hg.addColorStop(0.6, '#2e6d70');
    hg.addColorStop(1, '#1b474f');
    poly(c, [38, 37, 46, 18, 64, 10, 82, 18, 90, 37, 79, 59, 49, 59], hg, INK, 2.2);
    const mg = c.createLinearGradient(50, 24, 76, 52);
    mg.addColorStop(0, '#faf0d2');
    mg.addColorStop(0.6, '#e3cfa0');
    mg.addColorStop(1, '#b59a68');
    poly(c, [48, 34, 64, 22, 80, 34, 73, 52, 55, 52], mg, INK, 1.8);

    // Luminous aqua mask eyes
    for (const ex of [56, 72]) {
      const eg = c.createRadialGradient(ex, 38, 1, ex, 38, 7);
      eg.addColorStop(0, 'rgba(138, 255, 236, 0.75)');
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = eg;
      c.beginPath();
      c.arc(ex, 38, 7, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#183f44';
      c.beginPath();
      c.ellipse(ex, 38, 3.2, 4.4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#9efff0';
      c.beginPath();
      c.arc(ex, 37.5, 2, 0, Math.PI * 2);
      c.fill();
    }

    // Gold collar & emerald reliquary gem
    c.strokeStyle = '#ebd08f';
    c.lineWidth = 2.2;
    c.beginPath();
    c.moveTo(44, 56);
    c.lineTo(64, 68);
    c.lineTo(84, 56);
    c.stroke();
    poly(c, [64, 60, 71, 68, 64, 76, 57, 68], '#68e8c4', INK, 1.6);
    poly(c, [64, 62, 68, 68, 64, 73, 60, 68], '#d8fff4', INK, 0);

    if (variant === 'ward') {
      for (const [x, y] of [[21, 40], [107, 40], [64, 9]]) {
        plasmaCore(c, x, y, 6.5, '#d6fff4', '#38c79e', 'rgba(110, 245, 206, 0.72)');
      }
      c.strokeStyle = '#a8f5de';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(37, 88);
      c.lineTo(64, 105);
      c.lineTo(91, 88);
      c.stroke();
    } else {
      c.strokeStyle = 'rgba(218, 224, 166, 0.75)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(93, 40, 17, 11, -0.2, 0, Math.PI * 2);
      c.stroke();
      plasmaCore(c, 106, 38, 8, '#d8fff4', '#38c79e', 'rgba(110, 245, 206, 0.78)');
    }
  }
}

/** Four distinct cached silhouettes, each 128×128; no external image downloads. */
export function prepareSpecialEnemyTextures(scene: Phaser.Scene): void {
  for (const [kind, variant] of [['bomber', 'normal'], ['bomber', 'chain'], ['priest', 'normal'], ['priest', 'ward']] as const) {
    const key = `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, 128, 128)!;
    paintSpecialEnemyCanvas(tex.context, kind, variant);
    tex.refresh();
  }
}
