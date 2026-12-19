import type Phaser from 'phaser';
import atlasUrl from './inkbook.png?url';
import atlasJsonUrl from './inkbook.json?url';
import { INKBOOK_ATLAS_KEY } from '../../src/game/art/SpriteAtlas';

/** Call in preload before other code registers character textures.
 * Loads inkbook.png + inkbook.json directly as one unified Phaser texture atlas,
 * eliminating 193 CanvasTexture copies, ~35 MB duplicate RAM/VRAM, and GPU texture-switch flushes.
 */
export function preloadInkbook(scene: Phaser.Scene): void {
  if (!scene.textures.exists(INKBOOK_ATLAS_KEY)) {
    scene.load.atlas(INKBOOK_ATLAS_KEY, atlasUrl, atlasJsonUrl);
  }
}

/** Call first in create. Kept as an idempotent hook; if the atlas failed to download,
 * procedural texture builders automatically populate missing keys.
 */
export function installInkbook(_scene: Phaser.Scene): void {
  // Native Phaser atlas is already installed into scene.textures during preload.
}
