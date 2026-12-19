import { prepareAstrolabeTextures } from './AstrolabeTextures';
import { prepareWeaverTextures } from './WeaverTextures';
import { prepareGuardianTextures } from './GuardianTextures';
import { paintCoreEnemyCanvas, paintTripleArtilleryCanvas, paintVariantDetails } from './EnemyModelDetails';
import { prepareSpecialEnemyTextures } from './SpecialEnemyTextures';
import { ENEMY_ART_RES, prepareEnemyLegTextures } from './EnemyLegTextures';
import { hasSpriteKey } from './SpriteAtlas';
import { enemyArtScale } from '../enemies/enemyAnimation';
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
export { enemyArtScale };

export function prepareEnemyTextures(scene: Phaser.Scene): void {
  prepareSpecialEnemyTextures(scene);
  prepareWeaverTextures(scene);
  prepareAstrolabeTextures(scene);
  const size = 128 * ENEMY_ART_RES;
  const canvasTex = (key: string, paint: (ctx: Ctx) => void): void => {
    if (hasSpriteKey(scene, key)) return;
    const art = scene.textures.createCanvas(key, size, size)!;
    art.context.save();
    art.context.scale(ENEMY_ART_RES, ENEMY_ART_RES);
    paint(art.context);
    art.context.restore();
    art.refresh();
  };
  for (const kind of ['chaser', 'swift', 'ranged', 'brute', 'artillery', 'whirlwind', 'burrower', 'hook'] as const) {
    canvasTex(enemyTexture(kind), ctx => paintCoreEnemyCanvas(ctx, kind));
  }
  prepareGuardianTextures(scene);
  canvasTex(enemyTexture('artillery', 'triple'), ctx => paintTripleArtilleryCanvas(ctx));
  // Distinct silhouettes and insignia remain visible through hit/ice tinting.
  const variants: [EnemyKind, EnemyVariant][] = [
    ['chaser', 'splitter'],
    ['swift', 'dasher'],
    ['ranged', 'volley'],
    ['brute', 'guardian'],
    ['whirlwind', 'gale'],
    ['burrower', 'spine'],
    ['hook', 'tether'],
  ];
  for (const [kind, variant] of variants) {
    const key = enemyTexture(kind, variant);
    if (hasSpriteKey(scene, key)) continue;
    const art = scene.textures.createCanvas(key, size, size)!;
    art.context.drawImage(scene.textures.get(enemyTexture(kind)).getSourceImage() as HTMLCanvasElement, 0, 0);
    art.context.save();
    art.context.scale(ENEMY_ART_RES, ENEMY_ART_RES);
    paintVariantDetails(art.context, variant);
    art.context.restore();
    art.refresh();
  }
  prepareEnemyLegTextures(scene);
}
