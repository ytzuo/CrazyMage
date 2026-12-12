import type Phaser from 'phaser';
import atlasUrl from './inkbook.png?url';
import atlas from './inkbook.json';

const sheetKey = 'inkbook-source-v1';
const frames = Object.entries(atlas.frames);

/** Call in preload before other code registers character textures. */
export function preloadInkbook(scene: Phaser.Scene): void {
  if (!scene.textures.exists(sheetKey) && !frames.every(([key]) => scene.textures.exists(key))) {
    scene.load.image(sheetKey, atlasUrl);
  }
}

/** Call first in create. Existing renderers require a CanvasTexture per key. */
export function installInkbook(scene: Phaser.Scene): void {
  const textures = scene.textures;
  if (frames.every(([key]) => textures.exists(key))) return;
  // A failed download leaves the built-in procedural texture builders in charge.
  if (!textures.exists(sheetKey)) return;
  const source = textures.get(sheetKey).getSourceImage() as HTMLImageElement;
  if (source.width !== atlas.meta.size.w || source.height !== atlas.meta.size.h) {
    throw new Error('Inkbook atlas and frame metadata do not match');
  }
  for (const [key] of frames) {
    if (textures.exists(key)) throw new Error('Install Inkbook before creating ' + key);
  }
  const added: string[] = [];
  try {
    for (const [key, { frame: { x, y, w, h } }] of frames) {
      const texture = textures.createCanvas(key, w, h);
      if (!texture) throw new Error('Failed to allocate ' + key);
      added.push(key);
      texture.context.drawImage(source, x, y, w, h, 0, 0, w, h);
      texture.refresh();
    }
  } catch (error) {
    for (const key of added) textures.remove(key);
    throw error;
  }
  textures.remove(sheetKey);
}
