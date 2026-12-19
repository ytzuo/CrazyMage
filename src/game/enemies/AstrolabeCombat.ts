import { bossFreezeCooldownMs, bossRestMs, enragedWarningMs } from './difficulty';
import Phaser from 'phaser';
import { audioFor } from '../audio/GameAudio';
import { ARENA, PLAYER, type Direction } from '../config';
import { segmentCircleHit } from '../combat/collision';
import type { CombatEffects } from '../effects/CombatEffects';
import type { Player } from '../entities/Player';
import type { Enemy } from './EnemySystem';
import { AstrolabeRig, type AstrolabePose } from './AstrolabeRig';
import { SHARED_PIXEL_KEY } from '../art/SharedPrimitives';
import { addSpriteImage } from '../art/SpriteAtlas';
import {
  ASTROLABE,
  astrolabeAnchorHealth,
  astrolabeAnchorPositions,
  astrolabeAnnulusHit,
  astrolabeCrossStartAngle,
  astrolabeMove,
  astrolabeRay,
  astrolabeSweepStartAngle,
  type AstrolabeMove,
} from './AstrolabeRules';

interface RingZone {
  shape: 'annulus' | 'circle';
  x: number;
  y: number;
  inner: number;
  outer: number;
  wait: number;
  total: number;
  resolved: boolean;
  view: Phaser.GameObjects.Image;
  baseScale: number;
}

interface SweepBeam {
  hitWait: number;
  view: Phaser.GameObjects.Image;
}

interface BeamFade {
  life: number;
  total: number;
  view: Phaser.GameObjects.Image;
  baseScaleY: number;
}

interface PrismRay {
  endX: number;
  endY: number;
  view: Phaser.GameObjects.Image;
}

interface PrismAnchor {
  id: number;
  fight: Fight;
  x: number;
  y: number;
  endX: number;
  endY: number;
  hp: number;
  maxHp: number;
  flash: number;
  view: Phaser.GameObjects.Image;
  barBg: Phaser.GameObjects.Image;
  barFill: Phaser.GameObjects.Image;
  rays: PrismRay[];
}

interface Fight {
  enemy: Enemy;
  rig: AstrolabeRig;
  phase: 'idle' | 'ring' | 'sweep-warning' | 'sweep' | 'prism-drop' | 'prism-aim' | 'cross' | 'vent';
  move: AstrolabeMove | null;
  last: AstrolabeMove | null;
  stage: number;
  enraged: boolean;
  reserved: boolean;
  timer: number;
  total: number;
  angle: number;
  originX: number;
  originY: number;
  sweepAngle: number;
  sweepDir: 1 | -1;
  sweepReversed: boolean;
  zones: RingZone[];
  beams: SweepBeam[];
  cue: Phaser.GameObjects.Image | null;
  anchors: PrismAnchor[];
  fades: BeamFade[];
  pose: AstrolabePose;
}

export interface AnchorHitResult {
  id: number;
  x: number;
  y: number;
  shattered: boolean;
}

/** At most six simultaneous Astrolabe fights (up to 24 breakable prism anchors).
 * Every stage creates follow-ups only after the prior stage finishes; all timers use active game time.
 */
export class AstrolabeCombat {
  private fights = new Map<number, Fight>();
  private anchorById = new Map<number, PrismAnchor>();
  private reserved = 0;
  private nextAnchorId = 1;

  constructor(private scene: Phaser.Scene, private effects?: CombatEffects) {}

  get rigCount(): number { return this.fights.size; }
  get activeCount(): number { return this.reserved; }
  get anchorCount(): number { return this.anchorById.size; }
  get zoneCount(): number {
    let n = 0;
    for (const f of this.fights.values()) n += f.zones.length;
    return n;
  }
  get beamCount(): number {
    let n = 0;
    for (const f of this.fights.values()) {
      n += f.beams.length + f.fades.length;
      for (const a of f.anchors) n += a.rays.length;
    }
    return n;
  }

  attach(enemy: Enemy): void {
    if (this.fights.has(enemy.id)) return;
    const fight: Fight = {
      enemy,
      rig: new AstrolabeRig(this.scene, enemy),
      phase: 'idle',
      move: null,
      last: null,
      stage: 0,
      enraged: false,
      reserved: false,
      timer: 0,
      total: 1,
      angle: 0,
      originX: enemy.view.x,
      originY: enemy.view.y,
      sweepAngle: 0,
      sweepDir: 1,
      sweepReversed: false,
      zones: [],
      beams: [],
      cue: null,
      anchors: [],
      fades: [],
      pose: { move: null, charge: 0, sweeping: false, sweepAngle: 0, venting: false, enraged: false },
    };
    this.fights.set(enemy.id, fight);
    enemy.cooldown = ASTROLABE.initialRest;
    this.pose(enemy);
  }

  inspect(id: number) {
    const f = this.fights.get(id);
    if (!f) return null;
    return {
      phase: f.phase,
      move: f.move,
      last: f.last,
      stage: f.stage,
      timer: f.timer,
      enraged: f.enraged,
      cooldown: f.enemy.cooldown,
      sweepAngle: f.sweepAngle,
      sweepDir: f.sweepDir,
      rigImages: f.rig.parts.length,
      zones: f.zones.map(z => ({ shape: z.shape, x: z.x, y: z.y, inner: z.inner, outer: z.outer, wait: z.wait, resolved: z.resolved })),
      beams: f.beams.length,
      anchors: f.anchors.map(a => ({ id: a.id, x: a.x, y: a.y, endX: a.endX, endY: a.endY, hp: a.hp, maxHp: a.maxHp })),
    };
  }

  /** Expose active breakable prism anchors for Lightning chain targeting using negative IDs. */
  fillAnchorTargets(
    out: { id: number; x: number; y: number }[],
    pool: { id: number; x: number; y: number }[],
    startIndex: number,
  ): number {
    if (!this.anchorById.size) return startIndex;
    let count = startIndex;
    for (const anchor of this.anchorById.values()) {
      if (anchor.hp <= 0) continue;
      let slot = pool[count];
      if (!slot) {
        slot = { id: -anchor.id, x: anchor.x, y: anchor.y };
        pool[count] = slot;
      } else {
        slot.id = -anchor.id;
        slot.x = anchor.x;
        slot.y = anchor.y;
      }
      out[count++] = slot;
    }
    return count;
  }

  /** Damage a single breakable prism anchor by positive anchor ID. */
  hitAnchor(id: number, damage: number, effects?: CombatEffects): AnchorHitResult | null {
    if (damage <= 0 || !this.anchorById.size) return null;
    const anchor = this.anchorById.get(id);
    if (!anchor || anchor.hp <= 0) return null;
    anchor.hp = Math.max(0, anchor.hp - damage);
    const x = anchor.x, y = anchor.y;
    if (anchor.hp <= 0) {
      this.shatterAnchor(anchor, effects);
      return { id, x, y, shattered: true };
    }
    anchor.barFill.setDisplaySize(40 * (anchor.hp / anchor.maxHp), 3);
    anchor.view.setTintFill(0xffe1b6);
    anchor.flash = 100;
    return { id, x, y, shattered: false };
  }

  /** Test a projectile or beam segment against all live breakable prism anchors. */
  damageAnchorsSegment(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    radius: number,
    damage: number,
    hitIds?: Set<number>,
    effects?: CombatEffects,
  ): AnchorHitResult[] {
    if (!this.anchorById.size || damage <= 0) return [];
    const results: AnchorHitResult[] = [];
    for (const anchor of [...this.anchorById.values()]) {
      if (anchor.hp <= 0) continue;
      const key = -anchor.id;
      if (hitIds?.has(key)) continue;
      if (segmentCircleHit(x1, y1, x2, y2, anchor.x, anchor.y, ASTROLABE.anchorRadius + radius) === null) continue;
      hitIds?.add(key);
      const res = this.hitAnchor(anchor.id, damage, effects);
      if (res) results.push(res);
    }
    return results;
  }

  /** Test a circle or forward fan against all live breakable prism anchors. */
  damageAnchorsCircle(
    cx: number,
    cy: number,
    radius: number,
    damage: number,
    effects?: CombatEffects,
    fanAim?: Direction,
    cosHalfAngle = Math.cos((Math.PI * 5) / 18),
  ): number {
    if (!this.anchorById.size || damage <= 0) return 0;
    let hits = 0;
    for (const anchor of [...this.anchorById.values()]) {
      if (anchor.hp <= 0) continue;
      const dx = anchor.x - cx, dy = anchor.y - cy, d = Math.hypot(dx, dy);
      if (d > radius + ASTROLABE.anchorRadius) continue;
      if (fanAim && dx * fanAim.x + dy * fanAim.y < d * cosHalfAngle - ASTROLABE.anchorRadius) continue;
      if (this.hitAnchor(anchor.id, damage, effects)) hits++;
    }
    return hits;
  }

  /** Find earliest anchor contact fraction along a segment (used by Fire E stop-on-contact). */
  earliestAnchorSegment(x1: number, y1: number, x2: number, y2: number, radius: number): number | null {
    if (!this.anchorById.size) return null;
    let earliest: number | null = null;
    for (const anchor of this.anchorById.values()) {
      if (anchor.hp <= 0) continue;
      const t = segmentCircleHit(x1, y1, x2, y2, anchor.x, anchor.y, ASTROLABE.anchorRadius + radius);
      if (t !== null && (earliest === null || t < earliest)) earliest = t;
    }
    return earliest;
  }

  private shatterAnchor(anchor: PrismAnchor, effects?: CombatEffects): void {
    const f = anchor.fight;
    this.anchorById.delete(anchor.id);
    const idx = f.anchors.indexOf(anchor);
    if (idx >= 0) f.anchors.splice(idx, 1);
    anchor.view.destroy();
    anchor.barBg.destroy();
    anchor.barFill.destroy();
    for (const ray of anchor.rays) ray.view.destroy();
    anchor.rays.length = 0;
    effects?.shatter(anchor.x, anchor.y, ASTROLABE.anchorRadius);
    audioFor(this.scene)?.play('shield_break', { volume: 0.45, gap: 0.08, priority: 2 });
    // Reward shattering every prism anchor before discharge by ending the move early into vent.
    if (f.phase === 'prism-aim' && f.anchors.length === 0) {
      this.enterVent(f);
    }
  }

  update(enemy: Enemy, delta: number, player: Player): void {
    const f = this.fights.get(enemy.id);
    if (!f || delta <= 0) return;
    this.recycleFades(f, delta);

    if (f.phase === 'vent') {
      this.recycleResolvedZones(f, delta);
      f.timer = Math.max(0, f.timer - delta);
      enemy.cooldown = Math.max(0, enemy.cooldown - delta);
      if (f.timer === 0) f.phase = 'idle';
      this.releaseIfClear(f);
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'ring') {
      this.updateRing(f, delta, player);
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'sweep-warning') {
      f.timer = Math.max(0, f.timer - delta);
      enemy.windup = f.timer;
      const progress = 1 - f.timer / f.total;
      const alpha = 0.45 + 0.45 * progress;
      for (const b of f.beams) b.view.setAlpha(alpha);
      f.cue?.setAlpha(0.55 + 0.45 * progress).setDisplaySize(48 + Math.sin(f.timer * 0.018) * 6, 48 + Math.sin(f.timer * 0.018) * 6);
      if (f.timer === 0) {
        f.cue?.destroy();
        f.cue = null;
        f.phase = 'sweep';
        f.timer = f.total = ASTROLABE.sweepDuration;
        enemy.windup = 0;
        for (const b of f.beams) b.view.setTexture('astro-beam-active').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
        this.effects?.bossBeamIgnite(enemy.view.x, enemy.view.y, f.sweepAngle, f.enraged);
      }
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'sweep') {
      f.timer = Math.max(0, f.timer - delta);
      if (f.enraged && !f.sweepReversed && f.timer <= f.total * 0.5) {
        f.sweepReversed = true;
        f.sweepDir = f.sweepDir === 1 ? -1 : 1;
        this.effects?.bossBeamIgnite(enemy.view.x, enemy.view.y, f.sweepAngle, true);
      }
      const slowScale = 1 - Math.min(ASTROLABE.sweepSlowCap, enemy.slow.strength);
      const totalArc = f.enraged ? ASTROLABE.sweepEnragedArc : ASTROLABE.sweepArc;
      const stepAngle = f.sweepDir * (totalArc / ASTROLABE.sweepDuration) * delta * slowScale;
      f.sweepAngle += stepAngle;
      const count = f.beams.length;
      const margin = ARENA.inset + ASTROLABE.sweepRadius;
      const beamBreath = 2 + 0.28 * Math.sin(f.timer * 0.024);
      const fadeOut = Math.min(1, f.timer / 200);
      for (let i = 0; i < count; i++) {
        const b = f.beams[i];
        const angle = f.sweepAngle + (i * Math.PI * 2) / count;
        const end = astrolabeRay(enemy.view.x, enemy.view.y, angle, ASTROLABE.sweepLength, margin);
        b.view.setPosition(enemy.view.x, enemy.view.y).setRotation(angle).setDisplaySize(end.length, ASTROLABE.sweepRadius * beamBreath).setAlpha(fadeOut);
        b.hitWait = Math.max(0, b.hitWait - delta);
        if (b.hitWait === 0 && segmentCircleHit(enemy.view.x, enemy.view.y, end.x, end.y, player.view.x, player.view.y, ASTROLABE.sweepRadius + PLAYER.radius) !== null) {
          player.hurt(enemy.spec.damage, enemy.view.x, enemy.view.y);
          b.hitWait = ASTROLABE.sweepHitCooldown;
        }
      }
      if (f.timer === 0) {
        for (const b of f.beams) b.view.destroy();
        f.beams.length = 0;
        this.enterVent(f);
      }
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'prism-drop') {
      f.timer = Math.max(0, f.timer - delta);
      enemy.windup = f.timer;
      const progress = 1 - f.timer / f.total;
      for (const z of f.zones) z.view.setAlpha(0.4 + 0.45 * progress);
      if (f.timer === 0) {
        const anchorHp = astrolabeAnchorHealth(enemy.health.maximum);
        const beamMargin = ARENA.inset + ASTROLABE.prismBeamRadius;
        for (const z of f.zones) {
          if (Math.hypot(player.view.x - z.x, player.view.y - z.y) <= z.outer + PLAYER.radius) {
            player.hurt(enemy.spec.damage, z.x, z.y);
          }
          z.view.setTexture('enemy-impact-detail').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
          this.effects?.bossSlam(z.x, z.y, z.outer, f.enraged ? 0xff7c57 : 0x53f0c0, false);
          z.wait = 0;
          z.resolved = true;
          if (this.anchorById.size < ASTROLABE.maximumAnchors) {
            this.spawnAnchor(f, z.x, z.y, player.view.x, player.view.y, anchorHp, beamMargin);
          }
        }
        enemy.attackTime = 230;
        if (f.anchors.length > 0) {
          f.phase = 'prism-aim';
          f.timer = f.total = enragedWarningMs(ASTROLABE.prismBeamWarning, f.enraged);
          enemy.windup = f.timer;
        } else {
          this.enterVent(f);
        }
      }
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'prism-aim') {
      this.recycleResolvedZones(f, delta);
      if (f.anchors.length === 0) {
        this.enterVent(f);
        f.rig.advance(delta);
        return;
      }
      f.timer = Math.max(0, f.timer - delta);
      enemy.windup = f.timer;
      const progress = 1 - f.timer / f.total;
      const pulseSize = 52 + Math.sin(f.timer * 0.018) * 3.5 * progress;
      for (const a of f.anchors) {
        for (const ray of a.rays) ray.view.setAlpha(0.4 + 0.52 * progress);
        a.view.setDisplaySize(pulseSize, pulseSize);
        if (a.flash > 0) {
          a.flash = Math.max(0, a.flash - delta);
          if (a.flash === 0) a.view.clearTint();
        }
      }
      if (f.timer === 0) {
        for (let idx = 0; idx < f.anchors.length; idx++) {
          const a = f.anchors[idx];
          let anchorHit = false;
          for (const ray of a.rays) {
            if (!anchorHit && segmentCircleHit(a.x, a.y, ray.endX, ray.endY, player.view.x, player.view.y, ASTROLABE.prismBeamRadius + PLAYER.radius) !== null) {
              anchorHit = true;
              player.hurt(enemy.spec.damage, a.x, a.y);
            }
            ray.view.setTexture('astro-beam-active').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
            f.fades.push({ life: ASTROLABE.feedback, total: ASTROLABE.feedback, view: ray.view, baseScaleY: ray.view.scaleY });
          }
          if (idx === 0) this.effects?.bossBeamIgnite(a.x, a.y, Math.atan2(a.endY - a.y, a.endX - a.x), f.enraged);
          else this.effects?.bossSlam(a.x, a.y, 44, f.enraged ? 0xff7c57 : 0x53f0c0, false);
          this.anchorById.delete(a.id);
          a.view.destroy();
          a.barBg.destroy();
          a.barFill.destroy();
          a.rays.length = 0;
        }
        f.anchors.length = 0;
        enemy.attackTime = 230;
        this.enterVent(f);
      }
      f.rig.advance(delta);
      return;
    }

    if (f.phase === 'cross') {
      f.timer = Math.max(0, f.timer - delta);
      enemy.windup = f.timer;
      const progress = 1 - f.timer / f.total;
      const alpha = 0.42 + 0.5 * progress;
      for (const b of f.beams) b.view.setAlpha(alpha);
      if (f.timer === 0) {
        const count = f.beams.length;
        const margin = ARENA.inset + ASTROLABE.crossRadius;
        let hitPlayer = false;
        for (let i = 0; i < count; i++) {
          const b = f.beams[i];
          const angle = f.sweepAngle + (i * Math.PI * 2) / count;
          const end = astrolabeRay(f.originX, f.originY, angle, ASTROLABE.crossLength, margin);
          if (!hitPlayer && segmentCircleHit(f.originX, f.originY, end.x, end.y, player.view.x, player.view.y, ASTROLABE.crossRadius + PLAYER.radius) !== null) {
            hitPlayer = true;
            player.hurt(enemy.spec.damage, f.originX, f.originY);
          }
          b.view.setTexture('astro-beam-active').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
          f.fades.push({ life: ASTROLABE.feedback, total: ASTROLABE.feedback, view: b.view, baseScaleY: b.view.scaleY });
        }
        f.beams.length = 0;
        this.effects?.bossBeamIgnite(f.originX, f.originY, f.sweepAngle, f.enraged);
        enemy.attackTime = 230;
        if (f.stage === 0) {
          f.stage = 1;
          f.sweepAngle += Math.PI / 4;
          this.spawnCrossStage(f, ASTROLABE.crossBeamsNormal, f.sweepAngle, enragedWarningMs(ASTROLABE.crossSecondWarning, f.enraged));
        } else if (f.stage === 1 && f.enraged) {
          f.stage = 2;
          f.sweepAngle += Math.PI / 8;
          this.spawnCrossStage(f, ASTROLABE.crossBeamsEnragedThird, f.sweepAngle, enragedWarningMs(ASTROLABE.crossThirdWarning, true));
        } else {
          this.enterVent(f);
        }
      }
      f.rig.advance(delta);
      return;
    }

    // Idle: rest countdown + gentle mid-range positioning
    this.recycleResolvedZones(f, delta);
    this.releaseIfClear(f);
    enemy.cooldown = Math.max(0, enemy.cooldown - delta);
    const dx = player.view.x - enemy.view.x, dy = player.view.y - enemy.view.y, distance = Math.hypot(dx, dy);
    if (enemy.cooldown === 0 && distance < enemy.spec.range && this.reserved < ASTROLABE.maximumFights) {
      this.begin(f, player);
      f.rig.advance(delta);
      return;
    }
    if (distance > ASTROLABE.preferredMax || distance < ASTROLABE.preferredMin) {
      const targetDist = (ASTROLABE.preferredMin + ASTROLABE.preferredMax) / 2;
      const dir = distance < ASTROLABE.preferredMin ? -1 : 1;
      const step = Math.min(Math.abs(distance - targetDist), (enemy.spec.speed * (1 - enemy.slow.strength) * delta) / 1000);
      const margin = ARENA.inset + enemy.spec.radius;
      if (distance > 0.001) {
        enemy.view.setPosition(
          Math.max(margin, Math.min(ARENA.width - margin, enemy.view.x + (dx / distance) * step * dir)),
          Math.max(margin, Math.min(ARENA.height - margin, enemy.view.y + (dy / distance) * step * dir)),
        );
      }
    }
    f.rig.advance(delta);
  }

  private updateRing(f: Fight, delta: number, player: Player): void {
    const enemy = f.enemy;
    enemy.windup = Math.max(0, enemy.windup - delta);
    let resolvedStage = -1;
    for (let i = f.zones.length - 1; i >= 0; i--) {
      const z = f.zones[i];
      z.wait -= delta;
      if (z.resolved) {
        const fade = Math.max(0, 1 + z.wait / ASTROLABE.feedback);
        z.view.setAlpha(fade).setScale(z.baseScale * (1 + (1 - fade) * 0.1));
        if (z.wait <= -ASTROLABE.feedback) {
          z.view.destroy();
          f.zones.splice(i, 1);
        }
        continue;
      }
      if (z.shape === 'annulus') z.view.rotation += delta * 0.00055;
      z.view.setAlpha(0.42 + 0.46 * (1 - z.wait / z.total));
      if (z.wait > 0) continue;
      const hit = z.shape === 'annulus'
        ? astrolabeAnnulusHit(z.x, z.y, z.inner, z.outer, player.view.x, player.view.y)
        : Math.hypot(player.view.x - z.x, player.view.y - z.y) <= z.outer + PLAYER.radius;
      if (hit) player.hurt(enemy.spec.damage, z.x, z.y);
      z.view.setTexture(z.shape === 'annulus' ? 'astro-annulus-impact' : 'enemy-impact-detail').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
      if (z.shape === 'annulus') this.effects?.bossAnnulusBurst(z.x, z.y, z.inner, z.outer, f.enraged);
      else this.effects?.bossSlam(z.x, z.y, z.outer, f.enraged ? 0xff7c57 : 0x53f0c0, true);
      z.wait = 0;
      z.resolved = true;
      enemy.attackTime = 230;
      resolvedStage = f.stage;
    }

    // Create follow-up stages only after the prior stage finishes so long frames preserve full warnings.
    if (resolvedStage === 0) {
      f.stage = 1;
      const wait = enragedWarningMs(ASTROLABE.ringInnerWarning, f.enraged);
      this.addRingZone(f, 'circle', f.originX, f.originY, 0, ASTROLABE.ringCoreRadius, wait);
      enemy.windup = wait;
    } else if (resolvedStage === 1) {
      if (f.enraged) {
        f.stage = 2;
        const wait = enragedWarningMs(ASTROLABE.ringThirdWarning, true);
        this.addRingZone(f, 'annulus', f.originX, f.originY, ASTROLABE.ringEnragedSafeInner, ASTROLABE.ringEnragedOuterRadius, wait);
        enemy.windup = wait;
      } else {
        this.enterVent(f);
      }
    } else if (resolvedStage === 2) {
      this.enterVent(f);
    }
  }

  private begin(f: Fight, player: Player, forcedMove?: AstrolabeMove): void {
    this.clearVisuals(f);
    if (!f.reserved) {
      f.reserved = true;
      this.reserved++;
    }
    const e = f.enemy;
    const move = forcedMove ?? astrolabeMove(f.last);
    f.move = f.last = move;
    f.stage = 0;
    f.enraged = e.health.current <= e.health.maximum / 2;
    f.sweepReversed = false;
    f.originX = e.view.x;
    f.originY = e.view.y;
    f.angle = Math.atan2(player.view.y - e.view.y, player.view.x - e.view.x);
    e.aim.x = Math.cos(f.angle);
    e.aim.y = Math.sin(f.angle);

    if (move === 'ring') {
      f.phase = 'ring';
      const wait = enragedWarningMs(ASTROLABE.ringOuterWarning, f.enraged);
      this.addRingZone(f, 'annulus', f.originX, f.originY, ASTROLABE.ringSafeInner, ASTROLABE.ringOuterRadius, wait);
      e.windup = wait;
    } else if (move === 'sweep') {
      f.phase = 'sweep-warning';
      f.timer = f.total = enragedWarningMs(ASTROLABE.sweepWarning, f.enraged);
      e.windup = f.timer;
      f.sweepDir = f.sweepDir === 1 ? -1 : 1;
      f.sweepAngle = astrolabeSweepStartAngle(f.angle, f.enraged);
      const count = f.enraged ? 3 : 2;
      const margin = ARENA.inset + ASTROLABE.sweepRadius;
      for (let i = 0; i < count; i++) {
        const angle = f.sweepAngle + (i * Math.PI * 2) / count;
        const end = astrolabeRay(e.view.x, e.view.y, angle, ASTROLABE.sweepLength, margin);
        const view = this.scene.add.image(e.view.x, e.view.y, 'astro-beam-warning')
          .setOrigin(0, 0.5)
          .setRotation(angle)
          .setDisplaySize(end.length, ASTROLABE.sweepRadius * 2)
          .setDepth(7)
          .setAlpha(0.45);
        f.beams.push({ hitWait: 0, view });
      }
      const cueAngle = f.sweepAngle;
      const cueDist = 200;
      const cueX = Math.max(ARENA.inset + 24, Math.min(ARENA.width - ARENA.inset - 24, e.view.x + Math.cos(cueAngle) * cueDist));
      const cueY = Math.max(ARENA.inset + 24, Math.min(ARENA.height - ARENA.inset - 24, e.view.y + Math.sin(cueAngle) * cueDist));
      f.cue = this.scene.add.image(cueX, cueY, 'astro-turn-cue')
        .setDisplaySize(44, 44)
        .setRotation(cueAngle)
        .setFlipY(f.sweepDir < 0)
        .setDepth(8)
        .setAlpha(0.55);
    } else if (move === 'prism') {
      f.phase = 'prism-drop';
      f.timer = f.total = enragedWarningMs(ASTROLABE.anchorDropWarning, f.enraged);
      e.windup = f.timer;
      const count = f.enraged ? ASTROLABE.anchorsEnraged : ASTROLABE.anchorsNormal;
      const points = astrolabeAnchorPositions(player.view.x, player.view.y, count, f.angle + Math.PI / count);
      for (const p of points) {
        this.addRingZone(f, 'circle', p.x, p.y, 0, ASTROLABE.anchorDropRadius, f.timer);
      }
    } else {
      f.phase = 'cross';
      f.sweepAngle = astrolabeCrossStartAngle(f.angle, ASTROLABE.crossBeamsNormal);
      this.spawnCrossStage(f, ASTROLABE.crossBeamsNormal, f.sweepAngle, enragedWarningMs(ASTROLABE.crossWarning, f.enraged));
    }
  }

  private spawnCrossStage(f: Fight, count: number, baseAngle: number, warningMs: number): void {
    for (const b of f.beams) b.view.destroy();
    f.beams.length = 0;
    const e = f.enemy;
    f.originX = e.view.x;
    f.originY = e.view.y;
    f.timer = f.total = warningMs;
    e.windup = warningMs;
    const margin = ARENA.inset + ASTROLABE.crossRadius;
    for (let i = 0; i < count; i++) {
      const angle = baseAngle + (i * Math.PI * 2) / count;
      const end = astrolabeRay(f.originX, f.originY, angle, ASTROLABE.crossLength, margin);
      const view = this.scene.add.image(f.originX, f.originY, 'astro-beam-warning')
        .setOrigin(0, 0.5)
        .setRotation(angle)
        .setDisplaySize(end.length, ASTROLABE.crossRadius * 2)
        .setDepth(7)
        .setAlpha(0.42);
      f.beams.push({ hitWait: 0, view });
    }
  }

  private addRingZone(f: Fight, shape: 'annulus' | 'circle', x: number, y: number, inner: number, outer: number, wait: number): void {
    const key = shape === 'annulus' ? 'astro-annulus-warning' : 'enemy-range-boss';
    const view = this.scene.add.image(x, y, key).setDisplaySize(outer * 2, outer * 2).setRotation((f.zones.length * 2.39996 + x * 0.03) % (Math.PI * 2)).setDepth(7).setAlpha(0.42);
    f.zones.push({ shape, x, y, inner, outer, wait, total: wait, resolved: false, view, baseScale: view.scaleX });
  }

  private spawnAnchor(f: Fight, x: number, y: number, targetX: number, targetY: number, maxHp: number, beamMargin: number): void {
    const id = this.nextAnchorId++;
    const baseAngle = Math.atan2(targetY - y, targetX - x);
    const centerEnd = astrolabeRay(x, y, baseAngle, ASTROLABE.prismBeamLength, beamMargin);
    const rays: PrismRay[] = [];
    for (const offset of [-ASTROLABE.prismBeamForkSpread, ASTROLABE.prismBeamForkSpread]) {
      const angle = baseAngle + offset;
      const end = astrolabeRay(x, y, angle, ASTROLABE.prismBeamLength, beamMargin);
      const beam = this.scene.add.image(x, y, 'astro-beam-warning')
        .setOrigin(0, 0.5)
        .setRotation(angle)
        .setDisplaySize(end.length, ASTROLABE.prismBeamRadius * 2)
        .setDepth(7)
        .setAlpha(0.4);
      rays.push({ endX: end.x, endY: end.y, view: beam });
    }
    const view = addSpriteImage(this.scene, x, y - 4, f.enraged ? 'astro-anchor-enraged' : 'astro-anchor')
      .setDisplaySize(52, 52)
      .setDepth(9);
    const barBg = this.scene.add.image(x, y - 34, SHARED_PIXEL_KEY).setDisplaySize(42, 5).setTint(0x1a1824).setDepth(11);
    const barFill = this.scene.add.image(x - 20, y - 34, SHARED_PIXEL_KEY).setDisplaySize(40, 3).setTint(f.enraged ? 0xff7c57 : 0x53f0c0).setOrigin(0, 0.5).setDepth(11);
    const anchor: PrismAnchor = { id, fight: f, x, y, endX: centerEnd.x, endY: centerEnd.y, hp: maxHp, maxHp, flash: 0, view, barBg, barFill, rays };
    f.anchors.push(anchor);
    this.anchorById.set(id, anchor);
  }

  private enterVent(f: Fight): void {
    f.phase = 'vent';
    f.move = null;
    f.enemy.windup = 0;
    f.timer = f.enraged ? ASTROLABE.enragedVent : ASTROLABE.vent;
    f.enemy.cooldown = bossRestMs(f.enemy);
    this.releaseIfClear(f);
  }

  private recycleResolvedZones(f: Fight, delta: number): void {
    for (let i = f.zones.length - 1; i >= 0; i--) {
      const z = f.zones[i];
      if (!z.resolved) continue;
      z.wait -= delta;
      const fade = Math.max(0, 1 + z.wait / ASTROLABE.feedback);
      z.view.setAlpha(fade).setScale(z.baseScale * (1 + (1 - fade) * 0.1));
      if (z.wait <= -ASTROLABE.feedback) {
        z.view.destroy();
        f.zones.splice(i, 1);
      }
    }
  }

  private recycleFades(f: Fight, delta: number): void {
    for (let i = f.fades.length - 1; i >= 0; i--) {
      const fade = f.fades[i];
      fade.life -= delta;
      if (fade.life <= 0) {
        fade.view.destroy();
        f.fades.splice(i, 1);
      } else {
        const ratio = fade.life / fade.total;
        fade.view.setAlpha(ratio).setScale(fade.view.scaleX, fade.baseScaleY * (0.45 + 0.9 * ratio));
      }
    }
  }

  private releaseIfClear(f: Fight): void {
    if (f.reserved && !f.zones.length && !f.beams.length && !f.cue && !f.anchors.length && !f.fades.length) {
      this.reserved--;
      f.reserved = false;
    }
  }

  pose(enemy: Enemy): void {
    const f = this.fights.get(enemy.id);
    if (!f) return;
    const p = f.pose;
    p.move = f.move;
    p.sweeping = f.phase === 'sweep';
    p.sweepAngle = f.sweepAngle;
    p.venting = f.phase === 'vent';
    p.enraged = enemy.health.current <= enemy.health.maximum / 2;
    if (f.phase === 'ring') {
      const active = f.zones.find(z => !z.resolved);
      p.charge = active ? Math.max(0, Math.min(1, 1 - active.wait / active.total)) : 0;
    } else if (f.phase === 'sweep-warning' || f.phase === 'prism-drop' || f.phase === 'prism-aim' || f.phase === 'cross') {
      p.charge = Math.max(0, Math.min(1, 1 - f.timer / f.total));
    } else {
      p.charge = 0;
    }
    f.rig.pose(p);
  }

  poseEntrance(enemy: Enemy, progress: number): void {
    this.fights.get(enemy.id)?.rig.entrance(progress);
  }

  syncTint(enemy: Enemy): void {
    this.fights.get(enemy.id)?.rig.syncTint();
  }

  private clearVisuals(f: Fight): void {
    for (const z of f.zones) z.view.destroy();
    f.zones.length = 0;
    for (const b of f.beams) b.view.destroy();
    f.beams.length = 0;
    f.cue?.destroy();
    f.cue = null;
    for (const a of f.anchors) {
      this.anchorById.delete(a.id);
      a.view.destroy();
      a.barBg.destroy();
      a.barFill.destroy();
      for (const ray of a.rays) ray.view.destroy();
      a.rays.length = 0;
    }
    f.anchors.length = 0;
    for (const fade of f.fades) fade.view.destroy();
    f.fades.length = 0;
  }

  cancel(id: number, fromFreeze = false): void {
    const f = this.fights.get(id);
    if (!f) return;
    this.clearVisuals(f);
    if (f.reserved) {
      this.reserved--;
      f.reserved = false;
    }
    f.phase = 'idle';
    f.move = null;
    f.enemy.windup = 0;
    f.enemy.cooldown = Math.max(f.enemy.cooldown, fromFreeze ? bossFreezeCooldownMs(f.enemy) : bossRestMs(f.enemy));
  }

  remove(id: number): void {
    const f = this.fights.get(id);
    if (!f) return;
    this.cancel(id);
    f.rig.destroy();
    this.fights.delete(id);
  }

  reset(): void {
    for (const id of [...this.fights.keys()]) this.remove(id);
    this.anchorById.clear();
    this.reserved = 0;
  }
}
