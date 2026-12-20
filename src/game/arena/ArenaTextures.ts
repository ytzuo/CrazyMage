import { cut, paintLandmark } from './Landscape';
import type Phaser from 'phaser';
import { ARENA } from '../config';
import { bakeCanvasTexture } from '../art/SpriteAtlas';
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
  bakeCanvasTexture(scene, key, width, height, paint);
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

function paintPaperFloor(c: CanvasRenderingContext2D, size: number, id: ArenaMapId): void {
  const { ink, paper, shadow, foil } = stock[id];
  let seed = 712;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  c.fillStyle = shadow;
  c.fillRect(0, 0, size, size);
  // Patterns wrap across the 400px texture. Draw neighbouring cells through the seams.
  const ice = id === 'observatory';
  const stepX = ice ? 100 : id === 'foundry' ? 200 : id === 'temple' ? 80 : 200;
  const stepY = ice || id === 'sanctum' ? 200 : 100;
  for (let row = -1; row <= size / stepY; row++) {
    for (let col = -1; col <= size / stepX; col++) {
      c.save();
      c.translate(col * stepX + (id === 'sanctum' ? (row%2)*100 : 0), row * stepY);
      if (ice) {
        for (const offset of [0, 1]) {
          c.save();
          c.translate(offset*50,offset*100);
          cut(c,paper,'M0 -65L49 -32V32L0 65L-49 32V-32Z');
          cut(c,'#2b3e58','M0 -65L49 -32L27 -33L-49 32V-32Z');
          cut(c,'#344862','M0 -65L49 -32L0 -62L-49 -14V-32Z');
          cut(c,'#344862','M-36 -31L-22 -38L-39 -21Z');
          c.restore();
        }
      } else if (id === 'foundry') {
        cut(c,paper,'M1 10L11 1H190L199 10V90L189 99H10L1 90Z');
        cut(c,'#503530','M1 10L11 1H190L12 4L4 12L1 90Z');
        for(const x of [13,187])for(const y of [12,88]){
          c.fillStyle=ink;c.fillRect(x-3,y-3,6,6);
          c.fillStyle='#855640';c.fillRect(x-2,y-3,4,2);
        }
      } else if (id === 'sanctum') {
        cut(c,paper,'M0 0L120 0L199 70V198H76L0 130Z');
        cut(c,'#353056','M125 0H199V65ZM0 135L71 198H0Z');
        cut(c,'#443b67','M0 0H120L85 5L3 7L0 130ZM76 198L0 130L27 147Z');
      } else {
        cut(c,paper,'M2 6L12 0H78V91L71 99H1Z');
        cut(c,'#215160','M2 6L12 0H78L23 8L1 56Z');
        cut(c,'#11394b','M78 56V91L71 99H21L57 93Z');
        if ((col+(row%4)*2)%5===0) cut(c,'#2b5862','M20 27L33 40L20 53L7 40ZM37 43L50 56L37 69L24 56Z');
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
  makeCanvas(scene, arenaSigilKey(mapId), 384, 384, c => paintLandmark(c, mapId));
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
