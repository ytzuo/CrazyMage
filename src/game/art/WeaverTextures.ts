import type Phaser from 'phaser';
type Context = CanvasRenderingContext2D;

const INK = '#1c182a';

function shard(c: Context, points: number[], fill: string | CanvasGradient, stroke = INK, lw = 2): void {
  c.fillStyle = fill;
  c.strokeStyle = stroke;
  c.lineWidth = lw;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fill();
  if (lw > 0) c.stroke();
}

function riftCrack(c: Context, pts: number[], outer: string, mid: string): void {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = outer;
  c.lineWidth = 5;
  c.stroke();
  c.strokeStyle = mid;
  c.lineWidth = 2.2;
  c.stroke();
  c.strokeStyle = '#fff0ff';
  c.lineWidth = 1;
  c.stroke();
  c.restore();
}

/** Shared Rift Weaver textures are rasterized once; combat only transforms cached images. */
export function prepareWeaverTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, paint: (c: Context) => void) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    paint(t.context);
    t.refresh();
  };

  for (const enraged of [false, true]) {
    make(enraged ? 'weaver-torso-enraged' : 'weaver-torso', 128, 128, (c) => {
      c.lineJoin = 'round';
      c.lineCap = 'round';
      const glowRim = enraged ? '#f08cff' : '#c9a4ff';

      // Flowing royal-void mantle with smooth velvet shading
      const cloak = c.createLinearGradient(36, 46, 92, 106);
      cloak.addColorStop(0, enraged ? '#71437d' : '#65508a');
      cloak.addColorStop(0.55, enraged ? '#462857' : '#40325e');
      cloak.addColorStop(1, '#211936');
      shard(c, [37, 53, 53, 46, 75, 46, 93, 54, 87, 78, 80, 93, 72, 105, 53, 100, 42, 85], cloak, INK, 2.2);

      // Shoulder mantle bevels & gilded silver-violet trim
      shard(c, [38, 53, 51, 49, 55, 65, 42, 76], enraged ? '#8b5799' : '#7b64a6', INK, 1.4);
      shard(c, [91, 54, 77, 49, 73, 65, 86, 76], enraged ? '#5e3670' : '#53417a', INK, 1.4);
      c.strokeStyle = enraged ? '#ffb5f5' : '#e4d0ff';
      c.lineWidth = 1.8;
      for (const x of [44, 84]) {
        c.beginPath();
        c.moveTo(x, 55);
        c.lineTo(x + (x < 64 ? 4 : -4), 67);
        c.lineTo(x, 78);
        c.stroke();
      }

      // Hollow void rift cavity with radiant inner aura
      c.fillStyle = '#121121';
      c.beginPath();
      c.ellipse(64, 74, 16, 22, 0, 0, Math.PI * 2);
      c.fill();
      const cav = c.createRadialGradient(64, 74, 3, 64, 74, 21);
      cav.addColorStop(0, enraged ? 'rgba(232, 104, 255, 0.55)' : 'rgba(176, 126, 255, 0.45)');
      cav.addColorStop(1, 'rgba(18, 17, 33, 0)');
      c.fillStyle = cav;
      c.beginPath();
      c.ellipse(64, 74, 16, 22, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = glowRim;
      c.lineWidth = 2.2;
      c.beginPath();
      c.ellipse(64, 74, 17.5, 24, 0, 0, Math.PI * 2);
      c.stroke();

      // Ornate horned void crown behind mask
      const hornL = c.createLinearGradient(34, 4, 58, 30);
      hornL.addColorStop(0, '#c9b2f0');
      hornL.addColorStop(0.5, '#866db0');
      hornL.addColorStop(1, '#48386b');
      const hornR = c.createLinearGradient(72, 4, 96, 30);
      hornR.addColorStop(0, '#d8c2f7');
      hornR.addColorStop(0.5, '#9d82c4');
      hornR.addColorStop(1, '#544178');
      shard(c, [39, 29, 32, 5, 48, 17, 56, 3, 60, 17], hornL, INK, 2);
      shard(c, [70, 17, 79, 3, 84, 17, 97, 6, 89, 31], hornR, INK, 2);

      // Sculpted porcelain-ivory mask with subtle violet ambient shadow
      const mask = c.createLinearGradient(44, 16, 86, 50);
      mask.addColorStop(0, '#fff7f2');
      mask.addColorStop(0.55, '#e8d8e6');
      mask.addColorStop(1, '#b5a2c4');
      shard(c, [41, 25, 57, 13, 72, 15, 88, 28, 80, 46, 65, 52, 47, 44], mask, INK, 2.2);
      shard(c, [49, 25, 61, 18, 67, 23, 61, 45, 50, 40], '#fff9f5', '#d6c4dc', 0.9);

      // Recessed eye slits with luminous violet/magenta glow
      for (const [x1, y1, x2, y2] of [[47, 31, 58, 35], [80, 30, 69, 35]] as const) {
        c.strokeStyle = enraged ? 'rgba(255, 86, 214, 0.7)' : 'rgba(182, 120, 255, 0.65)';
        c.lineWidth = 5.5;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
        c.strokeStyle = '#2d213d';
        c.lineWidth = 3.2;
        c.stroke();
        c.strokeStyle = enraged ? '#ffb3f6' : '#e2c2ff';
        c.lineWidth = 1.4;
        c.stroke();
      }
      // Chin rune sigil
      c.strokeStyle = glowRim;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(59, 41);
      c.lineTo(64, 44);
      c.lineTo(69, 41);
      c.stroke();

      if (enraged) {
        // Shattered mask fissure glowing bright magenta-violet + floating cheek shard
        riftCrack(c, [66, 15, 61, 26, 69, 33, 62, 49], 'rgba(240, 74, 210, 0.65)', '#ff85ea');
        shard(c, [75, 44, 88, 39, 94, 51, 80, 57], '#cab6e6', INK, 1.8);
        riftCrack(c, [47, 56, 44, 72], 'rgba(240, 74, 210, 0.5)', '#ff94ed');
      }
    });
  }

  // Slender articulated void-armored arm with luminous energy conduit & claws
  make('weaver-arm', 96, 48, (c) => {
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const upper = c.createLinearGradient(8, 12, 68, 28);
    upper.addColorStop(0, '#6b5591');
    upper.addColorStop(0.5, '#a890cc');
    upper.addColorStop(1, '#7a63a1');
    shard(c, [7, 17, 28, 11, 47, 16, 61, 10, 70, 17, 49, 28, 27, 24, 11, 28], upper, INK, 2);

    const hand = c.createLinearGradient(58, 12, 92, 30);
    hand.addColorStop(0, '#f2e6f7');
    hand.addColorStop(0.6, '#cbb6e3');
    hand.addColorStop(1, '#927bb5');
    shard(c, [58, 12, 70, 14, 77, 23, 91, 17, 94, 22, 79, 29, 68, 31, 59, 22], hand, INK, 1.8);

    // Glowing rift vein & claws
    c.strokeStyle = 'rgba(204, 142, 255, 0.55)';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(28, 17);
    c.lineTo(45, 22);
    c.lineTo(62, 16);
    c.stroke();
    c.strokeStyle = '#f2d9ff';
    c.lineWidth = 1.6;
    c.stroke();
    c.strokeStyle = '#e8c7ff';
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(75, 25);
    c.lineTo(94, 31);
    c.moveTo(74, 28);
    c.lineTo(88, 39);
    c.stroke();
  });

  // Floating obsidian-amethyst rift shard
  make('weaver-fragment', 40, 48, (c) => {
    const aura = c.createRadialGradient(20, 24, 2, 20, 24, 20);
    aura.addColorStop(0, 'rgba(202, 146, 255, 0.5)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = aura;
    c.fillRect(0, 0, 40, 48);
    const body = c.createLinearGradient(10, 4, 32, 44);
    body.addColorStop(0, '#997dc2');
    body.addColorStop(0.55, '#59427a');
    body.addColorStop(1, '#31234a');
    shard(c, [21, 2, 34, 14, 29, 29, 16, 46, 8, 27, 12, 11], body, INK, 2);
    shard(c, [21, 6, 26, 20, 17, 37, 15, 18], '#dfc2ff', INK, 1.1);
    c.strokeStyle = '#ffffffcc';
    c.lineWidth = 1.3;
    c.beginPath();
    c.moveTo(20, 10);
    c.lineTo(17, 21);
    c.stroke();
  });

  // Radiant hollow-rift core crystal
  make('weaver-core', 48, 48, (c) => {
    const glow = c.createRadialGradient(24, 24, 1, 24, 24, 23);
    glow.addColorStop(0, '#fff7ff');
    glow.addColorStop(0.35, '#d69effbb');
    glow.addColorStop(0.7, '#9952ff44');
    glow.addColorStop(1, '#8c42ff00');
    c.fillStyle = glow;
    c.fillRect(0, 0, 48, 48);
    c.strokeStyle = '#e5c4ff99';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(24, 24, 14, 0, Math.PI * 2);
    c.stroke();
    shard(c, [24, 7, 34, 22, 24, 41, 14, 23], '#b584f5', INK, 1.8);
    shard(c, [24, 11, 29, 23, 24, 36, 19, 23], '#f8e6ff', INK, 0);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(22.5, 19, 2, 0, Math.PI * 2);
    c.fill();
  });

  // Composite full artwork & portrait shared with Boss HUD and Bestiary
  for (const enraged of [false, true]) {
    make(enraged ? 'enemy-weaver-enraged-detail' : 'enemy-weaver-detail', 192, 192, (c) => {
      const draw = (key: string, x: number, y: number, angle = 0) => {
        const s = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.drawImage(s, -s.width / 2, -s.height / 2);
        c.restore();
      };
      for (let i = 0; i < (enraged ? 3 : 2); i++) {
        for (const side of [-1, 1]) {
          c.save();
          c.translate(96 + side * 19, 64 + i * 17);
          c.scale(side, 1);
          const s = scene.textures.get('weaver-arm').getSourceImage() as HTMLCanvasElement;
          c.rotate((i - 1) * 0.38);
          c.drawImage(s, -14, -24);
          c.restore();
        }
      }
      for (let i = 0; i < 3; i++) draw('weaver-fragment', 70 + i * 26, 145 + (i % 2) * 12, (i - 1) * 0.3);
      draw(enraged ? 'weaver-torso-enraged' : 'weaver-torso', 96, 92);
      draw('weaver-core', 96, 101);
    });
  }

  // Enhanced rift sigil, cut line, and boomerang orb
  make('weaver-sigil', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 3, 32, 32, 30);
    g.addColorStop(0, '#e5b8ff44');
    g.addColorStop(1, '#b366ff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = '#dfbaff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(32, 32, 23, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#c194f088';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(32, 32, 16, 0, Math.PI * 2);
    c.stroke();
    c.translate(32, 32);
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      shard(c, [0, -29, 5, -19, 0, -11, -5, -19], '#d6abff66', '#f2dcff', 1.6);
    }
  });

  for (const active of [false, true]) {
    make(active ? 'weaver-line-active' : 'weaver-line-warning', 256, 48, (c) => {
      if (active) {
        const g = c.createLinearGradient(0, 0, 0, 48);
        g.addColorStop(0, '#a65cff00');
        g.addColorStop(0.2, '#b96eff99');
        g.addColorStop(0.5, '#fff5ffff');
        g.addColorStop(0.8, '#b96eff99');
        g.addColorStop(1, '#a65cff00');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 48);
        c.strokeStyle = '#fff2ff';
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(0, 24);
        c.lineTo(256, 24);
        c.stroke();
        c.strokeStyle = '#dfb5ffaa';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, 5);
        c.lineTo(256, 5);
        c.moveTo(0, 43);
        c.lineTo(256, 43);
        c.stroke();
        for (let x = 0; x < 256; x += 24) {
          c.beginPath();
          c.moveTo(x, 12);
          c.lineTo(x + 14, 36);
          c.stroke();
        }
      } else {
        c.fillStyle = '#ba85ff1c';
        c.fillRect(0, 10, 256, 28);
        c.strokeStyle = '#d7b5ff';
        c.lineWidth = 2;
        c.setLineDash([9, 7]);
        c.beginPath();
        c.moveTo(0, 24);
        c.lineTo(256, 24);
        c.stroke();
        c.setLineDash([]);
      }
    });
  }

  make('weaver-orb', 48, 48, (c) => {
    const glow = c.createRadialGradient(24, 24, 2, 24, 24, 23);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.32, '#e2b5ffee');
    glow.addColorStop(0.65, '#a864f788');
    glow.addColorStop(1, '#8c42ff00');
    c.fillStyle = glow;
    c.fillRect(0, 0, 48, 48);
    c.strokeStyle = '#fae8ff';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(24, 24, 11, 0, Math.PI * 2);
    c.stroke();
    shard(c, [24, 15, 31, 24, 24, 33, 17, 24], '#fff2ff', '#9c66de', 1.2);
  });
}
