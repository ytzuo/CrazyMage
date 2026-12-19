import type Phaser from 'phaser';
import { FOUNDRY_ART, FOUNDRY_FEET } from '../art/CharacterSpecs';
import { addSpriteImage, setSpriteKey } from '../art/SpriteAtlas';
import type { Enemy } from './EnemySystem';

/** Shared arena rig: source textures are 2×, while dimensions here are in world units. */
export class FoundryRig {
  private readonly view: Phaser.GameObjects.Container;
  private readonly feet: Phaser.GameObjects.Image[];
  private readonly parts: Phaser.GameObjects.Image[];
  private readonly hull: Phaser.GameObjects.Image;
  private readonly leftBellows: Phaser.GameObjects.Image;
  private readonly rightBellows: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly scale: number;
  private gait = 0;
  private idle = 0;
  private stride = 0;
  private enraged = false;
  private tinted = false;
  private fill = false;
  private tint = 0xffffff;
  private glowFlashed = false;

  constructor(scene: Phaser.Scene, private readonly enemy: Enemy) {
    this.scale = enemy.spec.radius / 54 * 0.5;
    this.view = scene.add.container(0, -3).setRotation(-Math.PI / 4);
    const image = (x: number, y: number, key: string) => addSpriteImage(scene, x, y, key).setScale(this.scale);
    this.feet = FOUNDRY_FEET.map(({ x, y }) => image(x, y, FOUNDRY_ART.foot));
    this.hull = image(0, 0, FOUNDRY_ART.hull);
    this.leftBellows = image(-55, -10, FOUNDRY_ART.bellows);
    this.rightBellows = image(55, -10, FOUNDRY_ART.bellows).setFlipX(true);
    this.glow = image(0, 64, FOUNDRY_ART.grateGlow);
    this.parts = [...this.feet, this.hull, this.leftBellows, this.rightBellows, this.glow];
    this.view.add(this.parts);
    enemy.view.addAt(this.view, enemy.view.getIndex(enemy.body) + 1);
    this.pose();
  }

  advance(delta: number, dx: number, dy: number, facingX: number, facingY: number): void {
    const distance = Math.hypot(dx, dy);
    this.idle = (this.idle + delta * 0.005) % (Math.PI * 2);
    this.gait = (this.gait + distance * 0.14) % (Math.PI * 2);
    this.stride = distance > 0.01 ? Math.min(1, this.stride + delta / 140) : Math.max(0, this.stride - delta / 140);
    if (Math.abs(facingX) + Math.abs(facingY) > 0.01) {
      const target = Math.atan2(facingY, facingX) - Math.PI / 2;
      const difference = target - this.view.rotation;
      const shortest = Math.atan2(Math.sin(difference), Math.cos(difference));
      this.view.rotation += shortest * Math.min(1, delta / 125);
    }
  }

  pose(firingPressure = 0, stomp = 0): void {
    const enraged = this.enemy.health.current <= this.enemy.health.maximum / 2;
    if (enraged !== this.enraged) {
      this.enraged = enraged;
      setSpriteKey(this.leftBellows, enraged ? FOUNDRY_ART.brokenBellows : FOUNDRY_ART.bellows);
    }
    this.enemy.body.setVisible(false);
    const lift = Math.sin(stomp * Math.PI / 2);
    const bounce = Math.cos(this.gait * 2) * this.stride * 1.8 - lift * 4 - firingPressure * 3;
    const pressure = Math.sin(this.idle);
    for (let i = 0; i < FOUNDRY_FEET.length; i++) {
      const { x, y, phase } = FOUNDRY_FEET[i];
      const stride = Math.sin(this.gait + phase) * this.stride;
      this.feet[i].setPosition(x, y + 8 * stride - (i === 3 ? 9 * lift : 0)).setRotation(0.11 * stride);
    }
    this.hull.y = bounce;
    this.hull.setRotation(-lift * 0.055);
    this.leftBellows.setRotation(enraged ? -0.18 + pressure * 0.04 : -firingPressure * 0.12);
    this.rightBellows.setRotation(firingPressure * 0.12 + lift * 0.08);
    this.leftBellows.setPosition(-55 - pressure * (enraged ? 0.5 : 2), -10 + bounce)
      .setScale(this.scale * (1 + pressure * (enraged ? 0.015 : 0.07) - firingPressure * (enraged ? 0.03 : 0.22)), this.scale);
    this.rightBellows.setPosition(55 + pressure * 2, -10 + bounce)
      .setScale(this.scale * (1 + pressure * 0.07 - firingPressure * 0.22), this.scale);
    this.glow.setY(64 + bounce).setAlpha(Math.min(1, (enraged ? 0.9 : 0.82) + pressure * 0.1 + firingPressure * 0.18));
    this.syncTint();
    const glowHot = firingPressure > 0.72 && !this.enemy.body.isTinted;
    if (glowHot !== this.glowFlashed) {
      this.glowFlashed = glowHot;
      if (glowHot) this.glow.setTint(0xffffd9);
      else if (!this.enemy.body.isTinted) this.glow.clearTint();
    }
  }

  syncTint(): void {
    const b = this.enemy.body;
    if (this.tinted === b.isTinted && this.fill === b.tintFill && this.tint === b.tintTopLeft) return;
    this.tinted = b.isTinted;
    this.fill = b.tintFill;
    this.tint = b.tintTopLeft;
    this.glowFlashed = false;
    if (b.isTinted) {
      for (const part of this.parts) {
        if (b.tintFill) part.setTintFill(b.tintTopLeft);
        else part.setTint(b.tintTopLeft);
      }
    } else {
      for (const part of this.parts) part.clearTint();
    }
  }

  destroy(): void {
    if (this.view.scene) this.view.destroy();
  }
}
