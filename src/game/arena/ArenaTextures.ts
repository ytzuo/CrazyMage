import type Phaser from 'phaser';
import { ARENA } from '../config';
import { ARENA_MAP_SPECS, type ArenaMapId } from './maps';

export function arenaFloorKey(mapId: ArenaMapId): string {
  return `arena-floor-${mapId}`;
}

export function arenaSigilKey(mapId: ArenaMapId): string {
  return `arena-sigil-${mapId}`;
}

export function arenaParapetHKey(mapId: ArenaMapId): string {
  return `arena-parapet-h-${mapId}`;
}

export function arenaParapetVKey(mapId: ArenaMapId): string {
  return `arena-parapet-v-${mapId}`;
}

export function crystalBaseKey(mapId: ArenaMapId): string {
  return `arena-crystal-base-${mapId}`;
}

export function crystalSpireKey(mapId: ArenaMapId, color: number): string {
  return `arena-crystal-spire-${mapId}-${color.toString(16)}`;
}

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height)!;
  paint(tex.context);
  tex.refresh();
}

// The atlas characters and the arena share a dry, offset print on dark stock.
// Keep the floor low-contrast so even the smallest projectile reads above it.
const stock = {
  temple: {paper:'#174052',shadow:'#103346',ink:'#092332',foil:'#72e2d1',line:'#f7d9a0'},
  sanctum: { paper: '#302c50', shadow: '#24213e', ink: '#151329', foil: '#b5a2ff', line: '#9ee6ff' },
  foundry: { paper: '#402b2b', shadow: '#352427', ink: '#251c24', foil: '#ee8751', line: '#ffce76' },
  observatory: { paper: '#23324a', shadow: '#202941', ink: '#161e32', foil: '#8bc7e6', line: '#f8d3a1' },
};

function parseHex(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function cut(c: CanvasRenderingContext2D, color: string, d: string): void {
  c.fillStyle = color;
  c.fill(new Path2D(d));
}

function paintPaperFloor(c: CanvasRenderingContext2D, size: number, id: ArenaMapId): void {
  const { ink, paper, shadow, foil, line } = stock[id];
  const tile = ARENA.tile;
  let seed = 712;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  c.fillStyle = shadow;
  c.fillRect(0, 0, size, size);
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      c.save();
      c.translate(col * tile, row * tile);
      const chip = 3 + Math.floor(rand() * 10);
      c.globalAlpha = .48 + rand() * .5;
      cut(c, paper, `M0 ${chip}L${chip} 0H80V72L72 80H0Z`);
      c.globalAlpha = .36;
      cut(c, ink, 'M0 78L71 77L79 70V0H80V72L72 80H0Z');
      c.globalAlpha = .052;
      cut(c, foil, `M0 ${chip}L${chip} 0H76L${chip} 2L2 ${chip}L0 60Z`);
      c.translate(40, 40);
      c.rotate(Math.floor(rand() * 4) * Math.PI / 2);
      if (id === 'temple') {
        c.globalAlpha=.13;
        cut(c,foil,'M-40 12Q-20 -6 0 10T40 6Q20 32 0 14T-40 12Z');
        if(rand()>.72)cut(c,line,'M-18 -6L-33 -24L-24 -29L-17 -12L-19 -32L-8 -29Z');
      } else if (id === 'foundry') {
        c.globalAlpha = .42;
        cut(c, ink, 'M-34 -32L-31 -35L-27 -32L-30 -28ZM28 31L31 28L34 31L31 34Z');
        c.globalAlpha = .12;
        cut(c, foil, 'M-34 -32L-31 -35L-27 -32ZM28 31L31 28L34 31Z');
        if ((row + col * 2) % 5 === 1) cut(c, foil, 'M-17 8L-6 -9H-1L-12 8ZM-8 8L3 -9H8L-3 8ZM1 8L12 -9H17L6 8Z');
      } else if (id === 'sanctum' && rand() > .55) {
        c.globalAlpha = .105;
        cut(c, foil, 'M-40 19L-20 10L-22 17L-2 4L-17 22L-16 15L-40 21ZM-21 12L-19 2L-10 -3L-17 4Z');
      } else if (id === 'observatory') {
        c.globalAlpha = .14;
        cut(c, foil, 'M-30 -37L-29 -31L-24 -30L-29 -29L-30 -23L-31 -29L-35 -30L-31 -31Z');
        if (rand() > .72) {
          c.strokeStyle = foil;
          c.lineWidth = .85;
          c.beginPath();
          c.arc(-38, -38, 62, .13, 1.45);
          c.stroke();
        }
      }
      c.restore();
    }
  }
  // Baked once per map via a single ImageData pass instead of ~26k per-speck fillRect calls.
  const img = c.getImageData(0, 0, size, size);
  const data = img.data;
  const [inkR, inkG, inkB] = parseHex(ink);
  const [foilR, foilG, foilB] = parseHex(foil);
  const specks = Math.floor((size * size) / 6);
  for (let i = 0; i < specks; i++) {
    const isInk = rand() < .72;
    const sr = isInk ? inkR : foilR;
    const sg = isInk ? inkG : foilG;
    const sb = isInk ? inkB : foilB;
    const a = rand() * .095 * 0.8;
    const x0 = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const r5 = rand();
    const span = Math.max(1, Math.min(4, Math.round(r5 * r5 * r5 * r5 * r5 * 3 + .6)));
    const inv = 1 - a;
    const rowBase = y * size;
    for (let dx = 0; dx < span; dx++) {
      const x = x0 + dx;
      if (x >= size) break;
      const idx = (rowBase + x) << 2;
      data[idx] = data[idx] * inv + sr * a;
      data[idx + 1] = data[idx + 1] * inv + sg * a;
      data[idx + 2] = data[idx + 2] * inv + sb * a;
    }
  }
  c.putImageData(img, 0, 0);
  c.globalAlpha = 1;
}

function paintBookplate(c: CanvasRenderingContext2D, id: ArenaMapId): void {
  const { ink, foil, line } = stock[id];
  c.save();
  c.translate(192, 192);
  const ring = (radius: number, width: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.stroke();
  };
  c.globalAlpha = .35;
  ring(154, 36, ink);
  c.globalAlpha = .21;
  ring(173, 2, line);
  ring(135, 3, foil);
  ring(127, 1, foil);
  for (let i = 0; i < 32; i++) {
    c.rotate(Math.PI / 16);
    if (i % 4 === 0) {
      cut(c, line, 'M0 -187L7 -154L0 -121L-7 -154Z');
      cut(c, ink, 'M0 -187L7 -154L0 -121Z');
    } else {
      cut(c, foil, id === 'sanctum' ? 'M6 -167L-1 -155H6L-7 -142L-2 -152H-9Z'
        : id === 'foundry' ? 'M-6 -163H7V-145H-6Z' : 'M0 -164L3 -154L0 -144L-3 -154Z');
    }
  }
  c.globalAlpha = .2;
  if (id === 'temple') {
    cut(c,line,'M0 -116L19 -66H7V0Q55 -3 60 -47L46 -46L76 -90L89 -38L75 -44Q73 12 7 21V98L0 117L-7 98V21Q-73 12 -75 -44L-89 -38L-76 -90L-46 -46L-60 -47Q-55 -3 -7 0V-66H-19Z');
    cut(c,foil,'M-110 24Q-73 -2 -36 31T46 34T110 26Q92 18 51 46T-36 42T-110 24Z');
  } else if (id === 'sanctum') {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      cut(c, foil, 'M56 -98L105 -48L89 -52L116 -4L80 40L94 36L41 95L78 42L66 46L99 -6L74 -63L84 -59Z');
      cut(c, line, 'M94 -17L116 -33L112 -17L125 -20L98 8L105 -11Z');
      c.restore();
    }
    cut(c, foil, 'M12 -110L-63 18H-9L-41 111L70 -20H14L53 -110Z');
    cut(c, line, 'M12 -110L-63 18L-30 2L53 -110ZM-41 111L70 -20L20 -3Z');
  } else if (id === 'foundry') {
    for (let i = 0; i < 12; i++) {
      c.rotate(Math.PI / 6);
      cut(c, foil, 'M-12 -110H12L18 -84H-18Z');
    }
    ring(81, 9, foil);
    cut(c, line, 'M-55 -15H57L40 12L14 18L11 33L34 47H-36L-14 32L-18 14L-43 9Z');
    cut(c, foil, 'M-26 -23L-34 -54L-13 -41L3 -75L15 -45L32 -57L23 -23Z');
  } else {
    for (let i = 0; i < 3; i++) {
      c.rotate(Math.PI / 3);
      c.beginPath();
      c.ellipse(0, 0, 108, 41, 0, 0, Math.PI * 2);
      c.strokeStyle = foil;
      c.lineWidth = 2;
      c.stroke();
      cut(c, line, 'M-7 -99L0 -111L7 -99L0 -87Z');
    }
    cut(c, line, 'M0 -66L10 -10L53 0L10 10L0 66L-10 10L-53 0L-10 -10Z');
  }
  c.restore();
}

function paintCrystalBase(c: CanvasRenderingContext2D, id: ArenaMapId): void {
  const { ink, shadow, foil, line } = stock[id];
  cut(c, '#080e1880', 'M6 59L30 44L75 55L68 71L33 81L7 70Z');
  cut(c, ink, 'M11 47L40 36L69 47V65L40 76L11 65Z');
  cut(c, shadow, 'M14 51L39 60V72L14 63Z');
  cut(c, foil, 'M14 48L40 39L66 48L40 58Z');
  cut(c, ink, 'M22 48L40 42L58 48L40 54Z');
  cut(c, line, 'M40 58L44 64L40 71L36 64ZM14 53L31 60L31 62L14 56ZM66 53L49 60L49 62L66 56Z');
}

function paintCrystalSpire(c: CanvasRenderingContext2D, id: ArenaMapId, color: number): void {
  const hue = '#' + color.toString(16).padStart(6, '0');
  const spread = id === 'foundry' ? 15 : id === 'observatory' ? 10 : 12;
  c.translate(40, 0);
  c.scale(spread / 12, 1);
  cut(c, '#151922', 'M0 1L15 25L9 45L0 51L-10 45L-15 25Z');
  cut(c, hue, 'M0 5L12 25L7 43L0 48L-8 43L-12 25Z');
  cut(c, '#fff0c9', 'M0 5L-3 24L-12 25Z');
  cut(c, '#16152673', 'M-3 24L12 25L7 43L0 48Z');
  cut(c, '#fff9d596', 'M0 5L12 25L-3 24Z');
  if (id === 'sanctum') cut(c, '#eefbff', 'M5 13L-6 30H0L-5 42L8 25H2Z');
  else cut(c, '#fff2c6', 'M-9 28L-5 27L-4 40Z');
}

function paintSharedInteractiveTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, 'arena-altar-ring', 224, 224, c => {
    const cx = 112, cy = 112;
    const glow = c.createRadialGradient(cx, cy, 46, cx, cy, 108);
    glow.addColorStop(0, 'rgba(255,255,255,0.06)');
    glow.addColorStop(0.76, 'rgba(255,255,255,0.28)');
    glow.addColorStop(0.92, 'rgba(255,255,255,0.12)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 224, 224);

    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(cx, cy, 94, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1.4;
    c.setLineDash([9, 8]);
    c.beginPath();
    c.arc(cx, cy, 80, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.save();
      c.translate(cx + Math.cos(a) * 87, cy + Math.sin(a) * 87);
      c.rotate(a);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(7, 0);
      c.lineTo(0, 4.5);
      c.lineTo(-7, 0);
      c.lineTo(0, -4.5);
      c.closePath();
      c.fill();
      c.restore();
    }
  });

  makeCanvas(scene, 'arena-altar-fill', 224, 224, c => {
    const g = c.createRadialGradient(112, 112, 8, 112, 112, 96);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.65, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(112, 112, 96, 0, Math.PI * 2);
    c.fill();
  });

  makeCanvas(scene, 'arena-crystal-nova', 256, 256, c => {
    const g = c.createRadialGradient(128, 128, 16, 128, 128, 124);
    g.addColorStop(0, 'rgba(255,255,255,0.85)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.92, 'rgba(255,255,255,0.22)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);

    c.strokeStyle = '#ffffff';
    c.lineWidth = 3.2;
    c.beginPath();
    c.arc(128, 128, 102, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = 'rgba(255,255,255,0.7)';
    c.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66);
      c.lineTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116);
      c.stroke();
    }
  });
}

function paintFoundryMechanicTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, 'arena-vent-idle', 256, 256, c => {
    const cx = 128, cy = 128;
    const base = c.createRadialGradient(cx, cy, 12, cx, cy, 114);
    base.addColorStop(0, 'rgba(216, 74, 28, 0.34)');
    base.addColorStop(0.65, 'rgba(72, 30, 22, 0.42)');
    base.addColorStop(0.9, 'rgba(28, 16, 14, 0.72)');
    base.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = base;
    c.beginPath();
    c.arc(cx, cy, 114, 0, Math.PI * 2);
    c.fill();

    // Heavy iron vent ring
    c.strokeStyle = '#5e4038';
    c.lineWidth = 7;
    c.beginPath();
    c.arc(cx, cy, 104, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#1b1110';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, 108, 0, Math.PI * 2);
    c.stroke();

    // Cross grate bars
    c.save();
    c.beginPath();
    c.arc(cx, cy, 100, 0, Math.PI * 2);
    c.clip();
    c.strokeStyle = '#2d1e1c';
    c.lineWidth = 6;
    for (let o = -64; o <= 64; o += 32) {
      c.beginPath();
      c.moveTo(cx + o, cy - 104);
      c.lineTo(cx + o, cy + 104);
      c.stroke();
      c.beginPath();
      c.moveTo(cx - 104, cy + o);
      c.lineTo(cx + 104, cy + o);
      c.stroke();
    }
    c.restore();

    // Rivets around iron ring
    c.fillStyle = '#8b6355';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.arc(cx + Math.cos(a) * 104, cy + Math.sin(a) * 104, 3, 0, Math.PI * 2);
      c.fill();
    }
  });

  makeCanvas(scene, 'arena-vent-warn', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 18, cx, cy, 116);
    g.addColorStop(0, 'rgba(255, 178, 78, 0.42)');
    g.addColorStop(0.75, 'rgba(246, 94, 42, 0.34)');
    g.addColorStop(0.94, 'rgba(255, 140, 62, 0.78)');
    g.addColorStop(1, 'rgba(255, 100, 40, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 116, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = '#ffbe6e';
    c.lineWidth = 3.5;
    c.setLineDash([12, 8]);
    c.beginPath();
    c.arc(cx, cy, 106, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);
  });

  makeCanvas(scene, 'arena-vent-erupt', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 8, cx, cy, 120);
    g.addColorStop(0, 'rgba(255, 246, 198, 0.92)');
    g.addColorStop(0.38, 'rgba(255, 152, 54, 0.82)');
    g.addColorStop(0.78, 'rgba(222, 66, 26, 0.56)');
    g.addColorStop(1, 'rgba(180, 32, 12, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 120, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = 'rgba(255, 224, 146, 0.9)';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, 104, 0, Math.PI * 2);
    c.stroke();
  });

  makeCanvas(scene, 'arena-magma-pool', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 14, cx, cy, 120);
    g.addColorStop(0, 'rgba(255, 206, 102, 0.78)');
    g.addColorStop(0.45, 'rgba(242, 98, 36, 0.62)');
    g.addColorStop(0.84, 'rgba(166, 40, 18, 0.36)');
    g.addColorStop(1, 'rgba(90, 18, 10, 0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 120, 0, Math.PI * 2);
    c.fill();

    // Dark floating basalt crust chunks
    c.fillStyle = 'rgba(38, 22, 18, 0.55)';
    for (const [ox, oy, rx, ry, rot] of [
      [-32, -18, 20, 11, 0.3],
      [34, -24, 17, 10, -0.5],
      [18, 36, 22, 12, 0.2],
      [-28, 32, 16, 9, -0.4],
    ] as const) {
      c.beginPath();
      c.ellipse(cx + ox, cy + oy, rx, ry, rot, 0, Math.PI * 2);
      c.fill();
    }
  });
}

function paintObservatoryMechanicTextures(scene: Phaser.Scene): void {
  // Single top celestial arc matching StarflowSpec (r = 315..395, angle -152deg..-28deg)
  const w = 840, h = 280;
  makeCanvas(scene, 'arena-starflow-arc', w, h, c => {
    const cx = w / 2;
    const cy = 415; // arc sits in y = [20..270]
    const inner = 315;
    const outer = 395;
    const halfSpan = Math.acos(0.47); // ~62 deg from vertical
    const startA = -Math.PI / 2 - halfSpan;
    const endA = -Math.PI / 2 + halfSpan;

    // Luminous band fill
    c.save();
    c.beginPath();
    c.arc(cx, cy, outer, startA, endA);
    c.arc(cx, cy, inner, endA, startA, true);
    c.closePath();

    const bandGrad = c.createRadialGradient(cx, cy, inner - 8, cx, cy, outer + 8);
    bandGrad.addColorStop(0, 'rgba(110, 204, 255, 0.04)');
    bandGrad.addColorStop(0.28, 'rgba(128, 222, 255, 0.22)');
    bandGrad.addColorStop(0.5, 'rgba(204, 244, 255, 0.30)');
    bandGrad.addColorStop(0.75, 'rgba(128, 222, 255, 0.22)');
    bandGrad.addColorStop(1, 'rgba(110, 204, 255, 0.04)');
    c.fillStyle = bandGrad;
    c.fill();
    c.clip();

    // Inner dashed flow rails
    c.strokeStyle = 'rgba(220, 248, 255, 0.42)';
    c.lineWidth = 1.6;
    c.setLineDash([18, 16]);
    c.beginPath();
    c.arc(cx, cy, (inner + outer) / 2, startA, endA);
    c.stroke();
    c.setLineDash([]);

    // Flowing directional starlight chevrons along the arc
    const midR = (inner + outer) / 2;
    c.strokeStyle = 'rgba(232, 250, 255, 0.56)';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (let i = -4; i <= 4; i++) {
      const a = -Math.PI / 2 + i * 0.22;
      const px = cx + Math.cos(a) * midR;
      const py = cy + Math.sin(a) * midR;
      c.save();
      c.translate(px, py);
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.moveTo(-10, -14);
      c.lineTo(6, 0);
      c.lineTo(-10, 14);
      c.stroke();
      c.restore();
    }
    c.restore();

    // Crisp outer and inner arc rim strokes
    c.strokeStyle = 'rgba(166, 226, 255, 0.5)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, outer, startA, endA);
    c.stroke();
    c.beginPath();
    c.arc(cx, cy, inner, startA, endA);
    c.stroke();
  });
}

/** Lazily bake and cache static & interactive textures for a given arena map once. */
export function prepareArenaMapTextures(scene: Phaser.Scene, mapId: ArenaMapId): void {
  const size = ARENA.tile * 5;
  makeCanvas(scene, arenaFloorKey(mapId), size, size, c => paintPaperFloor(c, size, mapId));
  makeCanvas(scene, arenaSigilKey(mapId), 384, 384, c => paintBookplate(c, mapId));
  const spec = ARENA_MAP_SPECS[mapId];
  const parapetHex = '#' + spec.parapetColor.toString(16).padStart(6, '0');
  makeCanvas(scene, arenaParapetHKey(mapId), 320, 18, c => {
    c.strokeStyle = parapetHex;
    c.globalAlpha = 0.28;
    c.lineWidth = 1;
    for (let x = 0; x < 320; x += 80) c.strokeRect(x + 2.5, 2.5, 75, 13);
  });
  makeCanvas(scene, arenaParapetVKey(mapId), 18, 320, c => {
    c.strokeStyle = parapetHex;
    c.globalAlpha = 0.28;
    c.lineWidth = 1;
    for (let y = 0; y < 320; y += 80) c.strokeRect(2.5, y + 2.5, 13, 75);
  });

  makeCanvas(scene, crystalBaseKey(mapId), 80, 96, c => paintCrystalBase(c, mapId));

  for (const crystal of spec.crystals) {
    makeCanvas(scene, crystalSpireKey(mapId, crystal.color), 80, 96, c =>
      paintCrystalSpire(c, mapId, crystal.color),
    );
  }

  paintSharedInteractiveTextures(scene);
  if (mapId === 'foundry') paintFoundryMechanicTextures(scene);
  if (mapId === 'observatory') paintObservatoryMechanicTextures(scene);
}
