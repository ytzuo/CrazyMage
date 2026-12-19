import type Phaser from 'phaser';

export const SHARED_PIXEL_KEY = 'shared-solid-pixel';
export const SHARED_SHADOW_KEY = 'shared-entity-shadow';

/** Tiny shared textures so shadows, bars, and overlays batch with Images in WebGL MultiPipeline. */
export function prepareSharedPrimitives(scene: Phaser.Scene): void {
  if (!scene.textures.exists(SHARED_PIXEL_KEY)) {
    const tex = scene.textures.createCanvas(SHARED_PIXEL_KEY, 4, 4);
    if (tex) {
      tex.context.fillStyle = '#ffffff';
      tex.context.fillRect(0, 0, 4, 4);
      tex.refresh();
    }
  }
  if (!scene.textures.exists(SHARED_SHADOW_KEY)) {
    const tex = scene.textures.createCanvas(SHARED_SHADOW_KEY, 64, 32);
    if (tex) {
      const ctx = tex.context;
      const g = ctx.createRadialGradient(32, 16, 4, 32, 16, 30);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.78, 'rgba(255,255,255,0.92)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.save();
      ctx.translate(32, 16);
      ctx.scale(1, 0.5);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      tex.refresh();
    }
  }
}
