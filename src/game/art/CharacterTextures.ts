import { prepareAstrolabeTextures } from './AstrolabeTextures';
import { prepareWeaverTextures } from './WeaverTextures';
import { prepareGuardianTextures } from './GuardianTextures';
import { paintCoreEnemyCanvas, paintTripleArtilleryCanvas, paintVariantDetails } from './EnemyModelDetails';
import { prepareSpecialEnemyTextures } from './SpecialEnemyTextures';
import { prepareEnemyLegTextures } from './EnemyLegTextures';
import { prepareMageLegTextures, paintMageLeg } from './MageLegTextures';
import Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import { SCHOOLS, type School } from '../upgrades/definitions';
import type { EnemyVariant } from '../enemies/variants';

const ink = 0x252b35;
type Painter = (g: Phaser.GameObjects.Graphics) => void;
/** Static artwork is rasterized once; entities only transform cached images. */
function texture(scene: Phaser.Scene, key: string, width: number, height: number, paint: Painter): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  paint(g); g.generateTexture(key, width, height); g.destroy();
}
function shape(g: Phaser.GameObjects.Graphics, points: number[], color: number, outline = ink): void {
  g.fillStyle(color).lineStyle(2, outline).beginPath().moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.closePath().fillPath().strokePath();
}

export const MAGE_PALETTES = {
  fire: {robe:0xa54b3c,light:0xe18a59,dark:0x602e38,trim:0xffd19a,crystal:0xffae55},
  ice: {robe:0x4c8ba7,light:0xa3d6dd,dark:0x2d526d,trim:0xe0faff,crystal:0x9deaff},
  lightning: {robe:0x735aab,light:0xb59ace,dark:0x3f315f,trim:0xf6dfa0,crystal:0xffe77a},
} as const;
export type CharacterGender = 'male' | 'female';
export const mageBodyTexture = (school:School, gender:CharacterGender='male'):string => gender==='female'?`mage-body-${school}-female-detail`:school==='fire'?'mage-body-detail':`mage-body-${school}-detail`;
export const mageStaffTexture = (school:School):string => school==='fire'?'mage-staff-detail':`mage-staff-${school}-detail`;
export type SchoolArtwork = Record<School,{body:string;staff:string}>;

export function prepareMageTextures(scene: Phaser.Scene): void {
  for (const school of SCHOOLS) {
    const palette = MAGE_PALETTES[school];
    for(const gender of ['male','female'] as const) {
    const paintBody=(g:Phaser.GameObjects.Graphics,limbs:boolean):void=>{
      if(limbs)for(const x of [42,67])paintMageLeg(g,palette,x);
      shape(g, gender==='female'?[47,112,80,112,91,163,78,176,63,172,45,177,30,164]:[44,112,84,112,96,166,78,173,63,169,47,174,31,166], palette.robe);
      shape(g, [44,119,57,126,49,166,34,163], palette.light, palette.robe);
      shape(g, [71,119,83,116,93,164,77,169], palette.dark, palette.dark);
      g.lineStyle(2,palette.trim).lineBetween(44,128,39,159).lineBetween(56,135,53,164);
      g.lineStyle(2,palette.dark).lineBetween(70,133,74,166).lineBetween(84,140,88,159);
      shape(g, [43,113,32,125,30,145,41,148,49,123], palette.robe);
      g.fillStyle(0xe3bf99).fillRoundedRect(30,141,11,10,4);
      g.fillStyle(0x584839).fillRoundedRect(42,127,42,9,2);
      g.lineStyle(2,0xb49765).strokeRect(59,127,10,9);
      g.fillStyle(0x8a6248).fillRoundedRect(75,132,13,15,3);
      g.lineStyle(1,0xc59464).lineBetween(77,137,86,137);
      shape(g, [42,112,62,123,84,112,78,104,48,104], 0xb5c6d0);
      shape(g, [49,112,63,119,56,128], palette.light);
      if(gender==='female') {
        // Golden cascading curls are baked into the shared body texture.
        shape(g,[42,91,55,88,51,116,47,134,43,150,32,147,35,129,32,112,37,99],0xdbaa4b);
        shape(g,[75,89,86,94,94,109,90,125,96,139,88,153,78,147,81,130,77,112],0xdbaa4b);
        for(let i=0;i<4;i++) {
          const y=103+i*14;
          for(const x of [i%2?38:42,i%2?89:85]) {
            g.fillStyle(0x9c6b2f).fillCircle(x,y,8);
            g.fillStyle(0xe9bb5e).fillCircle(x,y-1,6.5);
            g.fillStyle(0xffe499,0.85).fillEllipse(x-2,y-2,3,8);
            g.lineStyle(1.5,0xb77d36).strokeEllipse(x+1,y+1,7,8);
          }
        }
      }
      g.fillStyle(0xab785b).fillRoundedRect(46,91,36,26,8);
      g.fillStyle(0xe6bf94).fillRoundedRect(47,89,32,24,8);
      g.fillStyle(0xf8d9ad).fillEllipse(57,97,17,13);
      g.fillStyle(gender==='female'?0xe9bb5e:0x674d40).fillTriangle(45,88,58,88,45,103).fillTriangle(79,88,70,89,80,103);
      g.fillStyle(ink).fillRoundedRect(53,98,5,8,2).fillRoundedRect(69,98,5,8,2);
      g.fillStyle(0xffffff).fillRect(54,98,2,2).fillRect(70,98,2,2);
      g.lineStyle(1,0x9f6958).lineBetween(61,110,66,110);
      if(gender==='female') {
        g.lineStyle(2,ink).lineBetween(51,99,56,97).lineBetween(71,97,76,99);
        g.fillStyle(0xd98d88,0.5).fillEllipse(51,107,6,3).fillEllipse(76,107,6,3);
        g.fillStyle(palette.trim).fillCircle(81,108,2.5);
      } else g.lineStyle(2,0x674d40).lineBetween(52,96,58,95).lineBetween(68,95,74,96);
      shape(g, [34,88,52,41,63,36,67,51,84,88], palette.robe);
      shape(g, [37,86,53,44,59,42,53,85], palette.light, palette.light);
      shape(g, [65,51,82,86,65,84], palette.dark, palette.dark);
      g.lineStyle(1,0xb3d2db).lineBetween(49,64,45,77);
      g.lineStyle(2,0xd6b77a).lineBetween(36,83,80,83);
      g.fillStyle(0xa98553).fillRoundedRect(36,82,47,7,2);
      g.fillStyle(0xebd59e).fillRect(59,82,8,7);
      shape(g, [28,88,42,86,81,86,98,91,93,98,36,97,25,93], palette.dark);
      g.lineStyle(2,palette.trim).lineBetween(29,89,48,91).lineBetween(48,91,91,91);
      g.fillStyle(palette.crystal).fillCircle(61,64,2).fillCircle(66,74,1.5);
      if(school==='fire') shape(g,[60,57,56,69,63,67,67,72,69,63,64,53],palette.crystal,palette.trim);
      else if(school==='ice') g.lineStyle(2,palette.crystal).lineBetween(57,61,69,71).lineBetween(57,71,69,61).lineBetween(63,56,63,76);
      else shape(g,[65,53,57,67,64,67,60,79,71,62,65,62],palette.crystal,palette.trim);
    };
    const bodyKey=mageBodyTexture(school,gender);
    texture(scene,bodyKey,128,192,g=>paintBody(g,true));
    texture(scene,`${bodyKey}-torso`,128,192,g=>paintBody(g,false));
    prepareMageLegTextures(scene,bodyKey,palette);
    }
    texture(scene, mageStaffTexture(school), 64, 112, g => {
      shape(g,[40,19,47,19,46,97,41,97],0x6f4936);
      g.lineStyle(2,0xbc8a56).lineBetween(42,27,42,91);
      for(let y=48;y<70;y+=5)g.lineStyle(2,0xd4b880).lineBetween(40,y,47,y+2);
      shape(g,[35,15,44,5,53,15,50,27,38,27],0xc79e55);
      shape(g,[38,15,44,9,49,15,46,23,41,23],palette.crystal,0xf2dca1);
      if(school==='fire') shape(g,[38,23,35,15,41,10,44,0,49,10,52,16,48,25],palette.crystal,palette.trim);
      else if(school==='ice') g.lineStyle(2,palette.trim).lineBetween(33,15,55,15).lineBetween(44,4,44,27);
      else shape(g,[47,2,36,17,44,16,40,29,53,12,46,13],palette.crystal,palette.trim);
      g.fillStyle(0xffffff,0.8).fillTriangle(40,15,44,11,44,20);
      g.fillStyle(0xe3bf99).fillRoundedRect(37,57,11,10,4);
      g.lineStyle(1,0xaa7857).lineBetween(39,61,46,61).lineBetween(39,64,46,64);
    });
  }
}

export const enemyTexture = (kind: EnemyKind, variant: EnemyVariant = 'normal'): string => `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
/** Double-resolution source art keeps the original logical size and hit radius. */
export const enemyArtScale = (kind: EnemyKind, radius: number): number => radius / (kind === 'brute' ? 58 : 40);
export function prepareEnemyTextures(scene: Phaser.Scene): void {
  prepareSpecialEnemyTextures(scene);
  prepareWeaverTextures(scene);
  prepareAstrolabeTextures(scene);
  const canvasTex = (key: string, paint: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const art = scene.textures.createCanvas(key, 128, 128)!;
    paint(art.context);
    art.refresh();
  };
  for (const kind of ['chaser', 'swift', 'ranged', 'brute', 'artillery'] as const) {
    canvasTex(enemyTexture(kind), ctx => paintCoreEnemyCanvas(ctx, kind));
  }
  prepareGuardianTextures(scene);
  canvasTex(enemyTexture('artillery', 'triple'), ctx => paintTripleArtilleryCanvas(ctx));
  // Distinct silhouettes and insignia remain visible through hit/ice tinting.
  const variants: [EnemyKind, EnemyVariant][] = [['chaser', 'splitter'], ['swift', 'dasher'], ['ranged', 'volley'], ['brute', 'guardian']];
  for (const [kind, variant] of variants) {
    canvasTex(enemyTexture(kind, variant), ctx => {
      ctx.drawImage(scene.textures.get(enemyTexture(kind)).getSourceImage() as HTMLCanvasElement, 0, 0);
      paintVariantDetails(ctx, variant);
    });
  }
  prepareEnemyLegTextures(scene);
}
