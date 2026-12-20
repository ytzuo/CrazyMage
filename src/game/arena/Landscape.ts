import type Phaser from 'phaser';
import { bakeCanvasTexture } from '../art/SpriteAtlas.ts';
import type { ArenaMapId } from './maps';

type Canvas = CanvasRenderingContext2D;
export function cut(c: Canvas, ink: string, path: string) {
  c.fillStyle = ink;
  c.fill(new Path2D(path));
}
export function line(c: Canvas, ink: string, width: number, path: string) {
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.stroke(new Path2D(path));
}
export function ring(c: Canvas, ink: string, width: number, r: number) {
  c.beginPath();
  c.arc(0, 0, r, 0, 2 * Math.PI);
  c.strokeStyle = ink;
  c.lineWidth = width;
  c.stroke();
}
function radial(c: Canvas, count: number, paint: (i: number) => void) {
  c.save();
  for (let i = 0; i < count; ++i) {
    paint(i);
    c.rotate((2 * Math.PI) / count);
  }
  c.restore();
}

/** Bake side walls, a light-catching lip and a down-right cast shadow from the silhouette.
 * Keep them in the same texture so geometry and shadows always move together. */
export function relief(c: Canvas, height: number, side: string, glint: string) {
  const { width, height: h } = c.canvas;
  const mask = document.createElement('canvas');
  mask.width = width;
  mask.height = h;
  const ink = mask.getContext('2d')!;
  ink.drawImage(c.canvas, 0, 0);
  c.save();
  c.resetTransform();
  c.globalCompositeOperation = 'destination-over';
  const layer = (color: string, dx: number, dy: number) => {
    ink.globalCompositeOperation = 'source-in';
    ink.fillStyle = color;
    ink.fillRect(0, 0, width, h);
    c.drawImage(mask, dx, dy);
  };
  layer(glint, -1, -2);
  for (let y = 1; y <= height; y += 2) layer(y === height ? '#101123' : side, 0, y);
  c.globalAlpha = 0.48;
  layer('#080a1c', Math.ceil(height * 0.85), height * 1.6);
  c.restore();
}

function gear(c: Canvas) {
  radial(c, 16, () => cut(c, '#724539', 'M-9 -61L-7 -75H7L9 -61Z'));
  ring(c, '#281d24', 22, 51);
  ring(c, '#754739', 13, 57);
  ring(c, '#986043', 2, 62);
  radial(c, 6, () => cut(c, '#704337', 'M-8 -53H8L6 -18H-6Z'));
  ring(c, '#925939', 9, 19);
  ring(c, '#291c22', 15, 7.5);
}

export function paintLandmark(c: Canvas, id: ArenaMapId) {
  c.save();
  c.translate(192, 184);
  c.scale(0.96, 0.89);
  switch (id) {
    case 'foundry':
      // Stepped cast-iron plinth with corner clamps.
      cut(c, '#211a20', 'M-165 -113L-113 -165H113L165 -113V113L113 165H-113L-165 113Z');
      cut(c, '#5b3731', 'M-150 -106L-106 -150H106L150 -106V106L106 150H-106L-150 106Z');
      radial(c, 4, () => {
        cut(c, '#956046', 'M-180 -100L-100 -180H-66L-180 -66Z');
        cut(c, '#372328', 'M-155 -102L-102 -155H-90L-155 -90Z');
        line(c, '#b56537', 4, 'M-62 -158H62M-48 -146H48');
      });
      c.save();
      c.scale(1.84, 1.84);
      gear(c);
      c.restore();
      ring(c, '#38252a', 86, 43);
      cut(c, '#bc7648', 'M-101 -26H86L78 -4L48 12H24L18 40L58 56H-56L-23 39L-30 10Q-86 4 -101 -26Z');
      cut(c, '#ffb963', 'M-101 -26H86L79 -19H-91ZM-22 -38L-40 -72L-7 -53L5 -85L18 -53L42 -68L28 -38Z');
      break;
    case 'observatory':
      ring(c, '#101f36', 158, 88);
      ring(c, '#688eab', 2, 186);
      ring(c, '#8f775a', 12, 163);
      ring(c, '#f4d699', 2, 168);
      radial(c, 60, (i) => line(c, '#202c44', i % 5 ? 2 : 5, i % 5 ? 'M0 -159V-164' : 'M0 -156V-170'));
      radial(c, 12, () => cut(c, '#c4aa73', 'M0 -151L5 -140L0 -128L-5 -140Z'));
      ring(c, '#6c92ac', 1.5, 112);
      radial(c, 8, (i) =>
        cut(c, i % 2 ? '#527797' : '#95b3bf', i % 2 ? 'M0 -92L11 -12L-11 -12Z' : 'M0 -126L19 0H-19Z'),
      );
      ring(c, '#c19b66', 5, 65);
      break;
    case 'sanctum':
      radial(c, 8, (i) => {
        cut(c, '#181735', 'M-4 -16L-44 -108L-25 -139L0 -184L33 -136L44 -107Z');
        cut(c, i % 2 ? '#423d67' : '#554b76', 'M0 -32L-37 -106L0 -168L36 -106Z');
        cut(c, '#77649c', 'M0 -32L-37 -106L0 -168L-25 -104Z');
        cut(c, '#9792be', 'M8 -137L-17 -99H-2L-9 -71L20 -109H4Z');
      });
      cut(c, '#332947', 'M-87 -40L0 -91L89 -43V43L0 90L-87 39Z');
      line(c, '#a9927e', 3, 'M-77 -36L0 -79L78 -37V37L0 79L-77 35Z');
      cut(c, '#b7a0f3', 'M8 -69L-47 13H-7L-22 71L51 -16H9L30 -69Z');
      break;
    case 'temple':
      c.rotate(-0.16);
      cut(c, '#123445', 'M-158 -94L-79 -139L61 -153L122 -108L144 40L87 116L-83 139L-164 65Z');
      line(c, '#437878', 8, 'M-135 -65L-65 -114L64 -128L100 -100M122 -10L125 27L72 99L-59 116');
      c.setLineDash([9, 5]);
      line(c, '#70917f', 8, 'M-120 -54L-61 -98L64 -112L98 -84M106 3L105 25L69 84L-74 102');
      c.setLineDash([]);
      cut(
        c,
        '#b19d75',
        'M0 -102L20 -57H8V3Q55 2 60 -45H45L77 -84L86 -34L73 -41Q70 16 8 23L6 88H-6L-8 23Q-70 16 -73 -41L-86 -34L-77 -84L-45 -45H-60Q-55 2 -8 3V-57H-20Z',
      );
      cut(
        c,
        '#509793',
        'M-174 31Q-138 -12 -84 24T17 36Q57 11 95 44Q148 78 182 22Q152 93 90 60T-17 61Q-46 68 -85 41T-174 31Z',
      );
      cut(c, '#142e3e', 'M-5 151L43 74L38 61L128 -44L80 28L105 22L71 39L52 66L59 76Z');
  }
  c.restore();
  relief(c, 13, '#111122', '#83766c');
}

// All vignettes use the same local origin. Only the moving pieces need frame updates.
function furnace(c: Canvas) {
  cut(c, '#201922', 'M-116 87V-31H-94V-108H-53V-49Q0 -112 53 -49V-108H95V-30H116V87Z');
  for (const x of [-92, 64]) {
    c.fillStyle = '#6b4136';
    c.fillRect(x, -104, 28, 171);
    c.fillStyle = '#9b5b39';
    c.fillRect(x + 3, -104, 6, 171);
    for (const y of [-96, -71, 19, 48]) {
      c.fillStyle = '#30212a';
      c.fillRect(x - 6, y, 40, 12);
      c.fillStyle = '#915640';
      c.fillRect(x - 4, y, 36, 4);
    }
  }
  cut(c, '#8e5236', 'M-61 51V-14A61 61 0 0 1 61 -14V51Z');
  cut(c, '#291b22', 'M-49 51V-13A49 49 0 0 1 49 -13V51Z');
  cut(c, '#c55129', 'M-40 48V-5A40 40 0 0 1 40 -5V48Z');
  cut(c, '#ffac46', 'M-39 46Q-45 24 -26 -4L-18 21L6 -31Q6 6 26 22L34 2L40 46Z');
  line(c, '#362028', 8, 'M-24 -45V47M0 -45V47M24 -45V47M-48 -3H48');
  cut(c, '#59352d', 'M-105 43H105V78H-105Z');
  line(c, '#c1703e', 5, 'M-105 45H105M-76 64H76');
  for (const x of [-109, 109])
    for (let y = -89; y < 35; y += 19) line(c, '#86543c', 4, `M${x} ${y}q-11 -10 0 -14q11 0 0 14v13`);
}

function telescope(c: Canvas) {
  cut(c, '#364967', 'M-127 85L-92 47L-65 59L-35 31L20 33L55 65L97 53L126 88Z');
  cut(c, '#97bccc', 'M-114 71L-92 47L-65 59L-35 31L20 33L55 65L97 53L112 70L59 77L8 51L-57 72L-81 65Z');
  line(c, '#122038', 17, 'M-52 78L0 -22L50 78M0 0V90');
  line(c, '#b09369', 7, 'M-52 78L0 -22L50 78M0 0V90');
  c.translate(0, -24);
  c.rotate(-0.52);
  cut(c, '#121e34', 'M-114 -13H-71V-26H6V-38H109V38H6V26H-71V13H-114Z');
  cut(c, '#5a7997', 'M-69 -21H15V21H-69ZM10 -33H98V33H10Z');
  cut(c, '#aac8d4', 'M-69 -15H15V-9H-69ZM10 -24H98V-14H10Z');
  line(c, '#b99967', 11, 'M-103 -13V13M-64 -25V25M7 -37V37M94 -41V41');
  line(c, '#93ddfb', 5, 'M106 -29V29');
  ring(c, '#b99b6e', 10, 20);
}

function ruins(c: Canvas, sea: boolean) {
  const shade = sea ? '#0d2939' : '#1d1932';
  const stone = sea ? '#305967' : '#504775';
  const light = sea ? '#69918c' : '#8d7fa8';
  cut(c, shade, 'M-127 78L-88 20L-15 33L41 -4L125 27L64 97Z');
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side * 54, 27);
    c.rotate(side * 0.14);
    cut(c, shade, 'M-38 35V-4H-30V-106L-9 -96L8 -111L29 -106V-4H40V35Z');
    cut(c, stone, 'M-26 0V-96L-8 -88L12 -102L24 -99V0ZM-34 4H34V27H-34Z');
    cut(c, light, 'M-26 0V-96L-15 -91V0ZM-34 4H34V12H-34Z');
    line(c, shade, 5, 'M-6 -84V-8M9 -87V-8');
    if (!sea) {
      line(c, '#b19978', 4, 'M-34 -83H35');
      cut(c, '#994959', 'M-30 -80H26V-67L-13 -40L-7 -52L-30 -29Z');
      cut(c, '#e6bd89', 'M-24 -77H15L-21 -56L-12 -68Z');
    }
    cut(c, '#10132488', 'M13 -101L24 -99V-4H34V27H14Z');
    cut(c, light, 'M-34 4L-25 -5H26L34 4ZM-30 -106L-20 -113L-4 -106L11 -118L29 -106L8 -111L-9 -96Z');
    c.restore();
  }
  if (sea) {
    line(c, stone, 24, 'M-70 -63Q-64 -114 -13 -110M11 -106Q53 -106 69 -70');
    line(c, light, 4, 'M-80 -66Q-73 -122 -13 -120');
    c.lineCap = 'round';
    line(c, '#ba6359', 8, 'M-71 84Q-75 32 -97 15M-78 48L-108 40L-111 25M-83 38L-78 9M-75 62L-50 42L-48 24');
    cut(c, '#439182', 'M51 82Q54 30 18 14Q50 14 63 63Q42 1 84 -12Q57 9 73 58Q74 28 111 22Q83 43 80 78Z');
  } else {
    cut(c, '#706594', 'M-106 11L-125 -25L-95 -36L-77 -12ZM80 67L90 30L119 41L105 74Z');
    cut(c, '#b5a7d4', 'M-106 11L-125 -25L-95 -36L-110 -19ZM80 67L90 30L119 41L96 44Z');
  }
}

function paintReach(c: Canvas, id: ArenaMapId) {
  if (id === 'foundry') {
    cut(c, '#251a20', 'M-256 -36H256V36H-256Z');
    cut(c, '#110e1b', 'M-256 -26H256V-9H-256Z');
    cut(c, '#a54328', 'M-256 -20H256V20H-256Z');
    cut(c, '#ea702f', 'M-256 10L-160 -9L-50 3L60 -10L140 5L256 10V16H-256Z');
    for (let x = -248; x < 256; x += 32) line(c, '#302126', 11, `M${x} -25l16 50`);
    line(c, '#895140', 6, 'M-256 -30H256M-256 30H256');
  } else if (id === 'observatory') {
    cut(c, '#15243e', 'M-242 -42L-121 -92L-40 -51L136 -109L242 -28L169 75L-30 97L-119 37Z');
    cut(c, '#597695', 'M-242 -42L-121 -92L-40 -51L136 -109L242 -28L130 -93L-54 -30L-116 -71Z');
    cut(c, '#97baca', 'M-242 -42L-121 -92L-40 -51L136 -109L-44 -42L-126 -83Z');
    line(c, '#617e99', 2, 'M-140 -36L-53 21L25 -3L62 31L149 -24L111 -52L25 -3');
    for (const [x, y] of [
      [-140, -36],
      [-53, 21],
      [25, -3],
      [62, 31],
      [149, -24],
      [111, -52],
    ]) {
      cut(c, '#abd2dc', `M${x} ${y - 12}l3 9l7 3l-7 3l-3 9l-3 -9l-7 -3l7 -3Z`);
    }
  } else if (id === 'sanctum') {
    cut(c, '#18172d', 'M-256 0L-96 -40L-36 -12L76 -56L55 -32L256 -4L137 8L71 72L77 23L-45 45L-101 4Z');
    cut(c, '#5f5988', 'M-233 -6L-96 -40L-36 -12L76 -56L55 -32L256 -4L78 -13L104 26L43 3L-35 27L-107 -2Z');
    cut(
      c,
      '#332c59',
      'M-180 -17L-96 -40L-36 -12L76 -56L55 -32L256 -4L60 -12L54 5L41 -7L19 9L4 -1L-38 11L-94 -17Z',
    );
    cut(
      c,
      '#8176aa',
      'M-192 -12L-96 -40L-36 -12L76 -56L29 -22Q6 -34 -9 -8Q-36 -2 -48 2Q-76 -19 -94 -10Q-91 -36 -133 -20Z',
    );
    cut(
      c,
      '#18172d',
      'M-104 -32L-132 -96L-117 -84L-124 -123L-97 -59L-114 -71L-67 -12ZM122 12L148 63L165 54L194 115L156 69L133 75Z',
    );
    line(c, '#b1a7cd', 2, 'M-197 -14L-96 -40L-36 -12L76 -56L55 -32L220 -9');
    cut(c, '#a09cd4', 'M-40 43L77 20L71 72L61 42L-21 58L-109 12Z');
  } else {
    cut(c, '#406460', 'M-255 56Q-161 40 -91 -41T68 -64T254 -25Q181 -19 103 49T-88 71Z');
    cut(c, '#637765', 'M-221 54Q-133 26 -91 -41T68 -64T254 -25Q205 -21 116 -43Q-30 -89 -87 1Q-110 34 -221 54Z');
    cut(c, '#81937a', 'M-20 -58Q38 -72 139 -35Q54 -59 -20 -58ZM-131 53Q-107 33 -32 26Q-77 39 -131 53Z');
    c.rotate(-0.28);
    for (const x of [-78, -38, 2, 42]) {
      c.fillStyle = '#244952';
      c.fillRect(x, -24, 34, 34);
      c.fillStyle = '#64857b';
      c.fillRect(x + 4, -20, 15, 15);
    }
  }
}

function shoal(c: Canvas) {
  for (const [x, y] of [
    [-78, 0],
    [-15, -34],
    [8, 27],
    [61, -5],
  ]) {
    cut(c, '#072131', `M${x} ${y}q19 -18 42 0q-19 16 -42 0l-15 10l4 -10l-4 -11Z`);
  }
}

export class Landscape {
  private readonly pieces: Phaser.GameObjects.Image[] = [];
  private readonly moving: Phaser.GameObjects.Image[] = [];
  private readonly kelp: Phaser.GameObjects.Image[] = [];
  private readonly still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private readonly id: ArenaMapId;
  constructor(scene: Phaser.Scene, id: ArenaMapId) {
    this.id = id;
    const key = 'landscape-' + id;
    const bake = (part: string, w: number, h: number, draw: (c: Canvas) => void) => {
      bakeCanvasTexture(scene, key + part, w, h, (c) => {
        c.translate(w / 2, h / 2);
        draw(c);
      });
    };
    const place = (part: string, x: number, y: number, depth = 0.5) => {
      const view = scene.add.image(1200 + x, 900 + y, key + part).setDepth(depth);
      this.pieces.push(view);
      return view;
    };
    bake('edge', 320, 316, (c) => {
      if (id === 'foundry') furnace(c);
      else if (id === 'observatory') telescope(c);
      else ruins(c, id === 'temple');
      relief(c, 15, '#13182b', '#8a8175');
    });
    bake('reach', 512, 256, (c) => paintReach(c, id));
    for (const x of [-960, -480, 0, 480, 960])
      for (const s of [-1, 1]) {
        place('edge', x, s * 794, 2.4)
          .setAlpha(0.84)
          .setScale(x % 960 ? 0.7 : 0.94);
      }
    for (const s of [-1, 1]) {
      for (const y of [-400, 0, 400]) place('edge', s * 1090, y, 2.4);
    }
    if (id === 'foundry') {
      bake('gear', 184, 184, (c) => {
        gear(c);
        relief(c, 7, '#241722', '#9c664b');
      });
      for (const s of [-1, 1]) {
        for (const y of [-512, 0, 512]) place('reach', s * 810, y).setRotation(Math.PI / 2);
        for (const y of [-555, 555]) place('reach', s * 256, y);
        for (const y of [-1, 1]) {
          this.moving.push(place('gear', s * 481, y * 78));
          place('edge', s * 815, y * 420, 1.3).setScale(0.78);
        }
      }
    } else if (id === 'observatory') {
      bake('orbit', 512, 512, (c) => {
        ring(c, '#849ab6', 2, 236);
        ring(c, '#a28968', 3, 220);
        radial(c, 8, (i) => {
          ringAtPole(c, i % 3 === 0 ? 10 : 4);
        });
      });
      this.moving.push(place('orbit', 0, 0));
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          place('reach', x * 590, y * 276).setRotation(-x * y * 0.55);
          place('edge', x * 850, y * 450).setScale(0.65);
        }
    } else if (id === 'sanctum') {
      bake('flag', 144, 104, (c) => {
        cut(c, '#763954', 'M-70 -20Q-32 -60 8 -36T72 -31L42 -9L67 9L22 6L55 38Q-17 4 -70 27Z');
        cut(c, '#cb875c', 'M-70 -20Q-32 -60 8 -36T72 -31Q44 -4 0 -33T-70 -13Z');
        cut(c, '#e8ca98', 'M-14 -29L-42 0H-21L-36 17L0 -9H-25Z');
      });
      for (const s of [-1, 1]) {
        for (const y of [-1, 1]) {
          place('reach', s * 372, y * 178)
            .setRotation(s * y * 0.53)
            .setAlpha(0.6);
          place('edge', s * 732, y * 409).setScale(0.78);
          this.moving.push(
            place('flag', s * 732 + 53, y * 409 - 57, 1.3)
              .setOrigin(0, 0.5)
              .setScale(0.75),
          );
        }
        place('reach', 0, s * 554)
          .setRotation(s * 0.1)
          .setAlpha(0.6);
      }
    } else {
      bake('shoal', 240, 100, shoal);
      bake('kelp', 94, 120, (c) => {
        cut(
          c,
          '#0e3441',
          'M0 60Q-50 28 -32 -30Q-29 12 -5 19Q-34 -20 2 -57Q-11 -12 7 -2Q39 -42 42 -30Q12 -6 19 10Q42 0 41 -12Q49 32 16 60Z',
        );
        cut(
          c,
          '#307768',
          'M0 60Q-36 32 -32 -30Q-31 14 -5 24ZM4 54Q-29 -22 2 -57Q-11 -23 8 9ZM10 58Q40 32 40 1Q19 12 10 58Z',
        );
        cut(c, '#599981', 'M7 30Q-13 -12 2 -57Q-3 -15 7 11ZM0 60Q-36 32 -32 -30Q-26 22 0 60Z');
      });
      for (const s of [-1, 1]) {
        place('reach', s * 354, -s * 144)
          .setRotation(-0.18)
          .setAlpha(0.78);
        place('reach', s * 654, s * 442).setRotation(0.56);
        place('edge', s * 525, s * 132).setScale(0.8);
        place('edge', s * 815, -s * 402).setScale(0.67);
        for (const y of [-1, 1])
          this.kelp.push(
            place('kelp', s * 462, y * 172, 1.6)
              .setOrigin(0.5, 1)
              .setScale(s * y > 0 ? 0.7 : 0.9),
          );
        this.moving.push(
          place('shoal', -s * 340, s * 138, 1.5)
            .setFlipX(s < 0)
            .setAlpha(0.58),
        );
      }
    }
  }

  update(ms: number) {
    if (this.still) return;
    for (let i = 0; i < this.kelp.length; i++) this.kelp[i].rotation = 0.18 * Math.sin(ms * 0.0018 + i);
    for (let i = 0; i < this.moving.length; i++) {
      const v = this.moving[i];
      switch (this.id) {
        case 'foundry':
          v.rotation = (i % 2 ? 1 : -1) * ms * 0.00021;
          break;
        case 'observatory':
          v.rotation = ms * 0.00012;
          break;
        case 'sanctum':
          v.rotation = 0.065 * Math.sin(ms * 0.003 + i);
          break;
        case 'temple':
          v.x = 1200 + (v.flipX ? -1 : 1) * (((ms * 0.044 + 1130) % 2940) - 1470);
          v.y = 900 + (v.flipX ? -136 : 136) + 21 * Math.sin(ms * 0.001 + i);
      }
    }
  }
  destroy() {
    for (const v of this.pieces) v.destroy();
  }
}

function ringAtPole(c: Canvas, r: number) {
  c.save();
  c.translate(0, -236);
  ring(c, '#222f46', r + 3, r / 2);
  ring(c, '#e6bd7d', r, r / 2);
  c.restore();
}
