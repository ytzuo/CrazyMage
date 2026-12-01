import { prepareAstrolabeTextures } from './AstrolabeTextures';
import { prepareWeaverTextures } from './WeaverTextures';
import { prepareGuardianTextures } from './GuardianTextures';
import { paintCoreEnemyCanvas, paintTripleArtilleryCanvas, paintVariantDetails } from './EnemyModelDetails';
import { prepareSpecialEnemyTextures } from './SpecialEnemyTextures';
import { prepareEnemyLegTextures } from './EnemyLegTextures';
import type Phaser from 'phaser';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';

export {
  MAGE_ART,
  MAGE_PALETTES,
  mageBodyTexture,
  mageStaffTexture,
  paintMageCapeCanvas,
  paintMageTorsoCanvas,
  paintMageLeftArmCanvas,
  paintMageHeadCanvas,
  paintMageBodyCanvas,
  paintMageStaffCanvas,
  prepareMageTextures,
  type CharacterGender,
  type SchoolArtwork,
} from './MageTextures';

type Ctx = CanvasRenderingContext2D;

export const enemyTexture = (kind: EnemyKind, variant: EnemyVariant = 'normal'): string =>
  `enemy-${kind}-detail${variant === 'normal' ? '' : `-${variant}`}`;
/** Double-resolution source art keeps the original logical size and hit radius. */
export const enemyArtScale = (kind: EnemyKind, radius: number): number => radius / (kind === 'brute' ? 58 : 40);

export function prepareEnemyTextures(scene: Phaser.Scene): void {
  prepareSpecialEnemyTextures(scene);
  prepareWeaverTextures(scene);
  prepareAstrolabeTextures(scene);
  const canvasTex = (key: string, paint: (ctx: Ctx) => void): void => {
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
