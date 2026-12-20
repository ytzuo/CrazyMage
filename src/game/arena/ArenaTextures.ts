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
  // A thin wash over the tile facets keeps the live highlights readable.
  c.fillStyle = paper;
  c.globalAlpha = .32;
  c.fillRect(0, 0, size, size);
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

  makeCanvas(scene, 'arena-altar-nova', 256, 256, c => {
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
  makeCanvas(scene, arenaSigilKey(mapId), 384, 384, c => {
    paintLandmark(c, mapId);
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = stock[mapId].paper;
    c.globalAlpha = .38;
    c.fillRect(0, 0, 384, 384);
  });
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

  paintSharedInteractiveTextures(scene);
  if (mapId === 'observatory') paintObservatoryMechanicTextures(scene);
}
