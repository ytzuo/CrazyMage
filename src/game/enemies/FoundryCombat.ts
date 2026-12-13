import { bossFreezeCooldownMs, bossRestMs, enragedWarningMs } from './difficulty';
import Phaser from 'phaser';
import { FOUNDRY_ATTACK_ART, foundryWarningAlpha, prepareFoundryAttackTextures } from '../art/FoundryAttackTextures';
import { audioFor } from '../audio/GameAudio';
import type { CircleObstacle } from '../combat/collision';
import { ARENA, PLAYER } from '../config';
import type { CombatEffects } from '../effects/CombatEffects';
import type { Player } from '../entities/Player';
import type { Enemy } from './EnemySystem';
import { FoundryRig } from './FoundryRig';
import {
  advanceFoundryGroundAttack, createFoundryGroundAttack, destroyFoundryGroundAttack, type FoundryGroundAttack,
} from './FoundryGroundAttacks';
import {
  FOUNDRY, foundryAnvils, foundryFlowHits, foundryMove, foundryRay,
  type FoundryMove, type FoundryPoint, type FoundryRay,
} from './FoundryRules';

type Phase = 'drop' | 'aim' | 'warning' | 'burst' | 'repeat' | 'stomp' | 'stomp-burst';
interface FurnaceAttack {
  kind: 'flow' | 'stomp';
  phase: Phase;
  wait: number;
  warningTotal: number;
  angle: number;
  enraged: boolean;
  shot: number;
  ray: FoundryRay | null;
  anvils: CircleObstacle[];
  anvilViews: Phaser.GameObjects.Image[];
  markers: Phaser.GameObjects.Image[];
  hazard: Phaser.GameObjects.Image | null;
}
type Attack = FurnaceAttack | FoundryGroundAttack;
interface Fight {
  enemy: Enemy;
  rig: FoundryRig;
  attack: Attack | null;
  last: FoundryMove | null;
}

export class FoundryCombat {
  private readonly fights = new Map<number, Fight>();
  private activeAttacks = 0;
  private readonly solidAnvils: CircleObstacle[] = [];

  constructor(private readonly scene: Phaser.Scene, private readonly effects?: CombatEffects) {}

  get rigCount(): number { return this.fights.size; }
  get movementBlockers(): readonly CircleObstacle[] { return this.solidAnvils; }

  attach(enemy: Enemy): void {
    if (this.fights.has(enemy.id)) return;
    prepareFoundryAttackTextures(this.scene);
    this.fights.set(enemy.id, { enemy, rig: new FoundryRig(this.scene, enemy), attack: null, last: null });
    enemy.cooldown = FOUNDRY.initialRest;
  }

  inspect(id: number) {
    const fight = this.fights.get(id);
    if (!fight) return null;
    const attack = fight.attack;
    if (attack?.kind === 'wave' || attack?.kind === 'slag') {
      const wave = attack.kind === 'wave';
      return {
        phase: wave ? (attack.wait > 0 ? 'wave-warning' : 'wave-active') : 'slag',
        last: fight.last,
        anvils: 0, shot: wave ? attack.launched : 0, blocked: false, wait: attack.wait,
        groundZones: wave ? attack.fronts.length + Number(!!attack.warning) : attack.zones.length,
        slagLocked: wave ? 0 : attack.total - attack.remaining,
        slagActive: wave ? 0 : attack.zones.reduce((count, zone) => count + Number(zone.landed), 0),
      };
    }
    return {
      phase: attack?.phase ?? 'idle',
      last: fight.last,
      anvils: attack?.anvils.length ?? 0,
      shot: attack?.shot ?? 0,
      wait: attack?.wait ?? 0,
      blocked: attack?.ray?.blockedBy != null,
      groundZones: 0, slagLocked: 0, slagActive: 0,
    };
  }

  blockingAnvil(id: number): FoundryPoint | undefined {
    const attack = this.fights.get(id)?.attack;
    if (attack?.kind === 'flow' && attack.phase !== 'drop') return attack.anvils[0];
  }

  beginDemo(enemy: Enemy, player: Player, move: FoundryMove): boolean {
    const fight = this.fights.get(enemy.id);
    return !!fight && this.begin(fight, player.view, move);
  }

  update(enemy: Enemy, delta: number, player: Player): void {
    const fight = this.fights.get(enemy.id);
    if (!fight || delta <= 0) return;
    if (fight.attack) {
      const running = fight.attack;
      if (running.kind === 'wave' || running.kind === 'slag') {
        if (advanceFoundryGroundAttack(this.scene, running, enemy, player, delta, this.effects)) this.cancel(enemy.id);
        else if (running.kind === 'wave') enemy.windup = running.wait;
      } else this.advanceAttack(fight, running, delta, player);
      const attack = fight.attack;
      const angle = attack?.kind === 'wave' ? attack.path.angle : attack?.angle;
      const dx = angle === undefined ? player.view.x - enemy.view.x : Math.cos(angle);
      const dy = angle === undefined ? player.view.y - enemy.view.y : Math.sin(angle);
      fight.rig.advance(delta, 0, 0, dx, dy);
      return;
    }
    enemy.cooldown = Math.max(0, enemy.cooldown - delta);
    const { x, y } = enemy.view;
    const dx = player.view.x - x, dy = player.view.y - y;
    const distance = Math.hypot(dx, dy);
    const move = enemy.cooldown === 0 ? foundryMove(distance, fight.last) : null;
    if (move && (this.begin(fight, player.view, move) || (move === 'wave' && this.begin(fight, player.view, 'slag')))) {
      fight.rig.advance(delta, 0, 0, dx, dy);
      return;
    }
    if (distance > FOUNDRY.loiterRange) {
      const step = Math.min(distance - FOUNDRY.loiterRange, enemy.spec.speed * (1 - enemy.slow.strength) * delta / 1000);
      const margin = ARENA.inset + enemy.spec.radius;
      enemy.view.setPosition(
        Phaser.Math.Clamp(x + dx / distance * step, margin, ARENA.width - margin),
        Phaser.Math.Clamp(y + dy / distance * step, margin, ARENA.height - margin),
      );
    }
    fight.rig.advance(delta, enemy.view.x - x, enemy.view.y - y, dx, dy);
  }

  private begin(fight: Fight, target: FoundryPoint, move: FoundryMove): boolean {
    if (fight.attack || this.activeAttacks >= FOUNDRY.maxAttacks) return false;
    const { enemy } = fight;
    if (move === 'wave' || move === 'slag') {
      const ground = createFoundryGroundAttack(this.scene, enemy, target, move);
      if (!ground) return false;
      this.start(fight, ground, move);
      if (ground.kind === 'wave') enemy.windup = ground.wait;
      return true;
    }
    const origin = enemy.view;
    const enraged = enemy.health.current <= enemy.health.maximum / 2;
    const anvils = move === 'flow' ? foundryAnvils(origin, target, this.solidAnvils) ?? [] : [];
    const stompWait = enragedWarningMs(FOUNDRY.stompWarning, enraged);
    const attack: FurnaceAttack = {
      kind: move,
      phase: move === 'flow' ? 'drop' : 'stomp',
      wait: move === 'flow' ? FOUNDRY.dropWarning : stompWait,
      warningTotal: move === 'flow' ? FOUNDRY.dropWarning : stompWait,
      angle: Math.atan2(target.y - origin.y, target.x - origin.x),
      enraged,
      shot: 1, ray: null, anvils, anvilViews: [], markers: [], hazard: null,
    };
    if (move === 'flow') {
      for (const point of anvils) {
        attack.markers.push(this.scene.add.image(point.x, point.y, FOUNDRY_ATTACK_ART.anvilWarning).setDepth(3)
          .setDisplaySize(FOUNDRY.anvilRadius * 2, FOUNDRY.anvilRadius * 2).setAlpha(foundryWarningAlpha(attack.wait, FOUNDRY.dropWarning)));
        attack.anvilViews.push(this.scene.add.image(point.x, point.y, FOUNDRY_ATTACK_ART.anvil)
          .setDepth(8).setScale(0.83).setVisible(false));
      }
    } else {
      attack.hazard = this.scene.add.image(origin.x, origin.y, FOUNDRY_ATTACK_ART.stompWarning).setDepth(3)
        .setDisplaySize(FOUNDRY.stompRadius * 2, FOUNDRY.stompRadius * 2).setAlpha(foundryWarningAlpha(attack.wait, attack.warningTotal));
    }
    this.start(fight, attack, move);
    if (move === 'flow' && anvils.length === 0) this.lockRay(enemy, attack, target);
    else enemy.windup = attack.wait;
    return true;
  }

  private start(fight: Fight, attack: Attack, move: FoundryMove): void {
    fight.attack = attack;
    fight.last = move;
    this.activeAttacks++;
  }

  private advanceAttack(fight: Fight, attack: FurnaceAttack, delta: number, player: Player): void {
    const { enemy } = fight;
    attack.wait = Math.max(0, attack.wait - delta);
    enemy.windup = attack.phase === 'warning' || attack.phase === 'stomp' ? attack.wait : 0;
    if (attack.phase === 'drop') {
      const alpha = foundryWarningAlpha(attack.wait, FOUNDRY.dropWarning);
      for (const marker of attack.markers) marker.setAlpha(alpha);
    } else if (attack.phase === 'warning' || attack.phase === 'stomp') {
      attack.hazard?.setAlpha(foundryWarningAlpha(attack.wait, attack.warningTotal));
    } else if (attack.phase === 'burst' || attack.phase === 'stomp-burst') {
      const fade = attack.wait / FOUNDRY.feedback;
      attack.hazard?.setAlpha(fade ** 0.85);
      const blockedBy = attack.ray?.blockedBy;
      if (blockedBy != null && fade <= 0.68) attack.anvilViews[blockedBy].clearTint();
    }
    if (attack.wait > 0) return;

    // Each update starts at most one new stage, giving every warning its full duration.
    switch (attack.phase) {
      case 'drop':
        for (const marker of attack.markers) marker.destroy();
        attack.markers.length = 0;
        for (let i = attack.anvils.length - 1; i >= 0; i--) {
          const anvil = attack.anvils[i], view = attack.anvilViews[i];
          this.effects?.bossSlam(anvil.x, anvil.y, anvil.radius, 0xd88650, false);
          const occupied = Math.hypot(player.view.x - anvil.x, player.view.y - anvil.y) < anvil.radius + PLAYER.radius
            || this.solidAnvils.some(other => Math.hypot(other.x - anvil.x, other.y - anvil.y) < other.radius + anvil.radius);
          if (occupied) {
            view.destroy();
            attack.anvilViews.splice(i, 1);
            attack.anvils.splice(i, 1);
          } else {
            this.solidAnvils.push(anvil);
            view.setVisible(true);
          }
        }
        attack.phase = 'aim';
        attack.wait = FOUNDRY.baitTime;
        break;
      case 'aim':
      case 'repeat':
        this.lockRay(enemy, attack, player.view);
        break;
      case 'warning':
        this.releaseRay(enemy, attack, player);
        break;
      case 'burst':
        if (attack.enraged && attack.shot === 1) {
          attack.hazard?.destroy();
          attack.hazard = null;
          attack.ray = null;
          attack.shot = 2;
          attack.phase = 'repeat';
          attack.wait = FOUNDRY.repeatPause;
        } else {
          this.cancel(enemy.id);
        }
        break;
      case 'stomp': {
        const { x, y } = enemy.view;
        const radius = attack.shot === 2 ? FOUNDRY.enragedStompRadius : FOUNDRY.stompRadius;
        if (Math.hypot(player.view.x - x, player.view.y - y) <= radius + PLAYER.radius) {
          player.hurt(Math.round(enemy.spec.damage * FOUNDRY.stompDamageScale), x, y);
        }
        attack.hazard?.setTexture(FOUNDRY_ATTACK_ART.stompImpact).setDisplaySize(radius * 2, radius * 2)
          .setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
        this.effects?.bossSlam(x, y, radius, attack.enraged ? 0xff7044 : 0xffa25c, attack.shot === 2);
        attack.phase = 'stomp-burst';
        attack.wait = FOUNDRY.feedback;
        break;
      }
      case 'stomp-burst':
        if (attack.enraged && attack.shot === 1) {
          const { x, y } = enemy.view;
          const nextWait = enragedWarningMs(FOUNDRY.enragedStompWarning, true);
          attack.shot = 2;
          attack.phase = 'stomp';
          attack.wait = enemy.windup = attack.warningTotal = nextWait;
          attack.hazard?.setTexture(FOUNDRY_ATTACK_ART.stompWarning).setBlendMode(Phaser.BlendModes.NORMAL)
            .setPosition(x, y).setDisplaySize(FOUNDRY.enragedStompRadius * 2, FOUNDRY.enragedStompRadius * 2)
            .setAlpha(foundryWarningAlpha(nextWait, nextWait));
        } else {
          this.cancel(enemy.id);
        }
        break;
    }
  }

  private lockRay(enemy: Enemy, attack: FurnaceAttack, target: FoundryPoint): void {
    const { x, y } = enemy.view;
    if (target.x !== x || target.y !== y) attack.angle = Math.atan2(target.y - y, target.x - x);
    const ray = foundryRay(enemy.view, attack.angle, attack.anvils);
    attack.ray = ray;
    const texture = ray.blockedBy === null ? FOUNDRY_ATTACK_ART.warning : FOUNDRY_ATTACK_ART.blockedWarning;
    const warnMs = enragedWarningMs(FOUNDRY.flowWarning, attack.enraged);
    attack.hazard = this.scene.add.image(ray.x, ray.y, texture).setDepth(4)
      .setOrigin(0, 0.5).setDisplaySize(ray.length, FOUNDRY.flowHalfWidth * 2).setRotation(ray.angle)
      .setAlpha(foundryWarningAlpha(warnMs, warnMs));
    attack.phase = 'warning';
    attack.wait = enemy.windup = attack.warningTotal = warnMs;
  }

  private releaseRay(enemy: Enemy, attack: FurnaceAttack, player: Player): void {
    const ray = attack.ray!;
    if (foundryFlowHits(ray, player.view)) player.hurt(enemy.spec.damage, enemy.view.x, enemy.view.y);
    attack.hazard!.setTexture(FOUNDRY_ATTACK_ART.active).setDisplaySize(ray.length, FOUNDRY.flowHalfWidth * 2)
      .setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
    audioFor(this.scene)?.play('fire_embers', { volume: 0.55, gap: 0.15, priority: 3 });
    if (ray.length > 0) this.effects?.bossCrack(ray.x, ray.y, ray.angle, ray.length, attack.enraged);
    if (ray.blockedBy !== null) {
      attack.anvilViews[ray.blockedBy].setTintFill(0xffe7af);
      const hitX = ray.x + Math.cos(ray.angle) * ray.length, hitY = ray.y + Math.sin(ray.angle) * ray.length;
      this.effects?.bossDefeatSpark(hitX, hitY, 0xffc66d, 25);
      audioFor(this.scene)?.play('shield_break', { volume: 0.32, gap: 0.15, priority: 3 });
    }
    attack.phase = 'burst';
    attack.wait = FOUNDRY.feedback;
  }

  pose(enemy: Enemy): void {
    const fight = this.fights.get(enemy.id);
    const attack = fight?.attack;
    const pressure = attack?.kind === 'wave' ? 1 - attack.wait / Math.max(1, attack.warningTotal)
      : attack?.kind === 'flow' && attack.phase === 'warning' ? 1 - attack.wait / Math.max(1, attack.warningTotal) : 0;
    const stomp = attack?.kind === 'stomp' && attack.phase === 'stomp' ? 1 - attack.wait / Math.max(1, attack.warningTotal) : 0;
    fight?.rig.pose(pressure, stomp);
  }

  syncTint(enemy: Enemy): void { this.fights.get(enemy.id)?.rig.syncTint(); }

  cancel(id: number, fromFreeze = false): void {
    const fight = this.fights.get(id);
    const attack = fight?.attack;
    if (!fight || !attack) {
      if (fight && fromFreeze) fight.enemy.cooldown = Math.max(fight.enemy.cooldown, bossFreezeCooldownMs(fight.enemy));
      return;
    }
    if (attack.kind === 'wave' || attack.kind === 'slag') destroyFoundryGroundAttack(attack);
    else {
      for (const marker of attack.markers) marker.destroy();
      for (const anvil of attack.anvilViews) anvil.destroy();
      for (const anvil of attack.anvils) {
        const index = this.solidAnvils.indexOf(anvil);
        if (index !== -1) this.solidAnvils.splice(index, 1);
      }
      attack.hazard?.destroy();
    }
    fight.attack = null;
    fight.enemy.windup = 0;
    fight.enemy.cooldown = fromFreeze ? Math.max(fight.enemy.cooldown, bossFreezeCooldownMs(fight.enemy)) : bossRestMs(fight.enemy);
    this.activeAttacks--;
    if (fight.enemy.view.scene) fight.rig.pose();
  }

  remove(id: number): void {
    this.cancel(id);
    this.fights.get(id)?.rig.destroy();
    this.fights.delete(id);
  }

  reset(): void {
    for (const id of this.fights.keys()) this.remove(id);
  }
}
