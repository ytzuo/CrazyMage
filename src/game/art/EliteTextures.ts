import type Phaser from 'phaser';
import { hasSpriteKey } from './SpriteAtlas';

function makeTex(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
): void {
  if (hasSpriteKey(scene, key)) return;
  const tex = scene.textures.createCanvas(key, width, height)!;
  paint(tex.context);
  tex.refresh();
}

/** Bake shared procedural textures for elite crowns, affix auras, fields, and telegraphs once. */
export function prepareEliteTextures(scene: Phaser.Scene): void {
  // Overhead gilded diamond crown mark (distinct from Boss skull)
  makeTex(scene, 'elite-crown', 48, 48, c => {
    c.lineJoin = 'round';
    c.fillStyle = 'rgba(0,0,0,0.42)';
    c.beginPath();
    c.moveTo(24, 9);
    c.lineTo(39, 25);
    c.lineTo(24, 41);
    c.lineTo(9, 25);
    c.closePath();
    c.fill();

    // Outer faceted diamond
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#1b1610';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(24, 6);
    c.lineTo(38, 22);
    c.lineTo(24, 38);
    c.lineTo(10, 22);
    c.closePath();
    c.fill();
    c.stroke();

    // Bright upper inner facet + crown chevron
    c.fillStyle = 'rgba(255,255,255,0.6)';
    c.beginPath();
    c.moveTo(24, 9);
    c.lineTo(33, 20);
    c.lineTo(24, 24);
    c.lineTo(15, 20);
    c.closePath();
    c.fill();

    c.strokeStyle = '#231b12';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(18, 26);
    c.lineTo(21, 18);
    c.lineTo(24, 23);
    c.lineTo(27, 18);
    c.lineTo(30, 26);
    c.stroke();
  });

  // Reusable ground affix aura halo (tinted by affix color)
  makeTex(scene, 'elite-aura-ring', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 42, cx, cy, 124);
    g.addColorStop(0, 'rgba(255,255,255,0.03)');
    g.addColorStop(0.76, 'rgba(255,255,255,0.16)');
    g.addColorStop(0.92, 'rgba(255,255,255,0.48)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);

    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(cx, cy, 114, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 1.4;
    c.setLineDash([11, 11]);
    c.beginPath();
    c.arc(cx, cy, 100, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.save();
      c.translate(cx + Math.cos(a) * 107, cy + Math.sin(a) * 107);
      c.rotate(a);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.moveTo(6, 0);
      c.lineTo(0, 3.8);
      c.lineTo(-6, 0);
      c.lineTo(0, -3.8);
      c.closePath();
      c.fill();
      c.restore();
    }
  });

  // Crystalline hexagonal Aegis dome
  makeTex(scene, 'elite-aegis-shell', 128, 128, c => {
    const cx = 64, cy = 64;
    const g = c.createRadialGradient(cx, cy, 18, cx, cy, 58);
    g.addColorStop(0, 'rgba(130,235,255,0.06)');
    g.addColorStop(0.74, 'rgba(126,230,255,0.22)');
    g.addColorStop(0.94, 'rgba(215,250,255,0.68)');
    g.addColorStop(1, 'rgba(126,230,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 58, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = 'rgba(220,250,255,0.88)';
    c.lineWidth = 2.4;
    c.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const px = cx + Math.cos(a) * 50;
      const py = cy + Math.sin(a) * 50;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.stroke();

    c.strokeStyle = 'rgba(148,236,255,0.35)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(cx, cy, 42, 0, Math.PI * 2);
    c.stroke();
  });

  // Orbiting Fission spore core
  makeTex(scene, 'elite-fission-orb', 40, 40, c => {
    const g = c.createRadialGradient(20, 20, 2, 20, 20, 18);
    g.addColorStop(0, '#f2fff8');
    g.addColorStop(0.4, '#74e8be');
    g.addColorStop(0.75, 'rgba(72,208,162,0.35)');
    g.addColorStop(1, 'rgba(72,208,162,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 40, 40);
  });

  // Foundry Molten Walker lava trail patch
  makeTex(scene, 'elite-molten-trail', 128, 128, c => {
    const cx = 64, cy = 64;
    const g = c.createRadialGradient(cx, cy, 6, cx, cy, 58);
    g.addColorStop(0, 'rgba(255,214,112,0.82)');
    g.addColorStop(0.45, 'rgba(248,104,42,0.68)');
    g.addColorStop(0.82, 'rgba(176,40,18,0.44)');
    g.addColorStop(1, 'rgba(110,20,10,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 58, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = 'rgba(255,168,90,0.68)';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, cy, 48, 0, Math.PI * 2);
    c.stroke();
  });

  // Observatory Frostbound slowing field
  makeTex(scene, 'elite-frost-field', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 18, cx, cy, 122);
    g.addColorStop(0, 'rgba(160,230,255,0.16)');
    g.addColorStop(0.68, 'rgba(104,194,255,0.22)');
    g.addColorStop(0.92, 'rgba(196,242,255,0.62)');
    g.addColorStop(1, 'rgba(110,196,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, 122, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = 'rgba(194,240,255,0.82)';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(cx, cy, 114, 0, Math.PI * 2);
    c.stroke();

    // 6-point snowflake geometry
    c.strokeStyle = 'rgba(218,248,255,0.42)';
    c.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * 28, cy + Math.sin(a) * 28);
      c.lineTo(cx + Math.cos(a) * 108, cy + Math.sin(a) * 108);
      c.stroke();
    }
  });

  // Observatory Astral Blink destination reticle
  makeTex(scene, 'elite-blink-mark', 96, 96, c => {
    const cx = 48, cy = 48;
    const g = c.createRadialGradient(cx, cy, 4, cx, cy, 44);
    g.addColorStop(0, 'rgba(240,224,255,0.85)');
    g.addColorStop(0.5, 'rgba(180,140,255,0.4)');
    g.addColorStop(1, 'rgba(140,100,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 96, 96);

    c.strokeStyle = '#e5d4ff';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(cx, cy, 34, 0, Math.PI * 2);
    c.stroke();

    // 4-point star cross
    c.fillStyle = '#ffffff';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 22 : 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fill();
  });

  // Expanding pulse / annulus telegraph ring (tinted per affix)
  makeTex(scene, 'elite-pulse-ring', 256, 256, c => {
    const cx = 128, cy = 128;
    const g = c.createRadialGradient(cx, cy, 52, cx, cy, 124);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.75, 'rgba(255,255,255,0.34)');
    g.addColorStop(0.92, 'rgba(255,255,255,0.78)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);

    c.strokeStyle = '#ffffff';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(cx, cy, 114, 0, Math.PI * 2);
    c.stroke();
  });
}
