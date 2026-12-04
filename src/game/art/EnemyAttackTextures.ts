import { SPECIAL_ENEMIES } from '../enemies/specialConfig';
import type Phaser from 'phaser';

/** Shared raster materials; prepare at scene creation, never in attack/update paths. */
export function prepareEnemyAttackTextures(scene: Phaser.Scene): void {
  const paint = (key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, width, height)!;
    draw(texture.context);
    texture.refresh();
  };

  // Borderless feathered ground telegraph auras (256×256): soft atmospheric mist fading cleanly to 0 alpha.
  for (const [kind, color, bright] of [
    ['melee', '#ff9d5c', '#ffe2b8'],
    ['ranged', '#c99aff', '#f0ddff'],
    ['boss', '#ff6b8a', '#ffd4df'],
  ] as const) {
    paint(`enemy-range-${kind}`, 256, 256, ctx => {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      // Smooth bell-shaped feathered radial glow peaking gently inside the danger zone and dissolving to 0 at rim
      const fog = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
      fog.addColorStop(0, `${color}10`);
      fog.addColorStop(0.55, `${color}26`);
      fog.addColorStop(0.78, `${color}48`);
      fog.addColorStop(0.92, `${color}22`);
      fog.addColorStop(1, `${color}00`);
      ctx.fillStyle = fog;
      ctx.beginPath();
      ctx.arc(128, 128, 128, 0, Math.PI * 2);
      ctx.fill();

      // Subtle diffused inner glow accents per threat class (zero crisp border circles!)
      if (kind === 'melee') {
        ctx.strokeStyle = `${bright}66`;
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
          ctx.beginPath();
          ctx.moveTo(128 + ca * 98 + px * 7, 128 + sa * 98 + py * 7);
          ctx.lineTo(128 + ca * 86, 128 + sa * 86);
          ctx.lineTo(128 + ca * 98 - px * 7, 128 + sa * 98 - py * 7);
          ctx.stroke();
        }
      } else if (kind === 'ranged') {
        for (let i = 0; i < 6; i++) {
          const a = i * Math.PI / 3;
          const px = 128 + Math.cos(a) * 86, py = 128 + Math.sin(a) * 86;
          const pg = ctx.createRadialGradient(px, py, 1, px, py, 10);
          pg.addColorStop(0, `${bright}99`);
          pg.addColorStop(1, `${color}00`);
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(px, py, 10, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Boss: soft warm center flare + faint feathered radial energy wisps
        const core = ctx.createRadialGradient(128, 128, 2, 128, 128, 42);
        core.addColorStop(0, `${bright}66`);
        core.addColorStop(1, `${color}00`);
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(128, 128, 42, 0, Math.PI * 2);
        ctx.fill();

        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          const ca = Math.cos(a), sa = Math.sin(a);
          const lg = ctx.createLinearGradient(128 + ca * 42, 128 + sa * 42, 128 + ca * 116, 128 + sa * 116);
          lg.addColorStop(0, `${bright}00`);
          lg.addColorStop(0.5, `${bright}58`);
          lg.addColorStop(1, `${color}00`);
          ctx.strokeStyle = lg;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(128 + ca * 42, 128 + sa * 42);
          ctx.lineTo(128 + ca * 116, 128 + sa * 116);
          ctx.stroke();
        }
      }
    });
  }

  // Borderless feathered Chain bomber molten blast annulus (telegraph & impact)
  for (const impact of [false, true]) {
    paint(impact ? 'enemy-bomb-ring-impact' : 'enemy-bomb-ring', 256, 256, ctx => {
      const inner = 128 * SPECIAL_ENEMIES.bomber.ringInner / SPECIAL_ENEMIES.bomber.ringOuter;
      const startR = Math.max(8, inner - 10);
      const glow = ctx.createRadialGradient(128, 128, startR, 128, 128, 128);
      if (impact) {
        glow.addColorStop(0, 'rgba(255, 168, 84, 0)');
        glow.addColorStop(0.24, 'rgba(255, 240, 196, 0.88)');
        glow.addColorStop(0.55, 'rgba(255, 162, 76, 0.78)');
        glow.addColorStop(0.84, 'rgba(232, 82, 38, 0.42)');
        glow.addColorStop(1, 'rgba(255, 118, 51, 0)');
      } else {
        glow.addColorStop(0, 'rgba(255, 152, 84, 0)');
        glow.addColorStop(0.25, 'rgba(255, 174, 96, 0.34)');
        glow.addColorStop(0.58, 'rgba(255, 146, 72, 0.36)');
        glow.addColorStop(0.86, 'rgba(255, 182, 108, 0.22)');
        glow.addColorStop(1, 'rgba(255, 152, 72, 0)');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(128, 128, 128, 0, Math.PI * 2);
      ctx.fill();

      // Soft feathered radial blast flares (no hard inner/outer border rings)
      ctx.lineCap = 'round';
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        const c = Math.cos(a), s = Math.sin(a);
        const rg = ctx.createLinearGradient(128 + c * inner, 128 + s * inner, 128 + c * 124, 128 + s * 124);
        rg.addColorStop(0, 'rgba(255, 224, 156, 0)');
        rg.addColorStop(0.45, impact ? 'rgba(255, 244, 206, 0.85)' : 'rgba(255, 212, 152, 0.45)');
        rg.addColorStop(1, 'rgba(255, 142, 68, 0)');
        ctx.strokeStyle = rg;
        ctx.lineWidth = impact ? 3.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(128 + c * inner, 128 + s * inner);
        ctx.lineTo(128 + c * 124, 128 + s * 124);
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

  // Focused Lock-On Aim Sightline (256×48 supersampled, tinted per ranged/volley/dasher)
  paint('enemy-aim-detail', 256, 48, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const band = ctx.createLinearGradient(0, 0, 0, 48);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.32, 'rgba(255,255,255,0.22)');
    band.addColorStop(0.5, 'rgba(255,255,255,0.62)');
    band.addColorStop(0.68, 'rgba(255,255,255,0.22)');
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 246, 48);

    // Bright center laser filament
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.moveTo(4, 24);
    ctx.lineTo(238, 24);
    ctx.stroke();
    ctx.setLineDash([]);

    // Forward directional energy chevrons along sightline
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2.2;
    for (const cx of [44, 96, 148, 200]) {
      ctx.beginPath();
      ctx.moveTo(cx - 7, 15);
      ctx.lineTo(cx + 3, 24);
      ctx.lineTo(cx - 7, 33);
      ctx.stroke();
    }

    // Crisp luminous arrowhead reticle at tip
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(254, 24);
    ctx.lineTo(234, 12);
    ctx.lineTo(240, 24);
    ctx.lineTo(234, 36);
    ctx.closePath();
    ctx.fill();
  });

  // Dramatic Supersampled Crescent Claw / Blade Slash (256×256)
  paint('enemy-slash-detail', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Wide feathered outer energy sweep
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.arc(104, 128, 102, -1.16, 1.16);
    ctx.stroke();

    // Mid luminous crescent smear
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(108, 128, 100, -1.12, 1.12);
    ctx.stroke();

    // Razor-tapered sickle core (thick center -> needle tips)
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.arc(104, 128, 108, -1.08, 1.08);
    ctx.arc(92, 128, 96, 1.06, -1.06, true);
    ctx.closePath();
    ctx.fill();

    // Three sweeping razor claw-rake ribbons cutting across the crescent
    for (const [r, start, end, w, a] of [
      [88, -0.96, 0.92, 4.5, 0.85],
      [118, -0.82, 0.84, 3.2, 0.65],
      [72, -0.78, 0.72, 2.4, 0.5],
    ] as const) {
      ctx.strokeStyle = `rgba(255, 246, 224, ${a})`;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.arc(108, 128, r, start, end);
      ctx.stroke();
    }

    // Hot slash sparks flaking off the leading edge
    ctx.fillStyle = '#ffffff';
    for (const [sx, sy, sr] of [[196, 56, 3.2], [218, 96, 3.8], [222, 146, 3.4], [202, 192, 2.8]] as const) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Spinning Double-Crescent Whirlwind Blade Cyclone (256×256, tinted warm amber or storm cyan)
  paint('enemy-whirlwind-vortex', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const cx = 128, cy = 128;

    // Translucent outer wind disc with hollow center so the spinning enemy stays clearly visible
    const swirl = ctx.createRadialGradient(cx, cy, 34, cx, cy, 126);
    swirl.addColorStop(0, 'rgba(255, 255, 255, 0)');
    swirl.addColorStop(0.35, 'rgba(255, 255, 255, 0.08)');
    swirl.addColorStop(0.76, 'rgba(255, 255, 255, 0.28)');
    swirl.addColorStop(0.94, 'rgba(255, 255, 255, 0.42)');
    swirl.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = swirl;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // Two opposing razor-tapered crescent blade wakes (180° symmetry for twin cleavers)
    for (const base of [0, Math.PI]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(base);

      // Soft feathered motion blur ribbon
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(0, 0, 102, -0.25, 1.95);
      ctx.stroke();

      // Bright razor-tapered sickle arc (sharp leading edge -> fading tail)
      const bladeGrad = ctx.createLinearGradient(118, -12, -96, 88);
      bladeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      bladeGrad.addColorStop(0.42, 'rgba(255, 250, 236, 0.72)');
      bladeGrad.addColorStop(0.85, 'rgba(255, 255, 255, 0.14)');
      bladeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 118, -0.18, 2.08);
      ctx.arc(0, 0, 92, 2.02, -0.1, true);
      ctx.closePath();
      ctx.fill();

      // Inner secondary wind shear filaments
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 114, -0.16, 1.45);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0.22, 1.75);
      ctx.stroke();

      // Soft leading edge sparks
      ctx.fillStyle = '#ffffff';
      for (const [a, r, sr] of [[-0.08, 112, 3.4], [0.28, 116, 2.9], [0.68, 108, 2.4]] as const) {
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

  // Borderless Feathered Radial Energy & Fracture Impact Burst (256×256)
  paint('enemy-impact-detail', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const glow = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
    glow.addColorStop(0, 'rgba(255, 250, 240, 0.96)');
    glow.addColorStop(0.24, 'rgba(255, 214, 142, 0.82)');
    glow.addColorStop(0.56, 'rgba(240, 120, 70, 0.44)');
    glow.addColorStop(0.84, 'rgba(217, 76, 56, 0.14)');
    glow.addColorStop(1, 'rgba(217, 76, 56, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(128, 128, 128, 0, Math.PI * 2);
    ctx.fill();

    // Jagged radial energy fractures fading smoothly to 0 alpha at tips (zero hard rings!)
    for (let i = 0; i < 14; i++) {
      const a = i * (Math.PI * 2 / 14) + (i % 2) * 0.08;
      const r1 = 18, r2 = 62 + (i % 3) * 12, r3 = 112 + (i % 2) * 8;
      const x1 = 128 + Math.cos(a) * r1, y1 = 128 + Math.sin(a) * r1;
      const x2 = 128 + Math.cos(a + (i % 2 ? 0.12 : -0.1)) * r2, y2 = 128 + Math.sin(a + (i % 2 ? 0.12 : -0.1)) * r2;
      const x3 = 128 + Math.cos(a) * r3, y3 = 128 + Math.sin(a) * r3;
      const rg = ctx.createLinearGradient(x1, y1, x3, y3);
      rg.addColorStop(0, 'rgba(255, 248, 224, 0.9)');
      rg.addColorStop(0.55, 'rgba(255, 198, 124, 0.65)');
      rg.addColorStop(1, 'rgba(255, 138, 68, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = i % 2 ? 4.2 : 2.6;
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
