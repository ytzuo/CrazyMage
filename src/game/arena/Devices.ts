import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { Point2D } from './maps';
import type { MapEvents } from './MapEvents';

export interface DeviceMarker extends Point2D {
  readonly glyph: 'pearl' | 'lever' | 'moon' | 'star' | 'bolt';
  level: number; // 0 dormant, 1 ready, 2–3 active or enhanced
}

export function entered(p: Point2D, site: Point2D & { inside: boolean }, radius = 42) {
  const was = site.inside;
  site.inside = (p.x - site.x) ** 2 + (p.y - site.y) ** 2 <= radius * radius;
  return site.inside && !was;
}

export abstract class Devices {
  abstract readonly markers: readonly DeviceMarker[];
  abstract reset(): void;
  strike?(points: readonly Point2D[]): void;
  abstract update(dt: number, player: Player, enemies: EnemySystem, events: MapEvents, healing: number): void;
  protected scene: Phaser.Scene;
  private readonly images: Phaser.GameObjects.Image[] = [];
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }
  protected image(x: number, y: number, key: string, depth = 6) {
    const v = this.scene.add.image(x, y, key).setDepth(depth);
    this.images.push(v);
    return v;
  }
  destroy() {
    for (const image of this.images) image.destroy();
  }
}
