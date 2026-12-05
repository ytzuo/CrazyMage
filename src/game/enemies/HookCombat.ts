import Phaser from 'phaser';
import { ARENA, PLAYER, type Direction } from '../config';
import { segmentCircleHit } from '../combat/collision';
import type { CombatEffects } from '../effects/CombatEffects';
import type { Player } from '../entities/Player';
import type { Enemy } from './EnemySystem';
import { HOOK, hookEndpoint, hookPullTarget } from './HookRules';

interface ActiveHook {
  owner: Enemy;
  tether: boolean;
  stage: 'out' | 'retract' | 'tether';
  damage: number;
  dirX: number;
  dirY: number;
  hx: number;
  hy: number;
  endX: number;
  endY: number;
  grabbed: boolean;
  pullStartX: number;
  pullStartY: number;
  pullTargetX: number;
  pullTargetY: number;
  pullElapsed: number;
  pullDuration: number;
  timer: number;
  hitWait: number;
  chainView: Phaser.GameObjects.Image;
  clawView: Phaser.GameObjects.Image;
}

/** Bounded chain-hook & tripwire-tether controller (hard cap HOOK.maximumHooks = 12).
 * All timers use active game time; freeze, death, clear, and reset immediately release hooks.
 */
export class HookCombat {
  private hooks: ActiveHook[] = [];

  constructor(private scene: Phaser.Scene, private effects?: CombatEffects) {}

  get count(): number { return this.hooks.length; }
  hasActive(ownerId: number): boolean { return this.hooks.some(h => h.owner.id === ownerId); }
  isTethering(ownerId: number): boolean { return this.hooks.some(h => h.owner.id === ownerId && h.stage === 'tether'); }

  launch(owner: Enemy, aim: Direction, damage: number): boolean {
    if (this.hooks.length >= HOOK.maximumHooks || this.hasActive(owner.id)) return false;
    const end = hookEndpoint(owner.view.x, owner.view.y, aim.x, aim.y, HOOK.range);
    if (end.length < 24) return false;
    const tether = owner.variant === 'tether';
    const angle = Math.atan2(end.y - owner.view.y, end.x - owner.view.x);
    const chainTint = tether ? 0x72ebff : 0xffc67d;
    const chainView = this.scene.add.image(owner.view.x, owner.view.y, 'enemy-hook-chain')
      .setOrigin(0, 0.5)
      .setRotation(angle)
      .setDisplaySize(8, 13)
      .setTint(chainTint)
      .setDepth(8)
      .setAlpha(0.92);
    const clawView = this.scene.add.image(owner.view.x, owner.view.y, 'enemy-hook-claw')
      .setRotation(angle)
      .setDisplaySize(34, 34)
      .setTint(tether ? 0xa8f5ff : 0xffe4b8)
      .setDepth(10);
    this.hooks.push({
      owner,
      tether,
      stage: 'out',
      damage,
      dirX: (end.x - owner.view.x) / end.length,
      dirY: (end.y - owner.view.y) / end.length,
      hx: owner.view.x,
      hy: owner.view.y,
      endX: end.x,
      endY: end.y,
      grabbed: false,
      pullStartX: 0,
      pullStartY: 0,
      pullTargetX: 0,
      pullTargetY: 0,
      pullElapsed: 0,
      pullDuration: 220,
      timer: 0,
      hitWait: 0,
      chainView,
      clawView,
    });
    return true;
  }

  update(delta: number, player: Player): void {
    if (delta <= 0 || !this.hooks.length) return;
    const pMargin = ARENA.inset + PLAYER.radius;
    for (let i = this.hooks.length - 1; i >= 0; i--) {
      const h = this.hooks[i];
      if (h.owner.health.dead || h.owner.frozen > 0) {
        this.destroyAt(i);
        continue;
      }
      const ox = h.owner.view.x;
      const oy = h.owner.view.y;

      if (h.stage === 'out') {
        const oldX = h.hx, oldY = h.hy;
        const remX = h.endX - h.hx, remY = h.endY - h.hy;
        const remDist = Math.hypot(remX, remY);
        const step = (HOOK.projectileSpeed * delta) / 1000;
        if (step >= remDist) {
          h.hx = h.endX;
          h.hy = h.endY;
        } else {
          h.hx += (remX / remDist) * step;
          h.hy += (remY / remDist) * step;
        }

        if (!player.health.dead && segmentCircleHit(oldX, oldY, h.hx, h.hy, player.view.x, player.view.y, HOOK.hookRadius + PLAYER.radius) !== null) {
          player.hurt(h.damage, h.hx, h.hy);
          const target = hookPullTarget(ox, oy, player.view.x, player.view.y);
          h.grabbed = !player.health.dead;
          h.pullStartX = player.view.x;
          h.pullStartY = player.view.y;
          h.pullTargetX = target.x;
          h.pullTargetY = target.y;
          h.pullElapsed = 0;
          h.pullDuration = Math.max(120, Math.min(280, (Math.hypot(target.x - player.view.x, target.y - player.view.y) / HOOK.retractSpeed) * 1000 + 80));
          h.hx = player.view.x;
          h.hy = player.view.y;
          h.stage = 'retract';
          this.effects?.hit(player.view.x, player.view.y, { x: -h.dirX, y: -h.dirY });
          this.effects?.shake(55, 0.0016);
        } else if (step >= remDist) {
          if (h.tether) {
            h.stage = 'tether';
            h.timer = HOOK.tetherDuration;
            h.hitWait = 0;
            h.chainView.setBlendMode(Phaser.BlendModes.ADD).setTint(0x6cecff).setAlpha(0.95);
            h.clawView.setTint(0x96f6ff);
            this.effects?.bossOrbPulse(h.hx, h.hy, false);
          } else {
            h.stage = 'retract';
          }
        }
      } else if (h.stage === 'tether') {
        h.timer = Math.max(0, h.timer - delta);
        h.hitWait = Math.max(0, h.hitWait - delta);
        const pulse = 0.72 + 0.28 * Math.sin(h.timer * 0.025);
        h.chainView.setAlpha(Math.min(1, h.timer / 240) * pulse);
        if (!player.health.dead && h.hitWait === 0 && segmentCircleHit(ox, oy, h.hx, h.hy, player.view.x, player.view.y, HOOK.tetherHalfWidth + PLAYER.radius) !== null) {
          h.hitWait = HOOK.tetherTickCooldown;
          player.hurt(Math.max(4, Math.round(h.damage * HOOK.tetherDamageScale)), (ox + h.hx) * 0.5, (oy + h.hy) * 0.5);
          this.effects?.hit(player.view.x, player.view.y, { x: 0, y: -1 });
        }
        if (h.timer === 0) {
          h.chainView.setBlendMode(Phaser.BlendModes.NORMAL).setAlpha(0.9);
          h.stage = 'retract';
        }
      } else {
        // Retracting back toward caster; smoothly drag player if grabbed!
        if (h.grabbed && !player.health.dead) {
          h.pullElapsed = Math.min(h.pullDuration, h.pullElapsed + delta);
          const p = h.pullElapsed / h.pullDuration;
          const eased = 1 - (1 - p) ** 2;
          const px = Phaser.Math.Clamp(h.pullStartX + (h.pullTargetX - h.pullStartX) * eased, pMargin, ARENA.width - pMargin);
          const py = Phaser.Math.Clamp(h.pullStartY + (h.pullTargetY - h.pullStartY) * eased, pMargin, ARENA.height - pMargin);
          player.view.setPosition(px, py);
          if (h.pullElapsed >= h.pullDuration) h.grabbed = false;
        }
        const dx = ox - h.hx, dy = oy - h.hy, dist = Math.hypot(dx, dy);
        const step = (HOOK.retractSpeed * delta) / 1000;
        if (dist <= step + 10) {
          this.destroyAt(i);
          continue;
        }
        h.hx += (dx / dist) * step;
        h.hy += (dy / dist) * step;
      }

      // Sync chain & claw visuals
      const len = Math.max(4, Math.hypot(h.hx - ox, h.hy - oy));
      const ang = Math.atan2(h.hy - oy, h.hx - ox);
      const thick = h.stage === 'tether' ? 15 + Math.sin(h.timer * 0.03) * 2.5 : 12;
      h.chainView.setPosition(ox, oy).setRotation(ang).setDisplaySize(len, thick);
      h.clawView.setPosition(h.hx, h.hy).setRotation(ang);
    }
  }

  cancel(ownerId: number): void {
    for (let i = this.hooks.length - 1; i >= 0; i--) {
      if (this.hooks[i].owner.id === ownerId) this.destroyAt(i);
    }
  }

  reset(): void {
    for (let i = this.hooks.length - 1; i >= 0; i--) this.destroyAt(i);
  }

  private destroyAt(index: number): void {
    const h = this.hooks[index];
    h.chainView.destroy();
    h.clawView.destroy();
    this.hooks.splice(index, 1);
  }
}
