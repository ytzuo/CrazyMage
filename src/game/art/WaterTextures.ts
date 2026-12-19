import type Phaser from 'phaser';

export const WATER_ART = {
  pool: 'water-pool-tex',
  wave: 'water-wave-tex',
  waveBoost: 'water-wave-boost-tex',
  droplet: 'water-droplet-tex',
  ring: 'water-ring-tex',
  rainLine: 'water-rain-line-tex',
  whale: 'water-whale-tex',
  whaleShadow: 'water-whale-shadow-tex',
  templeChevron: 'temple-chevron-tex',
  templeSpring: 'temple-spring-tex',
  templeBubble: 'temple-bubble-tex',
  templeLanes: 'temple-lanes-tex',
} as const;

export const FIRE_WALL_TEX = 'fire-wall-sheet-v1';
export const FIRE_WALL_FRAMES = ['fw-0', 'fw-1', 'fw-2', 'fw-3'] as const;

function make(scene: Phaser.Scene, key: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  paint(tex.context);
  tex.refresh();
}

function paintPool(c: CanvasRenderingContext2D): void {
  const cx = 96, cy = 96;
  const g = c.createRadialGradient(cx, cy, 8, cx, cy, 90);
  g.addColorStop(0, 'rgba(6, 154, 178, 0.42)');
  g.addColorStop(0.75, 'rgba(6, 154, 178, 0.30)');
  g.addColorStop(0.96, 'rgba(107, 255, 223, 0.45)');
  g.addColorStop(1, 'rgba(107, 255, 223, 0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(cx, cy, 90, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(107, 255, 223, 0.72)';
  c.lineWidth = 2.5;
  c.beginPath();
  c.arc(cx, cy, 88, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(202, 255, 255, 0.35)';
  c.lineWidth = 1.6;
  c.beginPath();
  c.arc(cx, cy, 54, 0, Math.PI * 2);
  c.stroke();
}

function paintWave(c: CanvasRenderingContext2D, boosted: boolean): void {
  // Centered at (84, 128), facing +X, halfW = 112.
  const cx = 84, cy = 128, halfW = 112, curve = 26, thickness = 30;
  c.save();
  c.translate(cx, cy);
  // Trailing streaks
  for (let s = -2; s <= 2; s++) {
    const y = (s / 2.4) * halfW;
    const tailX = -curve * (s / 2.4) ** 2 - thickness * 0.7;
    c.strokeStyle = boosted ? 'rgba(62, 240, 245, 0.35)' : 'rgba(31, 196, 219, 0.34)';
    c.lineWidth = boosted ? 4.5 : 3.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(tailX, y);
    c.lineTo(tailX - 28, y + (s % 2 ? 3 : -3));
    c.lineTo(tailX - 52, y * 0.88);
    c.stroke();
  }
  const segs = 18;
  const crest = (u: number) => 12 - curve * u * u + (boosted ? 3.5 : 2.2) * Math.sin(8 * u);
  c.fillStyle = boosted ? 'rgba(30, 227, 232, 0.70)' : 'rgba(20, 180, 209, 0.58)';
  c.beginPath();
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    const x = crest(u), y = u * halfW;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const u = -1 + (2 * i) / segs;
    const back = thickness * (1 - 0.55 * u * u);
    c.lineTo(crest(u) - back, u * halfW * 0.94);
  }
  c.closePath();
  c.fill();

  c.strokeStyle = boosted ? 'rgba(126, 255, 250, 0.7)' : 'rgba(90, 231, 242, 0.65)';
  c.lineWidth = boosted ? 6.5 : 5;
  c.beginPath();
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    const x = crest(u) - 6, y = u * halfW * 0.94;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();

  c.strokeStyle = 'rgba(239, 255, 255, 0.96)';
  c.lineWidth = boosted ? 4.5 : 3.6;
  c.beginPath();
  for (let i = 0; i <= segs; i++) {
    const u = -1 + (2 * i) / segs;
    const x = crest(u), y = u * halfW;
    if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();

  c.fillStyle = 'rgba(220, 255, 255, 0.9)';
  for (const [u, dx, r] of [[0.78, -10, 3.2], [-0.75, -14, 3.0], [0.46, -18, 2.5], [-0.48, -8, 2.4], [0.92, -16, 2.8]] as const) {
    c.beginPath();
    c.arc(crest(u) + dx, u * halfW, r, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function paintDroplet(c: CanvasRenderingContext2D): void {
  const g = c.createRadialGradient(16, 16, 1, 16, 16, 14);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.42, '#80f6ffdd');
  g.addColorStop(0.8, '#28d8f055');
  g.addColorStop(1, '#28d8f000');
  c.fillStyle = g;
  c.beginPath();
  c.arc(16, 16, 14, 0, Math.PI * 2);
  c.fill();
}

function paintRing(c: CanvasRenderingContext2D): void {
  const cx = 64, cy = 64;
  c.strokeStyle = 'rgba(216, 255, 255, 0.95)';
  c.lineWidth = 5;
  c.beginPath();
  c.arc(cx, cy, 56, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(58, 223, 245, 0.45)';
  c.lineWidth = 10;
  c.beginPath();
  c.arc(cx, cy, 53, 0, Math.PI * 2);
  c.stroke();
}

function paintRainLine(c: CanvasRenderingContext2D): void {
  const g = c.createLinearGradient(8, 2, 8, 34);
  g.addColorStop(0, 'rgba(58, 223, 245, 0)');
  g.addColorStop(0.7, 'rgba(58, 223, 245, 0.82)');
  g.addColorStop(1, 'rgba(232, 255, 255, 0.98)');
  c.strokeStyle = g;
  c.lineWidth = 4;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(8, 3);
  c.lineTo(8, 32);
  c.stroke();
  c.fillStyle = '#e8ffff';
  c.beginPath();
  c.arc(8, 32, 4.5, 0, Math.PI * 2);
  c.fill();
}

function paintWhaleCanvas(c: CanvasRenderingContext2D, shadow: boolean): void {
  // 512x256 canvas, centered at (276, 128), scale 0.72 so full 550-unit whale fits cleanly.
  const skin = shadow ? '#021524' : '#087597';
  const rim = shadow ? '#309aa7' : '#bafff7';
  const edgeAlpha = shadow ? 0.28 : 0.94;
  c.save();
  c.translate(276, 128);
  c.scale(0.72, 0.72);
  c.lineJoin = 'round';
  c.lineCap = 'round';

  const drawCurvePath = (pts: readonly number[], side = 1) => {
    c.beginPath();
    c.moveTo(pts[0], pts[1] * side);
    for (let j = 2; j < pts.length; j += 6) {
      c.bezierCurveTo(pts[j], pts[j + 1] * side, pts[j + 2], pts[j + 3] * side, pts[j + 4], pts[j + 5] * side);
    }
  };
  const fluke = [-200, 0, -214, -56, -248, -86, -300, -103, -283, -63, -298, -30, -261, 0, -298, 30, -283, 63, -300, 103, -248, 86, -214, 56, -200, 0];
  const fin = [74, 51, 35, 102, -38, 162, -101, 158, -45, 132, -36, 83, 14, 53, 32, 41, 58, 41, 74, 51];
  const body = [-212, -11, -129, -15, -53, -76, 73, -78, 161, -81, 250, -58, 250, 0, 250, 58, 161, 81, 73, 78, -53, 76, -129, 15, -212, 11, -223, 5, -223, -5, -212, -11];
  const flank = [-185, 12, -77, 32, -29, 73, 104, 67, 174, 64, 212, 42, 233, 15, 185, 54, 110, 57, 48, 49, -61, 33, -95, 14, -185, 12];
  const glint = [-102, -19, 12, -32, 71, -69, 182, -37, 95, -53, 30, -10, -102, -19];

  // Fluke
  c.fillStyle = skin;
  c.strokeStyle = rim;
  c.lineWidth = 2.5;
  drawCurvePath(fluke);
  c.closePath();
  c.fill();
  c.globalAlpha = edgeAlpha;
  c.stroke();
  c.globalAlpha = 1;

  // Fins
  for (const side of [-1, 1]) {
    drawCurvePath(fin, side);
    c.closePath();
    c.fillStyle = skin;
    c.fill();
    c.globalAlpha = edgeAlpha;
    c.stroke();
    c.globalAlpha = 1;
  }

  // Body
  drawCurvePath(body);
  c.closePath();
  c.fillStyle = skin;
  c.globalAlpha = 0.94;
  c.fill();
  c.lineWidth = 3;
  c.globalAlpha = edgeAlpha;
  c.stroke();
  c.globalAlpha = 1;

  if (!shadow) {
    drawCurvePath(glint);
    c.closePath();
    c.fillStyle = 'rgba(23, 190, 210, 0.5)';
    c.fill();
  }
  for (const side of [-1, 1]) {
    drawCurvePath(flank, side);
    c.closePath();
    c.fillStyle = shadow ? 'rgba(28, 82, 96, 0.22)' : 'rgba(91, 255, 242, 0.62)';
    c.fill();
    c.fillStyle = 'rgba(114, 255, 246, 0.32)';
    c.beginPath(); c.arc(131, side * 52, 10, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(225, 255, 255, 0.95)';
    c.beginPath(); c.arc(131, side * 52, 4, 0, Math.PI * 2); c.fill();
  }
  if (!shadow) {
    c.strokeStyle = 'rgba(223, 255, 255, 0.85)';
    c.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      const cx = 151 - i * 54, r = 16 - i * 1.6;
      c.beginPath();
      c.moveTo(cx + r, 0); c.lineTo(cx, -r * 0.7); c.lineTo(cx - r, 0); c.lineTo(cx, r * 0.7); c.closePath();
      c.stroke();
      c.fillStyle = 'rgba(207, 255, 255, 0.85)';
      c.beginPath(); c.arc(cx, 0, r * 0.22, 0, Math.PI * 2); c.fill();
    }
  }
  c.restore();
}

export function prepareWaterTextures(scene: Phaser.Scene): void {
  if (!scene.textures) return;
  make(scene, WATER_ART.pool, 192, 192, paintPool);
  make(scene, WATER_ART.wave, 128, 256, c => paintWave(c, false));
  make(scene, WATER_ART.waveBoost, 128, 256, c => paintWave(c, true));
  make(scene, WATER_ART.droplet, 32, 32, paintDroplet);
  make(scene, WATER_ART.ring, 128, 128, paintRing);
  make(scene, WATER_ART.rainLine, 16, 40, paintRainLine);
  make(scene, WATER_ART.whale, 512, 256, c => paintWhaleCanvas(c, false));
  make(scene, WATER_ART.whaleShadow, 512, 256, c => paintWhaleCanvas(c, true));
}

export function prepareTempleTextures(scene: Phaser.Scene): void {
  if (!scene.textures) return;
  make(scene, WATER_ART.templeChevron, 28, 28, c => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 3.2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(5, 3); c.lineTo(22, 14); c.lineTo(5, 25);
    c.stroke();
  });
  make(scene, WATER_ART.templeSpring, 224, 224, c => {
    const cx = 112, cy = 112;
    c.fillStyle = 'rgba(64, 238, 170, 0.25)';
    c.beginPath(); c.arc(cx, cy, 102, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(136, 255, 189, 0.85)';
    c.lineWidth = 3;
    c.beginPath(); c.arc(cx, cy, 102, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(202, 255, 221, 0.96)';
    c.fillRect(cx - 15, cy - 4, 30, 8);
    c.fillRect(cx - 4, cy - 15, 8, 30);
  });
  make(scene, WATER_ART.templeBubble, 20, 20, c => {
    c.strokeStyle = 'rgba(150, 235, 239, 0.55)';
    c.lineWidth = 1.6;
    c.beginPath(); c.arc(10, 10, 7, 0, Math.PI * 2); c.stroke();
  });
  // Quarter-res cached sinusoidal current corridors (eliminates per-frame Graphics batchLine tessellation).
  make(scene, WATER_ART.templeLanes, 600, 450, c => {
    c.save();
    c.scale(0.25, 0.25);
    c.strokeStyle = 'rgba(49, 190, 190, 0.15)';
    c.lineWidth = 132;
    c.lineCap = 'butt';
    c.lineJoin = 'round';
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(96, 900 + side * (350 + 115 * Math.sin(96 / 310)));
      for (let x = 128; x < 2400 - 96; x += 24) {
        c.lineTo(x, 900 + side * (350 + 115 * Math.sin(x / 310)));
      }
      c.stroke();
    }
    c.restore();
  });
}

/** Bake a 4-frame animated fire-wall arc sprite sheet once, avoiding per-frame 100+ Earcut triangulations. */
export function prepareFireWallTexture(scene: Phaser.Scene): void {
  if (!scene.textures || scene.textures.exists(FIRE_WALL_TEX)) return;
  const fw = 384, fh = 384;
  const sheet = scene.textures.createCanvas(FIRE_WALL_TEX, fw * 2, fh * 2);
  if (!sheet) return;
  const c = sheet.context;
  const halfAngle = (Math.PI * 5) / 18;
  const baseRadius = 290;
  const segs = 40;

  for (let f = 0; f < 4; f++) {
    const ox = (f % 2) * fw;
    const oy = Math.floor(f / 2) * fh;
    sheet.add(FIRE_WALL_FRAMES[f], 0, ox, oy, fw, fh);
    c.save();
    c.beginPath();
    c.rect(ox, oy, fw, fh);
    c.clip();
    // Place fan origin at (ox + 42, oy + fh / 2) so radius 290 arc spans comfortably across the 384x384 tile.
    c.translate(ox + 42, oy + fh / 2);
    const phase = f * (Math.PI / 2);

    const drawBand = (width: number, offset: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const a = (2 * u - 1) * halfAngle;
        const r = baseRadius + offset + 4 * Math.sin(u * 26 - phase) + width * (0.34 + 0.16 * Math.sin(Math.PI * u));
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      for (let i = segs; i >= 0; i--) {
        const u = i / segs;
        const a = (2 * u - 1) * halfAngle;
        const r = Math.max(16, baseRadius + offset + 4 * Math.sin(u * 26 - phase) - width * (0.24 + 0.26 * Math.sin(Math.PI * u)));
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      c.closePath();
      c.fill();
    };

    drawBand(84, -10, 'rgba(255, 59, 7, 0.18)');
    drawBand(60, -7, 'rgba(255, 84, 17, 0.30)');

    // 18 curved flame tongues along the arc
    const count = 18;
    for (let i = 0; i < count; i++) {
      const u = (i + 0.5 + 0.18 * Math.sin(i * 7.87 + f)) / count;
      const a = (2 * u - 1) * halfAngle;
      const r = baseRadius + 4 * Math.sin(u * 26 - phase);
      const len = 62 + 22 * Math.sin(i * 3.68 + f * 1.4) + 18 * Math.sin(Math.PI * u);
      const halfW = (baseRadius * halfAngle) / count;
      const bend = Math.min(halfW, 18) * Math.sin(i * 2.8 - phase);
      c.save();
      c.rotate(a);
      c.translate(r, 0);
      for (const [lScale, wScale, bScale, fill] of [
        [1, 1.24, 1, 'rgba(237, 49, 9, 0.78)'],
        [0.78, 0.98, 0.84, 'rgba(255, 116, 18, 0.92)'],
        [0.48, 0.72, 0.52, 'rgba(255, 207, 57, 0.96)'],
      ] as const) {
        const L = len * lScale, H = halfW * wScale, B = bend * bScale;
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(4, -H);
        c.bezierCurveTo(-L * 0.35, -H * 0.8 + B, -L * 0.72, -H * 0.25 + B * 0.4, -L, -B * 0.5);
        c.bezierCurveTo(-L * 0.72, H * 0.28 + B * 0.4, -L * 0.35, H * 0.85 + B, 4, H);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    drawBand(34, 0, 'rgba(255, 112, 16, 0.94)');
    drawBand(20, 3, 'rgba(255, 196, 54, 0.98)');
    drawBand(9, 5, 'rgba(255, 246, 185, 1)');

    // Leading sparks
    for (let i = 0; i < 28; i++) {
      const a = halfAngle * (2 * ((i * 0.38197 + f * 0.21) % 1) - 1);
      const r = baseRadius + 10 - (i % 7) * 11;
      const dx = Math.cos(a), dy = Math.sin(a);
      c.strokeStyle = i % 3 ? 'rgba(255, 181, 45, 0.9)' : 'rgba(255, 247, 174, 0.95)';
      c.lineWidth = 2 + (i % 2);
      c.beginPath();
      c.moveTo(dx * r, dy * r);
      c.lineTo(dx * (r - 12), dy * (r - 12));
      c.stroke();
    }
    c.restore();
  }
  sheet.refresh();
}
