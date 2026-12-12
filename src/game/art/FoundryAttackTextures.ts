import type Phaser from 'phaser';

export const FOUNDRY_ATTACK_ART = {
  anvil: 'foundry-anvil',
  anvilWarning: 'foundry-anvil-warning',
  warning: 'foundry-flow-warning',
  blockedWarning: 'foundry-flow-blocked-warning',
  active: 'foundry-flow-active',
  waveWarning: 'foundry-wave-warning',
  waveActive: 'foundry-wave-active',
  waveSpark: 'foundry-wave-spark',
  stompWarning: 'foundry-stomp-warning',
  stompImpact: 'foundry-stomp-impact',
  slagWarning: 'foundry-slag-warning',
  slagFall: 'foundry-slag-fall',
  slag: 'foundry-hot-slag',
} as const;

export const FOUNDRY_WAVE_FLAME = {
  frames: Array.from({ length: 12 }, (_, index) => `flame-${index}`),
  frameMs: 55,
} as const;

type Context = CanvasRenderingContext2D;
type GroundWarning = 'anvil' | 'stomp' | 'slag';

/** Keep the boundary visible from the first frame and reserve the brightest cue for impact. */
export function foundryWarningAlpha(remaining: number, duration: number): number {
  const progress = 1 - remaining / duration;
  return 0.58 + 0.13 * progress + 0.29 * progress ** 4;
}

function stroke(c: Context, path: Path2D, color: string, width: number): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(path);
}

function paintAnvil(ctx: Context): void {
  ctx.translate(48, 43);
  const shadow = new Path2D();
  shadow.ellipse(0, 21, 38, 13, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#110b10a6';
  ctx.fill(shadow);
  const foot = new Path2D('M-24 7 L24 7 L34 21 L28 29 L-29 29 L-35 21Z');
  const bevel = new Path2D('M-30 -11 L30 -11 L24 7 L21 15 L-21 15 L-23 7Z');
  const top = new Path2D('M-32 -25 L29 -25 L37 -17 L32 -5 L-34 -5 L-39 -14Z');
  for (const [shape, color] of [[foot, '#5b3b36'], [bevel, '#6d575a'], [top, '#9f8579']] as const) {
    ctx.fillStyle = color;
    ctx.fill(shape);
    stroke(ctx, shape, '#302227', 3);
  }
  stroke(ctx, new Path2D('M-32 -21 L27 -21 L34 -17 M-27 26 L28 26'), '#eab67d', 2);
  ctx.fillStyle = '#e6ae75';
  ctx.fill(new Path2D('M-9 -3 L9 -3 L0 9Z'));
}

function paintTrack(c: Context, mode: 'flow' | 'blocked' | 'wave'): void {
  const wave = mode === 'wave';
  const blocked = mode === 'blocked';
  const wash = c.createLinearGradient(0, 0, 0, 96);
  wash.addColorStop(0, '#f27b43a0');
  wash.addColorStop(0.08, '#ca512d48');
  wash.addColorStop(0.5, '#6f302c48');
  wash.addColorStop(0.92, '#ca512d48');
  wash.addColorStop(1, '#f27b43a0');
  c.fillStyle = wash;
  c.fillRect(0, 0, 256, 96);

  stroke(c, new Path2D('M2 4H254V92H2Z'), '#261723e6', 4);
  stroke(c, new Path2D('M2 4H254 M2 92H254'), '#ffd193e6', 2);
  for (let x = 22; x < 246; x += 42) {
    const slashes = new Path2D();
    slashes.moveTo(x, 5); slashes.lineTo(x + 8, 13);
    slashes.moveTo(x, 91); slashes.lineTo(x + 8, 83);
    stroke(c, slashes, '#ffac62aa', 1.5);
  }
  if (wave) {
    c.fillStyle = '#ffc57588';
    c.fillRect(2, 5, 7, 86);
    for (const x of [20, 85, 150, 215]) {
      stroke(c, new Path2D(`M${x} 23 l17 25 -17 25 M${x + 8} 30 l12 18 -12 18`), '#ffd798a8', 2);
    }
  } else {
    c.setLineDash([11, 6]);
    stroke(c, new Path2D('M3 48H249'), '#ffe5b7d0', 1.4);
    c.setLineDash([]);
    for (const x of [40, 100, 160, 204]) {
      stroke(c, new Path2D(`M${x} 42 l7 6 -7 6`), '#fff1c7ee', 1.7);
    }
  }
  if (blocked) {
    c.fillStyle = '#ffc47460';
    c.fillRect(243, 5, 12, 86);
    stroke(c, new Path2D('M253 3V93 M243 11l9 9 M243 31l9 9 M243 51l9 9 M243 71l9 9 M246 36l-9 12 9 12'), '#ffefbc', 2.3);
  }
}

function paintFlow(c: Context): void {
  const heat = c.createLinearGradient(0, 0, 0, 96);
  heat.addColorStop(0, '#ec472100');
  heat.addColorStop(0.19, '#e64c2e79');
  heat.addColorStop(0.4, '#ff753aee');
  heat.addColorStop(0.5, '#ffe3a0');
  heat.addColorStop(0.63, '#ff813cde');
  heat.addColorStop(0.86, '#e74c2a56');
  heat.addColorStop(1, '#ec472100');
  const envelope = new Path2D('M0 25Q22 16 48 30T95 24Q121 9 152 24T203 26Q228 18 256 26V73Q220 87 192 76T139 81Q114 88 87 72T47 78Q23 85 0 69Z');
  c.fillStyle = heat;
  c.fill(envelope);
  for (let i = 0; i < 7; i++) {
    const y = 29 + i * 6;
    const ribbon = new Path2D();
    ribbon.moveTo(0, y);
    for (let x = 8; x <= 256; x += 8) {
      ribbon.lineTo(x, y + Math.sin(x / 22 + i * 1.71) * (3 + i % 3) + Math.sin(x / 9 + i) * 1.3);
    }
    stroke(c, ribbon, i % 3 === 1 ? '#fff3cba0' : '#ffad618c', i % 3 === 1 ? 2.6 : 1.5);
  }
  for (let i = 0; i < 28; i++) {
    const x = 3 + i * 61 % 235, y = 9 + i * 23 % 77;
    stroke(c, new Path2D(`M${x} ${y} l${5 + i * 7 % 13} ${i % 3 - 1}`), i % 4 ? '#fa834a9e' : '#fff4c1c9', i % 3 === 0 ? 1.7 : 1);
  }
}

function flameTongue(x: number, tip: number, base: number, width: number, bend: number): Path2D {
  const height = base - tip;
  const tongue = new Path2D();
  tongue.moveTo(x - width, base);
  tongue.bezierCurveTo(x - width * 1.2, base - height * 0.4, x + bend * 0.5, tip + height * 0.46, x + bend, tip);
  tongue.bezierCurveTo(x + bend - 3, tip + height * 0.4, x + width * 0.8, base - height * 0.7, x + width, base - 6);
  tongue.quadraticCurveTo(x + width * 0.7, base + 5, x - width, base);
  return tongue;
}

function paintWave(c: Context, phase: number): void {
  // Local -Y faces forward. The low embers at +Y are dragged in the wave's wake.
  const bed = c.createLinearGradient(0, 34, 0, 80);
  bed.addColorStop(0, '#95272b00');
  bed.addColorStop(0.40, '#b93f2bcc');
  bed.addColorStop(0.67, '#802a28bf');
  bed.addColorStop(1, '#52202300');
  const wake = new Path2D();
  wake.moveTo(0, 40);
  for (let x = 8; x <= 256; x += 8) wake.lineTo(x, 36 + 6 * Math.sin(x / 15 + phase));
  wake.lineTo(256, 80);
  wake.lineTo(0, 80);
  wake.closePath();
  c.fillStyle = bed;
  c.fill(wake);

  const roots = [5, 23, 49, 73, 88, 114, 132, 149, 179, 203, 223, 248];
  for (let i = 0; i < roots.length; i++) {
    const beat = phase + i * 1.79;
    const x = roots[i] + 3 * Math.sin(beat);
    const tip = (i % 3 === 1 ? 20 : 12) + 7 * Math.sin(beat) + 4 * Math.sin(2 * beat + 0.45);
    const base = 61 + 5 * Math.cos(beat - 0.6);
    const bend = 11 * Math.sin(beat + 1.2) + 7 * Math.sin(phase - i * 0.74);
    const width = (i % 3 === 0 ? 18 : 11) + 2 * Math.cos(beat);
    const outer = c.createLinearGradient(0, tip, 0, base + 5);
    outer.addColorStop(0, '#ffaf45dd');
    outer.addColorStop(0.33, '#ff913f');
    outer.addColorStop(0.72, '#e54f2cef');
    outer.addColorStop(1, '#9a2c25a8');
    c.fillStyle = outer;
    c.fill(flameTongue(x, tip, base, width, bend));

    const innerTip = tip + (base - tip) * (i % 3 === 0 ? 0.22 : 0.4);
    const inner = c.createLinearGradient(0, innerTip, 0, base);
    inner.addColorStop(0, '#ffe291ce');
    inner.addColorStop(0.43, i % 3 === 0 ? '#ffdf88' : '#ffb657');
    inner.addColorStop(0.82, i % 3 === 0 ? '#fff1bbed' : '#ffdc82bd');
    inner.addColorStop(1, '#ff823a00');
    c.fillStyle = inner;
    c.fill(flameTongue(x + 2 * Math.cos(beat), innerTip, base - 2, width * (0.39 + 0.08 * Math.sin(beat)), bend * 0.63));
  }

  for (let i = 0; i < 10; i++) {
    const beat = phase + i * 2.11;
    const x = 5 + i * 23 % 243 + 3 * Math.cos(beat);
    const y = 66 + 4 * Math.sin(beat + i);
    const streak = new Path2D();
    streak.moveTo(x, y);
    streak.quadraticCurveTo(x + 3, y - 1, x + 10 + i % 3 * 2, y + 1);
    stroke(c, streak, i % 3 ? '#d4492b99' : '#ff994aab', 1.5);
  }
}

function prepareWaveFlame(scene: Phaser.Scene): void {
  const width = 256, height = 80, columns = 4;
  const frames = FOUNDRY_WAVE_FLAME.frames;
  const total = frames.length;
  const sheet = scene.textures.createCanvas(FOUNDRY_ATTACK_ART.waveActive, columns * width, Math.ceil(total / columns) * height)!;
  const c = sheet.context;
  for (let i = 0; i < total; i++) {
    const x = (i % columns) * width, y = Math.floor(i / columns) * height;
    sheet.add(frames[i], 0, x, y, width, height);
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, width, height);
    c.clip();
    paintWave(c, i * Math.PI * 2 / total);
    c.restore();
  }
  sheet.refresh();
}

function paintWaveSpark(c: Context): void {
  const halo = c.createRadialGradient(16, 8, 0, 16, 8, 8);
  halo.addColorStop(0, '#fff8e8bb');
  halo.addColorStop(1, '#ffffff00');
  c.fillStyle = halo;
  c.fillRect(8, 0, 16, 16);
  const streak = c.createLinearGradient(0, 3, 0, 30);
  streak.addColorStop(0, '#fffbed');
  streak.addColorStop(0.35, '#fff9e9');
  streak.addColorStop(1, '#ffffff00');
  c.fillStyle = streak;
  c.fill(new Path2D('M16 2Q20 3 19 8L16 31L13 9Q12 4 16 2Z'));
}

function paintRing(c: Context, kind: GroundWarning): void {
  c.translate(80, 80);
  const wash = c.createRadialGradient(0, 0, 7, 0, 0, 80);
  wash.addColorStop(0, '#a24a2931');
  wash.addColorStop(0.7, '#a83e2b2e');
  wash.addColorStop(0.93, '#de674754');
  wash.addColorStop(1, '#d4594140');
  const outer = new Path2D();
  outer.arc(0, 0, 77, 0, Math.PI * 2);
  c.fillStyle = wash;
  c.fill(outer);
  stroke(c, outer, '#301c28', 4.4);
  stroke(c, outer, '#ffca8b', 2);
  const rim = new Path2D();
  rim.arc(0, 0, 67, 0, Math.PI * 2);
  c.setLineDash([8, 5]);
  stroke(c, rim, '#ff946bbd', 1.55);
  c.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    c.save();
    c.rotate(i * Math.PI / 4);
    stroke(c, new Path2D('M0 -76v8'), '#fff1bc', 1.8);
    if (kind === 'stomp' && i % 2 === 0) {
      c.fillStyle = '#eca5609e';
      c.fill(new Path2D('M-7 -63H7L0 -48Z'));
    }
    c.restore();
  }
  const glyph = kind === 'anvil' ? 'M-29 -12H29L18 1H9L17 13H-17L-9 1H-18Z'
    : kind === 'stomp' ? 'M0 -28L7 -10L27 0L7 10L0 28L-7 10L-27 0L-7 -10Z'
    : 'M0 -24L16 0L0 24L-16 0Z M0 -32v9 M0 23v9 M-24 0h8 M16 0h8';
  stroke(c, new Path2D(glyph), '#ffd09ad6', 1.85);
}

function paintStomp(c: Context): void {
  c.translate(80, 80);
  const heat = c.createRadialGradient(0, 0, 4, 0, 0, 80);
  heat.addColorStop(0, '#fff2c9');
  heat.addColorStop(0.23, '#ffad62ed');
  heat.addColorStop(0.57, '#eb623ca0');
  heat.addColorStop(0.83, '#ff805289');
  heat.addColorStop(0.9, '#ffbb75cc');
  heat.addColorStop(1, '#fa733900');
  c.fillStyle = heat;
  c.fillRect(-80, -80, 160, 160);
  for (let i = 0; i < 10; i++) {
    c.save();
    c.rotate(i * 0.628);
    const length = 53 + i * 17 % 22;
    const fissure = new Path2D(`M0 5L-4 19L3 34L-8 44L-5 ${length} M3 34L17 43L18 ${length - 11}`);
    stroke(c, fissure, '#a53627b0', 4);
    stroke(c, fissure, '#ffd790bd', 1.45);
    const shard = new Path2D(`M4 ${length}l-4 -8 8 4Z`);
    c.fillStyle = '#ffc782b3';
    c.fill(shard);
    c.restore();
  }
}

function paintSlag(c: Context): void {
  const heat = c.createRadialGradient(64, 64, 12, 64, 64, 64);
  heat.addColorStop(0, '#5b261deb');
  heat.addColorStop(0.67, '#aa412cdd');
  heat.addColorStop(0.87, '#ff8148c4');
  heat.addColorStop(0.96, '#f55a2848');
  heat.addColorStop(1, '#ed522100');
  c.fillStyle = heat;
  c.fillRect(0, 0, 128, 128);
  const cracks = new Path2D('M10 61L30 54L43 64L63 55L71 62L91 53L116 62 M43 64L49 78L65 86L69 110 M71 62L79 80L96 84 M63 55L57 37L68 19');
  stroke(c, cracks, '#ee6027b0', 5);
  stroke(c, cracks, '#ffd089df', 1.7);
  c.fillStyle = '#ffd68bcb';
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.39;
    const distance = 16 + i * 7 % 38;
    c.fillRect(64 + Math.cos(angle) * distance, 64 + Math.sin(angle) * distance, 2 + i % 3, 2);
  }
}

function paintSlagFall(c: Context): void {
  const gradient = c.createLinearGradient(0, 1, 0, 76);
  gradient.addColorStop(0, '#ff713100');
  gradient.addColorStop(0.52, '#ff7b3c88');
  gradient.addColorStop(0.86, '#ffc35b');
  gradient.addColorStop(1, '#ff6e39');
  c.fillStyle = gradient;
  c.fill(new Path2D('M18 0Q21 34 31 53L36 65L28 77L15 79L4 67L10 51Q16 37 18 0Z'));
  c.fillStyle = '#fff2b2';
  c.fill(new Path2D('M14 56L20 50L29 58L31 66L26 73L14 73L9 65Z'));
  stroke(c, new Path2D('M8 18L12 44 M29 23L27 44'), '#ff9d6ab6', 1.4);
}

export function prepareFoundryAttackTextures(scene: Phaser.Scene): void {
  const art = FOUNDRY_ATTACK_ART;
  if (scene.textures.exists(art.anvil)) return;
  const make = (key: string, width: number, height: number, paint: (c: Context) => void): void => {
    const texture = scene.textures.createCanvas(key, width, height)!;
    paint(texture.context);
    texture.refresh();
  };
  make(art.anvil, 96, 88, paintAnvil);
  make(art.anvilWarning, 160, 160, c => paintRing(c, 'anvil'));
  make(art.warning, 256, 96, c => paintTrack(c, 'flow'));
  make(art.blockedWarning, 256, 96, c => paintTrack(c, 'blocked'));
  make(art.active, 256, 96, paintFlow);
  make(art.waveWarning, 256, 96, c => paintTrack(c, 'wave'));
  prepareWaveFlame(scene);
  make(art.waveSpark, 32, 32, paintWaveSpark);
  make(art.stompWarning, 160, 160, c => paintRing(c, 'stomp'));
  make(art.stompImpact, 160, 160, paintStomp);
  make(art.slagWarning, 160, 160, c => paintRing(c, 'slag'));
  make(art.slagFall, 40, 80, paintSlagFall);
  make(art.slag, 128, 128, paintSlag);
}
