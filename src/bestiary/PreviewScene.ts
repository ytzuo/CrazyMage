import { preloadInkbook, installInkbook, ensureInkbookArt } from '../../assets/inkbook/install';
import Phaser from 'phaser';
import { Player } from '../game/entities/Player';
import { EnemySystem, syncEnemyHealthBar, type Enemy } from '../game/enemies/EnemySystem';
import { enemySpec, isBoss } from '../game/enemies/roster';
import type { EnemySpec } from '../game/enemies/roster';
import type { EnemyVariant } from '../game/enemies/variants';
import { ELITE_AFFIX_SPECS, ELITE_CONFIG, eliteSpec, type EliteAffix } from '../game/enemies/eliteRules';
import { prepareFoundryAttackTextures } from '../game/art/FoundryAttackTextures';
import type { FoundryMove } from '../game/enemies/FoundryRules';
import { BOSS_PORTRAIT_KEYS } from '../game/enemies/bossHud';
import { enemyTexture } from '../game/art/CharacterSpecs';
import { drawSpriteToCanvas, exportSpriteDataUrl } from '../game/art/SpriteAtlas';
import type { AstrolabeMove } from '../game/enemies/AstrolabeRules';
import type { BossCombat } from '../game/enemies/BossCombat';
import type { GuardianMove } from '../game/enemies/GuardianRules';
import type { WeaverMove } from '../game/enemies/WeaverRules';
import type { GameMode } from '../game/modes';
import { CATALOG, formHullKind, type Entry, type Form, type DemoMode } from './catalog';

export interface PreviewSelection { entry: Entry; form: Form; demo: DemoMode; move: string; wave: number; growth: GameMode }
interface PreviewAccess {
  createEnemy(x: number, y: number, wave: number, spec: EnemySpec, variant: EnemyVariant, warning: number, elite?: EliteAffix | null): Enemy;
  bosses: BossCombat;
}

/** One scene and one real combat system for the entire book, at most four actors.
 * Replays reuse cached textures and clear every attack, rig and fragment first.
 */
export class PreviewScene extends Phaser.Scene {
  selection!: PreviewSelection;
  speed = 1;
  manualPause = false;
  validating = false;
  private player!: Player;
  private system!: EnemySystem;
  private primary: Enemy | null = null;
  private allies: Enemy[] = [];
  private elapsed = 0;
  private publishWait = 0;
  private actionStep = 0;
  private roll = 0;
  private dragging = false;
  private target = { x: 1350, y: 930 };
  private message = '';
  private messageUntil = 0;
  private ready = false;
  private pauseReasons = new Set<string>();
  private bossStarted = false;
  private resized?: ResizeObserver;
  private lastWidth = 0;
  private lastHeight = 0;

  constructor(
    private host: HTMLElement,
    private onReady: (portraits: Map<string, string>) => void,
    private onPhase: (phase: string) => void,
  ) {
    super('bestiary');
  }

  get booted(): boolean { return this.ready; }
  get hasActor(): boolean { return !!this.primary && !this.primary.health.dead; }
  private get access(): PreviewAccess { return this.system as unknown as PreviewAccess; }

  private compositeElitePortrait(spriteKey: string, colorHex: string): string {
    const out = document.createElement('canvas');
    out.width = 128;
    out.height = 128;
    const c = out.getContext('2d')!;
    drawSpriteToCanvas(this, spriteKey, c, 0, 0, 128, 128);
    // Crisp diamond crown badge in top-right corner
    c.save();
    c.translate(100, 26);
    c.fillStyle = colorHex;
    c.strokeStyle = '#18130e';
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(0, -18);
    c.lineTo(16, 0);
    c.lineTo(0, 18);
    c.lineTo(-16, 0);
    c.closePath();
    c.fill();
    c.stroke();
    c.strokeStyle = '#201810';
    c.lineWidth = 2.4;
    c.beginPath();
    c.moveTo(-7, 4);
    c.lineTo(-4, -5);
    c.lineTo(0, 1);
    c.lineTo(4, -5);
    c.lineTo(7, 4);
    c.stroke();
    c.restore();
    return out.toDataURL();
  }

  preload(): void { preloadInkbook(this); }

  create(): void {
    installInkbook(this);
    if (!ensureInkbookArt(this)) return;
    if (!this.textures.exists('bestiary-floor')) {
      const grid = this.textures.createCanvas('bestiary-floor', 256, 256)!;
      const c = grid.context;
      c.fillStyle = '#172321';
      c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#263631';
      c.lineWidth = 1;
      for (let y = 0; y < 256; y += 64) {
        for (let x = 0; x < 256; x += 64) {
          c.strokeRect(x + 0.5, y + 0.5, 63, 63);
          c.fillStyle = '#35433a';
          c.fillRect(x + 31, y + 31, 2, 2);
        }
      }
      grid.refresh();
    }
    for (let y = 0; y < 1800; y += 256) {
      for (let x = 0; x < 2400; x += 256) {
        this.add.image(x, y, 'bestiary-floor').setOrigin(0).setDepth(0);
      }
    }
    const g = this.add.graphics().setDepth(1);
    g.lineStyle(1, 0xb5a272, 0.13).strokeCircle(1200, 930, 260).strokeCircle(1200, 930, 270);
    this.player = new Player(this);
    this.player.health.maximum = 1e8;
    this.player.health.current = 1e8;
    this.system = new EnemySystem(this, undefined, undefined, () => (this.roll++ % 2 === 0 ? 0.1 : 0.9));
    prepareFoundryAttackTextures(this);
    this.player.movementBlockers = this.system.playerMovementBlockers;
    const portraits = new Map<string, string>();
    for (const entry of CATALOG) {
      for (const form of entry.forms) {
        const hull = formHullKind(entry, form);
        const key = form.half && isBoss(entry.kind)
          ? BOSS_PORTRAIT_KEYS[entry.kind].enraged
          : enemyTexture(hull, form.variant);
        const url = form.elite
          ? this.compositeElitePortrait(key, form.accentHex ?? ELITE_AFFIX_SPECS[form.elite].hex)
          : exportSpriteDataUrl(this, key);
        portraits.set(entry.name + ':' + form.name, url);
      }
    }
    this.ready = true;
    this.resetEncounter();
    this.onReady(portraits);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.selection.demo === 'movement') return;
      this.dragging = true;
      this.moveTarget(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => { if (this.dragging && p.isDown) this.moveTarget(p); });
    this.input.on('pointerup', () => { this.dragging = false; });
    this.input.on('gameout', () => { this.dragging = false; });
    this.resized = new ResizeObserver(() => this.resize());
    this.resized.observe(this.host);
    this.resize();
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.resized?.disconnect();
      window.removeEventListener('blur', this.onBlur);
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.system.reset();
    });
    if (this.pauseReasons.size) this.game.events.once(Phaser.Core.Events.POST_RENDER, () => this.sleep());
  }

  private onBlur = () => this.pause('失焦');
  private onVisibility = () => { if (document.hidden) this.pause('后台'); };

  private moveTarget(p: Phaser.Input.Pointer): void {
    this.target.x = Phaser.Math.Clamp(p.worldX, 500, 1900);
    this.target.y = Phaser.Math.Clamp(p.worldY, 400, 1400);
    this.player.moveTo(this.target.x, this.target.y);
  }

  configure(selection: PreviewSelection): void {
    this.selection = selection;
    if (this.ready) {
      this.resetEncounter();
      this.redraw();
    }
  }

  private spawn(x: number, y: number, spec: EnemySpec, variant: EnemyVariant, elite: EliteAffix | null = null): Enemy {
    this.access.createEnemy(x, y, this.selection.wave, spec, variant, 0, elite);
    if (this.system.enemies.length === 1) this.system.waves.register(this.selection.wave, 1);
    else this.system.waves.add(this.selection.wave, 1);
    const e = this.system.enemies.at(-1)!;
    e.view.setAlpha(1);
    e.warning.setVisible(false);
    return e;
  }

  resetEncounter(): void {
    if (!this.ready) return;
    this.system.reset();
    this.player.reset();
    this.elapsed = this.publishWait = this.actionStep = this.roll = 0;
    this.message = '';
    this.bossStarted = false;
    this.system.mode = this.selection.growth;
    this.system.waveClock.wave = this.selection.wave;
    this.system.waveClock.scheduleNext(1e9);
    this.allies = [];
    const { entry, form, demo, move } = this.selection;
    const hullKind = formHullKind(entry, form);
    const baseSpec = enemySpec(hullKind, this.selection.wave, this.selection.growth);
    const spec = form.elite ? eliteSpec(baseSpec) : baseSpec;
    this.primary = this.spawn(1100, 930, spec, form.variant, form.elite ?? null);
    if (form.half) {
      this.primary.health.current = this.primary.health.maximum * 0.4;
      syncEnemyHealthBar(this.primary);
    }

    const near = entry.kind === 'boss' && (move === 'sweep' || move === 'stomp');
    const gap = form.elite
      ? (form.elite === 'resonant' ? 165 : form.elite === 'frostbound' || form.elite === 'astral' ? 235 : form.elite === 'molten' ? 210 : 185)
      : entry.kind === 'boss' ? (near ? 190 : 410)
      : entry.kind === 'weaver' ? 300
      : entry.kind === 'astrolabe' ? (move === 'ring' ? 280 : 310)
      : entry.kind === 'foundry' ? (move === 'stomp' ? 140 : 325)
      : entry.kind === 'bomber' ? 100
      : entry.kind === 'priest' ? 300
      : entry.kind === 'ranged' ? 250
      : entry.kind === 'artillery' ? 340
      : entry.kind === 'burrower' ? 280
      : entry.kind === 'hook' ? 290
      : form.variant === 'dasher' ? 210
      : spec.range * 0.95;

    this.target = { x: 1100 + gap, y: 930 };
    this.player.view.setPosition(this.target.x, this.target.y).setVisible(demo !== 'movement');
    this.primary.cooldown = demo === 'movement' || isBoss(entry.kind) ? 1e9 : entry.kind === 'bomber' ? 0 : 600;

    if (entry.kind === 'boss') {
      const fight = (this.access.bosses as unknown as { fights: Map<number, { last: GuardianMove | null }> }).fights.get(this.primary.id)!;
      fight.last = move === 'sweep' ? 'stomp' : move === 'stomp' ? 'sweep' : move === 'charge' ? 'rupture' : 'charge';
    }
    if (entry.kind === 'weaver') {
      const fight = (this.access.bosses.weavers as unknown as { fights: Map<number, { last: WeaverMove | null }> }).fights.get(this.primary.id)!;
      fight.last = move === 'teleport' ? 'collapse' : move === 'lines' ? 'teleport' : move === 'orbs' ? 'lines' : 'orbs';
    }
    if (entry.kind === 'astrolabe') {
      const fight = (this.access.bosses.astrolabes as unknown as { fights: Map<number, { last: AstrolabeMove | null }> }).fights.get(this.primary.id)!;
      fight.last = move === 'ring' ? 'cross' : move === 'sweep' ? 'ring' : move === 'prism' ? 'sweep' : 'prism';
    }

    if (demo !== 'movement' && (entry.kind === 'priest' || entry.kind === 'bomber')) {
      const count = entry.kind === 'priest' || demo === 'mechanic' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const far = entry.kind === 'bomber' && i === 0;
        const ally = this.spawn(1100 - (far ? 250 : 65), 930 + (i - 1) * 55, { ...enemySpec('chaser', this.selection.wave, this.selection.growth), speed: 0 }, 'normal');
        ally.cooldown = 1e9;
        this.allies.push(ally);
      }
    }

    if (demo !== 'movement' && (form.elite === 'haste' || form.elite === 'vital')) {
      const positions = form.elite === 'haste'
        ? [[1000, 880], [1000, 980]]
        : [[1005, 875], [1005, 985]];
      for (const [ax, ay] of positions) {
        const allySpec = enemySpec('chaser', this.selection.wave, this.selection.growth);
        const ally = this.spawn(ax, ay, form.elite === 'vital' ? { ...allySpec, speed: 0 } : allySpec, 'normal');
        ally.cooldown = 1e9;
        if (form.elite === 'vital') {
          ally.health.current = Math.max(1, Math.round(ally.health.maximum * 0.42));
          syncEnemyHealthBar(ally);
        }
        this.allies.push(ally);
      }
    }

    this.access.bosses.pose(this.primary);
    this.cameraPose();
    this.report();
  }

  private resize(): void {
    const width = Math.max(1, Math.round(this.host.clientWidth));
    const height = Math.max(1, Math.round(this.host.clientHeight));
    if (width === this.lastWidth && height === this.lastHeight) return;
    this.lastWidth = width;
    this.lastHeight = height;
    this.scale.resize(width, height);
    this.cameraPose();
    this.redraw();
  }

  private cameraPose(): void {
    const boss = isBoss(this.selection.entry.kind);
    const eliteWide = !!this.selection.form.elite && this.selection.demo !== 'movement';
    const moving = this.selection.demo === 'movement';
    const width = this.scale.width;
    const height = this.scale.height;
    const foundry = this.selection.entry.kind === 'foundry';
    const stomp = this.selection.move === 'stomp';
    const viewW = moving ? 460 : foundry ? (stomp ? 520 : 710) : boss ? 1100 : eliteWide ? 820 : 680;
    const viewH = moving ? 300 : foundry ? (stomp ? 390 : 325) : boss ? 670 : eliteWide ? 420 : 310;
    this.cameras.main.setZoom(Math.min(width / viewW, height / viewH));
    const focusX = foundry ? (stomp ? 1140 : 1270) : boss ? 1270 : (1100 + this.target.x) / 2;
    if (moving && this.primary) this.cameras.main.centerOn(this.primary.view.x, this.primary.view.y - 10);
    else this.cameras.main.centerOn(focusX, 915);
  }

  update(_time: number, delta: number): void {
    this.advance(Math.min(delta, 50) * this.speed);
  }

  /** Shared by normal playback and development verification; always uses active time. */
  advance(delta: number): void {
    if (!this.ready || delta <= 0) return;
    this.elapsed += delta;
    this.publishWait += delta;
    const e = this.primary;
    const { demo, entry, form } = this.selection;
    if (e && isBoss(entry.kind) && demo !== 'movement' && this.bossStarted && !e.frozen) {
      const phase = e.spec.kind === 'weaver'
        ? this.access.bosses.weavers.inspect(e.id)?.phase
        : e.spec.kind === 'astrolabe'
          ? this.access.bosses.astrolabes.inspect(e.id)?.phase
          : e.spec.kind === 'foundry' ? this.access.bosses.foundries.inspect(e.id)?.phase
          : this.access.bosses.inspect(e.id)?.phase;
      if (phase === 'idle' && e.cooldown <= delta) {
        this.resetEncounter();
        return;
      }
    }
    this.player.health.heal(1e6);
    if (demo === 'movement' && e && !e.health.dead) {
      for (const actor of this.system.enemies) actor.cooldown = 1e9;
      const a = this.elapsed / 1800;
      this.player.view.setPosition(e.view.x + Math.cos(a) * 800, e.view.y + Math.sin(a) * 450);
    } else if (!this.dragging) {
      if (form.elite === 'molten') {
        // Orbit target gently so Molten Walker keeps moving and leaves visible lava trails
        const a = this.elapsed / 1400;
        this.player.view.setPosition(1180 + Math.cos(a) * 230, 930 + Math.sin(a) * 120);
      } else {
        const walking = form.variant === 'triple' || form.variant === 'tether' || (entry.kind === 'weaver' && this.selection.move === 'collapse');
        this.player.moveTo(this.target.x, this.target.y + (walking ? Math.sin(this.elapsed / 1100) * 100 : 0));
      }
    }
    this.player.update({ x: 0, y: 0 }, delta);
    this.system.update(delta, this.player);
    if (e && isBoss(entry.kind) && demo !== 'movement' && !this.bossStarted && !e.frozen && !e.health.dead && this.elapsed >= 600) {
      e.cooldown = 0;
      this.bossStarted = true;
      if (e.spec.kind === 'boss') {
        const boss = this.access.bosses as unknown as { fights: Map<number, unknown>; begin(f: unknown, move: GuardianMove, p: Player): void };
        boss.begin(boss.fights.get(e.id), this.selection.move as GuardianMove, this.player);
      } else if (e.spec.kind === 'astrolabe') {
        const boss = this.access.bosses.astrolabes as unknown as { fights: Map<number, unknown>; begin(f: unknown, p: Player, move?: AstrolabeMove): void };
        boss.begin(boss.fights.get(e.id), this.player, this.selection.move as AstrolabeMove);
      } else if (e.spec.kind === 'foundry') {
        this.bossStarted = this.access.bosses.foundries.beginDemo(e, this.player, this.selection.move as FoundryMove);
        if (!this.bossStarted) e.cooldown = 1e9;
      } else {
        const boss = this.access.bosses.weavers as unknown as { fights: Map<number, unknown>; begin(f: unknown, p: Player): void };
        boss.begin(boss.fights.get(e.id), this.player);
      }
      this.access.bosses.pose(e);
    }
    if (!this.system.enemies.length) this.system.waveClock.scheduleNext(1e9);
    if (demo === 'mechanic') {
      if (form.variant === 'splitter' && this.actionStep === 0 && this.elapsed >= 1200) { this.actionStep++; this.mechanicAction(); }
      else if (entry.kind === 'bomber' && this.actionStep === 0 && e && e.windup > 0 && this.elapsed >= 650) { this.actionStep++; this.mechanicAction(); }
      else if (form.variant === 'guardian' && this.elapsed >= 1200 + this.actionStep * 600 && this.actionStep < 2) { this.actionStep++; this.hit(); }
      else if (entry.kind === 'priest' && this.actionStep === 0 && this.system.special.counts.shields > 0) { this.actionStep++; this.mechanicAction(); }
      else if (form.variant === 'ward' && this.actionStep === 0 && this.system.special.counts.wards > 0 && this.elapsed >= 2600) { this.actionStep++; this.mechanicAction(); }
      else if (form.elite === 'aegis' && this.actionStep < 2 && this.elapsed >= 800 + this.actionStep * 550) { this.actionStep++; this.mechanicAction(); }
      else if (form.elite === 'fission' && this.actionStep === 0 && this.elapsed >= 1600) { this.actionStep++; this.mechanicAction(); }
      else if (form.elite === 'furnace' && this.actionStep === 0 && this.elapsed >= 1200) { this.actionStep++; this.mechanicAction(); }
      else if (form.elite === 'astral' && this.actionStep === 0 && this.elapsed >= 1350) { this.actionStep++; this.mechanicAction(); }
    }
    if (demo === 'movement') this.cameraPose();
    const limit = isBoss(entry.kind) ? 18000
      : form.elite === 'aegis' ? 11500
      : form.elite ? 9500
      : demo === 'mechanic' ? 6500
      : entry.kind === 'bomber' ? 7000
      : 10000;
    if (this.elapsed > limit) this.resetEncounter();
    if (this.publishWait >= 200) {
      this.publishWait = 0;
      this.report();
    }
  }

  hit(): void {
    const e = this.primary;
    if (!e || e.health.dead) return;
    const beforeHp = e.health.current;
    const beforeShield = e.health.shield;
    this.system.hit(e, Math.max(1, e.health.maximum * 0.14), { x: 0, y: 0 });
    if (e.health.shield < beforeShield && e.health.current === beforeHp) {
      this.say(`晶盾吸收伤害 · 剩余护盾 ${Math.ceil(e.health.shield)}`);
    } else if (e.health.current === beforeHp && e.health.shield === beforeShield) {
      this.say('格挡成功 · 本次生命未下降');
    } else if (e.elite === 'astral') {
      this.say('受击触发星穹折跃 · 0.45 秒预警后瞬移回击');
    } else {
      this.say('命中 · 观察闪白、蓄力和生命条');
    }
    this.redraw();
  }

  freeze(): void {
    if (!this.primary || this.primary.health.dead) return;
    const dur = this.primary.elite ? Math.round(2000 * ELITE_CONFIG.freezeMult) : 2000;
    this.system.freeze(this.primary, dur, false);
    this.say(this.primary.elite ? `精英冻结 ${(dur / 1000).toFixed(1)} 秒 · 词缀与蓄力已中断` : '冻结 2 秒 · 观察动作与待发攻击');
    this.redraw();
  }

  mechanicAction(): void {
    const e = this.primary;
    if (!e || e.health.dead) return;
    const { entry, form } = this.selection;
    if (form.elite) {
      if (form.elite === 'haste') {
        this.freeze();
        this.say('冻结中断疾行光环 · 周围友军恢复原速');
      } else if (form.elite === 'aegis') {
        const dmg = Math.max(1, Math.round(e.health.maximum * 0.28));
        this.system.hit(e, dmg, { x: 0, y: 0 });
        this.say(e.health.shield > 0 ? `护盾吸收 · 剩余 ${Math.ceil(e.health.shield)}（6 秒无伤重构）` : '护盾击破 · 6 秒未受击后将重新生成');
      } else if (form.elite === 'fission') {
        this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
        this.say('裂变母体死亡 · 生成两只子体并预警延迟冲击波');
      } else if (form.elite === 'vital') {
        for (const ally of this.allies) {
          if (ally.health.dead) continue;
          ally.health.current = Math.max(1, Math.round(ally.health.maximum * 0.32));
          syncEnemyHealthBar(ally);
        }
        this.say('同伴血量压低 · 等待蓝紫电脉冲回血');
      } else if (form.elite === 'resonant') {
        for (const angle of [0.3, -0.3, Math.PI * 0.85]) {
          this.system.shots.fire(e.view.x + Math.cos(angle) * 60, e.view.y + Math.sin(angle) * 60, { x: Math.cos(angle), y: Math.sin(angle) }, 8);
        }
        this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
        this.say('击杀共鸣精英 · 奥能脉冲立即清除周围敌方弹丸');
      } else if (form.elite === 'molten') {
        this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
        this.say('熔痕行者死亡 · 0.65 秒预警后爆开熔岩池');
      } else if (form.elite === 'furnace') {
        if (e.health.current > e.health.maximum * ELITE_CONFIG.furnaceThreshold) {
          const drop = e.health.current - Math.round(e.health.maximum * 0.38);
          this.system.hit(e, Math.max(1, drop), { x: 0, y: 0 });
          this.say('半血进入过热狂涌 · 移速 +35% 且易伤 +25%');
        } else {
          this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
          this.say('锻火精英死亡 · 向四角迸射 4 枚火星弹丸');
        }
      } else if (form.elite === 'frostbound') {
        this.freeze();
        this.say('冻结打断寒霜律场蓄力 · 阻止展开减速场');
      } else if(form.elite==='veil'||form.elite==='drown'){
        this.system.hit(e,form.elite==='veil'?e.health.maximum*.15:e.health.maximum*2,{x:0,y:0});
      } else if (form.elite === 'astral') {
        this.system.hit(e, Math.max(1, Math.round(e.health.maximum * 0.12)), { x: 0, y: 0 });
        this.say('受击触发星穹折跃 · 观察星芒落点与反击星弹');
      }
      this.redraw();
      return;
    }

    if (form.variant === 'splitter') {
      this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
      this.say('母体死亡 · 两只碎片继续追击');
    } else if (entry.kind === 'bomber') {
      if (e.windup <= 0) { this.player.view.setPosition(e.view.x + 95, e.view.y); this.system.update(1, this.player); }
      this.system.hit(e, e.health.maximum * 10, { x: 0, y: 0 });
      this.say('蓄力击杀 · 爆炸只伤害附近敌人');
    } else if (form.variant === 'guardian') {
      this.hit();
    } else if (entry.kind === 'priest') {
      const ally = this.allies.find(a => !a.health.dead);
      if (!ally) return;
      if (form.variant === 'ward') { ally.view.setPosition(e.view.x + 230, e.view.y); this.say('同伴移出结界 · 减伤立即失效'); }
      else { this.system.hit(ally, ally.health.maximum * 0.3, { x: 0, y: 0 }); this.say('同伴护盾破碎 · 超出部分扣除生命'); }
    } else if (entry.kind === 'foundry') {
      const anvil = this.access.bosses.foundries.blockingAnvil(e.id);
      if (anvil) {
        this.target = { x: anvil.x, y: anvil.y };
        this.player.moveTo(anvil.x, anvil.y);
        this.say('炉砧挡住前路 · 从两端绕行');
      } else {
        this.say('等炉砧落地后试走封锁路线');
      }
    } else if (entry.kind === 'astrolabe') {
      const state = this.access.bosses.astrolabes.inspect(e.id);
      const anchor = state?.anchors[0];
      if (anchor) {
        this.system.hitAnchor(anchor.id, anchor.maxHp * 2);
        this.say(state.anchors.length <= 1 ? '全部锚点击碎 · 提前进入散热停顿' : '锚点击碎 · 对应折射射线已消除');
      } else {
        this.say('切至「棱镜折阵」待锚点落地后点击击碎');
      }
    }
    this.redraw();
  }

  private say(message: string): void {
    this.message = message;
    this.messageUntil = this.elapsed + 1800;
    this.report();
  }

  private report(): void {
    if (this.validating) return;
    let label = '追击 / 调整距离';
    const e = this.primary;
    const affix = this.selection.form.elite;
    if (this.message && this.elapsed < this.messageUntil) label = this.message;
    else if (e?.health.dead) {
      label = affix === 'fission' ? '裂变子体追击 / 延迟冲击波'
        : affix === 'resonant' ? '奥能清弹脉冲已触发'
        : affix === 'molten' ? '死亡延迟熔池爆裂'
        : affix === 'furnace' ? '死亡四向火星弹丸'
        : this.selection.form.variant === 'splitter' ? '碎片追击' : '爆炸反馈';
    } else if (e?.frozen) label = '冻结中';
    else if (this.selection.demo === 'movement') label = '移动中 · 观察步态';
    else if (affix && e) {
      if (affix === 'haste') label = '疾行光环生效 · 范围内友军移速 +30%';
      else if (affix === 'aegis') label = e.health.shield > 0 ? `晶盾护壁 · 剩余护盾 ${Math.ceil(e.health.shield)} / ${Math.ceil(e.health.shieldMaximum)}` : '护盾已破 · 6 秒未受击后重构';
      else if (affix === 'fission') label = '裂变核心 · 孢核环绕（击杀分裂并爆波）';
      else if (affix === 'vital') label = '电脉回生 · 每 3.5 秒脉冲治疗友军';
      else if (affix === 'resonant') label = '雷霆共鸣 · 蓄力外环震荡 / 击杀清弹';
      else if (affix === 'molten') label = this.system.elites.trailCount > 0 ? `熔痕行者 · 场上 ${this.system.elites.trailCount} 处灼热熔痕` : '熔痕行者 · 移动铺设熔痕';
      else if (affix === 'furnace') label = e.health.current <= e.health.maximum * ELITE_CONFIG.furnaceThreshold ? '锻火狂涌 · 半血过热（移速 +35% · 易伤 +25%）' : '锻火狂涌 · 待压至半血触发过热';
      else if (affix === 'frostbound') label = this.system.elites.frostFieldCount > 0 ? '寒霜律场生效 · 玩家移速 -28%（星流带抵消）' : '寒霜律场 · 准备展开减速霜环';
      else if(affix==='veil')label='深海庇护 · 水幕外伤害减半';
      else if(affix==='drown')label='溺水诅咒 · 深水减速与持续伤害';
      else if (affix === 'astral') label = '星穹折跃 · 受击触发安全侧向瞬移';
    } else if (e && isBoss(e.spec.kind)) {
      if (e.spec.kind === 'weaver') {
        const s = this.access.bosses.weavers.inspect(e.id);
        label = s?.phase === 'teleport' ? '落点预警' : s?.phase === 'landing' ? (s.ghost ? '残影切线 / 落地停顿' : '落地停顿') : s?.phase === 'lines'
          ? (s.lines.some(l => l.active) ? '切线生效' : '切线预警') : s?.phase === 'orb-warning' ? '魔核扇形预警' : s?.phase === 'orbs'
          ? (!s.orbs.length ? '魔核归位冲击波' : s.orbs[0]?.stage === 'pause' ? '末端停顿 · 共振爆裂预警' : s.orbs[0]?.stage === 'return' ? '魔核弧线高速回抽' : '魔核高速飞出') : s?.phase === 'collapse'
          ? (s.lines.length ? '虚空坍缩 · 残余切线' : '虚空坍缩 · 连锁裂隙爆发') : e.cooldown > 0 ? '休息 / 调整距离' : '准备施法';
      } else if (e.spec.kind === 'astrolabe') {
        const s = this.access.bosses.astrolabes.inspect(e.id);
        label = s?.phase === 'ring' ? (s.stage === 1 ? '内核爆发预警' : '外环预警 · 内圈安全') : s?.phase === 'sweep-warning' ? '星轨射线静态预警' : s?.phase === 'sweep' ? '旋转扫射中'
          : s?.phase === 'prism-drop' ? '棱镜锚点落点预警' : s?.phase === 'prism-aim' ? `折射预警 · 剩余 ${s.anchors.length} 枚可击碎锚点`
          : s?.phase === 'cross' ? (s.stage === 2 ? '六芒星射线预警' : s.stage === 1 ? '斜交十字射线预警' : '正交十字射线预警')
          : s?.phase === 'vent' ? '散热停顿 · 安全输出'
          : e.cooldown > 0 ? '休息 / 调整距离' : '准备施法';
      } else if (e.spec.kind === 'foundry') {
        const s = this.access.bosses.foundries.inspect(e.id);
        label = s?.phase === 'drop' ? '炉砧即将落地'
          : s?.phase === 'aim' ? '炉砧封住退路 · 可以绕行'
          : s?.phase === 'warning' ? (s.blocked ? '锁向完成 · 砧后安全' : '锁向完成 · 可横移避开')
          : s?.phase === 'burst' ? (s.blocked ? '炉砧截住炉流' : '炉流喷发')
          : s?.phase === 'repeat' ? '风箱再次吸气 · 准备第二口'
          : s?.phase === 'stomp' ? '炉足重踏预警'
          : s?.phase === 'stomp-burst' ? '炉足落地'
          : s?.phase === 'wave-warning' ? '火浪预警 · 向两侧撤离'
          : s?.phase === 'wave-active' ? (s.shot === 1 ? '第一道火浪 · 第二道即将发出' : '第二道火浪正在推进')
          : s?.phase === 'slag' ? (s.slagActive ? '炉渣落地 · 绕开灼烧区' : '烟囱抛渣 · 落点预警')
          : '休息 / 接近目标';
      } else {
        const s = this.access.bosses.inspect(e.id);
        label = s?.exposure ? '露核 · 所受伤害 ×1.3' : s?.phase === 'dash' ? '锁向冲撞' : s?.phase === 'attack' ? '预警 / 连续招式' : e.cooldown > 0 ? '休息 / 接近目标' : '准备攻击';
      }
    } else if (e?.burrowState === 'diving') label = '钻地潜入 · 受击可打断';
    else if (e?.burrowState === 'under') label = '地下高速潜行 · 不可直接命中';
    else if (e?.burrowState === 'emerging') label = '锁定破土点 · 0.75 秒规则预警';
    else if (e && this.system.hooks.isTethering(e.id)) label = '电弧绊索生效 · 横穿受伤';
    else if (e && this.system.hooks.hasActive(e.id)) label = '铁链飞钩 · 命中平滑拉近';
    else if (e?.windup) label = this.selection.entry.kind === 'bomber' ? '自爆倒数' : '蓄力预警';
    else if (e?.spinTime) label = this.selection.form.variant === 'gale' ? '狂岚旋风 · 扩大范围追击' : '旋风斩 · 持续范围斩击';
    else if (e?.dashTime) label = '锁向突刺';
    else if (e?.burstRemaining) label = '三连发';
    else if (this.system.special.counts.wards) label = '固定结界 · 同伴减伤';
    else if (this.system.special.counts.shields) label = '护盾生效';
    else if (e?.attackTime || this.system.shots.count) label = '攻击 / 弹丸飞行';
    else if (e?.cooldown) label = '冷却 / 调整距离';
    this.onPhase(this.manualPause ? '已暂停' : label);
  }

  private sleep(): void { this.game.pause(); this.game.loop.sleep(); }

  pause(reason = '手动'): void {
    this.pauseReasons.add(reason);
    this.manualPause = true;
    this.dragging = false;
    if (this.ready) this.sleep();
    this.onPhase('已暂停');
  }

  resume(): void {
    if (document.hidden) return;
    this.pauseReasons.clear();
    this.manualPause = false;
    if (this.ready) {
      this.game.resume();
      this.game.loop.wake();
      this.report();
    }
  }

  /** Refresh a paused encounter once without restarting its simulation clock. */
  redraw(): void {
    if (!this.ready || !this.pauseReasons.size || this.validating) return;
    this.game.resume();
    this.game.loop.wake();
    this.scene.pause();
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => { this.sleep(); this.scene.resume(); });
  }

  diagnostics() {
    const b = this.access.bosses;
    const boss = this.primary?.spec.kind === 'boss' ? b.inspect(this.primary.id) : null;
    const weaver = this.primary?.spec.kind === 'weaver' ? b.weavers.inspect(this.primary.id) : null;
    const foundry = this.primary?.spec.kind === 'foundry' ? b.foundries.inspect(this.primary.id) : null;
    const astrolabe = this.primary?.spec.kind === 'astrolabe' ? b.astrolabes.inspect(this.primary.id) : null;
    return {
      actors: this.system.enemies.length,
      roots: this.children.list.length,
      textures: this.textures.getTextureKeys().length,
      shots: this.system.shots.count,
      guardianZones: b.zoneCount,
      lines: b.weavers.lineCount,
      orbs: b.weavers.orbCount,
      wells: b.weavers.wellCount,
      ghosts: b.weavers.ghostCount,
      anchors: b.astrolabes.anchorCount,
      astroBeams: b.astrolabes.beamCount,
      rigs: b.rigCount,
      elites: this.system.elites.activeCount,
      moltenTrails: this.system.elites.trailCount,
      frostFields: this.system.elites.frostFieldCount,
      bossStarted: this.bossStarted,
      bossMove: boss?.last ?? weaver?.last ?? astrolabe?.last ?? foundry?.last ?? null,
      protection: this.system.special.counts,
      allies: this.allies.filter(a => !a.health.dead).map(a => ({ x: a.view.x, y: a.view.y, health: a.health.current, maximum: a.health.maximum })),
      bossPhase: boss?.phase ?? weaver?.phase ?? astrolabe?.phase ?? foundry?.phase ?? null,
      foundry,
      targetHealth: this.player.health.current,
      targetPosition: { x: this.player.view.x, y: this.player.view.y },
      movementBlockers: this.system.playerMovementBlockers,
      phase: this.primary ? {
        x: this.primary.view.x,
        y: this.primary.view.y,
        windup: this.primary.windup,
        frozen: this.primary.frozen,
        health: this.primary.health.current,
        shield: this.primary.health.shield,
        legs: this.primary.motion.legs.length,
      } : null,
      elapsed: this.elapsed,
      loop: this.game.loop.running,
    };
  }

  clearForCheck(): void {
    this.system.reset();
    this.primary = null;
    this.allies = [];
  }
}
