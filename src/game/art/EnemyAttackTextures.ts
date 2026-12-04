import { SPECIAL_ENEMIES } from '../enemies/specialConfig';
import {
  fillOrganicAnnulus,
  fillOrganicAura,
  fillOrganicRibbon,
  hash,
  paintOrganicPuffs,
  periodicNoise,
} from './OrganicVfx';
import type Phaser from 'phaser';

/** Shared raster materials; prepare at scene creation, never in attack/update paths. */
export function prepareEnemyAttackTextures(scene: Phaser.Scene): void {
  const paint = (key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, width, height)!;
    draw(texture.context);
    texture.refresh();
  };

  // Organic irregular feathered ground telegraph auras (256×256): billowing wavy edges, zero perfect circles.
  for (const [kind, color, bright, seed] of [
    ['melee', '#ff9d5c', '#ffe2b8', 1.7],
    ['ranged', '#c99aff', '#f0ddff', 5.3],
    ['boss', '#ff6b8a', '#ffd4df', 9.1],
  ] as const) {
    paint(`enemy-range-${kind}`, 256, 256, ctx => {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      fillOrganicAura(
        ctx,
        128,
        128,
        106,
        14,
        seed,
        [
          [0, `${color}12`],
          [0.5, `${color}36`],
          [0.78, `${color}5e`],
          [0.92, `${color}22`],
          [1, `${color}00`],
        ],
        3,
      );
      paintOrganicPuffs(ctx, 128, 128, 18, 72, 108, 11, 22, `${color}36`, `${color}00`, seed + 2);

      // Organic diffused inner accents per threat class
      if (kind === 'melee') {
        ctx.strokeStyle = `${bright}58`;
        ctx.lineWidth = 2.4;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3 + (hash(seed + i * 3.3) - 0.5) * 0.25;
          const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
          const r = 84 + hash(seed + i * 5.7) * 16;
          ctx.beginPath();
          ctx.moveTo(128 + ca * (r + 9) + px * 7, 128 + sa * (r + 9) + py * 7);
          ctx.lineTo(128 + ca * (r - 4), 128 + sa * (r - 4));
          ctx.lineTo(128 + ca * (r + 9) - px * 7, 128 + sa * (r + 9) - py * 7);
          ctx.stroke();
        }
      } else if (kind === 'ranged') {
        paintOrganicPuffs(ctx, 128, 128, 9, 54, 96, 6, 13, `${bright}88`, `${color}00`, seed + 11);
      } else {
        const core = ctx.createRadialGradient(128, 128, 2, 128, 128, 44);
        core.addColorStop(0, `${bright}68`);
        core.addColorStop(1, `${color}00`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(128, 128, 44, 0, Math.PI * 2);
        ctx.fill();
        for (let i = 0; i < 9; i++) {
          const a = (i * Math.PI * 2) / 9 + (hash(seed + i * 4.1) - 0.5) * 0.28;
          const ca = Math.cos(a), sa = Math.sin(a);
          const r0 = 32 + hash(seed + i * 6.3) * 18;
          const r1 = 88 + hash(seed + i * 8.9) * 30;
          const lg = ctx.createLinearGradient(128 + ca * r0, 128 + sa * r0, 128 + ca * r1, 128 + sa * r1);
          lg.addColorStop(0, `${bright}00`);
          lg.addColorStop(0.45, `${bright}62`);
          lg.addColorStop(1, `${color}00`);
          ctx.strokeStyle = lg;
          ctx.lineWidth = 2 + hash(seed + i * 2.1) * 1.8;
          ctx.beginPath();
          ctx.moveTo(128 + ca * r0, 128 + sa * r0);
          ctx.lineTo(128 + ca * r1, 128 + sa * r1);
          ctx.stroke();
        }
      }
    });
  }

  // Organic irregular Chain bomber molten blast annulus (telegraph & impact)
  for (const impact of [false, true]) {
    paint(impact ? 'enemy-bomb-ring-impact' : 'enemy-bomb-ring', 256, 256, ctx => {
      const inner = 128 * SPECIAL_ENEMIES.bomber.ringInner / SPECIAL_ENEMIES.bomber.ringOuter;
      const seed = impact ? 14.3 : 11.7;
      fillOrganicAnnulus(
        ctx,
        128,
        128,
        inner + 2,
        112,
        8,
        12,
        seed,
        impact
          ? [
              [0, 'rgba(255, 168, 84, 0)'],
              [0.24, 'rgba(255, 240, 196, 0.92)'],
              [0.56, 'rgba(255, 152, 72, 0.85)'],
              [0.86, 'rgba(232, 82, 38, 0.42)'],
              [1, 'rgba(255, 118, 51, 0)'],
            ]
          : [
              [0, 'rgba(255, 152, 84, 0)'],
              [0.28, 'rgba(255, 174, 96, 0.48)'],
              [0.62, 'rgba(255, 146, 72, 0.46)'],
              [0.88, 'rgba(255, 182, 108, 0.22)'],
              [1, 'rgba(255, 152, 72, 0)'],
            ],
        3,
      );
      paintOrganicPuffs(
        ctx,
        128,
        128,
        20,
        inner + 6,
        112,
        10,
        20,
        impact ? 'rgba(255, 224, 156, 0.5)' : 'rgba(255, 172, 96, 0.3)',
        'rgba(255, 118, 51, 0)',
        seed + 5,
      );

      ctx.lineCap = 'round';
      for (let i = 0; i < 13; i++) {
        const a = (i * Math.PI * 2) / 13 + (hash(seed + i * 5.3) - 0.5) * 0.25;
        const c = Math.cos(a), s = Math.sin(a);
        const r0 = inner + 2 + hash(seed + i * 2.9) * 10;
        const r1 = 96 + hash(seed + i * 8.1) * 26;
        const rg = ctx.createLinearGradient(128 + c * r0, 128 + s * r0, 128 + c * r1, 128 + s * r1);
        rg.addColorStop(0, 'rgba(255, 224, 156, 0)');
        rg.addColorStop(0.45, impact ? 'rgba(255, 244, 206, 0.85)' : 'rgba(255, 212, 152, 0.45)');
        rg.addColorStop(1, 'rgba(255, 142, 68, 0)');
        ctx.strokeStyle = rg;
        ctx.lineWidth = (impact ? 2.4 : 1.6) + hash(seed + i * 4.7) * 2.2;
        ctx.beginPath();
        ctx.moveTo(128 + c * r0, 128 + s * r0);
        ctx.lineTo(128 + c * r1, 128 + s * r1);
        ctx.stroke();
      }
    });
  }

  // Crystalline hexagonal Priest Aegis Shield (256×256 supersampled, displayed at same logical size)
  paint('enemy-priest-shield', 256, 256, ctx => {
    ctx.lineJoin = 'round';
    const hexPath = (r: number) => {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = i * Math.PI / 3 - Math.PI / 6;
        const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    };
    const shell = ctx.createRadialGradient(116, 108, 20, 128, 128, 118);
    shell.addColorStop(0, 'rgba(196, 255, 240, 0.08)');
    shell.addColorStop(0.68, 'rgba(116, 242, 206, 0.24)');
    shell.addColorStop(1, 'rgba(198, 255, 236, 0.68)');
    hexPath(114);
    ctx.fillStyle = shell;
    ctx.fill();

    // Faceted glass glare across upper-left plane
    ctx.save();
    hexPath(112);
    ctx.clip();
    const glare = ctx.createLinearGradient(44, 34, 152, 148);
    glare.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    glare.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    glare.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glare;
    ctx.beginPath();
    ctx.moveTo(26, 40); ctx.lineTo(148, 18); ctx.lineTo(110, 140); ctx.lineTo(18, 122);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(130, 248, 212, 0.45)';
    ctx.lineWidth = 8;
    hexPath(114);
    ctx.stroke();

    ctx.strokeStyle = '#d4ffef';
    ctx.lineWidth = 3.2;
    hexPath(114);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(244, 224, 162, 0.68)';
    ctx.lineWidth = 1.8;
    hexPath(94);
    ctx.stroke();

    // Gold vertex pips
    ctx.fillStyle = '#fff1c2';
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 - Math.PI / 6;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Ornate Jade & Gold Sanctuary Ward Circle (256×256)
  paint('enemy-priest-ward', 256, 256, ctx => {
    ctx.lineJoin = 'round';
    const fog = ctx.createRadialGradient(128, 128, 16, 128, 128, 128);
    fog.addColorStop(0, '#7ce8c80e');
    fog.addColorStop(0.78, '#6de0bc28');
    fog.addColorStop(0.95, '#b8ffea78');
    fog.addColorStop(1, '#7ce8c800');
    ctx.fillStyle = fog;
    ctx.beginPath();
    ctx.arc(128, 128, 127, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#c2ffe8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 124, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f2d998aa';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.stroke();

    // Inscribed golden alchemy triangle + subtle inverted counter-triangle
    for (const [offset, alpha] of [[-Math.PI / 2, 0.9], [Math.PI / 2, 0.32]] as const) {
      ctx.strokeStyle = `rgba(244, 224, 160, ${alpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = offset + i * Math.PI * 2 / 3;
        const x = 128 + Math.cos(a) * 110, y = 128 + Math.sin(a) * 110;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + i * Math.PI * 2 / 3;
      const x = 128 + Math.cos(a) * 110, y = 128 + Math.sin(a) * 110;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 16);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, '#a6ffe4dd');
      g.addColorStop(1, '#62e0b800');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Organic Undulating Aim Sightline (256×48 supersampled, tinted per ranged/volley/dasher)
  paint('enemy-aim-detail', 256, 48, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fillOrganicRibbon(
      ctx,
      250,
      48,
      14,
      6,
      21.4,
      [
        [0, 'rgba(255,255,255,0)'],
        [0.3, 'rgba(255,255,255,0.28)'],
        [0.5, 'rgba(255,255,255,0.72)'],
        [0.7, 'rgba(255,255,255,0.28)'],
        [1, 'rgba(255,255,255,0)'],
      ],
      3,
      0.06,
      0.9,
    );

    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 2.2;
    for (const cx of [52, 108, 164, 216]) {
      ctx.beginPath();
      ctx.moveTo(cx - 7, 16);
      ctx.lineTo(cx + 3, 24);
      ctx.lineTo(cx - 7, 32);
      ctx.stroke();
    }
  });

  // Organic Frayed Crescent Claw / Blade Slash (256×256)
  paint('enemy-slash-detail', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Irregular billowing outer energy sweep (wavy radius along the crescent)
    for (let l = 0; l < 3; l++) {
      ctx.save();
      ctx.globalAlpha = l === 0 ? 0.24 : l === 1 ? 0.42 : 0.72;
      ctx.fillStyle = l === 2 ? '#fffaf0' : '#ffffff';
      ctx.beginPath();
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const a = -1.16 + f * 2.32;
        const taper = Math.sin(f * Math.PI);
        const w = (l === 0 ? 11 : l === 1 ? 7 : 3.5) * taper;
        const r = (108 + l * 2) + periodicNoise(a * 3.1, 4.2 + l * 2.7) * w;
        const x = 104 + Math.cos(a) * r;
        const y = 128 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const f = i / steps;
        const a = -1.14 + f * 2.28;
        const taper = Math.sin(f * Math.PI);
        const thickness = (l === 0 ? 34 : l === 1 ? 20 : 11) * Math.pow(taper, 0.75);
        const r = 106 - thickness + periodicNoise(a * 2.7, 9.5 + l * 3.1) * 5 * taper;
        ctx.lineTo(100 + Math.cos(a) * r, 128 + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Uneven wind/ember shred wisps peeling off the slash
    for (let i = 0; i < 6; i++) {
      const a0 = -0.95 + hash(3.1 + i * 7.7) * 1.1;
      const span = 0.42 + hash(6.3 + i * 5.1) * 0.65;
      const r = 74 + hash(9.7 + i * 4.3) * 44;
      ctx.strokeStyle = `rgba(255, 248, 228, ${(0.35 + hash(2.2 + i * 3.9) * 0.48).toFixed(2)})`;
      ctx.lineWidth = 1.6 + hash(4.9 + i * 6.1) * 2.6;
      ctx.beginPath();
      ctx.arc(106, 128, r, a0, a0 + span);
      ctx.stroke();
    }

    // Irregular trailing mist puffs & slash sparks
    paintOrganicPuffs(ctx, 106, 128, 12, 86, 122, 5, 13, 'rgba(255,255,255,0.42)', 'rgba(255,255,255,0)', 13.7, -1.05, 1.05);
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      const a = -1.02 + hash(17.3 + i * 9.1) * 2.04;
      const r = 96 + hash(23.1 + i * 5.7) * 32;
      const sr = 1.8 + hash(11.9 + i * 3.3) * 2.6;
      ctx.beginPath();
      ctx.arc(104 + Math.cos(a) * r, 128 + Math.sin(a) * r, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Organic Frayed Whirlwind Blade Cyclone (256×256, tinted warm amber or storm cyan)
  paint('enemy-whirlwind-vortex', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cx = 128, cy = 128;

    // Undulating organic wind mist ring (hollow center so the spinning enemy stays clearly visible)
    fillOrganicAnnulus(
      ctx,
      cx,
      cy,
      40,
      110,
      7,
      14,
      27.5,
      [
        [0, 'rgba(255, 255, 255, 0)'],
        [0.32, 'rgba(255, 255, 255, 0.14)'],
        [0.72, 'rgba(255, 255, 255, 0.34)'],
        [0.92, 'rgba(255, 255, 255, 0.18)'],
        [1, 'rgba(255, 255, 255, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(ctx, cx, cy, 18, 72, 114, 9, 19, 'rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 29.1);

    // Two opposing frayed crescent blade wakes (asymmetric organic wisps on each side)
    for (let side = 0; side < 2; side++) {
      const base = side * Math.PI;
      const seed = 31.2 + side * 7.4;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(base);

      const steps = 28;
      const bladeGrad = ctx.createLinearGradient(118, -12, -96, 88);
      bladeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
      bladeGrad.addColorStop(0.45, 'rgba(255, 250, 236, 0.68)');
      bladeGrad.addColorStop(0.84, 'rgba(255, 255, 255, 0.14)');
      bladeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const f = i / steps;
        const a = -0.22 + f * 2.25;
        const r = 112 + periodicNoise(a * 2.6, seed) * 11 * Math.sin(f * Math.PI);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const f = i / steps;
        const a = -0.14 + f * 2.15;
        const r = 88 + periodicNoise(a * 2.2, seed + 5.1) * 7 * Math.sin(f * Math.PI);
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();

      // Broken ragged wind-shear filaments
      for (let k = 0; k < 3; k++) {
        const a0 = -0.15 + hash(seed + k * 4.3) * 0.6;
        const len = 0.7 + hash(seed + k * 7.1) * 1.1;
        const r = 68 + k * 21 + hash(seed + k * 2.9) * 9;
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.42 + k * 0.14).toFixed(2)})`;
        ctx.lineWidth = 1.8 + hash(seed + k * 9.3) * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, a0, a0 + len);
        ctx.stroke();
      }

      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 5; k++) {
        const a = -0.15 + hash(seed + k * 11.1) * 1.4;
        const r = 92 + hash(seed + k * 6.7) * 28;
        const sr = 1.8 + hash(seed + k * 3.1) * 2.2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  });

  // Supersampled Arcane Crystal Bolt Projectile (128×64, displayed at 64×32)
  paint('enemy-shot-detail', 128, 64, ctx => {
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Feathered multi-layer plasma comet tail
    const outerTrail = ctx.createLinearGradient(4, 32, 92, 32);
    outerTrail.addColorStop(0, 'rgba(156, 98, 255, 0)');
    outerTrail.addColorStop(0.5, 'rgba(196, 142, 255, 0.42)');
    outerTrail.addColorStop(1, 'rgba(246, 224, 255, 0.92)');
    ctx.fillStyle = outerTrail;
    ctx.beginPath();
    ctx.moveTo(4, 32);
    ctx.quadraticCurveTo(46, 16, 86, 14);
    ctx.lineTo(100, 32);
    ctx.lineTo(86, 50);
    ctx.quadraticCurveTo(46, 48, 4, 32);
    ctx.closePath();
    ctx.fill();

    // Inner incandescent core streak
    const innerTrail = ctx.createLinearGradient(24, 32, 94, 32);
    innerTrail.addColorStop(0, 'rgba(255, 255, 255, 0)');
    innerTrail.addColorStop(1, 'rgba(255, 248, 255, 0.95)');
    ctx.fillStyle = innerTrail;
    ctx.beginPath();
    ctx.moveTo(22, 32);
    ctx.lineTo(84, 24);
    ctx.lineTo(94, 32);
    ctx.lineTo(84, 40);
    ctx.closePath();
    ctx.fill();

    // Soft radial aura around crystal head
    const halo = ctx.createRadialGradient(84, 32, 4, 84, 32, 30);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    halo.addColorStop(0.45, 'rgba(208, 146, 255, 0.65)');
    halo.addColorStop(1, 'rgba(140, 74, 255, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(84, 32, 30, 0, Math.PI * 2);
    ctx.fill();

    // Faceted dark-rimmed arcane crystal spearhead
    const headGrad = ctx.createLinearGradient(64, 14, 114, 50);
    headGrad.addColorStop(0, '#f8e6ff');
    headGrad.addColorStop(0.5, '#c486ff');
    headGrad.addColorStop(1, '#6838a8');
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#24143a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(114, 32);
    ctx.lineTo(82, 15);
    ctx.lineTo(64, 32);
    ctx.lineTo(82, 49);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Blazing white heart
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(102, 32);
    ctx.lineTo(83, 23);
    ctx.lineTo(74, 32);
    ctx.lineTo(83, 41);
    ctx.closePath();
    ctx.fill();
  });

  // Organic Irregular Radial Energy & Fracture Impact Burst (256×256)
  paint('enemy-impact-detail', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    fillOrganicAura(
      ctx,
      128,
      128,
      104,
      20,
      41.3,
      [
        [0, 'rgba(255, 252, 240, 0.98)'],
        [0.24, 'rgba(255, 214, 142, 0.88)'],
        [0.56, 'rgba(240, 120, 70, 0.52)'],
        [0.84, 'rgba(217, 76, 56, 0.16)'],
        [1, 'rgba(217, 76, 56, 0)'],
      ],
      3,
    );
    paintOrganicPuffs(ctx, 128, 128, 20, 56, 112, 10, 22, 'rgba(255, 186, 108, 0.48)', 'rgba(217, 76, 56, 0)', 43.9);

    // Uneven jagged radial energy fractures with varied length, kink, and thickness
    for (let i = 0; i < 15; i++) {
      const a = (i * Math.PI * 2) / 15 + (hash(47.1 + i * 7.3) - 0.5) * 0.3;
      const r1 = 12 + hash(49.3 + i * 4.1) * 14;
      const r2 = 46 + hash(51.7 + i * 6.9) * 34;
      const r3 = 82 + hash(53.9 + i * 9.7) * 42;
      const kink = (hash(57.1 + i * 5.3) - 0.5) * 0.34;
      const x1 = 128 + Math.cos(a) * r1, y1 = 128 + Math.sin(a) * r1;
      const x2 = 128 + Math.cos(a + kink) * r2, y2 = 128 + Math.sin(a + kink) * r2;
      const x3 = 128 + Math.cos(a + kink * 0.4) * r3, y3 = 128 + Math.sin(a + kink * 0.4) * r3;
      const rg = ctx.createLinearGradient(x1, y1, x3, y3);
      rg.addColorStop(0, 'rgba(255, 248, 224, 0.92)');
      rg.addColorStop(0.55, 'rgba(255, 198, 124, 0.65)');
      rg.addColorStop(1, 'rgba(255, 138, 68, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 1.8 + hash(59.3 + i * 3.7) * 3.4;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
    }
  });

  paint('boss-skull-mark', 48, 48, ctx => {
    ctx.lineJoin = 'round';
    const bg = ctx.createRadialGradient(24, 22, 4, 24, 24, 22);
    bg.addColorStop(0, '#3b2234');
    bg.addColorStop(1, '#18121f');
    ctx.fillStyle = bg;
    ctx.strokeStyle = '#e8be7d';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(24, 24, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const bone = ctx.createLinearGradient(12, 8, 36, 38);
    bone.addColorStop(0, '#fff3d4');
    bone.addColorStop(0.6, '#ebd09e');
    bone.addColorStop(1, '#b58e62');
    ctx.fillStyle = bone;
    ctx.strokeStyle = '#1d1522';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(11, 21); ctx.quadraticCurveTo(11, 8, 24, 8); ctx.quadraticCurveTo(37, 8, 37, 21);
    ctx.quadraticCurveTo(37, 28, 31, 30); ctx.lineTo(31, 38); ctx.lineTo(17, 38); ctx.lineTo(17, 30);
    ctx.quadraticCurveTo(11, 28, 11, 21); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const x of [18, 30]) {
      ctx.fillStyle = '#2a1524';
      ctx.beginPath(); ctx.ellipse(x, 21, 4.2, 4.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff6b4d';
      ctx.beginPath(); ctx.arc(x, 21.5, 1.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#2a1524';
    ctx.beginPath(); ctx.moveTo(24, 24.5); ctx.lineTo(21.5, 29.5); ctx.lineTo(26.5, 29.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#382230';
    ctx.lineWidth = 1.5;
    for (const x of [20.5, 24, 27.5]) { ctx.beginPath(); ctx.moveTo(x, 32.5); ctx.lineTo(x, 37.5); ctx.stroke(); }
  });
}
