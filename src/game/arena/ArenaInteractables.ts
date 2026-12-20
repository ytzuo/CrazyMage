import { Conductors } from './Conductors';
import { PearlBeds } from './PearlBeds';
import { FrostOrreries } from './FrostOrreries';
import type { Devices, DeviceMarker } from './Devices';
import { FireVents } from './FireVents';
import { Landscape } from './Landscape';
import { TempleWater } from './Temple';
import { MapEvents } from './MapEvents';
import type { BossKind } from '../enemies/roster';
import Phaser from 'phaser';
import { audioFor, DEVICE_CUE } from '../audio/GameAudio';
import { ARENA, PLAYER, type Direction } from '../config';
import type { EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster';
import type { Player } from '../entities/Player';
import {
  ALTAR_BUFFS,
  ARENA_MAP_SPECS,
  DEFAULT_MAP,
  INTERACTABLES,
  atmosphereTarget,
  inStarflowLane,
  stepAltarCapture,
  type AltarBuffId,
  type AltarBuffSpec,
  type ArenaMapId,
  type ArenaMapSpec,
} from './maps';
import { prepareArenaMapTextures } from './ArenaTextures';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY } from '../art/SharedPrimitives';

interface ActiveAltar {
  index: number;
  x: number;
  y: number;
  buff: AltarBuffSpec;
  remainingMs: number;
  captureMs: number;
  lastArcStep: number;
}

interface NovaBurst {
  view: Phaser.GameObjects.Image;
  age: number;
  life: number;
  radius: number;
}

export interface ArenaBuffSnapshot {
  readonly id: AltarBuffId;
  readonly name: string;
  readonly symbol: string;
  readonly hex: string;
  readonly remainingMs: number;
  readonly durationMs: number;
}

export interface ArenaInteractablesSnapshot {
  readonly devices: readonly DeviceMarker[];
  readonly altar: { readonly x: number; readonly y: number; readonly hex: string; readonly progress: number } | null;
  readonly buff: ArenaBuffSnapshot | null;
  readonly onStarflow: boolean;
}

export interface InteractableCallbacks {
  readonly onAltarCaptured?: (buff: AltarBuffSpec) => void;
  readonly onRefillSkill?: () => void;
}

/**
 * Active-time arena devices, altars, map events and lighting.
 */
export class ArenaInteractables {
  private landscape!: Landscape;
  private mapId: ArenaMapId = DEFAULT_MAP;
  private spec: ArenaMapSpec = ARENA_MAP_SPECS[DEFAULT_MAP];
  private readonly temple=new TempleWater();
  healing=1;
  flowAt(p:Direction,dir:Direction){
    return this.mapId==='temple'&&!this.events.active?this.temple.speed(p,dir):1;
  }
  readonly events: MapEvents;
  private devices!: Devices;
  private novas: NovaBurst[] = [];
  private starflowViews: Phaser.GameObjects.Image[] = [];

  private altarRing: Phaser.GameObjects.Image | null = null;
  private altarFill: Phaser.GameObjects.Image | null = null;
  private altarArc: Phaser.GameObjects.Graphics | null = null;
  private activeAltar: ActiveAltar | null = null;
  private altarWaitMs: number = INTERACTABLES.altarInitialDelayMs;
  private lastAltarIndex = -1;

  private activeBuff: { spec: AltarBuffSpec; remainingMs: number } | null = null;
  private onStarflow = false;

  private atmosphereOverlay: Phaser.GameObjects.Image | null = null;
  private atmosphereAlpha = 0;
  private atmosphereColor = 0x49398c;
  private elapsed = 0;
  private random: () => number;

  constructor(
    private scene: Phaser.Scene,
    private callbacks: InteractableCallbacks = {},
    random: () => number = Math.random,
  ) {
    prepareSharedPrimitives(scene);
    this.random = random;
    this.events = new MapEvents(scene, random);
    this.atmosphereOverlay = scene.add
      .image(ARENA.width / 2, ARENA.height / 2, SHARED_PIXEL_KEY)
      .setDisplaySize(ARENA.width, ARENA.height)
      .setTint(this.atmosphereColor)
      .setAlpha(0)
      .setVisible(false)
      .setDepth(2);
    this.buildMap(DEFAULT_MAP);
  }

  get map(): ArenaMapId { return this.mapId; }
  get mapSpec(): ArenaMapSpec { return this.spec; }
  get isOnStarflow(): boolean { return this.onStarflow; }

  get speedMultiplier(): number {
    let mult = 1;
    if (this.onStarflow && this.spec.starflow) mult *= this.spec.starflow.speedMultiplier;
    if (this.activeBuff) mult *= this.activeBuff.spec.speedMultiplier;
    return mult;
  }

  get cooldownRate(): number {
    return this.activeBuff ? this.activeBuff.spec.cooldownRate : 1;
  }

  get damageMultiplier(): number {
    return this.activeBuff ? this.activeBuff.spec.damageMultiplier : 1;
  }

  setMap(mapId: ArenaMapId): void {
    if (this.mapId === mapId) {
      this.reset();
      return;
    }
    this.clearObjects();
    this.buildMap(mapId);
  }

  private buildMap(mapId: ArenaMapId): void {
    this.mapId = mapId;
    this.spec = ARENA_MAP_SPECS[mapId];
    prepareArenaMapTextures(this.scene, mapId);
    this.landscape = new Landscape(this.scene, mapId);

    // Observatory Starflow orbital arcs (depth 3, beneath devices & entities)
    if (this.spec.starflow) {
      const sf = this.spec.starflow;
      const top = this.scene.add.image(sf.cx, sf.cy - 275, 'arena-starflow-arc').setDepth(3).setAlpha(0.8);
      const bot = this.scene.add.image(sf.cx, sf.cy + 275, 'arena-starflow-arc').setDepth(3).setRotation(Math.PI).setAlpha(0.8);
      this.starflowViews.push(top, bot);
    }

    switch (mapId) {
      case 'sanctum': this.devices = new Conductors(this.scene); break;
      case 'foundry': this.devices = new FireVents(this.scene); break;
      case 'temple': this.devices = new PearlBeds(this.scene); break;
      case 'observatory': this.devices = new FrostOrreries(this.scene); break;
    }

    this.devices.prepareLights(parseInt(this.spec.accentHex.slice(1),16));

    // Shared reusable Rune Altar sprites (depth 5, hidden until spawned)
    const altarDiameter = INTERACTABLES.altarRadius * 2.15;
    this.altarFill = this.scene.add.image(0, 0, 'arena-altar-fill').setDisplaySize(altarDiameter, altarDiameter).setDepth(5).setVisible(false);
    this.altarRing = this.scene.add.image(0, 0, 'arena-altar-ring').setDisplaySize(altarDiameter, altarDiameter).setDepth(5).setVisible(false);
    this.altarArc = this.scene.add.graphics().setDepth(5).setVisible(false);

    this.reset();
  }

  reset(): void {
    this.events.reset();
    this.temple.reset();
    this.devices.reset();
    this.devices.light(0);
    for (const n of this.novas) n.view.destroy();
    this.novas.length = 0;

    this.activeAltar = null;
    this.altarWaitMs = INTERACTABLES.altarInitialDelayMs;
    this.lastAltarIndex = -1;
    this.altarRing?.setVisible(false);
    this.altarFill?.setVisible(false);
    this.altarArc?.clear().setVisible(false);

    this.activeBuff = null;
    this.onStarflow = false;

    this.elapsed = 0;
    this.landscape.update(0);
    this.atmosphereAlpha = 0;
    this.atmosphereOverlay?.setAlpha(0).setVisible(false);
  }

  private readonly strike = (points: readonly Direction[]) => {
    audioFor(this.scene)?.play(DEVICE_CUE.sanctum, { volume: 0.55, gap: 0.12, priority: 2 });
    this.devices.strike?.(points);
  };

  private spawnNova(x: number, y: number, color: number, radius: number): void {
    if (this.novas.length >= 6) this.novas.shift()!.view.destroy();
    const view = this.scene.add
      .image(x, y, 'arena-altar-nova')
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(radius * 0.6, radius * 0.6)
      .setDepth(11);
    this.novas.push({ view, age: 0, life: 340, radius });
  }

  update(
    delta: number,
    player: Player,
    enemies: EnemySystem,
    wave: number,
    sigilView: Phaser.GameObjects.Image | null,
    bossKind: BossKind | null,
    bossEnraged: boolean,
  ): void {
    this.elapsed += delta;
    this.landscape.update(this.elapsed);

    this.events.update(delta, this.mapId, wave, player, enemies, this.strike);
    if (player.health.dead || enemies.combatStopped) return;

    for (let i = this.novas.length - 1; i >= 0; i--) {
      const n = this.novas[i];
      n.age += delta;
      if (n.age >= n.life) {
        n.view.destroy();
        this.novas.splice(i, 1);
        continue;
      }
      const t = n.age / n.life;
      const size = n.radius * (0.7 + 1.4 * Math.sin(t * Math.PI * 0.5));
      n.view.setDisplaySize(size, size).setAlpha((1 - t) * 0.9);
    }

    if (this.mapId === 'temple') this.temple.update(this.scene, delta, this.events.active);
    this.devices.update(delta, player, enemies, this.events, this.healing);
    this.devices.light(this.elapsed, player.view);
    if (enemies.combatStopped || player.health.dead) return;

    // Update Observatory Starflow Lanes
    if (this.spec.starflow) {
      this.onStarflow = inStarflowLane(player.view.x, player.view.y, this.spec.starflow);
      const pulse = this.onStarflow ? 0.96 : 0.72 + 0.12 * Math.sin(this.elapsed * 0.003);
      for (let i = 0; i < this.starflowViews.length; i++) {
        this.starflowViews[i].setAlpha(pulse);
      }
    } else {
      this.onStarflow = false;
    }

    // Update Active Altar Buff & Periodic Rune Altar
    if (this.activeBuff) {
      this.activeBuff.remainingMs = Math.max(0, this.activeBuff.remainingMs - delta);
      if (this.activeBuff.remainingMs === 0) this.activeBuff = null;
    }
    this.updateAltar(delta, player, enemies);

    // Smoothly interpolate Wave / Boss ambient floor atmosphere
    const target = atmosphereTarget(this.mapId, wave, bossKind, bossEnraged);
    const blend = Math.min(1, delta / 700);
    if (this.atmosphereOverlay) {
      if (this.atmosphereColor !== target.overlayColor) {
        this.atmosphereColor = target.overlayColor;
        this.atmosphereOverlay.setTint(this.atmosphereColor);
      }
      this.atmosphereAlpha += (target.overlayAlpha - this.atmosphereAlpha) * blend;
      const show = this.atmosphereAlpha > 0.002;
      this.atmosphereOverlay.setVisible(show);
      if (show) this.atmosphereOverlay.setAlpha(this.atmosphereAlpha);
    }
    if (sigilView) {
      sigilView.setTint(target.sigilTint);
      sigilView.setAlpha(target.sigilAlpha);
    }
  }

  private updateAltar(delta: number, player: Player, enemies: EnemySystem): void {
    if (!this.activeAltar) {
      this.altarWaitMs -= delta;
      if (this.altarWaitMs <= 0 && this.spec.altars.length > 0) {
        this.spawnAltar();
      }
      return;
    }

    const altar = this.activeAltar;
    altar.remainingMs -= delta;
    if (altar.remainingMs <= 0) {
      this.clearActiveAltar();
      return;
    }

    const dx = player.view.x - altar.x, dy = player.view.y - altar.y;
    const inside = dx * dx + dy * dy <= (INTERACTABLES.altarRadius + PLAYER.radius * 0.5) ** 2;
    altar.captureMs = stepAltarCapture(altar.captureMs, inside, delta);
    const progress = altar.captureMs / INTERACTABLES.altarCaptureMs;

    const expiring = altar.remainingMs < 3000 ? 0.45 + 0.55 * Math.abs(Math.sin(altar.remainingMs * 0.012)) : 1;
    this.altarRing?.setRotation(this.elapsed * 0.0007).setAlpha((inside ? 0.96 : 0.72) * expiring);
    this.altarFill?.setScale(0.38 + 0.62 * progress).setAlpha((0.28 + 0.55 * progress) * expiring);

    // Only redraw the lightweight progress arc when quantized step changes
    const arcStep = Math.round(progress * 48);
    if (this.altarArc && arcStep !== altar.lastArcStep) {
      altar.lastArcStep = arcStep;
      this.altarArc.clear();
      if (arcStep > 0) {
        this.altarArc.lineStyle(5, altar.buff.color, 0.95);
        this.altarArc.beginPath();
        this.altarArc.arc(altar.x, altar.y, INTERACTABLES.altarRadius + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
        this.altarArc.strokePath();
      }
    }

    if (altar.captureMs >= INTERACTABLES.altarCaptureMs) {
      this.completeAltarCapture(altar, player, enemies);
    }
  }

  private spawnAltar(): void {
    const nodes = this.spec.altars;
    let index = Math.floor(this.random() * nodes.length);
    if (nodes.length > 1 && index === this.lastAltarIndex) {
      index = (index + 1) % nodes.length;
    }
    this.lastAltarIndex = index;
    const pool = this.spec.altarPool;
    const buffId = pool[Math.floor(this.random() * pool.length)];
    const buff = ALTAR_BUFFS[buffId];
    const pt = nodes[index];
    this.activeAltar = {
      index,
      x: pt.x,
      y: pt.y,
      buff,
      remainingMs: INTERACTABLES.altarLifetimeMs,
      captureMs: 0,
      lastArcStep: -1,
    };
    this.altarRing?.setPosition(pt.x, pt.y).setTint(buff.color).setAlpha(0.75).setVisible(true);
    this.altarFill?.setPosition(pt.x, pt.y).setTint(buff.color).setScale(0.38).setAlpha(0.3).setVisible(true);
    this.altarArc?.clear().setVisible(true);
    audioFor(this.scene)?.play('skill_ready', { volume: 0.3, gap: 0.4, priority: 1 });
  }

  private clearActiveAltar(): void {
    this.activeAltar = null;
    this.altarWaitMs = INTERACTABLES.altarIntervalMs;
    this.altarRing?.setVisible(false);
    this.altarFill?.setVisible(false);
    this.altarArc?.clear().setVisible(false);
  }

  private completeAltarCapture(altar: ActiveAltar, player: Player, enemies: EnemySystem): void {
    const buff = altar.buff;
    this.activeBuff = { spec: buff, remainingMs: buff.durationMs };
    if (buff.bonusShield > 0) player.health.grantBonusShield(buff.bonusShield);
    if (buff.refillSkill) this.callbacks.onRefillSkill?.();

    // Radial protective knockback pulse around the altar
    for (const enemy of enemies.enemies) {
      if (enemy.spawning > 0 || enemy.health.dead || isBoss(enemy.spec.kind)) continue;
      const dx = enemy.view.x - altar.x, dy = enemy.view.y - altar.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= INTERACTABLES.altarPushRadius + enemy.spec.radius) {
        const nx = dist > 0 ? dx / dist : 1, ny = dist > 0 ? dy / dist : 0;
        enemy.knockback.x += nx * 420;
        enemy.knockback.y += ny * 420;
      }
    }

    this.spawnNova(altar.x, altar.y, buff.color, INTERACTABLES.altarPushRadius);
    enemies.effects.empower(player.view.x, player.view.y, buff.id === 'overcharge' ? 'fire' : buff.id === 'aegis' ? 'ice' : 'lightning');
    audioFor(this.scene)?.play('upgrade_accept', { volume: 0.65, priority: 3 });
    this.clearActiveAltar();
    this.callbacks.onAltarCaptured?.(buff);
  }

  snapshot(): ArenaInteractablesSnapshot {
    const altar = this.activeAltar
      ? {
          x: this.activeAltar.x,
          y: this.activeAltar.y,
          hex: this.activeAltar.buff.hex,
          progress: this.activeAltar.captureMs / INTERACTABLES.altarCaptureMs,
        }
      : null;
    const buff = this.activeBuff
      ? {
          id: this.activeBuff.spec.id,
          name: this.activeBuff.spec.name,
          symbol: this.activeBuff.spec.symbol,
          hex: this.activeBuff.spec.hex,
          remainingMs: this.activeBuff.remainingMs,
          durationMs: this.activeBuff.spec.durationMs,
        }
      : null;
    return {
      devices: this.devices.snapshot(),
      altar,
      buff,
      onStarflow: this.onStarflow,
    };
  }

  private clearObjects(): void {
    this.reset();
    this.landscape.destroy();
    this.devices.destroy();
    for (const sf of this.starflowViews) sf.destroy();
    this.starflowViews.length = 0;
    this.altarRing?.destroy();
    this.altarFill?.destroy();
    this.altarArc?.destroy();
    this.altarRing = this.altarFill = this.altarArc = null;
  }

  destroy(): void {
    this.clearObjects();
    this.events.destroy();
    this.atmosphereOverlay?.destroy();
    this.atmosphereOverlay = null;
  }
}
