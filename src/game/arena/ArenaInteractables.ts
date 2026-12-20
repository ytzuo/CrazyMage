import { Landscape } from './Landscape';
import { TempleWater } from './Temple';
import { MapEvents, STRIKE } from './MapEvents';
import type { BossKind } from '../enemies/roster';
import Phaser from 'phaser';
import { audioFor } from '../audio/GameAudio';
import { ARENA, PLAYER, type Direction } from '../config';
import { segmentCircleHit } from '../combat/collision';
import type { CombatEffects } from '../effects/CombatEffects';
import type { AnchorHitResult } from '../enemies/AstrolabeCombat';
import type { EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster';
import type { Player } from '../entities/Player';
import {
  ALTAR_BUFFS,
  ARENA_MAP_SPECS,
  DEFAULT_MAP,
  INTERACTABLES,
  atmosphereTarget,
  crystalDamage,
  crystalHealth,
  hazardTickDamage,
  inStarflowLane,
  stepAltarCapture,
  type AltarBuffId,
  type AltarBuffSpec,
  type ArenaMapId,
  type ArenaMapSpec,
} from './maps';
import { crystalBaseKey, crystalSpireKey, prepareArenaMapTextures } from './ArenaTextures';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY } from '../art/SharedPrimitives';

interface CrystalNode {
  id: number;
  x: number;
  y: number;
  color: number;
  hp: number;
  maxHp: number;
  respawnMs: number;
  flashMs: number;
  base: Phaser.GameObjects.Image;
  spire: Phaser.GameObjects.Image;
  barBg: Phaser.GameObjects.Image;
  barFill: Phaser.GameObjects.Image;
}

interface ActiveAltar {
  index: number;
  x: number;
  y: number;
  buff: AltarBuffSpec;
  remainingMs: number;
  captureMs: number;
  lastArcStep: number;
}

interface MagmaPool {
  x: number;
  y: number;
  remainingMs: number;
  tickMs: number;
  view: Phaser.GameObjects.Image;
}

interface NovaBurst {
  view: Phaser.GameObjects.Image;
  age: number;
  life: number;
  radius: number;
}

interface ThermalVentNode {
  x: number;
  y: number;
  pair: 0 | 1;
  idleView: Phaser.GameObjects.Image;
  fxView: Phaser.GameObjects.Image;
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
  readonly crystals: readonly { readonly x: number; readonly y: number; readonly intact: boolean }[];
  readonly altar: { readonly x: number; readonly y: number; readonly hex: string; readonly progress: number } | null;
  readonly buff: ArenaBuffSnapshot | null;
  readonly onStarflow: boolean;
}

export interface InteractableCallbacks {
  readonly onAltarCaptured?: (buff: AltarBuffSpec) => void;
  readonly onCrystalDetonated?: (kind: ArenaMapSpec['crystalKind']) => void;
  readonly onRefillSkill?: () => void;
}

/**
 * Manages map-specific interactive objects (destructible crystals, periodic rune altars,
 * thermal vents, starflow speed lanes, and wave/Boss ambient floor tint).
 * All timers advance strictly in active game time; zero web timers, zero per-frame allocations.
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
  private crystals: CrystalNode[] = [];
  private crystalById = new Map<number, CrystalNode>();
  private pendingDetonations: { x: number; y: number; color: number }[] = [];
  private magmaPools: MagmaPool[] = [];
  private novas: NovaBurst[] = [];
  private vents: ThermalVentNode[] = [];
  private starflowViews: Phaser.GameObjects.Image[] = [];

  private altarRing: Phaser.GameObjects.Image | null = null;
  private altarFill: Phaser.GameObjects.Image | null = null;
  private altarArc: Phaser.GameObjects.Graphics | null = null;
  private activeAltar: ActiveAltar | null = null;
  private altarWaitMs: number = INTERACTABLES.altarInitialDelayMs;
  private lastAltarIndex = -1;

  private activeBuff: { spec: AltarBuffSpec; remainingMs: number } | null = null;
  private onStarflow = false;

  private ventPhase: 'idle' | 'warning' | 'erupting' = 'idle';
  private ventPhaseMs: number = INTERACTABLES.ventInitialDelayMs;
  private ventTickMs = 0;
  private ventPair: 0 | 1 = 0;

  private atmosphereOverlay: Phaser.GameObjects.Image | null = null;
  private atmosphereAlpha = 0;
  private atmosphereColor = 0x49398c;
  private elapsed = 0;
  private currentWave = 1;

  private crystalSnapPool: { x: number; y: number; intact: boolean }[] = [];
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

  /** Number of intact breakable crystals currently targetable by spells. */
  get crystalTargetCount(): number {
    let count = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      if (this.crystals[i].respawnMs <= 0 && this.crystals[i].hp > 0) count++;
    }
    return count;
  }

  setMap(mapId: ArenaMapId): void {
    if (this.mapId === mapId && this.crystals.length > 0) {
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

    // Observatory Starflow orbital arcs (depth 3, beneath crystals & entities)
    if (this.spec.starflow) {
      const sf = this.spec.starflow;
      const top = this.scene.add.image(sf.cx, sf.cy - 275, 'arena-starflow-arc').setDepth(3).setAlpha(0.8);
      const bot = this.scene.add.image(sf.cx, sf.cy + 275, 'arena-starflow-arc').setDepth(3).setRotation(Math.PI).setAlpha(0.8);
      this.starflowViews.push(top, bot);
    }

    // Foundry Thermal Vents (depth 3-4)
    for (const v of this.spec.vents) {
      const size = INTERACTABLES.ventRadius * 2.18;
      const idleView = this.scene.add.image(v.x, v.y, 'arena-vent-idle').setDisplaySize(size, size).setDepth(3);
      const fxView = this.scene.add.image(v.x, v.y, 'arena-vent-warn').setDisplaySize(size, size).setDepth(4).setVisible(false);
      this.vents.push({ x: v.x, y: v.y, pair: v.pair, idleView, fxView });
    }

    // Breakable Elemental Crystals (base at depth 6, spire at depth 8)
    const baseKey = crystalBaseKey(mapId);
    const maxHp = crystalHealth(1);
    for (let i = 0; i < this.spec.crystals.length; i++) {
      const pt = this.spec.crystals[i];
      const id = INTERACTABLES.crystalIdBase + i + 1;
      const base = this.scene.add.image(pt.x, pt.y, baseKey).setOrigin(0.5, 56 / 96).setDepth(6);
      const spire = this.scene.add.image(pt.x, pt.y, crystalSpireKey(mapId, pt.color)).setOrigin(0.5, 56 / 96).setDepth(8);
      const barBg = this.scene.add.image(pt.x, pt.y - 46, SHARED_PIXEL_KEY).setDisplaySize(40, 5).setTint(0x161b20).setAlpha(0.85).setDepth(8).setVisible(false);
      const barFill = this.scene.add.image(pt.x - 19, pt.y - 46, SHARED_PIXEL_KEY).setOrigin(0, 0.5).setDisplaySize(38, 3).setTint(pt.color).setDepth(8).setVisible(false);
      const node: CrystalNode = {
        id, x: pt.x, y: pt.y, color: pt.color, hp: maxHp, maxHp, respawnMs: 0, flashMs: 0, base, spire, barBg, barFill,
      };
      this.crystals.push(node);
      this.crystalById.set(id, node);
    }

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
    this.pendingDetonations.length = 0;
    for (const p of this.magmaPools) p.view.destroy();
    this.magmaPools.length = 0;
    for (const n of this.novas) n.view.destroy();
    this.novas.length = 0;

    this.currentWave = 1;
    const maxHp = crystalHealth(1);
    for (const c of this.crystals) {
      c.maxHp = maxHp;
      c.hp = maxHp;
      c.respawnMs = 0;
      c.flashMs = 0;
      c.spire.setVisible(true).setScale(1).setAlpha(1).setY(c.y).clearTint();
      c.barBg.setVisible(false);
      c.barFill.setVisible(false).setDisplaySize(38, 3);
    }

    this.activeAltar = null;
    this.altarWaitMs = INTERACTABLES.altarInitialDelayMs;
    this.lastAltarIndex = -1;
    this.altarRing?.setVisible(false);
    this.altarFill?.setVisible(false);
    this.altarArc?.clear().setVisible(false);

    this.activeBuff = null;
    this.onStarflow = false;

    this.ventPhase = 'idle';
    this.ventPhaseMs = INTERACTABLES.ventInitialDelayMs;
    this.ventTickMs = 0;
    this.ventPair = 0;
    for (const v of this.vents) v.fxView.setVisible(false);

    this.elapsed = 0;
    this.landscape.update(0);
    this.atmosphereAlpha = 0;
    this.atmosphereOverlay?.setAlpha(0).setVisible(false);
  }

  /** Expose intact crystals to Lightning chain targeting using negative IDs. */
  fillCrystalTargets(
    out: { id: number; x: number; y: number }[],
    pool: { id: number; x: number; y: number }[],
    startIndex: number,
  ): number {
    let count = startIndex;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.respawnMs > 0 || c.hp <= 0) continue;
      let slot = pool[count];
      if (!slot) {
        slot = { id: -c.id, x: c.x, y: c.y };
        pool[count] = slot;
      } else {
        slot.id = -c.id;
        slot.x = c.x;
        slot.y = c.y;
      }
      out[count++] = slot;
    }
    return count;
  }

  hitCrystal(id: number, damage: number, effects?: CombatEffects): AnchorHitResult | null {
    if (damage <= 0) return null;
    const c = this.crystalById.get(id);
    if (!c || c.respawnMs > 0 || c.hp <= 0) return null;
    c.hp = Math.max(0, c.hp - damage);
    if (c.hp <= 0) {
      this.shatterCrystal(c, effects);
      return { id, x: c.x, y: c.y, shattered: true };
    }
    c.barBg.setVisible(true);
    c.barFill.setTint(c.color).setVisible(true).setDisplaySize(38 * (c.hp / c.maxHp), 3);
    c.spire.setTintFill(0xfff0c8);
    c.flashMs = 110;
    return { id, x: c.x, y: c.y, shattered: false };
  }

  damageCrystalsSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius: number,
    damage: number,
    hitIds?: Set<number>,
    effects?: CombatEffects,
  ): AnchorHitResult[] {
    if (damage <= 0) return [];
    const results: AnchorHitResult[] = [];
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.respawnMs > 0 || c.hp <= 0) continue;
      const key = -c.id;
      if (hitIds?.has(key)) continue;
      if (segmentCircleHit(x1, y1, x2, y2, c.x, c.y, INTERACTABLES.crystalRadius + radius) === null) continue;
      hitIds?.add(key);
      const res = this.hitCrystal(c.id, damage, effects);
      if (res) results.push(res);
    }
    return results;
  }

  damageCrystalsCircle(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    effects?: CombatEffects,
    fanAim?: Direction,
    cosHalfAngle = Math.cos((Math.PI * 5) / 18),
  ): number {
    if (damage <= 0) return 0;
    let hits = 0;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.respawnMs > 0 || c.hp <= 0) continue;
      const dx = c.x - cx, dy = c.y - cy, d = Math.hypot(dx, dy);
      if (d > radius + INTERACTABLES.crystalRadius) continue;
      if (fanAim && dx * fanAim.x + dy * fanAim.y < d * cosHalfAngle - INTERACTABLES.crystalRadius) continue;
      if (this.hitCrystal(c.id, damage, effects)) hits++;
    }
    return hits;
  }

  earliestCrystalSegment(x1: number, y1: number, x2: number, y2: number, radius: number): number | null {
    let earliest: number | null = null;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.respawnMs > 0 || c.hp <= 0) continue;
      const t = segmentCircleHit(x1, y1, x2, y2, c.x, c.y, INTERACTABLES.crystalRadius + radius);
      if (t !== null && (earliest === null || t < earliest)) earliest = t;
    }
    return earliest;
  }

  private readonly strikeCrystals = (points: readonly { x: number; y: number }[]) => {
    for (const c of this.crystals) {
      if (c.respawnMs > 0 || c.hp <= 0) continue;
      if (points.some(p => Math.hypot(c.x-p.x,c.y-p.y) <= STRIKE + INTERACTABLES.crystalRadius)) {
        c.hp = 0;
        this.shatterCrystal(c);
      }
    }
  };

  private shatterCrystal(c: CrystalNode, effects?: CombatEffects): void {
    c.respawnMs = INTERACTABLES.crystalRespawnMs;
    c.flashMs = 0;
    c.spire.setVisible(false).clearTint();
    c.barBg.setVisible(true);
    c.barFill.setTint(0x7c8e99).setVisible(true).setDisplaySize(0, 3);
    effects?.shatter(c.x, c.y, INTERACTABLES.crystalRadius + 8);
    effects?.shake(95, 0.0026);
    audioFor(this.scene)?.play('shield_break', { volume: 0.55, gap: 0.08, priority: 2 });
    this.spawnNova(c.x, c.y, c.color, INTERACTABLES.crystalDetonateRadius);
    this.pendingDetonations.push({ x: c.x, y: c.y, color: c.color });
  }

  private spawnNova(x: number, y: number, color: number, radius: number): void {
    if (this.novas.length >= 6) this.novas.shift()!.view.destroy();
    const view = this.scene.add
      .image(x, y, 'arena-crystal-nova')
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(radius * 0.6, radius * 0.6)
      .setDepth(11);
    this.novas.push({ view, age: 0, life: 340, radius });
  }

  private spawnMagmaPool(x: number, y: number): void {
    if (this.magmaPools.length >= this.crystals.length) {
      this.magmaPools.shift()!.view.destroy();
    }
    const size = INTERACTABLES.magmaPoolRadius * 2;
    const view = this.scene.add
      .image(x, y, 'arena-magma-pool')
      .setDisplaySize(size, size)
      .setDepth(4)
      .setAlpha(0.88);
    this.magmaPools.push({
      x,
      y,
      remainingMs: INTERACTABLES.magmaPoolDurationMs,
      tickMs: INTERACTABLES.magmaPoolTickMs,
      view,
    });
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
    this.currentWave = wave;

    this.events.update(delta, this.mapId, wave, player, enemies, this.strikeCrystals);
    if (player.health.dead) return;

    // 1. Update visual crystal novae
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

    // 2. Flush queued crystal detonations safely outside spell collision loops
    if (this.pendingDetonations.length > 0) {
      const dets = this.pendingDetonations.splice(0);
      const blastDmg = crystalDamage(wave);
      const kind = this.spec.crystalKind;
      for (const det of dets) {
        if(kind==='tide')this.temple.spring(det.x,det.y);
        if (kind === 'arcane' || kind === 'tide') {
          enemies.shots.clearWithin(det.x, det.y, INTERACTABLES.crystalDetonateRadius);
        } else if (kind === 'magma') {
          this.spawnMagmaPool(det.x, det.y);
        }
        const snapshot = [...enemies.enemies];
        for (const enemy of snapshot) {
          if (enemy.spawning > 0 || enemy.health.dead) continue;
          const dx = enemy.view.x - det.x;
          const dy = enemy.view.y - det.y;
          const dist = Math.hypot(dx, dy);
          if (dist > INTERACTABLES.crystalDetonateRadius + enemy.spec.radius) continue;
          const dir = dist > 0 ? { x: dx / dist, y: dy / dist } : { x: 1, y: 0 };
          enemies.hit(enemy, blastDmg, dir, 'spell', null, false, null, false, false, 'derived');
          if (!enemy.health.dead && kind === 'frost') {
            const freezeDur = isBoss(enemy.spec.kind)
              ? INTERACTABLES.frostCrystalBossFreezeMs
              : INTERACTABLES.frostCrystalFreezeMs;
            enemies.freeze(enemy, freezeDur, false);
            enemies.slow(enemy, INTERACTABLES.frostCrystalSlow, INTERACTABLES.frostCrystalSlowMs);
          } else if (!enemy.health.dead && !isBoss(enemy.spec.kind)) {
            enemy.knockback.x += dir.x * INTERACTABLES.crystalKnockback;
            enemy.knockback.y += dir.y * INTERACTABLES.crystalKnockback;
          }
          if (enemies.combatStopped) break;
        }
        this.callbacks.onCrystalDetonated?.(kind);
        if (enemies.combatStopped) return;
      }
    }

    if(this.mapId==='temple')this.temple.update(this.scene,delta,player,this.events.active,this.healing);
    // 3. Update crystal hover, hit flash, and respawn timers
    const waveHp = crystalHealth(wave);
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      if (c.respawnMs > 0) {
        c.respawnMs = Math.max(0, c.respawnMs - delta);
        const progress = 1 - c.respawnMs / INTERACTABLES.crystalRespawnMs;
        c.barFill.setDisplaySize(38 * progress, 3);
        if (c.respawnMs <= 600 && c.respawnMs > 0) {
          const emerge = 1 - c.respawnMs / 600;
          c.spire.setVisible(true).setScale(0.35 + 0.65 * emerge).setAlpha(0.3 + 0.7 * emerge).setY(c.y + (1 - emerge) * 10);
        }
        if (c.respawnMs === 0) {
          c.maxHp = waveHp;
          c.hp = waveHp;
          c.spire.setVisible(true).setScale(1).setAlpha(1).setY(c.y).clearTint();
          c.barBg.setVisible(false);
          c.barFill.setVisible(false);
          enemies.effects.empower(c.x, c.y, this.spec.crystalKind === 'tide' ? 'water' : this.spec.crystalKind === 'magma' ? 'fire' : this.spec.crystalKind === 'frost' ? 'ice' : 'lightning');
        }
      } else {
        if (c.flashMs > 0) {
          c.flashMs = Math.max(0, c.flashMs - delta);
          if (c.flashMs === 0) c.spire.clearTint();
        }
        // Subtle vertical hover bob
        c.spire.setY(c.y + Math.sin(this.elapsed * 0.0028 + i * 1.1) * 3.2);
      }
    }

    // 4. Update Foundry Magma Pools
    for (let i = this.magmaPools.length - 1; i >= 0; i--) {
      const pool = this.magmaPools[i];
      pool.remainingMs -= delta;
      if (pool.remainingMs <= 0) {
        pool.view.destroy();
        this.magmaPools.splice(i, 1);
        continue;
      }
      const fade = pool.remainingMs < 500 ? pool.remainingMs / 500 : 1;
      pool.view.setAlpha(fade * (0.76 + 0.14 * Math.sin(this.elapsed * 0.008 + i)));
      pool.tickMs -= delta;
      if (pool.tickMs <= 0) {
        pool.tickMs += INTERACTABLES.magmaPoolTickMs;
        const dmg = hazardTickDamage(wave, 'magma');
        const snapshot = [...enemies.enemies];
        for (const enemy of snapshot) {
          if (enemy.spawning > 0 || enemy.health.dead) continue;
          const dx = enemy.view.x - pool.x, dy = enemy.view.y - pool.y;
          const r = INTERACTABLES.magmaPoolRadius + enemy.spec.radius;
          if (dx * dx + dy * dy > r * r) continue;
          enemies.hit(enemy, dmg, { x: 0, y: 0 }, 'spell', null, true, null, false, false, 'derived');
          if (enemies.combatStopped) return;
        }
      }
    }

    // 5. Update Foundry Thermal Vents
    if (this.events.tide && this.ventPhase !== 'idle') {
      this.ventPhase = 'idle';
      this.ventPhaseMs = INTERACTABLES.ventIntervalMs;
      for (const vent of this.vents) vent.fxView.setVisible(false);
    }
    if (this.vents.length > 0 && !this.events.tide) {
      this.updateVents(delta, player, enemies, wave);
      if (enemies.combatStopped || player.health.dead) return;
    }

    // 6. Update Observatory Starflow Lanes
    if (this.spec.starflow) {
      this.onStarflow = inStarflowLane(player.view.x, player.view.y, this.spec.starflow);
      const pulse = this.onStarflow ? 0.96 : 0.72 + 0.12 * Math.sin(this.elapsed * 0.003);
      for (let i = 0; i < this.starflowViews.length; i++) {
        this.starflowViews[i].setAlpha(pulse);
      }
    } else {
      this.onStarflow = false;
    }

    // 7. Update Active Altar Buff & Periodic Rune Altar
    if (this.activeBuff) {
      this.activeBuff.remainingMs = Math.max(0, this.activeBuff.remainingMs - delta);
      if (this.activeBuff.remainingMs === 0) this.activeBuff = null;
    }
    this.updateAltar(delta, player, enemies);

    // 8. Smoothly interpolate Wave / Boss ambient floor atmosphere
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

  private updateVents(delta: number, player: Player, enemies: EnemySystem, wave: number): void {
    this.ventPhaseMs -= delta;
    if (this.ventPhase === 'idle') {
      if (this.ventPhaseMs <= 0) {
        this.ventPhase = 'warning';
        this.ventPhaseMs = INTERACTABLES.ventWarningMs;
        for (const v of this.vents) {
          if (v.pair === this.ventPair) {
            v.fxView.setTexture('arena-vent-warn').setAlpha(0.55).setVisible(true);
          } else {
            v.fxView.setVisible(false);
          }
        }
      }
      return;
    }

    if (this.ventPhase === 'warning') {
      const progress = 1 - Math.max(0, this.ventPhaseMs) / INTERACTABLES.ventWarningMs;
      const pulse = 0.45 + 0.45 * progress + 0.1 * Math.sin(this.elapsed * 0.025);
      for (const v of this.vents) {
        if (v.pair === this.ventPair) v.fxView.setAlpha(Math.min(1, pulse));
      }
      if (this.ventPhaseMs <= 0) {
        this.ventPhase = 'erupting';
        this.ventPhaseMs = INTERACTABLES.ventEruptMs;
        this.ventTickMs = 0; // Immediate tick on eruption start
        audioFor(this.scene)?.play('fire_embers', { volume: 0.45, gap: 0.3, priority: 1 });
        for (const v of this.vents) {
          if (v.pair === this.ventPair) {
            v.fxView.setTexture('arena-vent-erupt').setAlpha(0.95).setVisible(true);
            enemies.effects.skillBurst(v.x, v.y, 'fire', INTERACTABLES.ventRadius * 0.7);
          }
        }
      }
      return;
    }

    // Erupting phase
    for (const v of this.vents) {
      if (v.pair === this.ventPair) {
        v.fxView.setAlpha(0.78 + 0.18 * Math.sin(this.elapsed * 0.02));
      }
    }
    this.ventTickMs -= delta;
    if (this.ventTickMs <= 0) {
      this.ventTickMs += INTERACTABLES.ventTickMs;
      const enemyDmg = hazardTickDamage(wave, 'vent');
      const snapshot = [...enemies.enemies];
      for (const v of this.vents) {
        if (v.pair !== this.ventPair) continue;
        // Player hazard (clearly telegraphed 1.5s warning; respects hit invulnerability)
        if (!player.health.dead) {
          const pdx = player.view.x - v.x, pdy = player.view.y - v.y;
          const pr = INTERACTABLES.ventRadius + PLAYER.radius * 0.45;
          if (pdx * pdx + pdy * pdy <= pr * pr) {
            player.hurt(INTERACTABLES.ventPlayerDamage, v.x, v.y);
            if (player.health.dead) return;
          }
        }
        // High damage to enemies lured onto vents
        for (const enemy of snapshot) {
          if (enemy.spawning > 0 || enemy.health.dead) continue;
          const dx = enemy.view.x - v.x, dy = enemy.view.y - v.y;
          const r = INTERACTABLES.ventRadius + enemy.spec.radius;
          if (dx * dx + dy * dy > r * r) continue;
          enemies.hit(enemy, enemyDmg, { x: 0, y: 0 }, 'spell', null, true, null, false, false, 'derived');
          if (enemies.combatStopped) return;
        }
      }
    }
    if (this.ventPhaseMs <= 0) {
      this.ventPhase = 'idle';
      this.ventPhaseMs = INTERACTABLES.ventIntervalMs;
      this.ventPair = this.ventPair === 0 ? 1 : 0;
      for (const v of this.vents) v.fxView.setVisible(false);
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
    this.crystalSnapPool.length = this.crystals.length;
    for (let i = 0; i < this.crystals.length; i++) {
      const c = this.crystals[i];
      let slot = this.crystalSnapPool[i];
      if (!slot) {
        slot = { x: c.x, y: c.y, intact: c.respawnMs <= 0 && c.hp > 0 };
        this.crystalSnapPool[i] = slot;
      } else {
        slot.x = c.x;
        slot.y = c.y;
        slot.intact = c.respawnMs <= 0 && c.hp > 0;
      }
    }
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
      crystals: this.crystalSnapPool,
      altar,
      buff,
      onStarflow: this.onStarflow,
    };
  }

  private clearObjects(): void {
    this.reset();
    this.landscape.destroy();
    for (const c of this.crystals) {
      c.base.destroy();
      c.spire.destroy();
      c.barBg.destroy();
      c.barFill.destroy();
    }
    this.crystals.length = 0;
    this.crystalById.clear();
    for (const v of this.vents) {
      v.idleView.destroy();
      v.fxView.destroy();
    }
    this.vents.length = 0;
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
