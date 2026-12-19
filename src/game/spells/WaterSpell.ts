import { prepareWaterTextures, WATER_ART } from '../art/WaterTextures.ts';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY } from '../art/SharedPrimitives.ts';
import type Phaser from 'phaser';
import { ARENA, PLAYER, type Direction as Point } from '../config.ts';
import { isBoss } from '../enemies/roster.ts';
import type { Enemy, EnemySystem } from '../enemies/EnemySystem';
import type { WaterSpec } from '../upgrades/build.ts';
import type { SkillSpec } from './skillDefinitions';
import type { UltimateSpec } from '../ultimates/definitions';

export interface SurfRider {
  readonly view: { x: number; y: number };
  invulnerable: boolean;
  moveTo(x: number, y: number): void;
}

export interface Pool extends Point {
  id: number;
  radius: number;
  life: number;
  tick: number;
  spec: WaterSpec;
  surfId?: number;
}

interface TidalWave extends Point {
  angle: number;
  dx: number;
  dy: number;
  kind: 'main' | 'follow' | 'side';
  distance: number;
  range: number;
  speed: number;
  startWidth: number;
  maxWidth: number;
  damage: number;
  targets: number;
  push: number;
  life: number;
  boosted: boolean;
  damageBoost: number;
  widthBoost: number;
  hits: Set<number>;
  triggeredPools: Set<number>;
  nextRainDist: number;
  rainDropped: number;
  spec: WaterSpec;
}

interface PendingFollow {
  delay: number;
  angle: number;
  scale: number;
  spec: WaterSpec;
}

interface WaterDroplet extends Point {
  dx: number;
  dy: number;
  speed: number;
  life: number;
  maxLife: number;
  damage: number;
  ignoreId: number;
}

interface RainDrop extends Point {
  age: number;
  fallMs: number;
  radius: number;
  damage: number;
  channel: 'derived' | 'ultimate';
  source: 'spell' | 'ultimate';
  makePool: boolean;
  spec: WaterSpec;
}

interface SplashFx extends Point {
  age: number;
  life: number;
  radius: number;
  angle: number;
  kind: 'break' | 'ring' | 'burst' | 'drop';
}

interface SurfState {
  id: number;
  phase: 'dashing' | 'detaching';
  x: number;
  y: number;
  wx: number;
  wy: number;
  dx: number;
  dy: number;
  angle: number;
  speed: number;
  remainingDist: number;
  traveled: number;
  sincePool: number;
  consumed: number;
  burstMult: number;
  width: number;
  detachAge: number;
  detachMs: number;
  detachDist: number;
  hits: Set<number>;
  spec: SkillSpec;
  waterSpec: WaterSpec;
  player?: SurfRider;
}

interface DrainingPool extends Point {
  radius: number;
}

interface WhaleUltimate {
  x: number;
  y: number;
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  dx: number;
  dy: number;
  angle: number;
  age: number;
  poolBonus: number;
  whaleScale: number;
  whaleLength: number;
  slammed: boolean;
  ringAge: number;
  ringDuration: number;
  ringMaxRadius: number;
  nextRainAge: number;
  rainEndAge: number;
  leapHits: Set<number>;
  ringHits: Set<number>;
  draining: DrainingPool[];
  spec: UltimateSpec;
}

const POOL_CAP = 16;
const POOL_MAX_RADIUS = 200;
const WAVE_CAP = 48;
const FOLLOW_CAP = 12;
const DROPLET_CAP = 48;
const RAINDROP_CAP = 40;
const SPLASH_CAP = 32;
const PHASE1_END = 1000;
const PHASE2_END = 2200;
const SLAM_AT = 2420;
const PHASE3_END = 2800;
const RAIN_FALL_MS = 240;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const bound = (v: number, size: number, r = 0) => Math.max(ARENA.inset + r, Math.min(size - ARENA.inset - r, v));
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const zero = { x: 0, y: 0 };
const tau = Math.PI * 2;
const live = (e: Enemy) => !e.health.dead && !e.spawning && !e.burrowed;

let nextPoolId = 1;

// Restart the scan after each union: a larger disc can reach a previously separate neighbour.
export function deposit(pools: Pool[], at: Point, spec: WaterSpec, duration: number = spec.duration, surfId?: number): Pool {
  const p: Pool = { id: nextPoolId++, x: at.x, y: at.y, spec, radius: spec.radius, life: duration, tick: 500, surfId };
  for (let i = 0; i < pools.length;) {
    const q = pools[i];
    if (distance(p, q) > p.radius + q.radius) { i++; continue; }
    const a = p.radius ** 2, b = q.radius ** 2;
    p.x = (a * p.x + b * q.x) / (a + b);
    p.y = (a * p.y + b * q.y) / (a + b);
    p.radius = Math.min(POOL_MAX_RADIUS, Math.sqrt(a + b));
    p.life = Math.max(p.life, q.life);
    p.tick = Math.min(p.tick, q.tick);
    if (p.surfId !== undefined && q.surfId !== p.surfId) p.surfId = undefined;
    pools.splice(i, 1);
    i = 0;
  }
  if (pools.length >= POOL_CAP) pools.shift();
  pools.push(p);
  return p;
}

function pushEnemy(e: Enemy, dx: number, dy: number, amount: number): void {
  if (isBoss(e.spec.kind) || amount <= 0) return;
  const scale = e.elite ? 0.5 : 1;
  e.view.setPosition(
    bound(e.view.x + dx * amount * scale, ARENA.width, e.spec.radius),
    bound(e.view.y + dy * amount * scale, ARENA.height, e.spec.radius),
  );
}

/**
 * Tidal school combat runtime:
 * - Basic (逐浪): expanding curved tidal wave leaving puddles & empowering over pools.
 * - E skill (踏浪而行): invulnerable surf dash leaving puddles, consuming up to 3 pools, end burst.
 * - Q ultimate (海神降临): 4-phase abyssal whale summon absorbing all pools + rainstorm laying puddles.
 * All visuals share 3 Graphics layers with strict object caps and zero per-frame textures or timers.
 */
export class WaterSpell {
  casts = 0;
  private cooldown = 0;
  private time = 0;
  private nextSurfId = 1;
  private pools: Pool[] = [];
  private waves: TidalWave[] = [];
  private pendingFollows: PendingFollow[] = [];
  private droplets: WaterDroplet[] = [];
  private raindrops: RainDrop[] = [];
  private splashes: SplashFx[] = [];
  private surf: SurfState | null = null;
  private whale: WhaleUltimate | null = null;
  private readonly useSprites: boolean;
  private floorPool: Phaser.GameObjects.Image[] = [];
  private sprayPool: Phaser.GameObjects.Image[] = [];
  private whalePool: Phaser.GameObjects.Image[] = [];
  private floorUsed = 0;
  private sprayUsed = 0;
  private whaleUsed = 0;
  private enemyBuf: Enemy[] = [];
  private scene: Phaser.Scene;
  private spec: WaterSpec;

  private readonly cue?: (id: 'water_break' | 'water_crash' | 'impact') => void;

  constructor(scene: Phaser.Scene, spec: WaterSpec, cue?: WaterSpell['cue']) {
    this.cue = cue;
    this.scene = scene;
    this.spec = spec;
    this.useSprites = !!scene.textures && typeof scene.add?.image === 'function';
    if (this.useSprites) {
      prepareSharedPrimitives(scene);
      prepareWaterTextures(scene);
    }
  }

  private emitSprite(
    layer: 'floor' | 'spray' | 'whale',
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
    rotation = 0,
    tint?: number,
    ox = 0.5,
    oy = 0.5,
  ): void {
    const pool = layer === 'floor' ? this.floorPool : layer === 'spray' ? this.sprayPool : this.whalePool;
    const idx = layer === 'floor' ? this.floorUsed++ : layer === 'spray' ? this.sprayUsed++ : this.whaleUsed++;
    let img = pool[idx];
    if (!img) {
      const depth = layer === 'floor' ? 3.5 : layer === 'spray' ? 11 : 13.5;
      img = this.scene.add.image(x, y, key).setDepth(depth);
      pool.push(img);
    } else if (img.texture.key !== key) {
      img.setTexture(key);
    }
    img.setOrigin(ox, oy).setPosition(x, y).setDisplaySize(w, h).setRotation(rotation).setAlpha(alpha).setVisible(true);
    if (tint !== undefined) img.setTint(tint);
    else if (img.isTinted) img.clearTint();
  }

  private flushPools(): void {
    for (let i = this.floorUsed; i < this.floorPool.length; i++) this.floorPool[i].setVisible(false);
    for (let i = this.sprayUsed; i < this.sprayPool.length; i++) this.sprayPool[i].setVisible(false);
    for (let i = this.whaleUsed; i < this.whalePool.length; i++) this.whalePool[i].setVisible(false);
  }

  private snapshotEnemies(sys: EnemySystem): Enemy[] {
    const src = sys.enemies;
    this.enemyBuf.length = src.length;
    for (let i = 0; i < src.length; i++) this.enemyBuf[i] = src[i];
    return this.enemyBuf;
  }

  get projectileCount(): number { return this.waves.length + this.droplets.length + this.pendingFollows.length; }
  get impactCount(): number {
    return this.pools.length + this.splashes.length + this.raindrops.length + Number(!!this.surf) + Number(!!this.whale);
  }
  get surfing(): boolean { return this.surf?.phase === 'dashing'; }
  get surging(): boolean { return !!this.whale; }
  get poolCount(): number { return this.pools.length; }
  seedPool(x: number, y: number): void { deposit(this.pools, { x, y }, this.spec); }

  configure(spec: WaterSpec): void {
    this.cooldown *= spec.cooldown / this.spec.cooldown;
    this.spec = spec;
  }

  private wet(p: Point): boolean { return this.pools.some(q => distance(p, q) <= q.radius); }
  speed(p: Point): number { return this.wet(p) ? this.spec.speed : 1; }

  private addSplash(x: number, y: number, radius: number, life: number, kind: SplashFx['kind'], angle = 0): void {
    if (this.splashes.length >= SPLASH_CAP) this.splashes.shift();
    this.splashes.push({ x, y, age: 0, life, radius, angle, kind });
  }

  private spawnWave(
    x: number, y: number, angle: number, spec: WaterSpec,
    kind: TidalWave['kind'], scale = 1,
  ): void {
    if (this.waves.length >= WAVE_CAP) this.waves.shift();
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const isSide = kind === 'side';
    const range = isSide ? spec.sideRange : spec.range;
    const waveSpeed = isSide ? spec.waveSpeed * 0.86 : spec.waveSpeed;
    const startWidth = isSide ? spec.sideWidth * 0.55 : spec.startWidth * (kind === 'follow' ? 0.85 : 1);
    const maxWidth = isSide ? spec.sideWidth : spec.maxWidth * (kind === 'follow' ? 0.88 : 1);
    const damage = isSide ? spec.sideDamage : spec.damage * scale;
    const targets = isSide ? Math.max(3, Math.floor(spec.targets * 0.6)) : spec.targets;
    const rainStep = kind === 'main' && spec.rainCount > 0 ? range / (spec.rainCount + 1) : Infinity;
    this.waves.push({
      x, y, angle, dx, dy, kind,
      distance: 0, range, speed: waveSpeed,
      startWidth, maxWidth, damage, targets,
      push: isSide ? spec.push * 0.55 : spec.push * (kind === 'follow' ? 0.75 : 1),
      life: 3000,
      boosted: false, damageBoost: 0, widthBoost: 1,
      hits: new Set(), triggeredPools: new Set(),
      nextRainDist: rainStep, rainDropped: 0,
      spec,
    });
  }

  cast(x: number, y: number, aim: Point): boolean {
    if (this.cooldown > 0 || this.waves.length >= WAVE_CAP - 1) return false;
    const len = Math.hypot(aim.x, aim.y) || 1;
    const angle = Math.atan2(aim.y / len, aim.x / len);
    this.cooldown = this.spec.cooldown;
    this.casts++;
    this.spawnWave(x, y, angle, this.spec, 'main', 1);
    for (let k = 0; k < this.spec.followCount; k++) {
      if (this.pendingFollows.length >= FOLLOW_CAP) break;
      this.pendingFollows.push({
        delay: (k + 1) * this.spec.followDelay,
        angle,
        scale: this.spec.followScale,
        spec: this.spec,
      });
    }
    return true;
  }

  surfDash(x: number, y: number, aim: Point, spec: SkillSpec, player?: SurfRider): boolean {
    if (this.surf?.phase === 'dashing') return false;
    const len = Math.hypot(aim.x, aim.y) || 1;
    const dx = aim.x / len, dy = aim.y / len;
    const angle = Math.atan2(dy, dx);
    const dashSeconds = Math.max(0.15, (spec.dashMs || 450) / 1000);
    if (player) player.invulnerable = true;
    this.addSplash(x, y, Math.max(54, spec.width * 0.65), 300, 'ring', angle);
    this.surf = {
      id: this.nextSurfId++,
      phase: 'dashing',
      x, y, wx: x, wy: y,
      dx, dy, angle,
      speed: spec.reach / dashSeconds,
      remainingDist: spec.reach,
      traveled: 0,
      sincePool: 88,
      consumed: 0,
      burstMult: 1,
      width: spec.width,
      detachAge: 0,
      detachMs: 180,
      detachDist: 78,
      hits: new Set(),
      spec,
      waterSpec: this.spec,
      player,
    };
    return true;
  }

  endSurf(): void {
    if (this.surf?.player) this.surf.player.invulnerable = false;
    this.surf = null;
  }

  summon(x: number, y: number, aim: Point, spec: UltimateSpec): boolean {
    if (this.whale) return false;
    const len = Math.hypot(aim.x, aim.y) || 1;
    const dx = aim.x / len, dy = aim.y / len;
    const angle = Math.atan2(dy, dx);
    const mass = Math.min(10, this.pools.reduce((sum, p) => sum + (p.radius / 70) ** 2, 0));
    const poolBonus = Math.min(0.8, 0.08 * mass);
    const whaleScale = 1 + poolBonus;
    const draining: DrainingPool[] = this.pools.map(p => ({ x: p.x, y: p.y, radius: p.radius }));
    this.pools.length = 0;

    const tx = bound(x + dx * 280, ARENA.width, 140);
    const ty = bound(y + dy * 280, ARENA.height, 140);
    const sx = x - dx * 240;
    const sy = y - dy * 240;

    this.whale = {
      x, y, sx, sy, tx, ty, dx, dy, angle,
      age: 0,
      poolBonus,
      whaleScale,
      whaleLength: spec.whaleLength * whaleScale,
      slammed: false,
      ringAge: -1,
      ringDuration: 720,
      ringMaxRadius: Math.min(720, spec.radius * 1.65),
      nextRainAge: PHASE3_END,
      rainEndAge: PHASE3_END + spec.duration,
      leapHits: new Set(),
      ringHits: new Set(),
      draining,
      spec,
    };
    return true;
  }

  private pull(e: Enemy, p: Point, step: number): void {
    if (isBoss(e.spec.kind)) return;
    const d = distance(e.view, p) || 1;
    const f = Math.min(1, step * (e.elite ? 0.5 : 1) / d);
    e.view.setPosition(
      bound(e.view.x + (p.x - e.view.x) * f, ARENA.width, e.spec.radius),
      bound(e.view.y + (p.y - e.view.y) * f, ARENA.height, e.spec.radius),
    );
  }

  private area(
    sys: EnemySystem, p: Point, r: number, damage: number,
    channel: 'skill' | 'derived' | 'ultimate',
    source: 'spell' | 'ultimate' = channel === 'ultimate' ? 'ultimate' : 'spell',
    pushOut = 0,
  ): void {
    if (sys.anchorCount) sys.damageAnchorsCircle(p.x, p.y, r, damage);
    const list = this.snapshotEnemies(sys);
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!live(e)) continue;
      const dx = e.view.x - p.x, dy = e.view.y - p.y, d = Math.hypot(dx, dy);
      if (d > r + e.spec.radius) continue;
      if (pushOut > 0) {
        const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
        pushEnemy(e, nx, ny, pushOut);
      }
      sys.hit(e, damage, zero, source, null, true, null, false, false, channel);
      if (sys.combatStopped) return;
    }
  }

  private spawnSplashDroplets(x: number, y: number, baseAngle: number, count: number, damage: number, ignoreId: number): void {
    for (let i = 0; i < count; i++) {
      if (this.droplets.length >= DROPLET_CAP) this.droplets.shift();
      const a = baseAngle + tau * (i + 0.5) / count;
      this.droplets.push({
        x, y,
        dx: Math.cos(a), dy: Math.sin(a),
        speed: 620,
        life: 300, maxLife: 300,
        damage, ignoreId,
      });
    }
  }

  private spawnRainDrop(
    x: number, y: number, radius: number, damage: number,
    channel: 'derived' | 'ultimate', source: 'spell' | 'ultimate',
    makePool: boolean, spec: WaterSpec,
  ): void {
    if (this.raindrops.length >= RAINDROP_CAP) this.raindrops.shift();
    this.raindrops.push({
      x: bound(x, ARENA.width, 32),
      y: bound(y, ARENA.height, 32),
      age: 0, fallMs: RAIN_FALL_MS,
      radius, damage, channel, source, makePool, spec,
    });
  }

  private stepWave(w: TidalWave, dt: number, sys: EnemySystem): boolean {
    const s = w.spec;
    w.life -= dt;
    const ox = w.x, oy = w.y;
    const left = Math.max(0, w.range - w.distance);
    const step = Math.min(left, (w.speed * dt) / 1000);
    const nx = bound(ox + w.dx * step, ARENA.width, 10);
    const ny = bound(oy + w.dy * step, ARENA.height, 10);
    const moved = Math.hypot(nx - ox, ny - oy);
    w.x = nx;
    w.y = ny;
    w.distance += step;

    const progress = clamp(w.distance / Math.max(1, w.range), 0, 1);
    const baseW = w.startWidth + (w.maxWidth - w.startWidth) * progress;

    // Roll up existing water pools (empowers without consuming).
    if (w.kind !== 'side') {
      const checkHalf = baseW * w.widthBoost * 0.5;
      for (const p of this.pools) {
        if (distance(w, p) > p.radius + checkHalf * 0.65) continue;
        const areaUnits = (p.radius / 70) ** 2;
        const bonus = Math.min(2.4, s.waterBonus + s.tideScale * areaUnits);
        const wBoost = Math.min(1.55, 1.2 + Math.min(0.35, s.tideScale * areaUnits * 0.25));
        w.boosted = true;
        if (bonus > w.damageBoost) w.damageBoost = bonus;
        if (wBoost > w.widthBoost) w.widthBoost = wBoost;
        if (s.sideWaves && !w.triggeredPools.has(p.id)) {
          w.triggeredPools.add(p.id);
          for (const side of [-1, 1]) {
            this.spawnWave(p.x, p.y, w.angle + side * (Math.PI / 2), s, 'side', 1);
          }
        }
      }
    }

    const width = baseW * w.widthBoost;
    const halfW = width * 0.5;
    const damage = w.damage * (1 + w.damageBoost);

    // Path rain upgrade (暴雨): drop water droplets along main wave corridor.
    if (w.kind === 'main' && s.rainCount > 0 && w.rainDropped < s.rainCount && w.distance >= w.nextRainDist) {
      w.rainDropped++;
      w.nextRainDist += w.range / (s.rainCount + 1);
      const px = -w.dy, py = w.dx;
      let tx = w.x + px * (((w.rainDropped % 2 ? 1 : -1) * halfW * 0.55));
      let ty = w.y + py * (((w.rainDropped % 2 ? 1 : -1) * halfW * 0.55));
      // Bias gently toward a nearby live enemy within the wave corridor if present.
      let bestDist = 135;
      for (const e of sys.enemies) {
        if (!live(e)) continue;
        const d = distance(w, e.view);
        if (d < bestDist) { bestDist = d; tx = e.view.x; ty = e.view.y; }
      }
      this.spawnRainDrop(tx, ty, s.rainRadius, s.rainDamage, 'derived', 'spell', false, s);
    }

    if (sys.anchorCount) sys.damageAnchorsSegment(ox, oy, nx, ny, halfW * 0.72, damage, w.hits);

    const px = -w.dy, py = w.dx;
    for (let index = sys.enemies.length - 1; index >= 0; index--) {
      const e = sys.enemies[index];
      if (!e || !live(e) || w.hits.has(e.id)) continue;
      const rx = e.view.x - nx, ry = e.view.y - ny;
      const forward = rx * w.dx + ry * w.dy;
      const lateral = rx * px + ry * py;
      if (Math.abs(lateral) > halfW + e.spec.radius) continue;
      const latFrac = Math.min(1, Math.abs(lateral) / Math.max(1, halfW));
      const curve = Math.min(28, width * 0.16) * latFrac * latFrac;
      if (forward < -step - 26 - curve - e.spec.radius || forward > 22 - curve + e.spec.radius) continue;

      w.hits.add(e.id);
      const ex = e.view.x, ey = e.view.y;
      pushEnemy(e, w.dx, w.dy, w.push);
      const channel = w.kind === 'side' ? 'derived' : 'basic';
      const landed = sys.hit(e, damage, { x: w.dx, y: w.dy }, 'spell', null, false, null, false, false, channel);
      if (landed && w.kind !== 'side') this.cue?.('impact');
      if (w.kind !== 'side' && s.splashCount > 0) {
        this.spawnSplashDroplets(ex, ey, w.angle, s.splashCount, s.splashDamage, e.id);
      }
      if (sys.combatStopped || w.hits.size >= w.targets) break;
    }

    const hitWall = moved < step - 0.5 && step > 0.5;
    const ended = w.life <= 0 || w.distance >= w.range - 0.01 || w.hits.size >= w.targets || hitWall;
    if (ended) {
      this.addSplash(w.x, w.y, halfW, 320, 'break', w.angle);
      if (w.kind === 'main') deposit(this.pools, w, s);
      return false;
    }
    return true;
  }

  private stepSurf(dt: number, sys: EnemySystem, player?: SurfRider): void {
    const surf = this.surf;
    if (!surf) return;
    const rider = player ?? surf.player;
    surf.player = rider;

    if (surf.phase === 'dashing') {
      if (rider) rider.invulnerable = true;

      // Consume pre-existing pools (up to 3) for +60px distance & +20% end burst damage each.
      for (let i = this.pools.length - 1; i >= 0 && surf.consumed < 3; i--) {
        const p = this.pools[i];
        if (p.surfId === surf.id) continue;
        if (distance(surf, p) <= p.radius + surf.width * 0.5) {
          this.pools.splice(i, 1);
          surf.consumed++;
          surf.remainingDist += 60;
          surf.burstMult += 0.2;
          this.addSplash(p.x, p.y, Math.max(52, p.radius * 0.85), 280, 'ring', surf.angle);
        }
      }

      const prevX = surf.x, prevY = surf.y;
      const step = Math.min(surf.remainingDist, (surf.speed * dt) / 1000);
      const margin = PLAYER.radius;
      const targetX = bound(prevX + surf.dx * step, ARENA.width, margin);
      const targetY = bound(prevY + surf.dy * step, ARENA.height, margin);
      if (rider) {
        rider.moveTo(targetX, targetY);
        surf.x = rider.view.x;
        surf.y = rider.view.y;
      } else {
        surf.x = targetX;
        surf.y = targetY;
      }
      const moved = Math.hypot(surf.x - prevX, surf.y - prevY);
      surf.traveled += moved;
      surf.sincePool += moved;
      surf.remainingDist = Math.max(0, surf.remainingDist - step);

      if (surf.sincePool >= 86) {
        surf.sincePool = 0;
        deposit(this.pools, { x: prevX, y: prevY }, surf.waterSpec, surf.spec.duration, surf.id);
      }

      // Hit enemies along surf path and push them aside laterally.
      const halfW = surf.width * 0.5;
      const px = -surf.dy, py = surf.dx;
      if (sys.anchorCount) sys.damageAnchorsSegment(prevX, prevY, surf.x, surf.y, halfW, surf.spec.damage, surf.hits);
      for (let i = sys.enemies.length - 1; i >= 0; i--) {
        const e = sys.enemies[i];
        if (!e || !live(e) || surf.hits.has(e.id)) continue;
        const rx = e.view.x - prevX, ry = e.view.y - prevY;
        const along = rx * surf.dx + ry * surf.dy;
        const side = rx * px + ry * py;
        if (along < -halfW * 0.6 - e.spec.radius || along > moved + halfW * 0.7 + e.spec.radius) continue;
        if (Math.abs(side) > halfW + e.spec.radius) continue;
        surf.hits.add(e.id);
        const sideSign = side === 0 ? (e.id % 2 === 0 ? 1 : -1) : Math.sign(side);
        pushEnemy(e, px * sideSign, py * sideSign, 66);
        sys.hit(e, surf.spec.damage, { x: px * sideSign, y: py * sideSign }, 'spell', null, false, null, false, false, 'skill');
        if (sys.combatStopped) { this.endSurf(); return; }
      }

      const blocked = step > 1 && moved < step * 0.25;
      if (surf.remainingDist <= 0.5 || blocked) {
        if (rider) rider.invulnerable = false;
        deposit(this.pools, { x: surf.x, y: surf.y }, surf.waterSpec, surf.spec.duration, surf.id);
        surf.phase = 'detaching';
        surf.wx = surf.x;
        surf.wy = surf.y;
        surf.detachAge = 0;
      }
      return;
    }

    // Detaching phase: giant wave surges forward a short distance then explodes.
    surf.detachAge += dt;
    const t = clamp(surf.detachAge / surf.detachMs, 0, 1);
    surf.wx = bound(surf.x + surf.dx * surf.detachDist * t, ARENA.width, 24);
    surf.wy = bound(surf.y + surf.dy * surf.detachDist * t, ARENA.height, 24);
    if (surf.detachAge >= surf.detachMs) {
      const burstDamage = surf.spec.initialDamage * surf.burstMult;
      const burstRadius = surf.spec.radius;
      const bx = surf.wx, by = surf.wy;
      const poolSpec = surf.waterSpec;
      const poolDur = surf.spec.duration;
      this.surf = null;
      this.addSplash(bx, by, burstRadius, 380, 'burst', surf.angle);
      deposit(this.pools, { x: bx, y: by }, poolSpec, poolDur);
      this.cue?.('water_break');
      sys.effects?.shake?.(80, 0.0024);
      this.area(sys, { x: bx, y: by }, burstRadius, burstDamage, 'skill', 'spell', 44);
    }
  }

  private stepWhale(dt: number, sys: EnemySystem): void {
    const w = this.whale;
    if (!w) return;
    w.age += dt;

    // Phase 2 (1000..2200ms): giant whale breaches and sweeps enemies along path toward landing point.
    if (w.age >= PHASE1_END && w.age <= PHASE2_END + 220) {
      const t = clamp((w.age - PHASE1_END) / (PHASE2_END - PHASE1_END), 0, 1);
      const u = t * 0.85;
      const gx = w.sx + (w.tx - w.sx) * u;
      const gy = w.sy + (w.ty - w.sy) * u;
      const hitRadius = 96 * w.whaleScale;
      if (sys.anchorCount) sys.damageAnchorsCircle(gx, gy, hitRadius, w.spec.leapDamage);
      const list = this.snapshotEnemies(sys);
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!live(e) || w.leapHits.has(e.id)) continue;
        if (Math.hypot(e.view.x - gx, e.view.y - gy) > hitRadius + e.spec.radius) continue;
        w.leapHits.add(e.id);
        const toX = w.tx - e.view.x, toY = w.ty - e.view.y, d = Math.hypot(toX, toY) || 1;
        pushEnemy(e, toX / d, toY / d, Math.min(d * 0.72, 130));
        sys.hit(e, w.spec.leapDamage, { x: w.dx, y: w.dy }, 'ultimate', null, false, null, false, false, 'ultimate');
        if (sys.combatStopped) { this.whale = null; return; }
      }
    }

    // Phase 3 (2200..2800ms): whale dives and slams at 2420ms -> massive AOE + shake + tsunami ring.
    if (!w.slammed && w.age >= SLAM_AT) {
      w.slammed = true;
      w.ringAge = 0;
      const slamDamage = w.spec.damage * (1 + w.poolBonus);
      this.addSplash(w.tx, w.ty, w.spec.radius, 420, 'burst', w.angle);
      deposit(this.pools, { x: w.tx, y: w.ty }, this.spec);
      this.cue?.('water_crash');
      sys.effects?.shake?.(220, 0.0055);
      this.area(sys, { x: w.tx, y: w.ty }, w.spec.radius, slamDamage, 'ultimate', 'ultimate', 56);
      if (sys.combatStopped) { this.whale = null; return; }
    }

    // Expanding tsunami ring after slam.
    if (w.ringAge >= 0 && w.ringAge < w.ringDuration) {
      w.ringAge += dt;
      const progress = clamp(w.ringAge / w.ringDuration, 0, 1);
      const ringR = 40 + (w.ringMaxRadius - 40) * progress;
      const list = this.snapshotEnemies(sys);
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!live(e) || w.ringHits.has(e.id)) continue;
        const dx = e.view.x - w.tx, dy = e.view.y - w.ty, d = Math.hypot(dx, dy);
        if (Math.abs(d - ringR) > 46 + e.spec.radius) continue;
        w.ringHits.add(e.id);
        const nx = d > 0.01 ? dx / d : 1, ny = d > 0.01 ? dy / d : 0;
        pushEnemy(e, nx, ny, 48);
        sys.hit(e, w.spec.ringDamage, { x: nx, y: ny }, 'ultimate', null, true, null, false, false, 'ultimate');
        if (sys.combatStopped) { this.whale = null; return; }
      }
    }

    // Phase 4 (2800..2800 + duration): dense-cluster targeting rainstorm every 0.3s, laying puddles.
    const stormRadius = Math.min(680, w.spec.radius * 1.45);
    const stormR2 = stormRadius * stormRadius;
    const clusterR2 = 115 * 115;
    while (w.age >= w.nextRainAge && w.nextRainAge < w.rainEndAge) {
      w.nextRainAge += w.spec.interval;
      const drops = w.spec.rainDrops;
      const candidates: { x: number; y: number; density: number }[] = [];
      const enemies = sys.enemies;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!live(e)) continue;
        const edx = e.view.x - w.tx, edy = e.view.y - w.ty;
        if (edx * edx + edy * edy > stormR2) continue;
        let density = 1;
        const ex = e.view.x, ey = e.view.y;
        for (let j = 0; j < enemies.length; j++) {
          if (i === j) continue;
          const other = enemies[j];
          if (!live(other)) continue;
          const ox = ex - other.view.x, oy = ey - other.view.y;
          if (ox * ox + oy * oy <= clusterR2) density++;
        }
        candidates.push({ x: ex, y: ey, density });
      }
      candidates.sort((a, b) => b.density - a.density);
      for (let i = 0; i < drops; i++) {
        let rx: number, ry: number;
        if (candidates.length > 0 && i < candidates.length * 2) {
          const target = candidates[i % candidates.length];
          const jitterA = (this.time * 0.013 + i * 2.399) % tau;
          const jitterR = i < candidates.length ? 18 : 48;
          rx = target.x + Math.cos(jitterA) * jitterR;
          ry = target.y + Math.sin(jitterA) * jitterR;
        } else {
          const a = ((i * 2.39996 + w.age * 0.007) % tau);
          const r = stormRadius * (0.25 + 0.7 * (((i * 37 + Math.floor(w.age / 100)) % 10) / 10));
          rx = w.tx + Math.cos(a) * r;
          ry = w.ty + Math.sin(a) * r;
        }
        this.spawnRainDrop(rx, ry, 72, w.spec.rainDamage, 'ultimate', 'ultimate', true, this.spec);
      }
    }

    if (w.age >= w.rainEndAge + RAIN_FALL_MS + 120 && w.ringAge >= w.ringDuration) {
      this.whale = null;
    }
  }

  private drawWave(w: TidalWave): void {
    const progress = clamp(w.distance / Math.max(1, w.range), 0, 1);
    const width = (w.startWidth + (w.maxWidth - w.startWidth) * progress) * w.widthBoost;
    const fade = progress > 0.85 ? (1 - progress) / 0.15 : 1;
    const depthLen = Math.max(64, Math.min(130, 68 + width * 0.34));
    this.emitSprite(
      'spray',
      w.boosted ? WATER_ART.waveBoost : WATER_ART.wave,
      w.x,
      w.y,
      depthLen,
      width * 1.14,
      fade,
      w.angle,
      undefined,
      84 / 128,
      0.5,
    );
  }

  private drawSurf(surf: SurfState): void {
    const x = surf.phase === 'dashing' ? surf.x : surf.wx;
    const y = surf.phase === 'dashing' ? surf.y : surf.wy;
    const halfW = surf.width * 0.55;
    const boostGlow = surf.consumed > 0;
    this.emitSprite(
      'floor',
      WATER_ART.pool,
      x - surf.dx * 22,
      y - surf.dy * 22,
      110,
      halfW * 1.65,
      0.45,
      surf.angle,
      boostGlow ? 0x64ffeb : 0x55ddff,
    );
    this.emitSprite(
      'spray',
      boostGlow ? WATER_ART.waveBoost : WATER_ART.wave,
      x + surf.dx * 12,
      y + surf.dy * 12,
      96,
      halfW * 2.2,
      0.95,
      surf.angle,
      undefined,
      84 / 128,
      0.5,
    );
  }

  private drawWhaleUltimate(w: WhaleUltimate): void {
    const shadeAlpha = w.age < PHASE1_END
      ? 0.34 * (w.age / PHASE1_END)
      : w.age < PHASE3_END
        ? 0.34
        : 0.34 * Math.max(0, 1 - (w.age - PHASE3_END) / Math.max(800, w.spec.duration));
    if (shadeAlpha > 0.005) {
      this.emitSprite('floor', SHARED_PIXEL_KEY, ARENA.width / 2, ARENA.height / 2, ARENA.width, ARENA.height, shadeAlpha, 0, 0x031a33);
    }

    if (w.age < PHASE1_END) {
      const p = w.age / PHASE1_END;
      for (let i = 0; i < 3; i++) {
        const rp = (p + i * 0.33) % 1;
        const d = (45 + rp * 340) * 2;
        this.emitSprite('floor', WATER_ART.ring, w.x, w.y, d, d, (1 - rp) * 0.8, 0, 0x7efeff);
      }
      const td = w.spec.radius * (0.4 + 0.6 * p) * 2;
      this.emitSprite('floor', WATER_ART.ring, w.tx, w.ty, td, td, 0.55 * p, 0, 0x52ebff);

      const ease = p * p;
      for (let i = 0; i < w.draining.length; i++) {
        const dp = w.draining[i];
        const cx = dp.x + (w.x - dp.x) * ease;
        const cy = dp.y + (w.y - dp.y) * ease;
        const d = dp.radius * (1 - 0.72 * ease) * 2;
        this.emitSprite('floor', WATER_ART.pool, cx, cy, d, d, 0.65 * (1 - ease * 0.4));
      }

      const px = -w.dy, py = w.dx;
      const sway = Math.sin(p * Math.PI * 2) * 85;
      const shx = w.sx - w.dx * 220 + (w.x - w.sx + w.dx * 160) * p + px * sway;
      const shy = w.sy - w.dy * 220 + (w.y - w.sy + w.dy * 160) * p + py * sway;
      const wLen = w.whaleLength * 0.92;
      this.emitSprite('floor', WATER_ART.whaleShadow, shx, shy, wLen * 1.28, wLen * 0.64, 0.62 * Math.sin(p * Math.PI), w.angle + Math.cos(p * Math.PI * 2) * 0.25);
    }

    if (w.age >= PHASE1_END && w.age < SLAM_AT) {
      const isDive = w.age >= PHASE2_END;
      const t2 = clamp((w.age - PHASE1_END) / (PHASE2_END - PHASE1_END), 0, 1);
      const tDive = isDive ? clamp((w.age - PHASE2_END) / (SLAM_AT - PHASE2_END), 0, 1) : 0;
      const u = isDive ? 0.78 + 0.22 * tDive : t2 * 0.78;
      const gx = w.sx + (w.tx - w.sx) * u;
      const gy = w.sy + (w.ty - w.sy) * u;
      const height = isDive ? Math.sin(Math.PI * 0.86) * 215 * (1 - tDive * tDive) : Math.sin(t2 * Math.PI * 0.86) * 215;

      const sLen = w.whaleLength * (0.9 - height * 0.0012);
      this.emitSprite('floor', WATER_ART.whaleShadow, gx, gy + 14, sLen * 1.28, sLen * 0.64, 0.42, w.angle);
      this.emitSprite('floor', WATER_ART.pool, w.tx, w.ty, w.spec.radius * 2, w.spec.radius * 2, isDive ? 0.5 : 0.22 * t2);
      this.emitSprite('floor', WATER_ART.ring, w.tx, w.ty, w.spec.radius * 2, w.spec.radius * 2, isDive ? 0.95 : 0.45 + 0.3 * t2, 0, 0x7ffeff);

      const pitchOffset = isDive ? 0.225 + 0.55 * tDive * tDive : (0.5 - t2) * -0.45;
      const visualAngle = w.angle + (w.dx >= 0 ? pitchOffset : -pitchOffset);
      this.emitSprite('whale', WATER_ART.whale, gx, gy - height, w.whaleLength * 1.28, w.whaleLength * 0.64, 0.96, visualAngle);
    }

    if (w.slammed && w.age < SLAM_AT + 560) {
      const st = clamp((w.age - SLAM_AT) / 560, 0, 1);
      const burstD = w.spec.radius * (0.45 + 0.65 * st) * 2;
      this.emitSprite('whale', WATER_ART.pool, w.tx, w.ty, burstD, burstD, 0.55 * (1 - st), 0, 0x3adcf0);
      for (let i = 0; i < 16; i++) {
        const t = st * (1 + (i % 5) * 0.065) - (i % 3) * 0.038;
        if (t < 0 || t >= 1) continue;
        const angle = i * 2.39996;
        const reach = w.spec.radius * (0.64 + (i % 7) * 0.072);
        const vx = Math.cos(angle) * reach, vy = Math.sin(angle) * reach * 0.73;
        const h = 105 + (i % 4) * 47;
        const x = w.tx + vx * t, y = w.ty + vy * t - 4 * h * t * (1 - t);
        const sz = (14 + (i % 6) * 2.5) * (1 - t * 0.55);
        this.emitSprite('whale', WATER_ART.droplet, x, y, sz, sz, 0.95 * (1 - t));
      }
    }

    if (w.ringAge >= 0 && w.ringAge < w.ringDuration) {
      const rp = clamp(w.ringAge / w.ringDuration, 0, 1);
      const d = (40 + (w.ringMaxRadius - 40) * rp) * 2;
      const a = 1 - rp * 0.82;
      this.emitSprite('floor', WATER_ART.ring, w.tx, w.ty, d, d, 0.92 * a, 0, 0xd8ffff);
    }
  }

  update(dt: number, sys: EnemySystem, origin: Point = { x: 1200, y: 900 }, rate = 1, player?: SurfRider): void {
    this.time += dt;
    this.cooldown = Math.max(0, this.cooldown - dt * rate);
    this.floorUsed = 0;
    this.sprayUsed = 0;
    this.whaleUsed = 0;

    // Pending follow-up waves (双重浪涌)
    for (let i = this.pendingFollows.length - 1; i >= 0; i--) {
      const f = this.pendingFollows[i];
      f.delay -= dt;
      if (f.delay <= 0) {
        this.pendingFollows.splice(i, 1);
        this.spawnWave(origin.x, origin.y, f.angle, f.spec, 'follow', f.scale);
      }
    }

    // Advance pools (fusion, undertow pull, periodic wash damage)
    for (let i = this.pools.length - 1; i >= 0; i--) {
      const p = this.pools[i], s = p.spec;
      p.life -= dt;
      p.tick -= dt;
      if (this.useSprites) {
        const alpha = Math.min(1, Math.max(0, p.life / 600));
        this.emitSprite('floor', WATER_ART.pool, p.x, p.y, p.radius * 2, p.radius * 2, alpha);
        const ripple = ((this.time + p.id * 317) % 1600) / 1600;
        const rd = p.radius * ripple * 2;
        if (rd > 6) this.emitSprite('floor', WATER_ART.ring, p.x, p.y, rd, rd, 0.42 * alpha * Math.sin(Math.PI * ripple), 0, 0xcaffff);
      }
      if (s.pull > 0) {
        for (const e of sys.enemies) {
          if (live(e) && distance(p, e.view) < p.radius + 65) this.pull(e, p, (s.pull * dt) / 1000);
        }
      }
      if (p.tick <= 0) {
        p.tick += 500;
        this.area(sys, p, p.radius, s.tick, 'derived');
        if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
      }
      if (p.life <= 0) this.pools.splice(i, 1);
    }

    // Advance tidal waves (逐浪 + 追加浪 + 涌潮侧浪)
    for (let i = this.waves.length - 1; i >= 0; i--) {
      const w = this.waves[i];
      if (!this.stepWave(w, dt, sys)) this.waves.splice(i, 1);
      else if (this.useSprites) this.drawWave(w);
      if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
    }

    // Advance splash droplets (飞溅)
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.life -= dt;
      const step = (d.speed * dt) / 1000;
      d.x = bound(d.x + d.dx * step, ARENA.width, 6);
      d.y = bound(d.y + d.dy * step, ARENA.height, 6);
      let hit = false;
      for (let j = sys.enemies.length - 1; j >= 0; j--) {
        const e = sys.enemies[j];
        if (!e || !live(e) || e.id === d.ignoreId) continue;
        if (distance(d, e.view) > e.spec.radius + 10) continue;
        hit = true;
        sys.hit(e, d.damage, { x: d.dx, y: d.dy }, 'spell', null, true, null, false, false, 'derived');
        if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
        break;
      }
      if (hit || d.life <= 0) {
        this.droplets.splice(i, 1);
      } else if (this.useSprites) {
        this.emitSprite('spray', WATER_ART.droplet, d.x, d.y, 15, 15, 0.9 * (d.life / d.maxLife));
      }
    }

    // Advance E skill surf dash (踏浪而行)
    if (this.surf) {
      this.stepSurf(dt, sys, player);
      if (this.surf && this.useSprites) this.drawSurf(this.surf);
      if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
    }

    // Advance Q ultimate whale (海神降临)
    if (this.whale) {
      this.stepWhale(dt, sys);
      if (this.whale && this.useSprites) this.drawWhaleUltimate(this.whale);
      if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
    }

    // Advance falling raindrops (暴雨 & Q Phase 4 storm)
    for (let i = this.raindrops.length - 1; i >= 0; i--) {
      const r = this.raindrops[i];
      r.age += dt;
      const p = clamp(r.age / r.fallMs, 0, 1);
      if (r.age >= r.fallMs) {
        this.raindrops.splice(i, 1);
        this.addSplash(r.x, r.y, r.radius * 0.85, 240, 'drop');
        if (r.makePool) deposit(this.pools, r, r.spec);
        this.area(sys, r, r.radius, r.damage, r.channel, r.source);
        if (sys.combatStopped) { if (this.useSprites) this.flushPools(); return; }
      } else if (this.useSprites) {
        const dropY = r.y - (1 - p) * 240;
        const rd = r.radius * (0.35 + 0.65 * p) * 2;
        this.emitSprite('floor', WATER_ART.ring, r.x, r.y, rd, rd, 0.55 * p, 0, 0x7efeff);
        this.emitSprite('spray', WATER_ART.rainLine, r.x, dropY - 12, 16, 40, 0.9);
      }
    }

    // Advance splash visual decay
    this.stepSplashes(dt);
    if (this.useSprites) this.flushPools();
  }

  private stepSplashes(dt: number): void {
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.age += dt;
      if (sp.age >= sp.life) {
        this.splashes.splice(i, 1);
        continue;
      }
      if (!this.useSprites) continue;
      const t = sp.age / sp.life;
      const a = 1 - t;
      if (sp.kind === 'break') {
        const px = -Math.sin(sp.angle), py = Math.cos(sp.angle);
        const dx = Math.cos(sp.angle), dy = Math.sin(sp.angle);
        for (let k = -3; k <= 3; k++) {
          if (k === 0) continue;
          const side = Math.sign(k);
          const spread = (Math.abs(k) / 3) * sp.radius * (0.7 + 0.75 * t);
          const fwd = (1 - Math.abs(k) / 4) * 26 * t;
          const sz = (14 - Math.abs(k) * 1.4) * a;
          this.emitSprite('spray', WATER_ART.droplet, sp.x + px * side * spread + dx * fwd, sp.y + py * side * spread + dy * fwd, sz, sz, 0.9 * a);
        }
      } else if (sp.kind === 'ring') {
        const d = sp.radius * (0.45 + 0.65 * t) * 2;
        this.emitSprite('floor', WATER_ART.ring, sp.x, sp.y, d, d, 0.88 * a, 0, 0xa8ffff);
      } else if (sp.kind === 'burst') {
        const d = sp.radius * (0.5 + 0.55 * t) * 2;
        this.emitSprite('floor', WATER_ART.pool, sp.x, sp.y, d, d, 0.45 * a, 0, 0x22cde0);
        this.emitSprite('spray', WATER_ART.ring, sp.x, sp.y, d, d, 0.95 * a, 0, 0xd8ffff);
      } else {
        const d = sp.radius * (0.3 + 0.8 * t) * 2;
        this.emitSprite('floor', WATER_ART.ring, sp.x, sp.y, d, d, 0.85 * a, 0, 0xb6ffff);
      }
    }
  }

  updateVisuals(delta: number): void {
    if (this.surf?.player) this.surf.player.invulnerable = false;
    this.surf = null;
    if (!this.useSprites) {
      this.stepSplashes(delta);
      return;
    }
    this.floorUsed = 0;
    this.sprayUsed = 0;
    this.whaleUsed = 0;
    for (const p of this.pools) {
      const alpha = Math.min(1, Math.max(0, p.life / 600));
      this.emitSprite('floor', WATER_ART.pool, p.x, p.y, p.radius * 2, p.radius * 2, alpha);
    }
    this.stepSplashes(delta);
    this.flushPools();
  }

  reset(): void {
    this.endSurf();
    for (const img of this.floorPool) img.destroy();
    for (const img of this.sprayPool) img.destroy();
    for (const img of this.whalePool) img.destroy();
    this.floorPool.length = this.sprayPool.length = this.whalePool.length = 0;
    this.floorUsed = this.sprayUsed = this.whaleUsed = 0;
    this.enemyBuf.length = 0;
    this.waves.length = 0;
    this.pools.length = 0;
    this.pendingFollows.length = 0;
    this.droplets.length = 0;
    this.raindrops.length = 0;
    this.splashes.length = 0;
    this.whale = null;
    this.cooldown = this.time = this.casts = 0;
  }
}
