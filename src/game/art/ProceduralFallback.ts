import type Phaser from 'phaser';
import { prepareEnemyTextures, prepareMageTextures } from './CharacterTextures';
import { prepareFoundryTextures } from './FoundryTextures';

/** Lazy-loaded fallback that rasterizes all procedural character/enemy/Boss art
 * only when the unified Inkbook atlas is unavailable.
 */
export function prepareAllProceduralCharacterArt(scene: Phaser.Scene): void {
  prepareMageTextures(scene);
  prepareEnemyTextures(scene);
  prepareFoundryTextures(scene);
}
