import type Phaser from 'phaser';

// Identical frame sizes and fixed endpoints keep every return stroke on target.
export const lightningShapes = {
  arc: {width: 320, height: 88, count: 3},
  beam: {width: 640, height: 112, count: 3},
  bolt: {width: 152, height: 384, count: 3},
} as const;
export type Strike = keyof typeof lightningShapes;

export function lightningFrame(kind: Strike, index: number) {
  return `lightning-${kind}-detail-${index}`;
}

export class LightningFlash {
  private phase = 0;
  private readonly kind: Strike;
  private readonly start: number;

  constructor(kind: Strike, start: number) {
    this.kind = kind;
    this.start = start;
  }

  update(view: Phaser.GameObjects.Image, age: number, life: number) {
    const t = Math.min(1, age/life);
    const phase = t < .23 ? 0 : t < .48 ? 1 : 2;
    if (phase !== this.phase) {
      this.phase = phase;
      view.setTexture(lightningFrame(this.kind, (this.start + phase) % lightningShapes[this.kind].count));
    }
    // Rapid leader, return stroke, then a quiet ionized trail.
    const alpha = t < .23 ? 1 - 2*t : t < .48 ? .97 - 1.86*(t-.23) : .5*((1-t)/.52)**2;
    view.setAlpha(alpha);
  }
}
