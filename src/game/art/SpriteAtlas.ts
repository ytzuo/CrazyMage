import type Phaser from 'phaser';

export const INKBOOK_ATLAS_KEY = 'inkbook-atlas-v1';

/** Paint onto an offscreen canvas first, then register once with Phaser via addCanvas()
 * so WebGL performs a single texImage2D upload instead of two (createCanvas + refresh).
 * Falls back to createCanvas() in minimal test mocks without document or addCanvas.
 */
export function bakeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  paint: (c: CanvasRenderingContext2D) => void,
): Phaser.Textures.CanvasTexture | null {
  if (!scene.textures || scene.textures.exists(key)) return null;
  if (typeof document !== 'undefined' && typeof scene.textures.addCanvas === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      paint(ctx);
      return scene.textures.addCanvas(key, canvas);
    }
  }
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return null;
  paint(tex.context);
  tex.refresh();
  return tex;
}

/** True when the unified Inkbook texture atlas has been loaded into this scene. */
export function hasInkbookAtlas(scene: Phaser.Scene): boolean {
  return !!scene.textures?.exists(INKBOOK_ATLAS_KEY);
}

/** True when `key` is available either as a frame in the Inkbook atlas or as a standalone texture. */
export function hasSpriteKey(scene: Phaser.Scene, key: string): boolean {
  const textures = scene.textures;
  if (!textures) return false;
  if (textures.exists(INKBOOK_ATLAS_KEY) && textures.get(INKBOOK_ATLAS_KEY).has(key)) return true;
  return textures.exists(key);
}

/** Create a Phaser Image resolving `key` from the Inkbook atlas when present, else standalone texture. */
export function addSpriteImage(scene: Phaser.Scene, x: number, y: number, key: string): Phaser.GameObjects.Image {
  const textures = scene.textures;
  if (textures.exists(INKBOOK_ATLAS_KEY) && textures.get(INKBOOK_ATLAS_KEY).has(key)) {
    return scene.add.image(x, y, INKBOOK_ATLAS_KEY, key);
  }
  return scene.add.image(x, y, key);
}

/** Switch an Image's visual to logical sprite `key` (atlas frame or standalone texture). */
export function setSpriteKey(image: Phaser.GameObjects.Image, key: string): Phaser.GameObjects.Image {
  const textures = image.scene.textures;
  if (textures.exists(INKBOOK_ATLAS_KEY) && textures.get(INKBOOK_ATLAS_KEY).has(key)) {
    if (image.texture.key === INKBOOK_ATLAS_KEY && image.frame.name === key) return image;
    return image.setTexture(INKBOOK_ATLAS_KEY, key);
  }
  if (image.texture.key === key) return image;
  return image.setTexture(key);
}

/** Return the logical sprite key of an Image (atlas frame name if using Inkbook, else texture key). */
export function spriteKeyOf(image: Phaser.GameObjects.Image): string {
  return image.texture.key === INKBOOK_ATLAS_KEY ? image.frame.name : image.texture.key;
}

/** Draw a logical sprite key (atlas frame or standalone texture) onto a 2D canvas context. */
export function drawSpriteToCanvas(
  scene: Phaser.Scene,
  key: string,
  ctx: CanvasRenderingContext2D,
  dx = 0,
  dy = 0,
  dw?: number,
  dh?: number,
): boolean {
  const textures = scene.textures;
  if (textures.exists(INKBOOK_ATLAS_KEY)) {
    const atlas = textures.get(INKBOOK_ATLAS_KEY);
    if (atlas.has(key)) {
      const frame = atlas.get(key);
      const source = atlas.getSourceImage() as CanvasImageSource;
      ctx.drawImage(
        source,
        frame.cutX,
        frame.cutY,
        frame.cutWidth,
        frame.cutHeight,
        dx,
        dy,
        dw ?? frame.cutWidth,
        dh ?? frame.cutHeight,
      );
      return true;
    }
  }
  if (!textures.exists(key)) return false;
  const source = textures.get(key).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  ctx.drawImage(source, dx, dy, dw ?? source.width, dh ?? source.height);
  return true;
}

let exportCanvas: HTMLCanvasElement | null = null;
let exportCtx: CanvasRenderingContext2D | null = null;

/** Export a logical sprite key as a PNG data URL (supports both Inkbook atlas frames and standalone textures). */
export function exportSpriteDataUrl(scene: Phaser.Scene, key: string): string {
  const textures = scene.textures;
  if (textures.exists(INKBOOK_ATLAS_KEY)) {
    const atlas = textures.get(INKBOOK_ATLAS_KEY);
    if (atlas.has(key)) {
      const frame = atlas.get(key);
      if (!exportCanvas) {
        exportCanvas = document.createElement('canvas');
        exportCtx = exportCanvas.getContext('2d');
      }
      if (!exportCtx) return '';
      if (exportCanvas.width !== frame.cutWidth || exportCanvas.height !== frame.cutHeight) {
        exportCanvas.width = frame.cutWidth;
        exportCanvas.height = frame.cutHeight;
      } else {
        exportCtx.clearRect(0, 0, frame.cutWidth, frame.cutHeight);
      }
      const source = atlas.getSourceImage() as CanvasImageSource;
      exportCtx.drawImage(
        source,
        frame.cutX,
        frame.cutY,
        frame.cutWidth,
        frame.cutHeight,
        0,
        0,
        frame.cutWidth,
        frame.cutHeight,
      );
      return exportCanvas.toDataURL('image/png');
    }
  }
  return textures.exists(key) ? textures.getBase64(key) : '';
}
