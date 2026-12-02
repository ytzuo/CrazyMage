import type Phaser from 'phaser';
import { ARENA } from '../config';
import { ARENA_MAP_SPECS, type ArenaMapId } from './maps';

export function arenaFloorKey(mapId: ArenaMapId): string {
  return `arena-floor-${mapId}`;
}

export function arenaSigilKey(mapId: ArenaMapId): string {
  return `arena-sigil-${mapId}`;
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

function paintSanctumFloor(c: CanvasRenderingContext2D, size: number): void {
  const t = ARENA.tile;
  c.fillStyle = '#121e19';
  c.fillRect(0, 0, size, size);
  const fills = ['#1b2b23', '#1e2e26', '#22332a', '#192821', '#1f3027'];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const x = col * t;
      const y = row * t;
      const variant = (col * 13 + row * 7) % 5;
      const grad = c.createLinearGradient(x, y, x + t, y + t);
      grad.addColorStop(0, variant === 2 ? '#26382f' : '#213229');
      grad.addColorStop(0.5, fills[variant]);
      grad.addColorStop(1, '#14211b');
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(x + 2, y + 2, t - 4, t - 4, 4);
      c.fill();

      c.strokeStyle = 'rgba(160, 194, 166, 0.08)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 5, y + t - 6);
      c.lineTo(x + 5, y + 5);
      c.lineTo(x + t - 6, y + 5);
      c.stroke();

      c.strokeStyle = 'rgba(7, 14, 11, 0.42)';
      c.beginPath();
      c.moveTo(x + t - 5, y + 6);
      c.lineTo(x + t - 5, y + t - 5);
      c.lineTo(x + 6, y + t - 5);
      c.stroke();

      if (variant === 2) {
        c.strokeStyle = 'rgba(10, 20, 15, 0.45)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.moveTo(x + 49, y + 4);
        c.lineTo(x + 42, y + 19);
        c.lineTo(x + 48, y + 31);
        c.lineTo(x + 41, y + 43);
        c.stroke();
        c.strokeStyle = 'rgba(146, 178, 152, 0.07)';
        c.beginPath();
        c.moveTo(x + 50, y + 4);
        c.lineTo(x + 43, y + 19);
        c.stroke();
      } else if (variant === 0) {
        c.fillStyle = 'rgba(116, 152, 124, 0.05)';
        c.beginPath();
        c.ellipse(x + 24, y + 56, 13, 8, 0.3, 0, Math.PI * 2);
        c.fill();
      } else if (variant === 4) {
        c.fillStyle = 'rgba(176, 198, 164, 0.06)';
        c.fillRect(x + 12, y + 12, 2, 2);
        c.fillRect(x + t - 14, y + t - 14, 2, 2);
      }
    }
  }
}

function paintFoundryFloor(c: CanvasRenderingContext2D, size: number): void {
  const t = ARENA.tile;
  // Dark molten mortar under volcanic basalt slabs
  c.fillStyle = '#140c0b';
  c.fillRect(0, 0, size, size);
  const fills = ['#261b1a', '#2b1e1c', '#221817', '#2e211e', '#241a19'];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const x = col * t;
      const y = row * t;
      const variant = (col * 11 + row * 17) % 5;

      // Subtle glowing ember seam on select joints
      if (variant === 1 || variant === 3) {
        const seam = c.createLinearGradient(x, y, x + t, y + t);
        seam.addColorStop(0, 'rgba(232, 92, 38, 0.24)');
        seam.addColorStop(0.5, 'rgba(255, 148, 66, 0.12)');
        seam.addColorStop(1, 'rgba(180, 56, 24, 0.06)');
        c.strokeStyle = seam;
        c.lineWidth = 2.4;
        c.strokeRect(x + 1, y + 1, t - 2, t - 2);
      }

      const grad = c.createLinearGradient(x, y, x + t, y + t);
      grad.addColorStop(0, variant === 3 ? '#352623' : '#2f2220');
      grad.addColorStop(0.55, fills[variant]);
      grad.addColorStop(1, '#191110');
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(x + 2.5, y + 2.5, t - 5, t - 5, 3);
      c.fill();

      // Chiseled basalt highlight & deep groove
      c.strokeStyle = 'rgba(226, 168, 134, 0.08)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 6, y + t - 6);
      c.lineTo(x + 6, y + 6);
      c.lineTo(x + t - 6, y + 6);
      c.stroke();

      c.strokeStyle = 'rgba(9, 4, 4, 0.55)';
      c.beginPath();
      c.moveTo(x + t - 5, y + 6);
      c.lineTo(x + t - 5, y + t - 5);
      c.lineTo(x + 6, y + t - 5);
      c.stroke();

      if (variant === 1) {
        // Faint magma vein fracture
        c.strokeStyle = 'rgba(244, 112, 48, 0.26)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x + 14, y + 6);
        c.lineTo(x + 27, y + 24);
        c.lineTo(x + 21, y + 40);
        c.lineTo(x + 34, y + 54);
        c.stroke();
        c.strokeStyle = 'rgba(255, 204, 128, 0.22)';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(x + 14, y + 6);
        c.lineTo(x + 27, y + 24);
        c.stroke();
      } else if (variant === 4) {
        // Cast-iron corner rivets
        c.fillStyle = 'rgba(176, 126, 102, 0.16)';
        for (const [rx, ry] of [[11, 11], [t - 13, 11], [11, t - 13], [t - 13, t - 13]]) {
          c.beginPath();
          c.arc(x + rx, y + ry, 1.8, 0, Math.PI * 2);
          c.fill();
        }
      } else if (variant === 2) {
        // Scorched ash patch
        c.fillStyle = 'rgba(10, 6, 6, 0.22)';
        c.beginPath();
        c.ellipse(x + 48, y + 46, 15, 9, -0.35, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}

function paintObservatoryFloor(c: CanvasRenderingContext2D, size: number): void {
  const t = ARENA.tile;
  c.fillStyle = '#0c1220';
  c.fillRect(0, 0, size, size);
  const fills = ['#151e33', '#18223a', '#131b2e', '#1b2640', '#162036'];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      const x = col * t;
      const y = row * t;
      const variant = (col * 9 + row * 13) % 5;
      const grad = c.createLinearGradient(x, y, x + t, y + t);
      grad.addColorStop(0, variant === 3 ? '#223152' : '#1d2945');
      grad.addColorStop(0.55, fills[variant]);
      grad.addColorStop(1, '#101728');
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(x + 2, y + 2, t - 4, t - 4, 4);
      c.fill();

      // Frosted slate bevel
      c.strokeStyle = 'rgba(164, 212, 255, 0.09)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x + 5, y + t - 6);
      c.lineTo(x + 5, y + 5);
      c.lineTo(x + t - 6, y + 5);
      c.stroke();

      c.strokeStyle = 'rgba(6, 10, 20, 0.48)';
      c.beginPath();
      c.moveTo(x + t - 5, y + 6);
      c.lineTo(x + t - 5, y + t - 5);
      c.lineTo(x + 6, y + t - 5);
      c.stroke();

      if (variant === 0) {
        // Subtle brass constellation inlay
        c.strokeStyle = 'rgba(196, 214, 242, 0.11)';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(x + 18, y + 22);
        c.lineTo(x + 42, y + 34);
        c.lineTo(x + 58, y + 18);
        c.stroke();
        c.fillStyle = 'rgba(218, 232, 255, 0.22)';
        for (const [sx, sy] of [[18, 22], [42, 34], [58, 18]]) {
          c.beginPath();
          c.arc(x + sx, y + sy, 1.5, 0, Math.PI * 2);
          c.fill();
        }
      } else if (variant === 3) {
        // Frost sheen diagonal streak
        c.fillStyle = 'rgba(156, 224, 255, 0.045)';
        c.beginPath();
        c.ellipse(x + 40, y + 40, 22, 7, -0.55, 0, Math.PI * 2);
        c.fill();
      } else if (variant === 2) {
        // Tiny compass brass studs
        c.fillStyle = 'rgba(220, 206, 160, 0.16)';
        c.fillRect(x + 39, y + 10, 2, 2);
        c.fillRect(x + 39, y + t - 12, 2, 2);
      }
    }
  }
}

function paintSanctumSigil(c: CanvasRenderingContext2D): void {
  const cx = 192, cy = 192;
  const aura = c.createRadialGradient(cx, cy, 18, cx, cy, 184);
  aura.addColorStop(0, 'rgba(148, 196, 154, 0.09)');
  aura.addColorStop(0.65, 'rgba(126, 168, 132, 0.04)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = aura;
  c.fillRect(0, 0, 384, 384);

  c.strokeStyle = 'rgba(172, 198, 148, 0.24)';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(cx, cy, 166, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(140, 174, 132, 0.15)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.arc(cx, cy, 146, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([7, 9]);
  c.beginPath();
  c.arc(cx, cy, 114, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);
  c.strokeStyle = 'rgba(196, 206, 154, 0.18)';
  c.beginPath();
  c.arc(cx, cy, 56, 0, Math.PI * 2);
  c.stroke();

  for (const rot of [0, Math.PI / 4]) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.strokeStyle = 'rgba(164, 194, 144, 0.14)';
    c.lineWidth = 1.2;
    c.strokeRect(-78, -78, 156, 156);
    c.restore();
  }

  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16;
    const r1 = i % 4 === 0 ? 148 : 158;
    c.strokeStyle = i % 4 === 0 ? 'rgba(202, 214, 158, 0.26)' : 'rgba(154, 182, 142, 0.13)';
    c.lineWidth = i % 4 === 0 ? 1.6 : 1;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    c.lineTo(cx + Math.cos(a) * 165, cy + Math.sin(a) * 165);
    c.stroke();
  }
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.save();
    c.translate(cx + Math.cos(a) * 156, cy + Math.sin(a) * 156);
    c.rotate(a);
    c.fillStyle = 'rgba(198, 214, 162, 0.26)';
    c.strokeStyle = 'rgba(222, 232, 184, 0.36)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(6, 0);
    c.lineTo(0, 4);
    c.lineTo(-6, 0);
    c.lineTo(0, -4);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
}

function paintFoundrySigil(c: CanvasRenderingContext2D): void {
  const cx = 192, cy = 192;
  const glow = c.createRadialGradient(cx, cy, 12, cx, cy, 182);
  glow.addColorStop(0, 'rgba(255, 134, 64, 0.18)');
  glow.addColorStop(0.55, 'rgba(218, 76, 36, 0.08)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 384, 384);

  // Outer forged gear teeth ring
  c.strokeStyle = 'rgba(235, 138, 86, 0.28)';
  c.lineWidth = 2.4;
  c.beginPath();
  c.arc(cx, cy, 164, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(255, 174, 108, 0.2)';
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(cx, cy, 138, 0, Math.PI * 2);
  c.stroke();

  // 16 forge cogs
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    c.save();
    c.translate(cx + Math.cos(a) * 151, cy + Math.sin(a) * 151);
    c.rotate(a);
    c.fillStyle = i % 2 === 0 ? 'rgba(240, 122, 66, 0.26)' : 'rgba(186, 94, 62, 0.18)';
    c.fillRect(-10, -5, 20, 10);
    c.restore();
  }

  // 8 radial molten conduits
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    c.strokeStyle = i % 2 === 0 ? 'rgba(255, 152, 82, 0.3)' : 'rgba(220, 96, 54, 0.16)';
    c.lineWidth = i % 2 === 0 ? 2.2 : 1.2;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44);
    c.lineTo(cx + Math.cos(a) * 136, cy + Math.sin(a) * 136);
    c.stroke();
  }

  // Hexagonal forge crucible core
  c.strokeStyle = 'rgba(255, 198, 132, 0.34)';
  c.lineWidth = 1.8;
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const px = cx + Math.cos(a) * 74;
    const py = cy + Math.sin(a) * 74;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.stroke();

  c.strokeStyle = 'rgba(255, 214, 156, 0.36)';
  c.beginPath();
  c.arc(cx, cy, 40, 0, Math.PI * 2);
  c.stroke();
}

function paintObservatorySigil(c: CanvasRenderingContext2D): void {
  const cx = 192, cy = 192;
  const glow = c.createRadialGradient(cx, cy, 14, cx, cy, 184);
  glow.addColorStop(0, 'rgba(130, 214, 255, 0.15)');
  glow.addColorStop(0.6, 'rgba(92, 148, 224, 0.06)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  c.fillStyle = glow;
  c.fillRect(0, 0, 384, 384);

  // Concentric zodiacal dial rings
  c.strokeStyle = 'rgba(154, 216, 255, 0.3)';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(cx, cy, 168, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(214, 200, 154, 0.24)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.arc(cx, cy, 148, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([4, 8]);
  c.strokeStyle = 'rgba(146, 206, 255, 0.22)';
  c.beginPath();
  c.arc(cx, cy, 108, 0, Math.PI * 2);
  c.stroke();
  c.setLineDash([]);

  // Intersecting celestial meridian ellipses
  for (const rot of [Math.PI / 6, -Math.PI / 6]) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.strokeStyle = 'rgba(164, 220, 255, 0.18)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(0, 0, 144, 58, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // 24 astronomical degree ticks & 12 star points
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const inner = i % 2 === 0 ? 148 : 158;
    c.strokeStyle = i % 6 === 0 ? 'rgba(232, 218, 170, 0.42)' : 'rgba(154, 214, 255, 0.2)';
    c.lineWidth = i % 6 === 0 ? 1.8 : 1;
    c.beginPath();
    c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    c.lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
    c.stroke();
  }

  // 8-point central compass star
  c.fillStyle = 'rgba(188, 232, 255, 0.24)';
  c.strokeStyle = 'rgba(228, 244, 255, 0.36)';
  c.lineWidth = 1.1;
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    const r = i % 2 === 0 ? 52 : 18;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) c.moveTo(px, py);
    else c.lineTo(px, py);
  }
  c.closePath();
  c.fill();
  c.stroke();
}

function paintCrystalBase(c: CanvasRenderingContext2D, mapId: ArenaMapId): void {
  c.lineJoin = 'round';
  // Ground shadow
  c.fillStyle = 'rgba(0, 0, 0, 0.36)';
  c.beginPath();
  c.ellipse(40, 74, 28, 11, 0, 0, Math.PI * 2);
  c.fill();

  const palette = mapId === 'foundry'
    ? { top: '#6d4b42', mid: '#48302c', bot: '#261816', cap: '#7d5649', rim: '#ea9452', dot: '#ff9e57' }
    : mapId === 'observatory'
      ? { top: '#536788', mid: '#334361', bot: '#1b2438', cap: '#677fa3', rim: '#bcd8f7', dot: '#98e2ff' }
      : { top: '#5a6856', mid: '#3b483f', bot: '#222c27', cap: '#6f7c66', rim: '#c4ab7b', dot: '#9ad6b8' };

  const baseG = c.createLinearGradient(16, 48, 64, 76);
  baseG.addColorStop(0, palette.top);
  baseG.addColorStop(0.5, palette.mid);
  baseG.addColorStop(1, palette.bot);
  c.fillStyle = baseG;
  c.strokeStyle = '#12151a';
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(18, 52, 44, 22, 4);
  c.fill();
  c.stroke();

  c.fillStyle = palette.cap;
  c.beginPath();
  c.roundRect(22, 46, 36, 13, 3);
  c.fill();
  c.stroke();

  c.strokeStyle = palette.rim;
  c.lineWidth = 1.6;
  c.beginPath();
  c.moveTo(24, 52);
  c.lineTo(56, 52);
  c.stroke();

  c.fillStyle = palette.dot;
  c.beginPath();
  c.arc(40, 63, 3.2, 0, Math.PI * 2);
  c.fill();
}

function paintCrystalSpire(c: CanvasRenderingContext2D, mapId: ArenaMapId, color: number): void {
  const hexCol = `#${color.toString(16).padStart(6, '0')}`;
  c.lineJoin = 'round';
  const aura = c.createRadialGradient(40, 30, 3, 40, 30, 36);
  aura.addColorStop(0, `${hexCol}68`);
  aura.addColorStop(0.55, `${hexCol}20`);
  aura.addColorStop(1, `${hexCol}00`);
  c.fillStyle = aura;
  c.fillRect(0, 0, 80, 96);

  c.fillStyle = hexCol;
  c.strokeStyle = '#151a20';
  c.lineWidth = 1.8;
  c.beginPath();
  if (mapId === 'foundry') {
    // Jagged volcanic magma cluster
    c.moveTo(40, 6);
    c.lineTo(52, 26);
    c.lineTo(48, 44);
    c.lineTo(32, 44);
    c.lineTo(27, 27);
  } else if (mapId === 'observatory') {
    // Tall slender glacial prism
    c.moveTo(40, 4);
    c.lineTo(49, 28);
    c.lineTo(44, 45);
    c.lineTo(36, 45);
    c.lineTo(31, 28);
  } else {
    // Classic arcane obelisk crystal
    c.moveTo(40, 9);
    c.lineTo(51, 31);
    c.lineTo(46, 45);
    c.lineTo(34, 45);
    c.lineTo(29, 31);
  }
  c.closePath();
  c.fill();
  c.stroke();

  // Left sunlit facet
  c.fillStyle = 'rgba(255, 255, 255, 0.48)';
  c.beginPath();
  c.moveTo(40, mapId === 'observatory' ? 5 : 9);
  c.lineTo(40, 44);
  c.lineTo(34, 44);
  c.lineTo(30, 30);
  c.closePath();
  c.fill();

  // Specular ridge
  c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(39, 13);
  c.lineTo(34, 29);
  c.stroke();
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
  makeCanvas(scene, arenaFloorKey(mapId), size, size, c => {
    if (mapId === 'foundry') paintFoundryFloor(c, size);
    else if (mapId === 'observatory') paintObservatoryFloor(c, size);
    else paintSanctumFloor(c, size);
  });

  makeCanvas(scene, arenaSigilKey(mapId), 384, 384, c => {
    if (mapId === 'foundry') paintFoundrySigil(c);
    else if (mapId === 'observatory') paintObservatorySigil(c);
    else paintSanctumSigil(c);
  });

  makeCanvas(scene, crystalBaseKey(mapId), 80, 96, c => paintCrystalBase(c, mapId));

  const spec = ARENA_MAP_SPECS[mapId];
  for (const crystal of spec.crystals) {
    makeCanvas(scene, crystalSpireKey(mapId, crystal.color), 80, 96, c =>
      paintCrystalSpire(c, mapId, crystal.color),
    );
  }

  paintSharedInteractiveTextures(scene);
  if (mapId === 'foundry') paintFoundryMechanicTextures(scene);
  if (mapId === 'observatory') paintObservatoryMechanicTextures(scene);
}
