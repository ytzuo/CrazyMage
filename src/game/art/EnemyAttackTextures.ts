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

  // Upgraded ground telegraph sigils (256×256): distinct arcane geometry per threat class.
  for (const [kind, color, bright] of [
    ['melee', '#ff9d5c', '#ffe2b8'],
    ['ranged', '#c99aff', '#f0ddff'],
    ['boss', '#ff6b8a', '#ffd4df'],
  ] as const) {
    paint(`enemy-range-${kind}`, 256, 256, ctx => {
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      const fog = ctx.createRadialGradient(128, 128, 18, 128, 128, 128);
      fog.addColorStop(0, `${color}08`);
      fog.addColorStop(0.68, `${color}16`);
      fog.addColorStop(0.92, `${color}48`);
      fog.addColorStop(1, `${color}00`);
      ctx.fillStyle = fog;
      ctx.beginPath();
      ctx.arc(128, 128, 127, 0, Math.PI * 2);
      ctx.fill();

      // Soft outer halo + crisp perimeter rim
      ctx.strokeStyle = `${color}55`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(128, 128, 123, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = bright;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(128, 128, 124, 0, Math.PI * 2);
      ctx.stroke();

      // Inner dashed rhythm ring
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 9]);
      ctx.beginPath();
      ctx.arc(128, 128, 110, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      if (kind === 'melee') {
        // Eight inward directional hazard chevrons
        ctx.strokeStyle = `${bright}cc`;
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          const ca = Math.cos(a), sa = Math.sin(a);
          const px = -sa, py = ca;
          ctx.beginPath();
          ctx.moveTo(128 + ca * 105 + px * 7, 128 + sa * 105 + py * 7);
          ctx.lineTo(128 + ca * 95, 128 + sa * 95);
          ctx.lineTo(128 + ca * 105 - px * 7, 128 + sa * 105 - py * 7);
          ctx.stroke();
        }
      } else if (kind === 'ranged') {
        // Inscribed arcane octagram + cardinal starlight pips
        ctx.strokeStyle = `${color}66`;
        ctx.lineWidth = 1.6;
        for (const offset of [0, Math.PI / 4]) {
          ctx.beginPath();
          for (let i = 0; i <= 4; i++) {
            const a = offset + i * Math.PI / 2;
            const x = 128 + Math.cos(a) * 96, y = 128 + Math.sin(a) * 96;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.fillStyle = bright;
        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4;
          ctx.beginPath();
          ctx.arc(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Boss crimson ritual hexagram, perimeter teeth & center reticle
        ctx.strokeStyle = `${bright}88`;
        ctx.lineWidth = 1.8;
        for (const offset of [0, Math.PI / 3]) {
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = offset + i * Math.PI * 2 / 3;
            const x = 128 + Math.cos(a) * 94, y = 128 + Math.sin(a) * 94;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6;
          ctx.beginPath();
          ctx.moveTo(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 106);
          ctx.lineTo(128 + Math.cos(a) * 121, 128 + Math.sin(a) * 121);
          ctx.stroke();
        }
        ctx.strokeStyle = `${bright}aa`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(110, 128); ctx.lineTo(146, 128);
        ctx.moveTo(128, 110); ctx.lineTo(128, 146);
        ctx.stroke();
      }
    });
  }

  // Chain bomber molten blast annulus (telegraph & impact)
  for (const impact of [false, true]) {
    paint(impact ? 'enemy-bomb-ring-impact' : 'enemy-bomb-ring', 256, 256, ctx => {
      const inner = 128 * SPECIAL_ENEMIES.bomber.ringInner / SPECIAL_ENEMIES.bomber.ringOuter;
      const mid = (inner + 126) * 0.5;
      const glow = ctx.createRadialGradient(128, 128, inner, 128, 128, 128);
      if (impact) {
        glow.addColorStop(0, '#fff4c8dd');
        glow.addColorStop(0.35, '#ffae54cc');
        glow.addColorStop(0.75, '#e85226aa');
        glow.addColorStop(1, '#ff763300');
      } else {
        glow.addColorStop(0, '#ffae5c55');
        glow.addColorStop(0.5, '#ff863d1e');
        glow.addColorStop(0.92, '#ffb66855');
        glow.addColorStop(1, '#ff984800');
      }
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(128, 128, 127, 0, Math.PI * 2);
      ctx.arc(128, 128, inner, 0, Math.PI * 2, true);
      ctx.fill();

      ctx.strokeStyle = impact ? '#fff3c4' : '#ffb86e';
      ctx.lineWidth = impact ? 3.5 : 2.6;
      for (const radius of [inner, 125]) {
        ctx.beginPath();
        ctx.arc(128, 128, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Radial blast flares / hazard notches
      ctx.lineCap = 'round';
      for (let i = 0; i < 16; i++) {
        const a = i * Math.PI / 8;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.strokeStyle = impact ? (i % 2 ? '#fff8dc' : '#ffcf7a') : '#ffcf96aa';
        ctx.lineWidth = impact ? (i % 2 ? 3.2 : 2) : 1.8;
        ctx.beginPath();
        ctx.moveTo(128 + c * (inner + 4), 128 + s * (inner + 4));
        ctx.lineTo(128 + c * (impact ? 123 : mid + 9), 128 + s * (impact ? 123 : mid + 9));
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

      // Crisp leading edge sparks
      ctx.fillStyle = '#ffffff';
      for (const [a, r, sr] of [[-0.08, 116, 3.6], [0.28, 121, 3.1], [0.68, 112, 2.6]] as const) {
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crisp hazard boundary ring so the spin hitbox radius is readable
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(cx, cy, 121, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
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

  // Dramatic Radial Shockwave & Fracture Impact Burst (256×256)
  paint('enemy-impact-detail', 256, 256, ctx => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const glow = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    glow.addColorStop(0, '#fffaf0f2');
    glow.addColorStop(0.22, '#ffd68ecc');
    glow.addColorStop(0.58, '#f0784666');
    glow.addColorStop(0.88, '#d94c3824');
    glow.addColorStop(1, '#d94c3800');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(128, 128, 126, 0, Math.PI * 2);
    ctx.fill();

    // Jagged radial energy fractures with feathered glow halos
    for (let i = 0; i < 16; i++) {
      const a = i * (Math.PI * 2 / 16) + (i % 2) * 0.08;
      const r1 = 20, r2 = 64 + (i % 3) * 12, r3 = 114 + (i % 2) * 8;
      const x1 = 128 + Math.cos(a) * r1, y1 = 128 + Math.sin(a) * r1;
      const x2 = 128 + Math.cos(a + (i % 2 ? 0.12 : -0.1)) * r2, y2 = 128 + Math.sin(a + (i % 2 ? 0.12 : -0.1)) * r2;
      const x3 = 128 + Math.cos(a) * r3, y3 = 128 + Math.sin(a) * r3;
      ctx.strokeStyle = 'rgba(255, 180, 108, 0.45)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.stroke();
      ctx.strokeStyle = i % 2 ? '#fff4d4' : '#ffcf92';
      ctx.lineWidth = i % 2 ? 2.2 : 1.5;
      ctx.stroke();
    }

    // Double shockwave perimeter rings
    ctx.strokeStyle = 'rgba(255, 224, 168, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.stroke();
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
