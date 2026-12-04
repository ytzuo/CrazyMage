import type Phaser from 'phaser';
type Context = CanvasRenderingContext2D;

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

/** Shared Astrolabe textures are rasterized once at scene prepare; combat only transforms cached images. */
export function prepareAstrolabeTextures(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, paint: (c: Context) => void): void => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    paint(t.context);
    t.refresh();
  };

  for (const enraged of [false, true]) {
    const suf = enraged ? '-enraged' : '';
    const glowMain = enraged ? '#ff7c57' : '#53f0c0';
    const glowSoft = enraged ? '#ffb978' : '#b4ffe7';
    const bronzeLight = enraged ? '#e3b57d' : '#dfb97e';
    const bronzeMid = enraged ? '#9c6e4c' : '#9c7d52';
    const bronzeDark = enraged ? '#533534' : '#524036';
    const slate = enraged ? '#3d2a35' : '#2e2b3c';

    // Outer astrolabe ring halves (160x96 each; top uses origin (0.5, 1), bottom uses origin (0.5, 0)).
    for (const half of ['top', 'bottom'] as const) {
      make(`astro-outer-${half}${suf}`, 160, 96, (c) => {
        c.save();
        c.translate(80, half === 'top' ? 96 : 0);
        if (half === 'bottom') c.rotate(Math.PI);

        const rOut = 74, rIn = 57;
        const start = -Math.PI * 0.93, end = -Math.PI * 0.07;
        const segs = 12;

        c.beginPath();
        for (let i = 0; i <= segs; i++) {
          const a = start + (end - start) * (i / segs);
          const x = Math.cos(a) * rOut, y = Math.sin(a) * rOut;
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const a = start + (end - start) * (i / segs);
          c.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        }
        c.closePath();
        c.fillStyle = bronzeMid;
        c.strokeStyle = '#201f2d';
        c.lineWidth = 2.5;
        c.lineJoin = 'round';
        c.fill();
        c.stroke();

        c.beginPath();
        for (let i = 0; i <= segs; i++) {
          const a = start + (end - start) * (i / segs);
          const x = Math.cos(a) * (rOut - 2), y = Math.sin(a) * (rOut - 2);
          if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        }
        for (let i = segs; i >= 0; i--) {
          const a = start + (end - start) * (i / segs);
          c.lineTo(Math.cos(a) * (rOut - 7.5), Math.sin(a) * (rOut - 7.5));
        }
        c.closePath();
        c.fillStyle = bronzeLight;
        c.fill();

        c.beginPath();
        c.arc(0, 0, rIn + 3, start + 0.05, end - 0.05);
        c.strokeStyle = bronzeDark;
        c.lineWidth = 3;
        c.stroke();

        c.strokeStyle = glowSoft;
        c.lineWidth = 1.6;
        for (let i = 1; i < segs; i++) {
          const a = start + (end - start) * (i / segs);
          const major = i % 3 === 0;
          const r1 = major ? rIn + 3 : rIn + 6;
          const r2 = major ? rOut - 4 : rOut - 7;
          c.beginPath();
          c.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          c.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
          c.stroke();
        }

        // Cardinal clasp & inlaid prism gem
        poly(c, [-13, -78, 0, -86, 13, -78, 10, -55, -10, -55], slate, '#201f2d', 2);
        poly(c, [-8, -75, 0, -81, 8, -75, 6, -59, -6, -59], bronzeLight, '#201f2d', 1.5);
        poly(c, [0, -76, 5, -67, 0, -59, -5, -67], glowMain, '#201f2d', 1.5);
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(-1.2, -70, 1.5, 0, Math.PI * 2);
        c.fill();

        if (enraged) {
          c.strokeStyle = '#ff6b4a';
          c.lineWidth = 2.6;
          for (const sign of [-1, 1]) {
            c.beginPath();
            c.moveTo(sign * 56, -15);
            c.lineTo(sign * 65, -24);
            c.lineTo(sign * 72, -16);
            c.stroke();
            c.beginPath();
            c.moveTo(sign * 34, -52);
            c.lineTo(sign * 42, -59);
            c.lineTo(sign * 38, -68);
            c.stroke();
          }
        }
        c.restore();
      });
    }

    // Inner counter-rotating gyro ring
    make(`astro-inner${suf}`, 112, 112, (c) => {
      c.save();
      c.translate(56, 56);
      const rOut = 47, rIn = 35;
      c.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const x = Math.cos(a) * rOut, y = Math.sin(a) * rOut;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      c.moveTo(rIn, 0);
      for (let i = 16; i >= 0; i--) {
        const a = (i / 16) * Math.PI * 2;
        c.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
      }
      c.closePath();
      c.fillStyle = slate;
      c.strokeStyle = '#201f2d';
      c.lineWidth = 2;
      c.fill('evenodd');
      c.stroke();

      c.strokeStyle = glowMain;
      c.lineWidth = 2.2;
      c.setLineDash([12, 8]);
      c.beginPath();
      c.arc(0, 0, 41, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate((i * Math.PI) / 2 + Math.PI / 4);
        poly(c, [-5, -36, 0, -25, 5, -36, 0, -48], bronzeLight, '#201f2d', 1.8);
        c.strokeStyle = glowSoft;
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(0, -44);
        c.lineTo(0, -30);
        c.stroke();
        c.restore();
      }
      c.restore();
    });

    // Central cradle torso with ceremonial crown eye & pendulum spire
    make(`astro-torso${suf}`, 128, 128, (c) => {
      c.fillStyle = '#141522';
      c.beginPath();
      c.ellipse(64, 64, 24, 27, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = glowMain;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(64, 64, 25, 28, 0, 0, Math.PI * 2);
      c.stroke();

      for (const side of [-1, 1]) {
        c.save();
        c.translate(64, 64);
        c.scale(side, 1);
        poly(c, [19, -22, 33, -15, 36, 0, 31, 18, 18, 24, 24, 9, 24, -10], bronzeMid, '#201f2d', 2);
        poly(c, [22, -18, 31, -12, 33, -1, 27, 1, 25, -10], bronzeLight, '#201f2d', 1.4);
        c.strokeStyle = glowMain;
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(29, -10);
        c.lineTo(31, 0);
        c.lineTo(27, 12);
        c.stroke();
        c.restore();
      }

      // Top crown & wing horns
      poly(c, [44, 34, 54, 18, 64, 8, 74, 18, 84, 34, 74, 42, 64, 38, 54, 42], bronzeMid, '#201f2d', 2);
      poly(c, [50, 32, 58, 20, 64, 13, 70, 20, 78, 32, 64, 35], bronzeLight, '#201f2d', 1.5);
      poly(c, [46, 33, 30, 17, 41, 19, 51, 26], slate, '#201f2d', 2);
      poly(c, [82, 33, 98, 17, 87, 19, 77, 26], slate, '#201f2d', 2);
      poly(c, [53, 29, 64, 24, 75, 29, 64, 33], '#191724', '#201f2d', 1.5);
      c.strokeStyle = glowMain;
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(56, 29);
      c.lineTo(64, 27.5);
      c.lineTo(72, 29);
      c.stroke();
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(64, 28.5, 2.2, 0, Math.PI * 2);
      c.fill();

      // Bottom pendulum spire
      poly(c, [51, 88, 64, 93, 77, 88, 69, 108, 64, 118, 59, 108], bronzeDark, '#201f2d', 2);
      poly(c, [57, 90, 64, 94, 71, 90, 64, 110], bronzeMid, '#201f2d', 1.4);
      c.strokeStyle = glowSoft;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(64, 96);
      c.lineTo(64, 111);
      c.stroke();

      if (enraged) {
        c.strokeStyle = '#ff6b4a';
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(57, 18);
        c.lineTo(62, 26);
        c.lineTo(59, 36);
        c.moveTo(73, 21);
        c.lineTo(68, 30);
        c.stroke();
      }
    });

    // Floating octahedral prism core
    make(`astro-core${suf}`, 64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 2, 32, 32, 30);
      g.addColorStop(0, enraged ? '#fff6cf' : '#e5fff6');
      g.addColorStop(0.42, enraged ? '#ff744d99' : '#3ee6b388');
      g.addColorStop(1, enraged ? '#ff462600' : '#25b89000');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);

      poly(c, [32, 10, 46, 26, 46, 38, 32, 54, 18, 38, 18, 26], enraged ? '#ff6447' : '#27c496', '#201f2d', 2);
      poly(c, [32, 13, 41, 28, 32, 49, 23, 28], enraged ? '#ffb366' : '#7ef7cf', '#201f2d', 1.2);
      poly(c, [32, 15, 36, 28, 30, 38, 26, 27], enraged ? '#fff3cc' : '#e8fff7', '#201f2d', 0);
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(25, 22);
      c.lineTo(31, 17);
      c.stroke();
    });

    // Orbital prism needle
    make(`astro-needle${suf}`, 48, 48, (c) => {
      c.save();
      c.translate(24, 24);
      poly(c, [0, -21, 9, -4, 6, 13, 0, 20, -6, 13, -9, -4], slate, '#201f2d', 2);
      poly(c, [0, -18, 6, -4, 0, 14, -6, -4], bronzeLight, '#201f2d', 1.4);
      poly(c, [0, -11, 3.5, -2, 0, 8, -3.5, -2], glowMain, '#201f2d', 1);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, -5, 1.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    // Breakable Prism Anchor Pylon (deployed in Prism Matrix)
    make(`astro-anchor${suf}`, 64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 4, 32, 32, 30);
      g.addColorStop(0, enraged ? '#ffbf8788' : '#7ef7cf88');
      g.addColorStop(0.55, enraged ? '#ff5e4744' : '#2cc99b44');
      g.addColorStop(1, '#00000000');
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);

      // Base ring
      c.strokeStyle = glowMain;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(32, 46, 18, 8, 0, 0, Math.PI * 2);
      c.stroke();
      // Faceted bronze socket & glowing prism crystal
      poly(c, [18, 44, 24, 34, 40, 34, 46, 44, 38, 52, 26, 52], bronzeMid, '#201f2d', 2);
      poly(c, [32, 8, 44, 26, 39, 44, 25, 44, 20, 26], enraged ? '#ff6447' : '#2cc99b', '#201f2d', 2);
      poly(c, [32, 12, 39, 27, 32, 41, 25, 27], enraged ? '#ffb36b' : '#8affd9', '#201f2d', 1.2);
      poly(c, [32, 15, 35, 26, 30, 34, 28, 25], '#ffffff', '#201f2d', 0);
    });

    // Composite full artwork & portrait shared with Boss HUD and Bestiary
    make(enraged ? 'enemy-astrolabe-enraged-detail' : 'enemy-astrolabe-detail', 192, 192, (c) => {
      const draw = (key: string, x: number, y: number, angle = 0, ox = 0.5, oy = 0.5) => {
        const s = scene.textures.get(key).getSourceImage() as HTMLCanvasElement;
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.drawImage(s, -s.width * ox, -s.height * oy);
        c.restore();
      };
      const gap = enraged ? 6 : 0;
      draw(`astro-outer-top${suf}`, 96, 96 - gap, 0, 0.5, 1);
      draw(`astro-outer-bottom${suf}`, 96, 96 + gap, 0, 0.5, 0);
      draw(`astro-inner${suf}`, 96, 96);
      draw(`astro-torso${suf}`, 96, 96);
      draw(`astro-core${suf}`, 96, 96);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        draw(`astro-needle${suf}`, 96 + Math.cos(a) * 68, 96 + Math.sin(a) * 68, a + Math.PI / 2);
      }
    });
  }

  // Upgraded Ring Tide annulus textures (256×256; inner safe ratio ~ 170 / 420 ≈ 0.405)
  for (const impact of [false, true]) {
    make(impact ? 'astro-annulus-impact' : 'astro-annulus-warning', 256, 256, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      const cx = 128, cy = 128, rOut = 124, rIn = 51, rMid = (rOut + rIn) * 0.5;
      const g = c.createRadialGradient(cx, cy, rIn, cx, cy, rOut);
      if (impact) {
        g.addColorStop(0, 'rgba(255, 245, 206, 0.96)');
        g.addColorStop(0.28, 'rgba(255, 162, 92, 0.85)');
        g.addColorStop(0.72, 'rgba(255, 92, 68, 0.72)');
        g.addColorStop(0.94, 'rgba(255, 232, 174, 0.94)');
        g.addColorStop(1, 'rgba(255, 168, 102, 0)');
      } else {
        g.addColorStop(0, 'rgba(126, 247, 207, 0.24)');
        g.addColorStop(0.16, 'rgba(255, 112, 92, 0.28)');
        g.addColorStop(0.58, 'rgba(232, 74, 74, 0.16)');
        g.addColorStop(0.92, 'rgba(255, 148, 112, 0.44)');
        g.addColorStop(1, 'rgba(255, 148, 112, 0)');
      }
      c.fillStyle = g;
      c.beginPath();
      c.arc(cx, cy, rOut, 0, Math.PI * 2);
      c.arc(cx, cy, rIn, 0, Math.PI * 2, true);
      c.fill('evenodd');

      // Outer crimson/gold astrolabe rim with soft halo
      c.strokeStyle = impact ? 'rgba(255, 182, 102, 0.5)' : 'rgba(255, 126, 102, 0.35)';
      c.lineWidth = impact ? 10 : 6;
      c.beginPath();
      c.arc(cx, cy, rOut - 2, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = impact ? '#fff6d8' : '#ffa68c';
      c.lineWidth = impact ? 3.8 : 2.6;
      c.beginPath();
      c.arc(cx, cy, rOut - 1.5, 0, Math.PI * 2);
      c.stroke();

      // Inner safe pocket boundary rim (crisp jade sanctuary glow on warning, golden flash on impact)
      c.strokeStyle = impact ? 'rgba(255, 224, 152, 0.55)' : 'rgba(126, 247, 207, 0.38)';
      c.lineWidth = 7;
      c.beginPath();
      c.arc(cx, cy, rIn, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = impact ? '#fff0c2' : '#96ffe0';
      c.lineWidth = impact ? 3.2 : 2.6;
      c.setLineDash(impact ? [] : [9, 6]);
      c.beginPath();
      c.arc(cx, cy, rIn, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Mid orbital geometry track
      c.strokeStyle = impact ? 'rgba(255, 248, 220, 0.85)' : 'rgba(255, 190, 154, 0.45)';
      c.lineWidth = impact ? 3.2 : 1.5;
      c.setLineDash(impact ? [] : [14, 10]);
      c.beginPath();
      c.arc(cx, cy, rMid, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Astrometry radial flares & compass pips
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const major = i % 2 === 0;
        const r1 = impact ? rIn + 3 : major ? rIn + 7 : rOut - 18;
        const r2 = rOut - 4;
        c.strokeStyle = impact ? (major ? '#fff8de' : 'rgba(255, 214, 154, 0.72)') : (major ? 'rgba(255, 210, 178, 0.75)' : 'rgba(255, 170, 146, 0.45)');
        c.lineWidth = impact ? (major ? 3.2 : 1.8) : (major ? 2 : 1.3);
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        c.stroke();
        if (major) {
          c.fillStyle = impact ? '#ffffff' : '#ffe2c2';
          c.beginPath();
          c.arc(cx + Math.cos(a) * rMid, cy + Math.sin(a) * rMid, impact ? 4.2 : 2.6, 0, Math.PI * 2);
          c.fill();
        }
      }
    });
  }

  // Upgraded Orbital Sweep & Prism Refraction beam textures (256×64 pair)
  for (const active of [false, true]) {
    make(active ? 'astro-beam-active' : 'astro-beam-warning', 256, 64, (c) => {
      c.lineCap = 'round';
      c.lineJoin = 'round';
      if (active) {
        const g = c.createLinearGradient(0, 0, 0, 64);
        g.addColorStop(0, 'rgba(255, 104, 77, 0)');
        g.addColorStop(0.16, 'rgba(255, 108, 78, 0.56)');
        g.addColorStop(0.36, 'rgba(255, 204, 128, 0.86)');
        g.addColorStop(0.5, 'rgba(255, 252, 236, 1)');
        g.addColorStop(0.64, 'rgba(255, 204, 128, 0.86)');
        g.addColorStop(0.84, 'rgba(255, 108, 78, 0.56)');
        g.addColorStop(1, 'rgba(255, 104, 77, 0)');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 64);

        // Blazing optical laser core
        c.strokeStyle = '#ffffff';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(0, 32);
        c.lineTo(256, 32);
        c.stroke();

        // Braided sinusoidal celestial energy helices
        for (const [phase, color, lw] of [
          [0, 'rgba(138, 255, 224, 0.82)', 2.4],
          [Math.PI, 'rgba(255, 224, 152, 0.88)', 2.4],
        ] as const) {
          c.strokeStyle = color;
          c.lineWidth = lw;
          c.beginPath();
          for (let x = 0; x <= 256; x += 8) {
            const y = 32 + Math.sin(x * 0.098 + phase) * 14;
            if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
          }
          c.stroke();
        }

        // Crisp outer containment rails
        c.strokeStyle = 'rgba(255, 184, 134, 0.85)';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, 9); c.lineTo(256, 9);
        c.moveTo(0, 55); c.lineTo(256, 55);
        c.stroke();
      } else {
        const bg = c.createLinearGradient(0, 0, 0, 64);
        bg.addColorStop(0, 'rgba(255, 114, 92, 0)');
        bg.addColorStop(0.2, 'rgba(255, 114, 92, 0.22)');
        bg.addColorStop(0.5, 'rgba(255, 182, 134, 0.34)');
        bg.addColorStop(0.8, 'rgba(255, 114, 92, 0.22)');
        bg.addColorStop(1, 'rgba(255, 114, 92, 0)');
        c.fillStyle = bg;
        c.fillRect(0, 0, 256, 64);

        c.strokeStyle = 'rgba(255, 168, 134, 0.72)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(0, 10); c.lineTo(256, 10);
        c.moveTo(0, 54); c.lineTo(256, 54);
        c.stroke();

        c.strokeStyle = '#ffd6b0';
        c.lineWidth = 2.4;
        c.setLineDash([12, 8]);
        c.beginPath();
        c.moveTo(0, 32);
        c.lineTo(256, 32);
        c.stroke();
        c.setLineDash([]);

        // Forward optical refraction chevrons
        c.strokeStyle = 'rgba(255, 240, 206, 0.85)';
        c.lineWidth = 2;
        for (const cx of [44, 104, 164, 224]) {
          c.beginPath();
          c.moveTo(cx - 8, 19);
          c.lineTo(cx + 4, 32);
          c.lineTo(cx - 8, 45);
          c.stroke();
        }
      }
    });
  }

  // Glowing curved sweep direction arrow indicator (64×64)
  make('astro-turn-cue', 64, 64, (c) => {
    const glow = c.createRadialGradient(32, 32, 6, 32, 32, 30);
    glow.addColorStop(0, 'rgba(255, 224, 146, 0.32)');
    glow.addColorStop(1, 'rgba(255, 224, 146, 0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(32, 32, 30, 0, Math.PI * 2);
    c.fill();

    c.lineCap = 'round';
    c.strokeStyle = 'rgba(255, 178, 96, 0.55)';
    c.lineWidth = 8;
    c.beginPath();
    c.arc(32, 32, 20, -Math.PI * 0.72, Math.PI * 0.35);
    c.stroke();

    c.strokeStyle = '#fff0be';
    c.lineWidth = 3.6;
    c.stroke();

    const ax = 32 + Math.cos(Math.PI * 0.35) * 20;
    const ay = 32 + Math.sin(Math.PI * 0.35) * 20;
    poly(c, [ax + 6, ay - 8, ax - 9, ay + 6, ax + 8, ay + 8], '#fff2c4', '#201f2d', 1.8);
  });
}
