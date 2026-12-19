import Phaser from 'phaser';
import { audioFor } from '../audio/GameAudio';
import { ARENA, PLAYER } from '../config';
import { prepareEliteTextures } from '../art/EliteTextures';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY } from '../art/SharedPrimitives';
import { addSpriteImage } from '../art/SpriteAtlas';
import type { Player } from '../entities/Player';
import { syncEnemyHealthBar, type Enemy, type EnemySystem } from './EnemySystem';
import {
  ELITE_AFFIX_SPECS,
  ELITE_CONFIG,
  computeAstralBlinkTarget,
  type EliteAffix,
} from './eliteRules';
import { isBoss } from './roster';

interface EliteState {
  enemy: Enemy;
  affix: EliteAffix;
  aura: Phaser.GameObjects.Image | null;
  aegisShell: Phaser.GameObjects.Image | null;
  shieldBar: Phaser.GameObjects.Image | null;
  shieldBarWidth: number;
  orbs: [Phaser.GameObjects.Image, Phaser.GameObjects.Image] | null;
  submergedMs:number;
  timerMs: number;
  windupMs: number;
  windupView: Phaser.GameObjects.Image | null;
  shieldRechargeMs: number;
  lastTrailX: number;
  lastTrailY: number;
  overheated: boolean;
  blinkCooldownMs: number;
  blinkTelegraphMs: number;
  blinkTarget: { x: number; y: number } | null;
  blinkMark: Phaser.GameObjects.Image | null;
}

interface MoltenTrail {
  x: number;
  y: number;
  remainingMs: number;
  view: Phaser.GameObjects.Image;
}

interface FrostField {
  x: number;
  y: number;
  remainingMs: number;
  view: Phaser.GameObjects.Image;
}

interface DelayedBlast {
  x: number;
  y: number;
  radius: number;
  damage: number;
  remainingMs: number;
  totalMs: number;
  color: number;
  view: Phaser.GameObjects.Image;
}

interface PulseFx {
  view: Phaser.GameObjects.Image;
  age: number;
  life: number;
  radius: number;
}

/**
 * Owns all runtime affix mechanics and visuals for map-themed Elite enemies.
 * Bounded pools: <=4 active elites, <=16 molten trails, <=3 frost fields, <=6 delayed blasts, <=10 pulse visuals.
 */
export class EliteCombat {
  private states = new Map<number, EliteState>();
  private moltenTrails: MoltenTrail[] = [];
  private frostFields: FrostField[] = [];
  private delayedBlasts: DelayedBlast[] = [];
  private pulses: PulseFx[] = [];
  private moltenTickMs = 0;
  private elapsed = 0;

  constructor(private scene: Phaser.Scene, private random: () => number = Math.random) {
    prepareSharedPrimitives(scene);
  }

  get activeCount(): number { return this.states.size; }
  get trailCount(): number { return this.moltenTrails.length; }
  get frostFieldCount(): number { return this.frostFields.length; }

  attach(enemy: Enemy): void {
    const affix = enemy.elite;
    if (!affix) return;
    prepareEliteTextures(this.scene);
    const spec = ELITE_AFFIX_SPECS[affix];
    const r = enemy.spec.radius;

    // Emphasize overhead HP bar and attach gilded diamond crown
    const eliteBarW = r * 2.3;
    enemy.barWidth = eliteBarW;
    enemy.barBg.setDisplaySize(eliteBarW + 3, 7).setTint(spec.color);
    enemy.bar.setPosition(-r * 1.15, enemy.bar.y).setDisplaySize(eliteBarW, 4).setTint(0xf5c469);
    const crown = addSpriteImage(this.scene, 0, -r - 36, 'elite-crown').setDisplaySize(22, 22).setTint(spec.color);
    enemy.view.add(crown);

    // Subtle ground affix aura ring (wide radius for haste/vital, tight glowing seal for others)
    const auraDiameter = affix === 'haste' ? ELITE_CONFIG.hasteRadius * 2 : affix === 'vital' ? ELITE_CONFIG.vitalRadius * 2 : r * 3.1;
    const aura = this.scene.add
      .image(0, 4, 'elite-aura-ring')
      .setDisplaySize(auraDiameter, auraDiameter)
      .setTint(spec.color)
      .setAlpha(affix === 'haste' || affix === 'vital' ? 0.36 : 0.45);
    enemy.view.addAt(aura, 0);

    let aegisShell: Phaser.GameObjects.Image | null = null;
    let shieldBar: Phaser.GameObjects.Image | null = null;
    if (affix === 'aegis') {
      const shieldMax = Math.max(10, Math.round(enemy.health.maximum * ELITE_CONFIG.aegisShieldFraction));
      enemy.health.configure(enemy.health.maximum, shieldMax);
      aegisShell = this.scene.add.image(0, -3, 'elite-aegis-shell').setDisplaySize(r * 2.9, r * 2.9).setAlpha(0.72);
      enemy.view.add(aegisShell);
      shieldBar = this.scene.add.image(-r * 1.15, enemy.bar.y - 5, SHARED_PIXEL_KEY).setOrigin(0, 0.5).setDisplaySize(eliteBarW, 3).setTint(0x7ee6ff);
      enemy.view.add(shieldBar);
    }

    let orbs: [Phaser.GameObjects.Image, Phaser.GameObjects.Image] | null = null;
    if (affix === 'fission') {
      const o1 = this.scene.add.image(r + 8, -4, 'elite-fission-orb').setDisplaySize(18, 18).setBlendMode(Phaser.BlendModes.ADD);
      const o2 = this.scene.add.image(-(r + 8), -4, 'elite-fission-orb').setDisplaySize(18, 18).setBlendMode(Phaser.BlendModes.ADD);
      enemy.view.add([o1, o2]);
      orbs = [o1, o2];
    }

    const initialTimer =
      affix === 'vital' ? ELITE_CONFIG.vitalIntervalMs * 0.65
      : affix === 'resonant' ? ELITE_CONFIG.resonantIntervalMs * 0.6
      : affix === 'frostbound' ? ELITE_CONFIG.frostIntervalMs * 0.55
      : affix === 'molten' ? ELITE_CONFIG.moltenTrailIntervalMs
      : 0;

    this.states.set(enemy.id, {
      enemy,
      affix,
      aura,
      aegisShell,
      shieldBar,
      shieldBarWidth: eliteBarW,
      orbs,
      submergedMs:0,
      timerMs: affix==='veil'?6000:affix==='drown'?2300:initialTimer,
      windupMs: 0,
      windupView: null,
      shieldRechargeMs: 0,
      lastTrailX: enemy.view.x,
      lastTrailY: enemy.view.y,
      overheated: false,
      blinkCooldownMs: 1200,
      blinkTelegraphMs: 0,
      blinkTarget: null,
      blinkMark: null,
    });
  }

  allySpeedMultiplier(target: Enemy): number {
    let mult = 1;
    const selfState = this.states.get(target.id);
    if (selfState?.overheated) mult *= 1 + ELITE_CONFIG.furnaceSpeedBonus;
    if (!isBoss(target.spec.kind)) {
      const r2 = ELITE_CONFIG.hasteRadius * ELITE_CONFIG.hasteRadius;
      for (const s of this.states.values()) {
        if (s.affix !== 'haste' || s.enemy === target || s.enemy.health.dead || s.enemy.spawning > 0 || s.enemy.frozen > 0) continue;
        const dx = target.view.x - s.enemy.view.x, dy = target.view.y - s.enemy.view.y;
        if (dx * dx + dy * dy <= r2) {
          mult *= 1 + ELITE_CONFIG.hasteSpeedBonus;
          break;
        }
      }
    }
    return mult;
  }

  allyCooldownMultiplier(target: Enemy): number {
    let mult = 1;
    const selfState = this.states.get(target.id);
    if (selfState?.overheated) mult *= ELITE_CONFIG.furnaceCooldownMult;
    if (!isBoss(target.spec.kind)) {
      const r2 = ELITE_CONFIG.hasteRadius * ELITE_CONFIG.hasteRadius;
      for (const s of this.states.values()) {
        if (s.affix !== 'haste' || s.enemy === target || s.enemy.health.dead || s.enemy.spawning > 0 || s.enemy.frozen > 0) continue;
        const dx = target.view.x - s.enemy.view.x, dy = target.view.y - s.enemy.view.y;
        if (dx * dx + dy * dy <= r2) {
          mult *= ELITE_CONFIG.hasteCooldownMult;
          break;
        }
      }
    }
    return mult;
  }

  damageTakenMultiplier(target: Enemy, player?: Player | null): number {
    const s = this.states.get(target.id);
    if(s?.affix==='veil' && s.windupMs>0 && player &&
      Math.hypot(player.view.x-target.view.x,player.view.y-target.view.y)>150)return .5;
    return s?.overheated ? ELITE_CONFIG.furnaceVulnerability : 1;
  }

  /** Observatory Frostbound slowing fields; cleanly negated while riding Starflow lanes. */
  playerSlowFactor(px: number, py: number, onStarflow: boolean): number {
    for(const s of this.states.values()){
      if(s.affix==='drown'&&s.windupView&&s.windupMs<=5000&&Math.hypot(px-s.windupView.x,py-s.windupView.y)<=140)return .7;
    }
    if (onStarflow || this.frostFields.length === 0) return 1;
    const r2 = (ELITE_CONFIG.frostRadius + PLAYER.radius * 0.4) ** 2;
    for (let i = 0; i < this.frostFields.length; i++) {
      const f = this.frostFields[i];
      const dx = px - f.x, dy = py - f.y;
      if (dx * dx + dy * dy <= r2) return 1 - ELITE_CONFIG.frostPlayerSlow;
    }
    return 1;
  }

  onHit(enemy: Enemy, player: Player): void {
    const s = this.states.get(enemy.id);
    if (!s || enemy.health.dead) return;

    if (s.affix === 'aegis') {
      s.shieldRechargeMs = ELITE_CONFIG.aegisRechargeMs;
      this.syncAegisVisual(s);
    } else if (s.affix === 'furnace' && !s.overheated && enemy.health.current <= enemy.health.maximum * ELITE_CONFIG.furnaceThreshold) {
      s.overheated = true;
      s.aura?.setAlpha(0.75);
    } else if (s.affix === 'astral' && enemy.frozen === 0 && s.blinkCooldownMs <= 0 && s.blinkTelegraphMs <= 0) {
      const target = computeAstralBlinkTarget(enemy.view.x, enemy.view.y, player.view.x, player.view.y, this.random, ARENA.width, ARENA.height);
      s.blinkTarget = target;
      s.blinkTelegraphMs = ELITE_CONFIG.astralTelegraphMs;
      s.blinkCooldownMs = ELITE_CONFIG.astralCooldownMs;
      s.blinkMark?.destroy();
      s.blinkMark = this.scene.add.image(target.x, target.y, 'elite-blink-mark').setDisplaySize(64, 64).setDepth(7).setAlpha(0.8);
    }
  }

  onFrozen(enemy: Enemy): void {
    const s = this.states.get(enemy.id);
    if (!s) return;
    if (s.windupMs > 0) {
      s.windupMs = 0;
      s.windupView?.destroy();
      s.windupView = null;
    }
    if (s.blinkTelegraphMs > 0) {
      s.blinkTelegraphMs = 0;
      s.blinkTarget = null;
      s.blinkMark?.destroy();
      s.blinkMark = null;
    }
  }

  onDeath(enemy: Enemy, system: EnemySystem): void {
    const s = this.states.get(enemy.id);
    if (!s) return;
    s.windupView?.destroy();
    s.blinkMark?.destroy();
    this.states.delete(enemy.id);

    const x = enemy.view.x, y = enemy.view.y;
    if (s.affix === 'fission') {
      system.spawnFissionChildren(enemy);
      this.spawnDelayedBlast(x, y, ELITE_CONFIG.fissionRadius, Math.round(enemy.spec.damage * 1.15), ELITE_CONFIG.fissionWarningMs, ELITE_AFFIX_SPECS.fission.color);
    } else if (s.affix === 'resonant') {
      system.shots.clearWithin(x, y, ELITE_CONFIG.resonantClearRadius);
      this.spawnPulse(x, y, ELITE_CONFIG.resonantClearRadius, ELITE_AFFIX_SPECS.resonant.color, 340);
      audioFor(this.scene)?.play('shield_break', { volume: 0.4, gap: 0.12, priority: 1 });
    } else if (s.affix === 'molten') {
      this.spawnDelayedBlast(x, y, ELITE_CONFIG.moltenDeathRadius, Math.round(enemy.spec.damage * 1.1), ELITE_CONFIG.moltenDeathWarningMs, ELITE_AFFIX_SPECS.molten.color);
    } else if (s.affix === 'furnace') {
      const dmg = Math.max(6, Math.round(enemy.spec.damage * 0.75));
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        system.shots.fire(x, y, { x: Math.cos(a), y: Math.sin(a) }, dmg);
      }
      this.spawnPulse(x, y, 120, ELITE_AFFIX_SPECS.furnace.color, 280);
    }
  }

  update(delta: number, player: Player, system: EnemySystem): void {
    this.elapsed += delta;

    // 1. Update visual pulses
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.age += delta;
      if (p.age >= p.life) {
        p.view.destroy();
        this.pulses.splice(i, 1);
        continue;
      }
      const t = p.age / p.life;
      const size = p.radius * (0.55 + 1.45 * t);
      p.view.setDisplaySize(size, size).setAlpha((1 - t) * 0.82);
    }

    // 2. Update active elite states
    for (const s of this.states.values()) {
      const e = s.enemy;
      if (e.health.dead || e.spawning > 0) continue;

      s.aura?.setRotation(this.elapsed * 0.0005);
      if (s.orbs) {
        const orbitR = e.spec.radius + 9;
        const a = this.elapsed * 0.0038 + e.id;
        s.orbs[0].setPosition(Math.cos(a) * orbitR, Math.sin(a) * orbitR * 0.75 - 4);
        s.orbs[1].setPosition(-Math.cos(a) * orbitR, -Math.sin(a) * orbitR * 0.75 - 4);
      }

      if(s.affix==='veil'||s.affix==='drown'){
        const veil=s.affix==='veil';
        if(e.frozen<=0)s.timerMs-=delta;
        if(s.timerMs<=0&&!s.windupView){
          s.timerMs=veil?6000:8500;
          s.windupMs=veil?3000:6000;
          const p=veil?e.view:player.view;
          s.windupView=this.scene.add.image(p.x,p.y,'elite-pulse-ring')
            .setDisplaySize(veil?300:280,veil?300:280).setDepth(6).setTint(veil?0x63ffe5:0x60adff);
        }
        const field=s.windupView;
        if(field){
          s.windupMs-=delta;
          if(veil)field.setPosition(e.view.x,e.view.y);
          field.setAlpha(!veil&&s.windupMs>5000?.3+.2*Math.sin(this.elapsed*.02):.85);
          const dx=player.view.x-field.x,dy=player.view.y-field.y,d=Math.hypot(dx,dy);
          if(!veil){
            if(d>140||s.windupMs>5000)s.submergedMs=0;
            else if((s.submergedMs+=delta)>=2000){
              player.hurt(8,field.x,field.y,150);
              s.submergedMs-=1000;
            }
          }
          if(s.windupMs<=0){
            if(veil){
              this.spawnPulse(e.view.x,e.view.y,150,0x56eadd,350);
              if(d<=150)player.moveTo(player.view.x+80*(d?dx/d:1),player.view.y+80*(d?dy/d:0));
            }
            field.destroy();s.windupView=null;s.submergedMs=0;
          }
        }
        continue;
      }
      if (e.frozen > 0) continue;

      if (s.affix === 'aegis') {
        if (s.shieldRechargeMs > 0) {
          s.shieldRechargeMs = Math.max(0, s.shieldRechargeMs - delta);
          if (s.shieldRechargeMs === 0 && e.health.shield < e.health.shieldMaximum) {
            e.health.shield = e.health.shieldMaximum;
            this.spawnPulse(e.view.x, e.view.y, e.spec.radius * 2.4, ELITE_AFFIX_SPECS.aegis.color, 260);
          }
        }
        this.syncAegisVisual(s);
      } else if (s.affix === 'vital') {
        s.timerMs -= delta;
        if (s.timerMs <= 0) {
          s.timerMs = ELITE_CONFIG.vitalIntervalMs;
          const r2 = ELITE_CONFIG.vitalRadius * ELITE_CONFIG.vitalRadius;
          let healedAny = false;
          for (const ally of system.enemies) {
            if (ally === e || ally.health.dead || ally.spawning > 0 || isBoss(ally.spec.kind)) continue;
            if (ally.health.current >= ally.health.maximum) continue;
            const dx = ally.view.x - e.view.x, dy = ally.view.y - e.view.y;
            if (dx * dx + dy * dy <= r2) {
              const amount = Math.max(4, Math.round(ally.health.maximum * ELITE_CONFIG.vitalHealFraction));
              if (ally.health.heal(amount) > 0) {
                syncEnemyHealthBar(ally);
                healedAny = true;
              }
            }
          }
          if (healedAny) {
            this.spawnPulse(e.view.x, e.view.y, ELITE_CONFIG.vitalRadius, ELITE_AFFIX_SPECS.vital.color, 360);
          }
        }
      } else if (s.affix === 'resonant') {
        if (s.windupMs > 0) {
          s.windupMs = Math.max(0, s.windupMs - delta);
          const p = 1 - s.windupMs / ELITE_CONFIG.resonantWindupMs;
          s.windupView?.setPosition(e.view.x, e.view.y).setAlpha(0.35 + 0.55 * p);
          if (s.windupMs === 0) {
            s.windupView?.destroy();
            s.windupView = null;
            this.spawnPulse(e.view.x, e.view.y, ELITE_CONFIG.resonantOuterRadius, ELITE_AFFIX_SPECS.resonant.color, 320);
            if (!player.health.dead) {
              const dist = Math.hypot(player.view.x - e.view.x, player.view.y - e.view.y);
              if (dist + PLAYER.radius >= ELITE_CONFIG.resonantInnerSafe && dist - PLAYER.radius <= ELITE_CONFIG.resonantOuterRadius) {
                player.hurt(e.spec.damage, e.view.x, e.view.y);
              }
            }
          }
        } else {
          s.timerMs -= delta;
          if (s.timerMs <= 0) {
            s.timerMs = ELITE_CONFIG.resonantIntervalMs;
            s.windupMs = ELITE_CONFIG.resonantWindupMs;
            const d = ELITE_CONFIG.resonantOuterRadius * 2;
            s.windupView = this.scene.add.image(e.view.x, e.view.y, 'elite-pulse-ring').setDisplaySize(d, d).setTint(ELITE_AFFIX_SPECS.resonant.color).setDepth(6).setAlpha(0.35);
          }
        }
      } else if (s.affix === 'molten') {
        s.timerMs -= delta;
        if (s.timerMs <= 0) {
          s.timerMs = ELITE_CONFIG.moltenTrailIntervalMs;
          const movedSq = (e.view.x - s.lastTrailX) ** 2 + (e.view.y - s.lastTrailY) ** 2;
          if (movedSq >= 26 * 26) {
            s.lastTrailX = e.view.x;
            s.lastTrailY = e.view.y;
            this.spawnMoltenTrail(e.view.x, e.view.y);
          }
        }
      } else if (s.affix === 'furnace') {
        if (s.overheated && s.aura) {
          s.aura.setAlpha(0.55 + 0.25 * Math.sin(this.elapsed * 0.015));
        }
      } else if (s.affix === 'frostbound') {
        if (s.windupMs > 0) {
          s.windupMs = Math.max(0, s.windupMs - delta);
          const p = 1 - s.windupMs / ELITE_CONFIG.frostWindupMs;
          s.windupView?.setPosition(e.view.x, e.view.y).setAlpha(0.28 + 0.5 * p);
          if (s.windupMs === 0) {
            s.windupView?.destroy();
            s.windupView = null;
            this.spawnFrostField(e.view.x, e.view.y);
          }
        } else {
          s.timerMs -= delta;
          if (s.timerMs <= 0) {
            s.timerMs = ELITE_CONFIG.frostIntervalMs;
            s.windupMs = ELITE_CONFIG.frostWindupMs;
            const d = ELITE_CONFIG.frostRadius * 2;
            s.windupView = this.scene.add.image(e.view.x, e.view.y, 'elite-pulse-ring').setDisplaySize(d, d).setTint(ELITE_AFFIX_SPECS.frostbound.color).setDepth(5).setAlpha(0.3);
          }
        }
      } else if (s.affix === 'astral') {
        s.blinkCooldownMs = Math.max(0, s.blinkCooldownMs - delta);
        if (s.blinkTelegraphMs > 0 && s.blinkTarget) {
          s.blinkTelegraphMs = Math.max(0, s.blinkTelegraphMs - delta);
          s.blinkMark?.setRotation(this.elapsed * 0.008).setScale(0.75 + 0.35 * (1 - s.blinkTelegraphMs / ELITE_CONFIG.astralTelegraphMs));
          if (s.blinkTelegraphMs === 0) {
            const dest = s.blinkTarget;
            s.blinkTarget = null;
            s.blinkMark?.destroy();
            s.blinkMark = null;
            this.spawnPulse(e.view.x, e.view.y, 64, ELITE_AFFIX_SPECS.astral.color, 220);
            e.view.setPosition(dest.x, dest.y);
            this.spawnPulse(dest.x, dest.y, 76, ELITE_AFFIX_SPECS.astral.color, 260);
            const dx = player.view.x - dest.x, dy = player.view.y - dest.y;
            const dist = Math.hypot(dx, dy) || 1;
            system.shots.fire(dest.x, dest.y, { x: dx / dist, y: dy / dist }, Math.max(6, Math.round(e.spec.damage * 0.8)));
          }
        }
      }
    }

    // 3. Update Molten Trails (damage player standing inside)
    if (this.moltenTrails.length > 0) {
      this.moltenTickMs -= delta;
      const tickNow = this.moltenTickMs <= 0;
      if (tickNow) this.moltenTickMs = ELITE_CONFIG.moltenTickMs;
      let hitPlayer = false;
      const hitR2 = (ELITE_CONFIG.moltenTrailRadius + PLAYER.radius * 0.45) ** 2;
      for (let i = this.moltenTrails.length - 1; i >= 0; i--) {
        const m = this.moltenTrails[i];
        m.remainingMs -= delta;
        if (m.remainingMs <= 0) {
          m.view.destroy();
          this.moltenTrails.splice(i, 1);
          continue;
        }
        m.view.setAlpha(Math.min(0.82, (m.remainingMs / 600) * 0.82));
        if (tickNow && !hitPlayer && !player.health.dead) {
          const dx = player.view.x - m.x, dy = player.view.y - m.y;
          if (dx * dx + dy * dy <= hitR2) {
            player.hurt(ELITE_CONFIG.moltenTickDamage, m.x, m.y);
            hitPlayer = true;
          }
        }
      }
    }

    // 4. Update Frostbound Slow Fields
    for (let i = this.frostFields.length - 1; i >= 0; i--) {
      const f = this.frostFields[i];
      f.remainingMs -= delta;
      if (f.remainingMs <= 0) {
        f.view.destroy();
        this.frostFields.splice(i, 1);
        continue;
      }
      f.view.setRotation(this.elapsed * 0.0004).setAlpha(Math.min(0.76, (f.remainingMs / 500) * 0.76));
    }

    // 5. Update Delayed Death Blasts (Fission / Molten)
    for (let i = this.delayedBlasts.length - 1; i >= 0; i--) {
      const b = this.delayedBlasts[i];
      b.remainingMs -= delta;
      const p = 1 - Math.max(0, b.remainingMs) / b.totalMs;
      b.view.setAlpha(0.32 + 0.58 * p);
      if (b.remainingMs <= 0) {
        b.view.destroy();
        this.delayedBlasts.splice(i, 1);
        this.spawnPulse(b.x, b.y, b.radius, b.color, 300);
        if (!player.health.dead) {
          const dist = Math.hypot(player.view.x - b.x, player.view.y - b.y);
          if (dist <= b.radius + PLAYER.radius * 0.6) {
            player.hurt(b.damage, b.x, b.y);
          }
        }
      }
    }
  }

  private syncAegisVisual(s: EliteState): void {
    const ratio = s.enemy.health.shieldMaximum > 0 ? s.enemy.health.shield / s.enemy.health.shieldMaximum : 0;
    s.shieldBar?.setVisible(ratio > 0).setDisplaySize(s.shieldBarWidth * Math.max(0, Math.min(1, ratio)), 3);
    s.aegisShell?.setVisible(ratio > 0).setAlpha(0.35 + 0.45 * ratio);
  }

  private spawnMoltenTrail(x: number, y: number): void {
    if (this.moltenTrails.length >= ELITE_CONFIG.moltenMaxTrails) {
      this.moltenTrails.shift()!.view.destroy();
    }
    const d = ELITE_CONFIG.moltenTrailRadius * 2;
    const view = this.scene.add.image(x, y, 'elite-molten-trail').setDisplaySize(d, d).setDepth(4).setAlpha(0.82);
    this.moltenTrails.push({ x, y, remainingMs: ELITE_CONFIG.moltenTrailDurationMs, view });
  }

  private spawnFrostField(x: number, y: number): void {
    if (this.frostFields.length >= ELITE_CONFIG.frostMaxFields) {
      this.frostFields.shift()!.view.destroy();
    }
    const d = ELITE_CONFIG.frostRadius * 2;
    const view = this.scene.add.image(x, y, 'elite-frost-field').setDisplaySize(d, d).setDepth(4).setAlpha(0.75);
    this.frostFields.push({ x, y, remainingMs: ELITE_CONFIG.frostDurationMs, view });
  }

  private spawnDelayedBlast(x: number, y: number, radius: number, damage: number, totalMs: number, color: number): void {
    if (this.delayedBlasts.length >= 6) {
      this.delayedBlasts.shift()!.view.destroy();
    }
    const d = radius * 2;
    const view = this.scene.add.image(x, y, 'elite-pulse-ring').setDisplaySize(d, d).setTint(color).setDepth(6).setAlpha(0.35);
    this.delayedBlasts.push({ x, y, radius, damage, remainingMs: totalMs, totalMs, color, view });
  }

  private spawnPulse(x: number, y: number, radius: number, color: number, life: number): void {
    if (this.pulses.length >= 10) {
      this.pulses.shift()!.view.destroy();
    }
    const view = this.scene.add
      .image(x, y, 'elite-pulse-ring')
      .setTint(color)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(radius, radius)
      .setDepth(11);
    this.pulses.push({ view, age: 0, life, radius });
  }

  reset(): void {
    for (const s of this.states.values()) {
      s.windupView?.destroy();
      s.blinkMark?.destroy();
    }
    this.states.clear();
    for (const m of this.moltenTrails) m.view.destroy();
    this.moltenTrails.length = 0;
    for (const f of this.frostFields) f.view.destroy();
    this.frostFields.length = 0;
    for (const b of this.delayedBlasts) b.view.destroy();
    this.delayedBlasts.length = 0;
    for (const p of this.pulses) p.view.destroy();
    this.pulses.length = 0;
    this.moltenTickMs = 0;
    this.elapsed = 0;
  }
}
