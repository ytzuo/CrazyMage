import { DEFAULT_MAP, INTERACTABLES, type ArenaMapId } from '../arena/maps';
import type { ArenaInteractables } from '../arena/ArenaInteractables';
import { EliteCombat } from './EliteCombat';
import { ELITE_AFFIX_SPECS, ELITE_CONFIG, eliteBaseKind, eliteCountForWave, eliteSpec, fissionChildSpec, maxActiveElites, rollEliteAffix, type EliteAffix } from './eliteRules';
import { audioFor } from '../audio/GameAudio';
import type { DamageChannel } from '../progression/RunStats';
import { IceShards } from '../effects/IceShards';
import type { IceEffectsSpec, IceShardSpec } from '../combat/IceEffectsSpec';
import { SpecialEnemyCombat } from './SpecialEnemyCombat';
import { SPECIAL_ENEMIES } from './specialConfig';
import { FireFields } from '../spells/FireFields';
import type { BurnSpec } from '../combat/BurnSpec';
import { bossDrawWave, pathAt, trialEncounter, trialEnemy, type Route } from '../trial/rules';
import { waveLimit, type GameMode } from '../modes';
import Phaser from 'phaser';
import { ARENA, ENEMY, PLAYER, type Direction } from '../config';
import { Health } from '../combat/Health';
import type { Player } from '../entities/Player';
import { prepareEnemyAttackTextures } from '../art/EnemyAttackTextures';
import { AreaAttacks } from './AreaAttacks';
import { BossCombat } from './BossCombat';
import { BossDefeatEffects } from './BossDefeatEffects';
import type { BossKind } from './bossHud';
import { WaveClock } from './WaveClock';
import { WaveTracker } from './WaveTracker';
import { BOSS_ENRAGE_COUNTER_COOLDOWN_MS, enemyCapacity, waveDifficulty } from './difficulty';
import { bossKinds, bossSlots, createBossDrawBag, isBoss, enemyKind, enemySpec, WHIRLWIND, BURROWER, type BossDrawBag, type EnemyKind, type EnemySpec } from './roster';
import { VARIANTS, rollVariant, fragmentSpec, type EnemyVariant } from './variants';
import { prepareIcePrisonTexture, prepareFireTextures } from '../art/SpellTextures';
import { segmentCircleHit } from '../combat/collision';
import { SlowStatus } from '../combat/SlowStatus';
import { EnemyShots } from './EnemyShots';
import { HookCombat } from './HookCombat';
import { HOOK } from './HookRules';
import type { DamageSource } from '../ultimates/UltimateCharge';
import { CombatEffects } from '../effects/CombatEffects';
import { enemyTexture, enemyArtScale } from '../art/CharacterSpecs';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY, SHARED_SHADOW_KEY } from '../art/SharedPrimitives';
import { addSpriteImage } from '../art/SpriteAtlas';
import { EnemyLocomotion } from './EnemyLocomotion';
import { computeEnemyPose, createEnemyPoseOutput, type EnemyPoseInput } from './enemyAnimation';
import { computeWormSegments, createWormPoseOutput, type WormBurrowPhase, type WormPoseInput } from './wormAnimation';

const ZERO_DIR: Direction = { x: 0, y: 0 };

interface Burning { spec:BurnSpec; remaining:number; wait:number; spread:boolean; view:Phaser.GameObjects.Image }
export interface Enemy {
  burn: Burning | null;
  iceShard: {spec:IceShardSpec;remaining:number} | null;
  frostStacks:number;
  frostRemaining:number;
  frostProtection:number;
  frozenExecution:boolean;
  id: number;
  wave: number;
  spec: EnemySpec;
  variant: EnemyVariant;
  elite: EliteAffix | null;
  dashTime: number;
  dashHit: boolean;
  spinTime: number;
  spinTick: number;
  spinPhase: number;
  spinVortex: Phaser.GameObjects.Image | null;
  burrowState: 'surface' | 'diving' | 'under' | 'emerging';
  burrowTime: number;
  burrowEmergeTime: number;
  burrowTrailWait: number;
  burrowed: boolean;
  burstRemaining: number;
  burstWait: number;
  blockCooldown: number;
  aim: Direction;
  aimLine: Phaser.GameObjects.Image;
  view: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  motion: EnemyLocomotion;
  bar: Phaser.GameObjects.Image;
  barBg: Phaser.GameObjects.Image;
  barWidth: number;
  bossMark: Phaser.GameObjects.Image | null;
  warning: Phaser.GameObjects.Image;
  health: Health;
  slow: SlowStatus;
  spawning: number;
  windup: number;
  cooldown: number;
  attackTime: number;
  frozen: number;
  enragedBurst: boolean;
  icePrison: Phaser.GameObjects.Image | null;
  flash: number;
  knockback: Direction;
}

export function syncEnemyHealthBar(enemy: Pick<Enemy, 'bar' | 'barWidth' | 'health'>): void {
  const ratio = enemy.health.maximum > 0 ? Math.max(0, Math.min(1, enemy.health.current / enemy.health.maximum)) : 0;
  enemy.bar.setDisplaySize(enemy.barWidth * ratio, enemy.bar.displayHeight);
}

/** Bounded mixed enemies; scene owns cleanup. All timers use active game time. */
export class EnemySystem {
  readonly enemies: Enemy[] = [];
  private enemyById = new Map<number, Enemy>();
  private burning: Enemy[] = [];
  private burnBuffer: Enemy[] = [];
  kills = 0;
  readonly waveClock = new WaveClock(ENEMY.waveInterval, wave => wave % 5 === 0 ? ENEMY.bossWaveInterval : ENEMY.waveInterval);
  readonly waves = new WaveTracker();
  readonly shots: EnemyShots;
  readonly hooks: HookCombat;
  readonly effects: CombatEffects;
  readonly defeats: BossDefeatEffects;
  readonly special: SpecialEnemyCombat;
  readonly elites: EliteCombat;
  get combatStopped(): boolean { return this.clearedDuringUpdate; }
  get bossDefeatActive(): boolean { return this.defeats.active; }
  get playerMovementBlockers() { return this.bosses.foundries.movementBlockers; }
  get lastBossDefeat(): { kind: BossKind; x: number; y: number } | null { return this.defeats.latest; }
  private bosses: BossCombat;
  private areaAttacks: AreaAttacks;
  private fireFields: FireFields;
  private iceShards: IceShards;
  get fireFieldCount():number {return this.fireFields.count;}
  private bossWaves = new Set<number>();
  private bossBag: BossDrawBag = createBossDrawBag();
  mode: GameMode = 'race';
  trialRoute?: Route;
  mapId: ArenaMapId = DEFAULT_MAP;
  get capacity(): number { return enemyCapacity(this.waveClock.wave); }
  private pendingSpawns: {wave:number; index:number; remaining:number; eliteIndex:number; eliteRemaining:number; eliteMapOnly:boolean} | null = null;
  private lastEliteAffix: EliteAffix | null = null;
  private lastPlayer: Player | null = null;
  private spawnIndex = 0;
  private nextId = 0;
  private clearedDuringUpdate = false;
  private entranceTriggered = false;
  private readonly flowDir = { x: 0, y: 0 };
  private readonly poseOut = createEnemyPoseOutput();
  private readonly wormOut = createWormPoseOutput();
  private readonly poseIn: EnemyPoseInput = {
    kind: 'chaser', variant: 'normal', baseScale: 1, facing: 1, aimX: 1, aimY: 0,
    idlePhase: 0, walkPhase: 0, walkAmount: 0, moveDx: 0, moveDy: 0,
    charge: 0, strike: 0, dashing: false, spinning: false, spinPhase: 0,
    burrowPhase: 'surface', burrowProgress: 0, flash: 0, windupMs: 0,
  };
  private readonly wormIn: WormPoseInput = {
    facing: 1, aimX: 1, idlePhase: 0, walkPhase: 0, walkAmount: 0,
    burrowPhase: 'surface', phaseProgress: 0, flash: 0, sizeScale: 1,
  };

  constructor(private scene: Phaser.Scene, private onWaveClear: (wave: number, bossDefeated: boolean) => void = () => {}, private onKill: (source: DamageSource, boss: boolean, elite: boolean) => void = () => {}, private random: () => number = Math.random, private onDefeat: (id:number,x:number,y:number,source:DamageSource|null)=>void = () => {}, private onDamage: (amount: number, channel: DamageChannel) => void = () => {}, private onBossSpawn?: (bosses: Enemy[]) => boolean | void) { prepareSharedPrimitives(scene); prepareIcePrisonTexture(scene); prepareEnemyAttackTextures(scene); this.effects = new CombatEffects(scene); this.special = new SpecialEnemyCombat(scene); this.elites = new EliteCombat(scene, this.random); this.bosses = new BossCombat(scene, this.effects); this.areaAttacks = new AreaAttacks(scene, this.effects); this.fireFields=new FireFields(scene); this.iceShards=new IceShards(scene); this.shots = new EnemyShots(scene); this.hooks = new HookCombat(scene, this.effects); this.defeats = new BossDefeatEffects(scene, this.effects); }

  private interactables: ArenaInteractables | null = null;
  playerDamageScale = 1;
  attachInteractables(interactables: ArenaInteractables | null): void { this.interactables = interactables; }
  find(id: number): Enemy | undefined { return this.enemyById.get(id); }
  has(enemy: Enemy): boolean { return this.enemyById.get(enemy.id) === enemy; }
  get anchorCount(): number { return this.bosses.astrolabes.anchorCount + (this.interactables?.crystalTargetCount ?? 0); }
  fillAnchorTargets(out: { id: number; x: number; y: number }[], pool: { id: number; x: number; y: number }[], startIndex: number): number {
    let count = this.bosses.astrolabes.fillAnchorTargets(out, pool, startIndex);
    if (this.interactables) count = this.interactables.fillCrystalTargets(out, pool, count);
    return count;
  }
  hitAnchor(id: number, damage: number): { id: number; x: number; y: number; shattered: boolean } | null {
    if (id > INTERACTABLES.crystalIdBase && this.interactables) {
      return this.interactables.hitCrystal(id, damage, this.effects);
    }
    return this.bosses.astrolabes.hitAnchor(id, damage, this.effects);
  }
  damageAnchorsSegment(x1: number, y1: number, x2: number, y2: number, radius: number, damage: number, hitIds?: Set<number>) {
    const a = this.bosses.astrolabes.damageAnchorsSegment(x1, y1, x2, y2, radius, damage, hitIds, this.effects);
    if (!this.interactables) return a;
    const c = this.interactables.damageCrystalsSegment(x1, y1, x2, y2, radius, damage, hitIds, this.effects);
    return a.length === 0 ? c : c.length === 0 ? a : [...a, ...c];
  }
  damageAnchorsCircle(cx: number, cy: number, radius: number, damage: number, fanAim?: Direction, cosHalfAngle?: number): number {
    const a = this.bosses.astrolabes.damageAnchorsCircle(cx, cy, radius, damage, this.effects, fanAim, cosHalfAngle);
    const c = this.interactables ? this.interactables.damageCrystalsCircle(cx, cy, radius, damage, this.effects, fanAim, cosHalfAngle) : 0;
    return a + c;
  }
  earliestAnchorSegment(x1: number, y1: number, x2: number, y2: number, radius: number): number | null {
    const a = this.bosses.astrolabes.earliestAnchorSegment(x1, y1, x2, y2, radius);
    const c = this.interactables ? this.interactables.earliestCrystalSegment(x1, y1, x2, y2, radius) : null;
    if (a === null) return c;
    if (c === null) return a;
    return Math.min(a, c);
  }

  private spawn(player: Player, wave: number, kind: EnemyKind, eliteAffix: EliteAffix | null = null): Enemy | null {
    const reserve = isBoss(kind) ? 0 : Math.max(1, bossSlots(bossDrawWave(this.mode, this.waveClock.wave + 1)));
    if (this.enemies.length >= this.capacity - reserve) return null;
    // A capped special slot becomes a chaser, retaining the registered wave size.
    if (!eliteAffix && (kind === 'bomber' || kind === 'priest')) {
      let specialCount = 0;
      for (let i = 0; i < this.enemies.length; i++) if (this.enemies[i].spec.kind === kind) specialCount++;
      if (specialCount >= SPECIAL_ENEMIES[kind].maximum) kind = 'chaser';
    }
    const baseSpec = enemySpec(kind, wave, this.mode);
    const spec = eliteAffix ? eliteSpec(baseSpec) : baseSpec;
    const variant = isBoss(kind) || eliteAffix ? 'normal' : rollVariant(kind, this.random, wave);
    // Rotate through the arena's four edges, retaining a safe distance near walls.
    const firstEdge = this.spawnIndex++ % 4;
    for (let attempt = 0; attempt < 8; attempt++) {
      const event = this.interactables?.events;
      const mx = (event?.spawnMargin(ARENA.width, ENEMY.spawnWarning) ?? ARENA.inset) + spec.radius;
      const my = (event?.spawnMargin(ARENA.height, ENEMY.spawnWarning) ?? ARENA.inset) + spec.radius;
      const edge = (firstEdge + attempt) % 4;
      const x = edge === 0 ? ARENA.width - mx : edge === 2 ? mx : mx + this.random() * (ARENA.width - mx * 2);
      const y = edge === 1 ? ARENA.height - my : edge === 3 ? my : my + this.random() * (ARENA.height - my * 2);
      if (Phaser.Math.Distance.Squared(x, y, player.view.x, player.view.y) < 280 * 280) continue;
      return this.createEnemy(x, y, wave, spec, variant, ENEMY.spawnWarning, eliteAffix);
    }
    return null;
  }

  private createEnemy(x: number, y: number, wave: number, spec: EnemySpec, variant: EnemyVariant, warningTime: number = ENEMY.spawnWarning, elite: EliteAffix | null = null): Enemy {
    const view = this.scene.add.container(x, y).setDepth(9);
    const shadow = this.scene.add.image(0, 12, SHARED_SHADOW_KEY).setDisplaySize(spec.radius * 2.2, spec.radius * 0.8).setTint(0x000000).setAlpha(0.3);
    const warning = this.scene.add.image(0, 0, 'enemy-range-melee').setDisplaySize((spec.radius + 8) * 2, (spec.radius + 8) * 2);
    const body = addSpriteImage(this.scene, 0, -3, enemyTexture(spec.kind, variant)).setScale(enemyArtScale(spec.kind, spec.radius));
    const aimLine = this.scene.add.image(0, 0, 'enemy-aim-detail').setTint(0xd9a8ff).setOrigin(0, 0.5).setVisible(false);
    const barWidth = spec.radius * 2;
    const background = this.scene.add.image(0, -spec.radius - 18, SHARED_PIXEL_KEY).setDisplaySize(barWidth + 2, 6).setTint(0x211d26);
    const bar = this.scene.add.image(-spec.radius, -spec.radius - 18, SHARED_PIXEL_KEY).setOrigin(0, 0.5).setDisplaySize(barWidth, 3).setTint(0xe29a9c);
    let spinVortex: Phaser.GameObjects.Image | null = null;
    if (spec.kind === 'whirlwind') {
      const spinRadius = variant === 'gale' ? WHIRLWIND.galeRadius : WHIRLWIND.radius;
      spinVortex = this.scene.add.image(0, -2, 'enemy-whirlwind-vortex')
        .setDisplaySize(spinRadius * 2, spinRadius * 2)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(variant === 'gale' ? 0x7ceeff : 0xffad66)
        .setVisible(false);
      view.add([shadow, warning, aimLine, body, spinVortex, background, bar]).setAlpha(0.45);
    } else {
      view.add([shadow, warning, aimLine, body, background, bar]).setAlpha(0.45);
    }
    const motion = new EnemyLocomotion(this.scene, view, body, shadow, spec.kind, this.nextId, variant);
    let bossMark: Phaser.GameObjects.Image | null = null;
    if (isBoss(spec.kind)) {
      background.setY(-spec.radius - 42); bar.setY(-spec.radius - 42).setTint(0xffb36f);
      bossMark = this.scene.add.image(0, -spec.radius - 68, 'boss-skull-mark').setDisplaySize(28, 28);
      view.add(bossMark);
    }
    const enemy: Enemy = { burn:null, iceShard:null,frostStacks:0,frostRemaining:0,frostProtection:0,frozenExecution:false, spec, variant, elite, dashTime: 0, dashHit: false, spinTime: 0, spinTick: 0, spinPhase: 0, spinVortex, burrowState: 'surface', burrowTime: 0, burrowEmergeTime: 0, burrowTrailWait: 0, burrowed: false, burstRemaining: 0, burstWait: 0, blockCooldown: 0, aim: { x: 0, y: 0 }, aimLine, id: this.nextId++, wave, view, body, motion, bar, barBg: background, barWidth, bossMark, warning, health: new Health(spec.health), slow: new SlowStatus(), spawning: warningTime, windup: 0, cooldown: 0, attackTime: 0, frozen: 0, enragedBurst: false, icePrison: null, flash: 0, knockback: { x: 0, y: 0 } };
    this.enemies.push(enemy);
    this.enemyById.set(enemy.id, enemy);
    if (isBoss(spec.kind)) this.bosses.attach(enemy);
    else if (elite) this.elites.attach(enemy);
    return enemy;
  }

  /** Spawn two weakened non-elite offspring for the Fission affix inside the 72 capacity cap. */
  spawnFissionChildren(parent: Enemy): void {
    if (this.enemies.length + 2 > this.capacity) return;
    const spec = fissionChildSpec(parent.spec), margin = ARENA.inset + spec.radius;
    const x = parent.view.x, y = parent.view.y;
    for (const side of [-1, 1]) {
      this.createEnemy(
        Phaser.Math.Clamp(x + side * (spec.radius + 10), margin, ARENA.width - margin),
        Phaser.Math.Clamp(y, margin, ARENA.height - margin),
        parent.wave,
        spec,
        'normal',
        VARIANTS.fragmentWarning,
        null,
      );
    }
    this.waves.add(parent.wave, 2);
  }

  private attackRange(enemy: Enemy): number { return enemy.variant === 'dasher' ? VARIANTS.dashRange : enemy.spec.range; }
  private attackWindup(enemy: Enemy): number { return enemy.variant === 'dasher' ? VARIANTS.dashWindup : enemy.spec.windup + (enemy.variant==='triple'?VARIANTS.sigilInterval*2:0); }
  private whirlwindRadius(enemy: Enemy): number { return enemy.variant === 'gale' ? WHIRLWIND.galeRadius : WHIRLWIND.radius; }
  private whirlwindDuration(enemy: Enemy): number { return enemy.variant === 'gale' ? WHIRLWIND.galeDuration : WHIRLWIND.duration; }
  private setBurrowHidden(enemy: Enemy, hidden: boolean): void {
    enemy.burrowed = hidden;
    enemy.body.setVisible(!hidden && !enemy.motion.isWorm);
    enemy.motion.setPartsVisible(!hidden);
    enemy.bar.setVisible(!hidden);
    enemy.barBg.setVisible(!hidden);
  }
  private updateBurrower(enemy: Enemy, delta: number, player: Player, dx: number, dy: number, distance: number): boolean {
    if (enemy.burrowState === 'surface') return false;
    const spec = enemy.spec;
    const margin = ARENA.inset + spec.radius;
    if (enemy.burrowState === 'diving') {
      enemy.burrowTime = Math.max(0, enemy.burrowTime - delta);
      enemy.burrowTrailWait -= delta;
      if (enemy.burrowTrailWait <= 0) {
        enemy.burrowTrailWait = 95;
        this.effects.burrowTrail(enemy.view.x, enemy.view.y, enemy.variant === 'spine');
      }
      if (enemy.burrowTime === 0) {
        enemy.burrowState = 'under';
        enemy.burrowTime = BURROWER.burrowMaxTime;
        enemy.burrowTrailWait = 0;
        enemy.knockback.x = enemy.knockback.y = 0;
        this.setBurrowHidden(enemy, true);
        enemy.warning.setTexture('enemy-range-melee').setDisplaySize(44, 44)
          .setTint(enemy.variant === 'spine' ? 0x6df5d4 : 0xd99b57).setAlpha(0.55).setVisible(true);
      }
      return true;
    }
    if (enemy.burrowState === 'under') {
      enemy.burrowTime = Math.max(0, enemy.burrowTime - delta);
      if (distance > 1) {
        const step = Math.min(distance, BURROWER.burrowSpeed * this.elites.allySpeedMultiplier(enemy) * (1 - enemy.slow.strength) * delta / 1000);
        enemy.view.x = Phaser.Math.Clamp(enemy.view.x + (dx / distance) * step, margin, ARENA.width - margin);
        enemy.view.y = Phaser.Math.Clamp(enemy.view.y + (dy / distance) * step, margin, ARENA.height - margin);
      }
      enemy.burrowTrailWait -= delta;
      if (enemy.burrowTrailWait <= 0) {
        enemy.burrowTrailWait = BURROWER.trailInterval;
        this.effects.burrowTrail(enemy.view.x, enemy.view.y, enemy.variant === 'spine');
      }
      const nextDist = Math.hypot(player.view.x - enemy.view.x, player.view.y - enemy.view.y);
      if (nextDist <= BURROWER.emergeDist || enemy.burrowTime === 0) {
        enemy.burrowState = 'emerging';
        enemy.windup = BURROWER.emergeWindup;
        const rad = enemy.variant === 'spine' ? BURROWER.spineEmergeRadius : BURROWER.emergeRadius;
        enemy.warning.setTexture('enemy-range-melee').setDisplaySize(rad * 2, rad * 2).clearTint().setAlpha(0.45).setVisible(true);
      }
      return true;
    }
    // Emerging: locked ground warning -> rock/crystal burst!
    enemy.windup = Math.max(0, enemy.windup - delta);
    enemy.warning.setAlpha(0.45 + 0.48 * (1 - enemy.windup / BURROWER.emergeWindup));
    if (enemy.windup === 0) {
      this.setBurrowHidden(enemy, false);
      enemy.burrowState = 'surface';
      enemy.warning.setVisible(false);
      const cdMult = this.elites.allyCooldownMultiplier(enemy);
      enemy.cooldown = Math.round((enemy.variant === 'spine' ? BURROWER.spineSurfaceRecovery : BURROWER.surfaceRecovery) * cdMult);
      enemy.attackTime = 260;
      enemy.burrowEmergeTime = BURROWER.emergeDuration;
      const rad = enemy.variant === 'spine' ? BURROWER.spineEmergeRadius : BURROWER.emergeRadius;
      const curDist = Math.hypot(player.view.x - enemy.view.x, player.view.y - enemy.view.y);
      enemy.aim.x = curDist > 0 ? (player.view.x - enemy.view.x) / curDist : 1;
      enemy.aim.y = curDist > 0 ? (player.view.y - enemy.view.y) / curDist : 0;
      this.effects.attack(enemy.view.x, enemy.view.y, enemy.aim, 'burrower', enemy.variant);
      if (curDist <= rad + PLAYER.radius) player.hurt(spec.damage, enemy.view.x, enemy.view.y);
      if (enemy.variant === 'spine' && !player.health.dead) {
        const baseAngle = Math.atan2(enemy.aim.y, enemy.aim.x) + Math.PI / 4;
        const shotDmg = Math.max(4, Math.round(spec.damage * 0.75));
        for (let i = 0; i < BURROWER.spineShotCount; i++) {
          const a = baseAngle + (i * Math.PI * 2) / BURROWER.spineShotCount;
          this.shots.fire(enemy.view.x, enemy.view.y, { x: Math.cos(a), y: Math.sin(a) }, shotDmg, 0x6df5d4);
        }
      }
    }
    return true;
  }

  private split(enemy: Enemy, x: number, y: number): void {
    // Spawn a complete pair or skip at capacity; never exceed the arena cap.
    if (enemy.variant !== 'splitter' || this.enemies.length + 2 > this.capacity) return;
    const spec = fragmentSpec(enemy.spec), margin = ARENA.inset + spec.radius;
    for (const side of [-1, 1]) {
      this.createEnemy(Phaser.Math.Clamp(x + side * (spec.radius + 6), margin, ARENA.width - margin),
        Phaser.Math.Clamp(y, margin, ARENA.height - margin), enemy.wave, spec, 'normal', VARIANTS.fragmentWarning);
    }
    this.waves.add(enemy.wave, 2);
  }

  reset(player?: Player): void {
    this.lastPlayer = player ?? null;
    this.special.reset();
    this.elites.reset();
    this.lastEliteAffix = null;
    this.trialRoute = undefined;
    for (const enemy of this.enemies) enemy.view.destroy();
    this.enemies.length = 0;
    this.enemyById.clear();
    this.burning.length = 0;
    this.burnBuffer.length = 0;
    this.shots.reset();
    this.hooks.reset();
    this.fireFields.reset();
    this.iceShards.reset();
    this.bosses.reset(); this.areaAttacks.reset(); this.bossWaves.clear();
    this.bossBag = createBossDrawBag();
    this.defeats.reset();
    this.effects.reset();
    this.kills = this.spawnIndex = this.nextId = 0;
    this.pendingSpawns = null;
    this.clearedDuringUpdate = false;
    this.entranceTriggered = false;
    this.waveClock.reset();
    this.waves.reset();
    if (player) this.spawnWave(player);
  }

  poseBossEntrance(id: number, progress: number, waiting: boolean): void {
    const enemy = this.find(id);
    if (!enemy || !isBoss(enemy.spec.kind)) return;
    const pending = waiting || progress < 0;
    enemy.view.setAlpha(1);
    enemy.bar.setVisible(!pending);
    enemy.barBg.setVisible(!pending);
    enemy.bossMark?.setVisible(!pending);
    if (pending) {
      const pulse = waiting ? 0.3 : 0.4 + 0.45 * Math.max(0, 1 + progress);
      enemy.warning
        .setTexture('enemy-range-boss')
        .setDisplaySize(enemy.spec.radius * 2.4, enemy.spec.radius * 2.4)
        .setAlpha(pulse)
        .setVisible(true);
    } else {
      enemy.warning.setVisible(false);
    }
    this.bosses.poseEntrance(enemy, progress);
  }

  finishBossEntrance(id: number): void {
    const enemy = this.find(id);
    if (!enemy || !isBoss(enemy.spec.kind)) return;
    enemy.spawning = 0;
    enemy.view.setAlpha(1);
    enemy.body.setVisible(true).setAlpha(1);
    enemy.warning.setVisible(false);
    enemy.bar.setVisible(true);
    enemy.barBg.setVisible(true);
    enemy.bossMark?.setVisible(true);
    this.bosses.pose(enemy);
  }

  private spawnWave(player: Player, wave = this.waveClock.wave): void {
    const kinds = bossKinds(bossDrawWave(this.mode, wave), this.random, this.bossBag);
    const spawnedBosses: Enemy[] = [];
    for (const kind of kinds) {
      const boss = this.spawn(player, wave, kind);
      if (boss) spawnedBosses.push(boss);
    }
    if (spawnedBosses.length > 0) this.bossWaves.add(wave);
    const { count, elites: eliteTotal } = trialEncounter(pathAt(this.trialRoute, wave),
      waveDifficulty(wave, this.mode).count, eliteCountForWave(wave, this.mode));
    // Register the whole wave before replenishing; its final reserved spawn must also die.
    this.waves.register(wave, count + eliteTotal + spawnedBosses.length);
    this.pendingSpawns = { wave, index: 0, remaining: count, eliteIndex: 0, eliteRemaining: eliteTotal, eliteMapOnly: spawnedBosses.length > 0 };
    this.replenish(player);
    if (spawnedBosses.length > 0) {
      if (this.onBossSpawn) {
        if (this.onBossSpawn(spawnedBosses)) this.entranceTriggered = true;
      } else {
        audioFor(this.scene)?.play('boss_arrival',{priority:3,volume:0.6});
      }
    }
  }

  private replenish(player: Player): void {
    const pending=this.pendingSpawns;
    if(!pending) return;
    const reserve = Math.max(1, bossSlots(bossDrawWave(this.mode, this.waveClock.wave + 1)));
    const eliteCap = maxActiveElites(this.mode);
    let budget = 8;
    while (pending.eliteRemaining > 0 && this.elites.activeCount < eliteCap && this.enemies.length < this.capacity - reserve && budget-- > 0) {
      const affix = rollEliteAffix(this.mapId, this.random, this.lastEliteAffix, pending.eliteMapOnly);
      const kind = eliteBaseKind(pending.wave, pending.eliteIndex + pending.wave);
      if (!this.spawn(player, pending.wave, kind, affix)) break;
      this.lastEliteAffix = affix;
      pending.eliteIndex++;
      pending.eliteRemaining--;
    }
    while(pending.remaining > 0 && this.enemies.length < this.capacity - reserve && budget-- > 0) {
      const override = trialEnemy(pathAt(this.trialRoute, pending.wave), pending.index);
      if(!this.spawn(player,pending.wave,override ?? enemyKind(pending.wave,pending.index))) break;
      pending.index++; pending.remaining--;
    }
    if(pending.remaining===0 && pending.eliteRemaining===0) this.pendingSpawns=null;
  }

  update(delta: number, player: Player): void {
    this.lastPlayer = player;
    this.effects.update(delta);
    this.defeats.update(delta);
    this.iceShards.update(delta);
    this.clearedDuringUpdate=false;
    this.entranceTriggered=false;
    if(this.fireFields.update(delta,this))return;
    this.updateBurns(delta);
    if(this.clearedDuringUpdate) return;
    this.special.update(delta, player, this);
    if (this.clearedDuringUpdate || player.health.dead) return;
    this.elites.update(delta, player, this);
    if (this.clearedDuringUpdate || player.health.dead) return;
    this.replenish(player);
    const nextReserve = Math.max(1, bossSlots(bossDrawWave(this.mode, this.waveClock.wave + 1)));
    const canAdvance = !this.pendingSpawns && this.enemies.length <= enemyCapacity(this.waveClock.wave+1) - nextReserve && this.waveClock.wave < waveLimit(this.mode)
      && (this.mode !== 'trial' || this.waves.cleared === this.waveClock.wave);
    // One advance per update prevents a large delta from replacing a pending batch.
    const waves = this.waveClock.update(delta, canAdvance);
    for (let i = 0; i < waves; i++) this.spawnWave(player, this.waveClock.wave - waves + i + 1);
    if (this.entranceTriggered) return;
    this.areaAttacks.update(delta, player);
    if (player.health.dead) return;
    const knockbackDecay = Math.exp(-delta / 100);
    const camView = this.scene.cameras?.main?.worldView;
    const cullAnim = !!camView && camView.width > 0 && camView.height > 0;
    const visMinX = cullAnim ? camView.x - 160 : -Infinity;
    const visMaxX = cullAnim ? camView.right + 160 : Infinity;
    const visMinY = cullAnim ? camView.y - 160 : -Infinity;
    const visMaxY = cullAnim ? camView.bottom + 160 : Infinity;
    for (let index = this.enemies.length - 1; index >= 0; index--) {
      const enemy = this.enemies[index];
      const spec = enemy.spec;
      if (enemy.health.dead) continue;
      if (enemy.spawning > 0) {
        enemy.spawning = Math.max(0, enemy.spawning - delta);
        enemy.view.setAlpha(enemy.spawning > 0 ? 0.45 : 1);
        if (enemy.spawning === 0) enemy.warning.setVisible(false);
        continue;
      }
      let actionDelta = delta;
      enemy.slow.update(delta);
      enemy.frostProtection=Math.max(0,enemy.frostProtection-delta);
      enemy.frostRemaining=Math.max(0,enemy.frostRemaining-delta);
      if(!enemy.frostRemaining)enemy.frostStacks=0;
      if(enemy.iceShard){enemy.iceShard.remaining-=delta;if(enemy.iceShard.remaining<=0)enemy.iceShard=null;}
      if (enemy.frozen > 0) {
        actionDelta = Math.max(0, delta - enemy.frozen);
        enemy.frozen = Math.max(0, enemy.frozen - delta);
        if (enemy.frozen === 0) { enemy.frozenExecution=false; enemy.icePrison?.destroy(); enemy.icePrison = null; }
        if (enemy.frozen > 0) { enemy.icePrison?.setAlpha(Math.min(1,enemy.frozen/250)); enemy.knockback.x = enemy.knockback.y = 0; enemy.body.setTint(0x80dfff); enemy.motion.syncTint(enemy.body); this.bosses.syncTint(enemy); continue; }
      }
      enemy.flash = Math.max(0, enemy.flash - delta);
      if (enemy.flash === 0) {
        if (enemy.slow.strength > 0) {
          if (!enemy.body.isTinted || enemy.body.tintFill || enemy.body.tintTopLeft !== 0x91dafa) enemy.body.setTint(0x91dafa);
        } else if (enemy.body.isTinted || enemy.body.tintFill) {
          enemy.body.clearTint();
        }
      }
      if (!isBoss(spec.kind)) enemy.cooldown = Math.max(0, enemy.cooldown - delta);
      enemy.blockCooldown = Math.max(0, enemy.blockCooldown - delta);
      enemy.attackTime = Math.max(0, enemy.attackTime - delta);
      enemy.burrowEmergeTime = Math.max(0, enemy.burrowEmergeTime - delta);
      const dx = player.view.x - enemy.view.x;
      const dy = player.view.y - enemy.view.y;
      const distance = Math.hypot(dx, dy);
      const oldX = enemy.view.x, oldY = enemy.view.y, dashing = enemy.dashTime > 0;
      if (isBoss(spec.kind)) {
        this.bosses.update(enemy, actionDelta, player);
        const margin = ARENA.inset + spec.radius;
        enemy.view.x = Phaser.Math.Clamp(enemy.view.x, margin, ARENA.width - margin);
        enemy.view.y = Phaser.Math.Clamp(enemy.view.y, margin, ARENA.height - margin);
        this.animate(enemy);
        if (player.health.dead) break;
        continue;
      }
      if (this.special.updateEnemy(enemy, actionDelta, player, this)) {
        if (this.clearedDuringUpdate || player.health.dead) return;
        // Self-detonation removes the actor; reverse traversal retains the next enemy.
        if (enemy.health.dead) continue;
      } else if (this.updateBurrower(enemy, actionDelta, player, dx, dy, distance)) {
        if (player.health.dead) { this.animate(enemy); break; }
      } else if (enemy.dashTime > 0) {
        const step = VARIANTS.dashSpeed * (1 - enemy.slow.strength) * Math.min(delta, enemy.dashTime) / 1000;
        const margin = ARENA.inset + spec.radius, x = enemy.view.x, y = enemy.view.y;
        const nx = Phaser.Math.Clamp(x + enemy.aim.x * step, margin, ARENA.width - margin);
        const ny = Phaser.Math.Clamp(y + enemy.aim.y * step, margin, ARENA.height - margin);
        if (!enemy.dashHit && segmentCircleHit(x, y, nx, ny, player.view.x, player.view.y, spec.radius + PLAYER.radius) !== null) {
          enemy.dashHit = true;
          player.hurt(spec.damage, x, y);
        }
        enemy.view.setPosition(nx, ny);
        enemy.dashTime = Math.max(0, enemy.dashTime - delta);
        if (player.health.dead) { this.animate(enemy); break; }
      } else if (enemy.spinTime > 0) {
        const spinRadius = this.whirlwindRadius(enemy);
        const speedScale = enemy.variant === 'gale' ? WHIRLWIND.galeSpeedScale : WHIRLWIND.spinSpeedScale;
        const spinRate = enemy.variant === 'gale' ? 0.028 : 0.022;
        enemy.spinTime = Math.max(0, enemy.spinTime - delta);
        enemy.spinPhase = (enemy.spinPhase + delta * spinRate * (1 - enemy.slow.strength)) % (Math.PI * 200);
        if (distance > spec.radius * 0.6) {
          const step = spec.speed * speedScale * this.elites.allySpeedMultiplier(enemy) * (1 - enemy.slow.strength) * delta / 1000;
          enemy.view.x += dx / distance * step;
          enemy.view.y += dy / distance * step;
        }
        enemy.spinVortex?.setVisible(true).setRotation(enemy.spinPhase).setAlpha(0.75 + 0.2 * Math.min(1, enemy.spinTime / 200));
        enemy.spinTick -= delta;
        while (enemy.spinTick <= 0 && !player.health.dead) {
          enemy.spinTick += WHIRLWIND.tickInterval;
          this.effects.attack(enemy.view.x, enemy.view.y, { x: Math.cos(enemy.spinPhase), y: Math.sin(enemy.spinPhase) }, 'whirlwind', enemy.variant);
          const curDist = Math.hypot(player.view.x - enemy.view.x, player.view.y - enemy.view.y);
          if (curDist <= spinRadius + PLAYER.radius) player.hurt(spec.damage, enemy.view.x, enemy.view.y);
        }
        if (enemy.spinTime === 0) {
          enemy.spinVortex?.setVisible(false);
          enemy.attackTime = 160;
        }
        if (player.health.dead) { this.animate(enemy); break; }
      } else if (enemy.burstRemaining > 0) {
        enemy.burstWait = Math.max(0, enemy.burstWait - delta);
        if (enemy.burstWait === 0) {
          this.shots.fire(enemy.view.x, enemy.view.y, enemy.aim, spec.damage, 0xff9ad8);
          this.effects.attack(enemy.view.x, enemy.view.y, enemy.aim, spec.kind, enemy.variant);
          enemy.burstRemaining--; enemy.burstWait = VARIANTS.volleyInterval; enemy.attackTime = 230;
          if (enemy.burstRemaining === 0) enemy.aimLine.setVisible(false);
        }
      } else if (enemy.windup > 0) {
        enemy.windup = Math.max(0, enemy.windup - delta);
        enemy.warning.setAlpha(0.55 + 0.45 * (1 - enemy.windup / this.attackWindup(enemy)));
        if (enemy.windup === 0) {
          enemy.warning.setVisible(false);
          const cdMult = this.elites.allyCooldownMultiplier(enemy);
          enemy.cooldown = Math.round((enemy.variant === 'dasher' ? VARIANTS.dashCooldown : spec.cooldown) * cdMult);
          enemy.attackTime = spec.kind === 'whirlwind' ? 0 : 230;
          enemy.aimLine.setVisible(false);
          this.effects.attack(enemy.view.x, enemy.view.y, enemy.aim, spec.kind, enemy.variant);
          if (spec.kind === 'artillery') {
            // Its locked ground zone resolves in AreaAttacks, never fire a projectile.
          } else if (spec.kind === 'hook') {
            this.hooks.launch(enemy, enemy.aim, spec.damage);
          } else if (spec.kind === 'ranged') {
            this.shots.fire(enemy.view.x, enemy.view.y, enemy.aim, spec.damage, enemy.variant === 'volley' ? 0xff9ad8 : undefined);
            if (enemy.variant === 'volley') {
              enemy.burstRemaining = VARIANTS.volleyCount - 1; enemy.burstWait = VARIANTS.volleyInterval;
              enemy.aimLine.setAlpha(0.45).setVisible(true);
              enemy.cooldown += enemy.burstRemaining * VARIANTS.volleyInterval;
            }
          } else if (spec.kind === 'whirlwind') {
            const spinDuration = this.whirlwindDuration(enemy);
            const spinRadius = this.whirlwindRadius(enemy);
            enemy.spinTime = spinDuration;
            enemy.spinTick = WHIRLWIND.tickInterval;
            enemy.spinPhase = Math.atan2(enemy.aim.y, enemy.aim.x);
            enemy.cooldown += spinDuration;
            enemy.spinVortex?.setVisible(true).setRotation(enemy.spinPhase).setAlpha(0.95);
            if (distance <= spinRadius + PLAYER.radius && player.hurt(spec.damage, enemy.view.x, enemy.view.y)) {
              if (player.health.dead) { this.animate(enemy); break; }
            }
          } else if (enemy.variant === 'dasher') {
            enemy.dashTime = VARIANTS.dashDuration; enemy.dashHit = false;
          } else if (distance <= spec.range && player.hurt(spec.damage, enemy.view.x, enemy.view.y)) {
            if (player.health.dead) { this.animate(enemy); break; }
          }
        }
      } else if (spec.kind === 'hook' && this.hooks.hasActive(enemy.id)) {
        // Hold ground while chain hook or tripwire tether is deployed.
      } else if (enemy.burrowEmergeTime > 0) {
        // Complete head-first emergence arc out of burrow hole before crawling.
      } else if (distance <= this.attackRange(enemy) && enemy.cooldown === 0) {
        if (spec.kind === 'burrower') {
          enemy.burrowState = 'diving';
          enemy.burrowTime = BURROWER.diveDuration;
          enemy.burrowTrailWait = 40;
          enemy.aim.x = distance > 0 ? dx / distance : 1;
          enemy.aim.y = distance > 0 ? dy / distance : 0;
        } else if (spec.kind === 'hook' && (this.hooks.count >= HOOK.maximumHooks || this.hooks.hasActive(enemy.id))) {
          continue;
        } else if (spec.kind === 'artillery' && !this.areaAttacks.begin(enemy.id, player.view.x, player.view.y, spec.damage, spec.windup, enemy.variant==='triple')) {
          continue;
        } else {
          enemy.windup = this.attackWindup(enemy);
          const ranged = spec.kind === 'ranged' || spec.kind === 'artillery' || spec.kind === 'hook';
          enemy.aim.x = distance > 0 ? dx / distance : 1;
          enemy.aim.y = distance > 0 ? dy / distance : 0;
          const warningRadius = ranged ? spec.radius + 10 : spec.kind === 'whirlwind' ? this.whirlwindRadius(enemy) : spec.range;
          enemy.warning.setTexture(ranged ? 'enemy-range-ranged' : 'enemy-range-melee').setDisplaySize(warningRadius * 2, warningRadius * 2).setRotation((enemy.id * 2.39996 + enemy.view.x * 0.03) % (Math.PI * 2)).setAlpha(0.55).setVisible(true);
          if (spec.kind === 'ranged' || spec.kind === 'hook' || enemy.variant === 'dasher') enemy.aimLine.setDisplaySize(this.attackRange(enemy), enemy.variant === 'dasher' ? 24 : spec.kind === 'hook' ? 16 : 12)
            .setTint(enemy.variant === 'dasher' ? 0xffad75 : enemy.variant === 'volley' ? 0xff94d5 : enemy.variant === 'tether' ? 0x72ebff : spec.kind === 'hook' ? 0xffc67d : 0xd9a8ff)
            .setRotation(Math.atan2(dy,dx)).setAlpha(1).setVisible(true);
        }
      } else if (distance > 0) {
        const movement = spec.kind === 'ranged' || spec.kind === 'artillery' || spec.kind === 'hook' ? (distance < 180 ? -1 : distance > 320 ? 1 : 0) : Number(distance > spec.radius + 18);
        const step = spec.speed * this.elites.allySpeedMultiplier(enemy) * (1 - enemy.slow.strength) * delta / 1000 * movement;
        enemy.view.x += dx / distance * step;
        enemy.view.y += dy / distance * step;
      }
      const margin = ARENA.inset + spec.radius;
      if(this.mapId==='temple' && this.interactables && !dashing && !enemy.burrowed){
        this.flowDir.x = enemy.view.x - oldX;
        this.flowDir.y = enemy.view.y - oldY;
        const flow=this.interactables.flowAt(enemy.view, this.flowDir);
        enemy.view.x=oldX+(enemy.view.x-oldX)*flow;
        enemy.view.y=oldY+(enemy.view.y-oldY)*flow;
      }
      // Actual voluntary travel drives the feet; wall clamping and knockback never do.
      const travelX = Phaser.Math.Clamp(enemy.view.x, margin, ARENA.width - margin) - oldX;
      const travelY = Phaser.Math.Clamp(enemy.view.y, margin, ARENA.height - margin) - oldY;
      const walking = !dashing && enemy.dashTime === 0 && enemy.spinTime === 0 && enemy.burrowState === 'surface' && enemy.burrowEmergeTime === 0 && enemy.windup === 0 && enemy.attackTime === 0;
      enemy.motion.advance(actionDelta, walking ? travelX : 0, walking ? travelY : 0);
      enemy.view.x = Phaser.Math.Clamp(enemy.view.x + enemy.knockback.x * delta / 1000, margin, ARENA.width - margin);
      enemy.view.y = Phaser.Math.Clamp(enemy.view.y + enemy.knockback.y * delta / 1000, margin, ARENA.height - margin);
      enemy.knockback.x *= knockbackDecay;
      enemy.knockback.y *= knockbackDecay;
      if (!cullAnim || (enemy.view.x >= visMinX && enemy.view.x <= visMaxX && enemy.view.y >= visMinY && enemy.view.y <= visMaxY)) {
        this.animate(enemy);
      }
    }
    this.special.flushFriendly(this);
    if (!player.health.dead && !this.clearedDuringUpdate) {
      this.shots.update(delta, player);
      this.hooks.update(delta, player);
    }
  }

  /** Pose only moves the sprite inside its container; collision and warning stay fixed. */
  private animate(enemy: Enemy): void {
    const { spec, body, aim } = enemy;
    if (isBoss(spec.kind)) { this.bosses.pose(enemy); return; }
    if (enemy.motion.isWorm) {
      let burrowPhase: WormBurrowPhase = enemy.burrowState;
      let phaseProgress = 0;
      if (enemy.burrowState === 'diving') {
        phaseProgress = 1 - enemy.burrowTime / BURROWER.diveDuration;
      } else if (enemy.burrowState === 'emerging') {
        phaseProgress = 1 - enemy.windup / BURROWER.emergeWindup;
      } else if (enemy.burrowEmergeTime > 0) {
        burrowPhase = 'emerge';
        phaseProgress = 1 - enemy.burrowEmergeTime / BURROWER.emergeDuration;
      }
      const wi = this.wormIn;
      wi.facing = enemy.motion.facing;
      wi.aimX = aim.x;
      wi.idlePhase = enemy.motion.idlePhase;
      wi.walkPhase = enemy.motion.phase;
      wi.walkAmount = enemy.motion.amount;
      wi.burrowPhase = burrowPhase;
      wi.phaseProgress = phaseProgress;
      wi.flash = enemy.flash > 0 ? Math.min(1, enemy.flash / 110) : 0;
      wi.sizeScale = spec.radius / 19;
      enemy.motion.applyWormPose(body, computeWormSegments(wi, this.wormOut));
      return;
    }
    const base = enemyArtScale(spec.kind, spec.radius);
    const charge = enemy.windup > 0 ? 1 - enemy.windup / this.attackWindup(enemy) : 0;
    const strike = enemy.attackTime > 0 ? Math.sin((1 - enemy.attackTime / 230) * Math.PI) : 0;
    const pi = this.poseIn;
    pi.kind = spec.kind;
    pi.variant = enemy.variant;
    pi.baseScale = base;
    pi.facing = enemy.motion.facing;
    pi.aimX = aim.x;
    pi.aimY = aim.y;
    pi.idlePhase = enemy.motion.idlePhase;
    pi.walkPhase = enemy.motion.phase;
    pi.walkAmount = enemy.motion.amount;
    pi.moveDx = enemy.motion.moveDx;
    pi.moveDy = enemy.motion.moveDy;
    pi.charge = charge;
    pi.strike = strike;
    pi.dashing = enemy.dashTime > 0;
    pi.spinning = enemy.spinTime > 0;
    pi.spinPhase = enemy.spinPhase;
    pi.burrowPhase = enemy.burrowState;
    pi.burrowProgress = enemy.burrowState === 'diving' ? 1 - enemy.burrowTime / BURROWER.diveDuration : 0;
    pi.flash = enemy.flash > 0 ? Math.min(1, enemy.flash / 110) : 0;
    pi.windupMs = enemy.windup;
    enemy.motion.applyPose(body, computeEnemyPose(pi, this.poseOut));
  }

  freeze(enemy: Enemy, duration: number, execution=true): void {
    if (enemy.spawning > 0 || enemy.burrowed || enemy.health.dead || !this.has(enemy)) return;
    this.bosses.cancel(enemy.id, true); this.areaAttacks.cancel(enemy.id); this.hooks.cancel(enemy.id);
    enemy.frozenExecution ||= execution;
    enemy.frozen = Math.max(enemy.frozen, Math.min(6000, duration));
    if(!enemy.icePrison){
      enemy.icePrison=this.scene.add.image(0,-4,'ice-prison-detail').setDisplaySize(enemy.spec.radius*2.8,enemy.spec.radius*3.2);
      enemy.view.add(enemy.icePrison);enemy.view.bringToTop(enemy.bar);
    }
    enemy.icePrison?.setTint(enemy.frozenExecution?0xffffff:0xa8efff);
    this.special.frozen(enemy);
    this.elites.onFrozen(enemy);
    if (enemy.spec.kind !== 'bomber') enemy.windup = 0;
    enemy.attackTime = enemy.dashTime = enemy.spinTime = enemy.spinTick = enemy.burstRemaining = enemy.burstWait = enemy.burrowTime = enemy.burrowEmergeTime = 0;
    if (enemy.burrowState !== 'surface') { enemy.burrowState = 'surface'; this.setBurrowHidden(enemy, false); }
    enemy.knockback.x = enemy.knockback.y = 0;
    enemy.warning.setVisible(false); enemy.aimLine.setVisible(false); enemy.spinVortex?.setVisible(false);
    this.animate(enemy); enemy.body.setTint(0x80dfff); enemy.motion.syncTint(enemy.body); this.bosses.syncTint(enemy);
  }

  private applyIce(enemy:Enemy, effects:IceEffectsSpec):void {
    if(effects.shards)enemy.iceShard={spec:effects.shards,remaining:effects.shards.duration};
    const frost=effects.frost;
    if(frost)this.accumulateFrost(enemy,frost.gain,frost.duration);
  }

  accumulateFrost(enemy:Enemy,gain:number,freeze:number):void {
    if(enemy.health.dead||enemy.spawning>0||enemy.burrowed||!this.has(enemy)||enemy.frozen>0||enemy.frostProtection>0)return;
    enemy.frostStacks+=gain;enemy.frostRemaining=4000;
    if(enemy.frostStacks>=3){
      enemy.frostStacks=0;enemy.frostRemaining=0;
      const duration=freeze*(isBoss(enemy.spec.kind)?0.35:enemy.elite?ELITE_CONFIG.freezeMult:1);
      enemy.frostProtection=duration+2500;
      this.freeze(enemy,duration,false);
    }
  }

  burstIceOnHit(x:number,y:number,spec:IceShardSpec,excludeId:number):void {
    this.iceShards.burst(x,y,spec,this,excludeId);
  }

  slow(enemy: Enemy, strength:number, duration:number): void {
    if(enemy.spawning===0&&!enemy.burrowed&&!enemy.health.dead&&this.has(enemy)) enemy.slow.apply(strength,duration);
  }

  private ignite(enemy: Enemy, spec: BurnSpec, spread: boolean): void {
    if(enemy.spawning>0 || enemy.burrowed || enemy.health.dead) return;
    prepareFireTextures(this.scene);
    if(enemy.burn) {
      if(spec.damage > enemy.burn.spec.damage) enemy.burn.spec=spec;
      enemy.burn.remaining=Math.max(enemy.burn.remaining,spec.duration);
      enemy.burn.spread ||= spread;
      return;
    }
    const view=this.scene.add.image(0,-5,'fireball-detail').setRotation(-Math.PI/2)
      .setDisplaySize(enemy.spec.radius*2.2,enemy.spec.radius*1.25).setAlpha(0.65);
    enemy.view.add(view);
    enemy.burn={spec,remaining:spec.duration,wait:500,spread,view};
    this.burning.push(enemy);
  }

  private spreadBurn(enemy: Enemy): void {
    const burn=enemy.burn;
    if(!burn?.spread) return;
    const targets=this.enemies.filter(other=>other!==enemy && other.spawning===0 && !other.health.dead &&
      (other.view.x-enemy.view.x)**2+(other.view.y-enemy.view.y)**2<=burn.spec.radius**2)
      .sort((a,b)=>(a.view.x-enemy.view.x)**2+(a.view.y-enemy.view.y)**2-((b.view.x-enemy.view.x)**2+(b.view.y-enemy.view.y)**2))
      .slice(0,burn.spec.targets);
    const spec=Object.freeze({...burn.spec,damage:burn.spec.damage*0.6,field:burn.spec.field?Object.freeze({...burn.spec.field,damage:burn.spec.field.damage*0.6}):null});
    for(const other of targets) this.ignite(other,spec,false);
  }

  private removeBurning(enemy: Enemy): void {
    const idx = this.burning.indexOf(enemy);
    if (idx < 0) return;
    const last = this.burning.pop()!;
    if (idx < this.burning.length) this.burning[idx] = last;
  }

  private updateBurns(delta: number): void {
    const count = this.burning.length;
    if (count === 0) return;
    const active = this.burnBuffer;
    active.length = count;
    for (let i = 0; i < count; i++) active[i] = this.burning[i];
    for (let i = 0; i < count; i++) {
      const enemy = active[i];
      const burn = enemy.burn;
      if (!burn || enemy.health.dead) continue;
      burn.remaining -= delta; burn.wait -= delta;
      burn.view.setAlpha(0.45 + 0.2 * Math.sin(burn.remaining / 110));
      if (burn.wait <= 0) {
        burn.wait += 500;
        this.hit(enemy, burn.spec.damage, ZERO_DIR, 'spell', null, true, null, false, true, 'derived');
        if (this.clearedDuringUpdate) { active.length = 0; return; }
      }
      if (!enemy.health.dead && burn.remaining <= 0) {
        burn.view.destroy();
        enemy.burn = null;
        this.removeBurning(enemy);
      }
    }
    active.length = 0;
  }

  /** True means contact settled, including a block. Disable deriveEffects for plain return hits. */
  hit(enemy: Enemy, damage: number, direction: Direction, source: DamageSource = 'spell', burn?: BurnSpec | null, periodic = false, ice?:IceEffectsSpec|null, shard=false, deriveEffects=true, channel?: DamageChannel, environmental=false): boolean {
    if (enemy.spawning > 0 || (!periodic && enemy.burrowed) || enemy.health.dead || !this.has(enemy) || damage <= 0) return false;
    if (!periodic && enemy.variant === 'guardian' && enemy.frozen === 0 && enemy.blockCooldown === 0 && this.random() < VARIANTS.blockChance) {
      enemy.blockCooldown = VARIANTS.blockCooldown;
      enemy.body.setTintFill(0xbcecff); enemy.motion.syncTint(enemy.body); enemy.flash = 180;
      this.effects.block(enemy.view.x, enemy.view.y, enemy.spec.radius);
      // Contact is settled even without damage: consume pierce/splash once, allow ice control.
      return true;
    }
    if (!environmental && this.playerDamageScale !== 1) damage *= this.playerDamageScale;
    if (isBoss(enemy.spec.kind)) damage *= this.bosses.damageMultiplier(enemy.id);
    else if (enemy.elite) damage *= this.elites.damageTakenMultiplier(enemy, environmental ? null : this.lastPlayer);
    if(deriveEffects && ice)this.applyIce(enemy,ice);
    if(deriveEffects && burn) this.ignite(enemy,burn,true);
    const shatter=deriveEffects && enemy.frozen>0 && enemy.frozenExecution;
    if(shatter)this.effects.shatter(enemy.view.x,enemy.view.y,enemy.spec.radius);
    const beforeHealth = enemy.health.current + enemy.health.shield;
    const protectedDamage = shatter ? enemy.health.current + enemy.health.shield : this.special.protect(enemy, damage);
    if (protectedDamage > 0 && !enemy.health.hurt(protectedDamage)) return false;
    const dealt = Math.max(0, beforeHealth - (enemy.health.current + enemy.health.shield));
    if (dealt > 0) this.onDamage(dealt, channel ?? (source !== 'spell' ? 'ultimate' : periodic || shard ? 'derived' : 'basic'));
    if (protectedDamage === 0) this.effects.block(enemy.view.x, enemy.view.y, enemy.spec.radius);
    if(!periodic) this.effects.hit(enemy.view.x, enemy.view.y, direction);
    syncEnemyHealthBar(enemy);
    if(!periodic) {
    enemy.body.setTintFill(0xfff1d6);
    enemy.flash = 95;
    const kbScale = enemy.spinTime > 0 ? WHIRLWIND.spinKnockbackScale : 1;
    enemy.knockback.x = direction.x * enemy.spec.knockback * kbScale;
    enemy.knockback.y = direction.y * enemy.spec.knockback * kbScale;
    this.areaAttacks.cancel(enemy.id);
    // A hit interrupts a pending contact attack, allowing a close-range escape (an active whirlwind spin keeps momentum).
    if (!isBoss(enemy.spec.kind) && enemy.spec.kind !== 'bomber') enemy.windup = enemy.attackTime = enemy.dashTime = enemy.burstRemaining = enemy.burstWait = enemy.burrowTime = 0;
    if (enemy.burrowState === 'diving') enemy.burrowState = 'surface';
    enemy.motion.stop();
    this.animate(enemy);
    if (!isBoss(enemy.spec.kind)) enemy.cooldown = Math.max(enemy.cooldown, 250);
    if (enemy.spec.kind !== 'bomber') enemy.warning.setVisible(false);
    enemy.aimLine.setVisible(false);
    }
    if (enemy.health.dead) this.defeat(enemy, source, ice, shard, deriveEffects);
    else {
      if (enemy.elite && this.lastPlayer) this.elites.onHit(enemy, this.lastPlayer);
      if (isBoss(enemy.spec.kind) && !enemy.enragedBurst && enemy.health.current <= enemy.health.maximum / 2) {
        enemy.enragedBurst = true;
        enemy.cooldown = Math.min(enemy.cooldown, BOSS_ENRAGE_COUNTER_COOLDOWN_MS);
        const burstColor = enemy.spec.kind === 'weaver' ? 0xeb7aff : enemy.spec.kind === 'astrolabe' ? 0xff7c57 : 0xff6b45;
        this.effects.bossEnrage(enemy.view.x, enemy.view.y, burstColor, enemy.spec.radius);
        this.effects.shake(140, 0.0038);
        audioFor(this.scene)?.play('boss_arrival', { priority: 2, volume: 0.35, gap: 0.5 });
      }
    }
    return true;
  }

  /** Self-detonation settles its wave exactly once without granting spell kill energy. */
  selfDestruct(enemy: Enemy): void {
    if (enemy.spec.kind !== 'bomber' || enemy.health.dead || !this.has(enemy)) return;
    enemy.health.hurt(enemy.health.current + enemy.health.shield);
    this.defeat(enemy, null);
  }

  private defeat(enemy: Enemy, source: DamageSource | null, ice?: IceEffectsSpec | null, shard=false, deriveEffects=true): void {
    if(deriveEffects && source && enemy.burn?.spec.field) this.fireFields.add(enemy.view.x,enemy.view.y,enemy.burn.spec.field);
    if (deriveEffects && source) this.spreadBurn(enemy);
    if (source) { this.kills++; this.onKill(source, isBoss(enemy.spec.kind), !!enemy.elite); }
    this.special.onDeath(enemy, source);
    this.bosses.remove(enemy.id); this.areaAttacks.cancel(enemy.id); this.hooks.cancel(enemy.id);
    const x = enemy.view.x, y = enemy.view.y;
    if (isBoss(enemy.spec.kind)) {
      this.defeats.spawn(enemy.spec.kind as BossKind, x, y, enemy.spec.radius);
    } else {
      const color = enemy.elite ? ELITE_AFFIX_SPECS[enemy.elite].color : enemy.variant === 'splitter' ? 0x76dac6 : enemy.variant === 'gale' ? 0x76e8ff : enemy.variant === 'spine' ? 0x68f5d4 : enemy.variant === 'tether' ? 0x6cecff : { bomber:0xffa56a, priest:0x87e4c5, artillery:0xac91de, chaser:0xd39b96, ranged:0xc4a0ec, brute:0xe6ba78, swift:0xc6dc79, whirlwind:0x9aa8bf, burrower:0xd99b57, hook:0x8d97b0 }[enemy.spec.kind];
      this.effects.death(x, y, color, enemy.spec.radius);
    }
    this.enemyById.delete(enemy.id);
    if (enemy.burn) this.removeBurning(enemy);
    const index = this.enemies.indexOf(enemy);
    if (index >= 0) this.enemies.splice(index, 1);
    if (enemy.elite) this.elites.onDeath(enemy, this);
    enemy.view.destroy();
    this.split(enemy, x, y);
    this.onDefeat(enemy.id,x,y,source);
    if(deriveEffects && source && !shard && enemy.iceShard && (enemy.slow.strength>0 || enemy.frozen>0 || !!ice?.shards))
      this.iceShards.burst(x,y,enemy.iceShard.spec,this);
    // Clearing the arena schedules the next wave even when upgrades are exhausted.
    if (this.enemies.length === 0) { this.waveClock.scheduleNext(ENEMY.clearDelay); this.shots.reset(); this.hooks.reset(); this.areaAttacks.reset(); this.special.reset(); this.elites.reset(); this.effects.clear(x, y); }
    if (this.waves.defeat(enemy.wave)) {
      const bossDefeated = this.bossWaves.delete(enemy.wave);
      this.clearedDuringUpdate=true;
      this.interactables?.events.finish(enemy.wave);
      this.onWaveClear(enemy.wave, bossDefeated);
    }
  }
}
