import type Phaser from 'phaser';
import atlasUrl from './inkbook.webp?url';
import atlasJsonUrl from './inkbook.json?url';
import { hasSpriteKey, INKBOOK_ATLAS_KEY } from '../../src/game/art/SpriteAtlas';

/** Call in preload before other code registers character textures.
 * Loads inkbook.webp + inkbook.json directly as one unified Phaser texture atlas,
 * eliminating 193 CanvasTexture copies, ~35 MB duplicate RAM/VRAM, and GPU texture-switch flushes.
 */
export function preloadInkbook(scene: Phaser.Scene): void {
  if (!scene.textures.exists(INKBOOK_ATLAS_KEY)) {
    scene.load.atlas(INKBOOK_ATLAS_KEY, atlasUrl, atlasJsonUrl);
  }
}

/** Call first in create. Kept as an idempotent hook; if the atlas failed to download,
 * call `ensureInkbookArt(scene)` to lazy-load procedural fallback builders on demand.
 */
export function installInkbook(_scene: Phaser.Scene): void {
  // Native Phaser atlas is already installed into scene.textures during preload.
}

/** Ensures character/enemy artwork is ready. Returns true immediately when the Inkbook atlas
 * is present; otherwise dynamically loads the procedural fallback chunk and restarts the scene.
 */
export function ensureInkbookArt(scene: Phaser.Scene): boolean {
  if (hasSpriteKey(scene, 'mage-body-detail')) return true;
  void import('../../src/game/art/ProceduralFallback').then(({ prepareAllProceduralCharacterArt }) => {
    if (!scene.sys || !scene.textures) return;
    prepareAllProceduralCharacterArt(scene);
    if (scene.sys.isActive()) scene.scene.restart();
  });
  return false;
}
