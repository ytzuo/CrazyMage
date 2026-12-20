import { prepareReadyLights } from './DeviceArt.ts';
import type Phaser from 'phaser';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { Point2D } from './maps';
import type { MapEvents } from './MapEvents';

export interface DeviceMarker extends Point2D {
  readonly glyph: 'pearl' | 'flame' | 'star' | 'bolt';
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
  private readonly lights: { base: Phaser.GameObjects.Image; sparks: Phaser.GameObjects.Image | null }[] = [];
  private readonly snapshotMarkers: DeviceMarker[] = [];
  protected readonly still =
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  prepareLights(color: number) {
    prepareReadyLights(this.scene);
    for (const { x, y, glyph, level } of this.markers) {
      this.snapshotMarkers.push({ x, y, glyph, level });
      this.lights.push({
        base: this.image(x, y, 'device-light', 3.6).setTint(color),
        sparks: glyph === 'bolt' ? null : this.image(x, y - 60, 'device-sparks', 7.2),
      });
    }
  }
  light(ms: number, player?: Point2D) {
    for (let i = 0; i < this.lights.length; i++) {
      const { base, sparks } = this.lights[i],
        { level, x, y } = this.markers[i];
      base.setVisible(level > 0);
      sparks?.setVisible(level > 0);
      if (!level) continue;
      const t = this.still ? 0.5 : 0.5 + 0.5 * Math.sin(ms * 0.003 + i * 1.2);
      const near = player ? Math.max(0, Math.min(1, (172 - Math.hypot(player.x - x, player.y - y)) / 120)) : 0;
      base.setScale((sparks ? 1 : 0.78) - 0.12 * near).setAlpha(level > 1 ? 0.95 : 0.52 + 0.21 * t + 0.27 * near);
      sparks?.setY(y - 50 - 9 * t).setAlpha(0.16 + 0.48 * t + 0.36 * near);
    }
  }
  snapshot() {
    // HUD data must never retain a Phaser image or its scene graph.
    for (let i = 0; i < this.markers.length; i++) this.snapshotMarkers[i].level = this.markers[i].level;
    return this.snapshotMarkers;
  }
  destroy() {
    for (const image of this.images) image.destroy();
  }
}
