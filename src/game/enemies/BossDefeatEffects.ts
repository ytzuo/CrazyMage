import type Phaser from 'phaser';
import { FOUNDRY_ART, enemyArtScale } from '../art/CharacterSpecs';
import { addSpriteImage } from '../art/SpriteAtlas';
import { audioFor } from '../audio/GameAudio';
import type { CombatEffects } from '../effects/CombatEffects';
import { BOSS_DEFEAT, BossDefeatTimeline } from './BossDefeat';
import type { BossKind } from './bossHud';

interface ActiveDefeat {
  kind: BossKind;
  x: number;
  y: number;
  radius: number;
  scale: number;
  color: number;
  view: Phaser.GameObjects.Container;
  parts: Phaser.GameObjects.Image[];
  timeline: BossDefeatTimeline;
}

const BOSS_DEFEAT_COLOR: Readonly<Record<BossKind, number>> = {
  boss: 0xff7043,
  weaver: 0xeb7aff,
  astrolabe: 0x53f0c0,
  foundry: 0xffa552,
};

const reducedMotionMedia =
  typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null : null;
const isReducedMotion = (): boolean => !!reducedMotionMedia?.matches;

/** Purely cosmetic, bounded (<= 4 concurrent, <= 1100 ms active time) multi-part Boss defeat animations.
 * Reuses cached Boss Rig part textures and CombatEffects 96-mote budget; zero new textures or DOM nodes.
 */
export class BossDefeatEffects {
  private items: ActiveDefeat[] = [];

  constructor(private scene: Phaser.Scene, private effects: CombatEffects) {}

  get active(): boolean {
    return this.items.length > 0;
  }

  get count(): number {
    return this.items.length;
  }

  get latest(): { kind: BossKind; x: number; y: number } | null {
    const last = this.items.at(-1);
    return last ? { kind: last.kind, x: last.x, y: last.y } : null;
  }

  spawn(kind: BossKind, x: number, y: number, radius: number): void {
    while (this.items.length >= BOSS_DEFEAT.maxConcurrent) {
      this.items.shift()!.view.destroy();
    }
    const reduced = isReducedMotion();
    const view = this.scene.add.container(x, y).setDepth(10);
    const parts = this.buildParts(kind, view);
    const scale = kind === 'boss' ? enemyArtScale('boss', radius) : kind === 'weaver' ? radius / 40 : radius / 64;
    const color = BOSS_DEFEAT_COLOR[kind];
    const item: ActiveDefeat = {
      kind,
      x,
      y,
      radius,
      scale,
      color,
      view,
      parts,
      timeline: new BossDefeatTimeline(reduced),
    };
    this.items.push(item);
    this.pose(item, 0);
    this.effects.bossDefeatSpark(x, y, color, radius);
    this.effects.shake(110, 0.0032);
    audioFor(this.scene)?.play('shield_break', { volume: 0.34, gap: 0.1, priority: 2 });
  }

  update(delta: number): void {
    if (delta <= 0 || !this.items.length) return;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      const tick = item.timeline.step(delta);
      if (tick.sparks > 0) {
        const jx = (i % 2 === 0 ? 1 : -1) * item.radius * 0.35 * (tick.progress > 0.35 ? -1 : 1);
        const jy = -item.radius * 0.25;
        this.effects.bossDefeatSpark(item.x + jx, item.y + jy, item.color, item.radius);
        this.effects.shake(80, 0.0024);
        audioFor(this.scene)?.play('shield_break', { volume: 0.26, gap: 0.12, priority: 2 });
      }
      if (tick.detonated) {
        this.triggerDetonation(item);
      }
      if (tick.completed) {
        item.view.destroy();
        this.items.splice(i, 1);
        continue;
      }
      this.pose(item, tick.progress);
    }
  }

  reset(): void {
    for (const item of this.items) item.view.destroy();
    this.items.length = 0;
  }

  private triggerDetonation(item: ActiveDefeat): void {
    this.effects.bossDefeatBlast(item.x, item.y, item.color, item.radius);
    this.effects.shake(210, 0.0055);
    const audio = audioFor(this.scene);
    if (!audio) return;
    if (item.kind === 'boss' || item.kind === 'foundry') {
      audio.play('fire_ultimate', { volume: 0.56, gap: 0.15, priority: 3 });
    } else if (item.kind === 'weaver') {
      audio.play('lightning_discharge', { volume: 0.52, gap: 0.15, priority: 3 });
    } else {
      audio.play('ice_shatter', { volume: 0.52, gap: 0.15, priority: 3 });
      audio.play('shield_break', { volume: 0.42, gap: 0.15, priority: 3 });
    }
  }

  private buildParts(kind: BossKind, view: Phaser.GameObjects.Container): Phaser.GameObjects.Image[] {
    const make = (key: string) => addSpriteImage(this.scene, 0, 0, key);
    let parts: Phaser.GameObjects.Image[];
    if (kind === 'boss') {
      parts = [
        make('guardian-leg-left').setOrigin(0.5, 0),
        make('guardian-leg-right').setOrigin(0.5, 0),
        make('guardian-arm-left-enraged').setOrigin(0.5, 0.125),
        make('guardian-arm-right-enraged').setOrigin(0.5, 0.125),
        make('guardian-torso-enraged'),
        make('guardian-core'),
        make('guardian-plate-left'),
        make('guardian-plate-right'),
      ];
    } else if (kind === 'weaver') {
      parts = [
        ...[0, 1, 2, 3, 4, 5].map(() => make('weaver-arm')),
        ...[0, 1, 2].map(() => make('weaver-fragment')),
        make('weaver-torso-enraged'),
        make('weaver-core'),
      ];
    } else if (kind === 'foundry') {
      parts = [make(FOUNDRY_ART.enraged)];
    } else {
      parts = [
        make('astro-outer-top-enraged').setOrigin(0.5, 1),
        make('astro-outer-bottom-enraged').setOrigin(0.5, 0),
        make('astro-inner-enraged'),
        make('astro-torso-enraged'),
        make('astro-core-enraged'),
        ...[0, 1, 2, 3].map(() => make('astro-needle-enraged')),
      ];
    }
    view.add(parts);
    return parts;
  }

  private pose(item: ActiveDefeat, p: number): void {
    const reduced = item.timeline.reducedMotion;
    const flash = !reduced && p < BOSS_DEFEAT.detonateProgress && Math.floor(p * 26) % 2 === 0;
    const hotTint = p >= 0.48 ? 0xfff3d4 : item.color;
    for (const part of item.parts) {
      if (flash) part.setTintFill(hotTint);
      else part.clearTint();
    }
    if (item.kind === 'boss') this.poseGuardian(item, p, reduced);
    else if (item.kind === 'weaver') this.poseWeaver(item, p, reduced);
    else if (item.kind === 'foundry') {
      item.parts[0].setScale(item.radius / 108 * (1 - p * 0.18)).setAlpha(1 - p);
    } else this.poseAstrolabe(item, p, reduced);
  }

  private poseGuardian(item: ActiveDefeat, p: number, reduced: boolean): void {
    const s = item.scale;
    const [legL, legR, armL, armR, torso, core, plateL, plateR] = item.parts;
    const jitter = !reduced && p < 0.72 ? Math.sin(p * 115) * (3 + p * 6) : 0;
    const burst = p > 0.72 ? (p - 0.72) / 0.28 : 0;
    const easeBurst = 1 - (1 - burst) ** 2;
    const alpha = reduced ? Math.max(0, 1 - p) : p > 0.72 ? Math.max(0, 1 - burst * 1.15) : 1;

    const sink = p < 0.42 ? 0 : Math.min(1, (p - 0.42) / 0.3) * 14;
    const plateOpen = Math.min(1, p / 0.42) * 34 + easeBurst * 54;
    const coreScale = p < 0.72 ? 1 + (p / 0.72) * 0.75 + Math.sin(p * 65) * 0.08 : 1.75 + easeBurst * 1.4;

    torso.setPosition(jitter, -3 + sink - easeBurst * 16).setScale(s * (1 - easeBurst * 0.22)).setRotation(easeBurst * 0.24).setAlpha(alpha);
    legL.setPosition(-21 * s - easeBurst * 42 + jitter * 0.5, 16 * s + sink + easeBurst * 26).setScale(s).setRotation(-easeBurst * 0.75).setAlpha(alpha);
    legR.setPosition(21 * s + easeBurst * 42 + jitter * 0.5, 16 * s + sink + easeBurst * 28).setScale(s).setRotation(easeBurst * 0.7).setAlpha(alpha);
    armL.setPosition(-42 * s - easeBurst * 74 + jitter, -25 * s + sink - easeBurst * 18).setScale(s * 1.12).setRotation(-0.35 - sink * 0.03 - easeBurst * 1.5).setAlpha(alpha);
    armR.setPosition(43 * s + easeBurst * 76 + jitter, -23 * s + sink - easeBurst * 14).setScale(s).setRotation(0.35 + sink * 0.03 + easeBurst * 1.4).setAlpha(alpha);
    core.setPosition(jitter * 0.4, 1 + sink * 0.7).setScale(s * coreScale).setAlpha(Math.max(0, 1 - burst * 1.35));
    plateL.setPosition((-9 - plateOpen) * s + jitter, 2 * s + sink - easeBurst * 24).setScale(s).setRotation(-0.9 * Math.min(1, p / 0.42) - easeBurst * 1.7).setAlpha(alpha);
    plateR.setPosition((9 + plateOpen) * s + jitter, 2 * s + sink - easeBurst * 20).setScale(s).setRotation(0.9 * Math.min(1, p / 0.42) + easeBurst * 1.65).setAlpha(alpha);
  }

  private poseWeaver(item: ActiveDefeat, p: number, reduced: boolean): void {
    const s = item.scale;
    const torso = item.parts[9];
    const core = item.parts[10];
    const burst = p > 0.72 ? (p - 0.72) / 0.28 : 0;
    const easeBurst = 1 - (1 - burst) ** 2;
    const alpha = reduced ? Math.max(0, 1 - p) : p > 0.72 ? Math.max(0, 1 - burst * 1.1) : 1;

    // 0..0.40 chaotic arm thrash -> 0.40..0.72 horizontal void-slit implosion -> 0.72..1.00 snap tear
    const implode = p < 0.4 ? 0 : Math.min(1, (p - 0.4) / 0.32);
    const sx = reduced ? 1 - p * 0.4 : p < 0.72 ? 1 - implode * 0.94 : Math.max(0.015, 0.06 * (1 - easeBurst));
    const sy = reduced ? 1 : p < 0.72 ? 1 + implode * 0.32 : 1.32 + easeBurst * 0.65;
    const jitter = !reduced && p < 0.72 ? Math.sin(p * 130) * (1 - implode * 0.5) * 6 : 0;

    torso.setPosition(jitter, -15).setScale(s * sx, s * sy).setRotation(0).setAlpha(alpha);
    core.setPosition(jitter * 0.3, -6).setScale(s * (0.85 + implode * 1.1 + easeBurst * 1.3)).setAlpha(Math.max(0, 1 - burst * 1.25));

    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const arm = item.parts[i];
      const thrash = Math.sin(p * 42 + i * 1.7) * 0.45 * (1 - implode);
      const pullX = side * 20 * s * (1 - implode * 0.85) + side * easeBurst * (62 + row * 18);
      const pullY = (-42 + row * 18) * s + (row - 1) * easeBurst * 36;
      arm
        .setOrigin(side < 0 ? 0.85 : 0.15, 0.5)
        .setFlipX(side < 0)
        .setPosition(pullX + jitter, pullY)
        .setScale(s * (p < 0.72 ? Math.max(0.2, sx) : 0.85), s)
        .setRotation(side * ((row - 1) * 0.45 - 0.55 + thrash + easeBurst * 1.4))
        .setAlpha(alpha * (p < 0.72 ? 1 - implode * 0.35 : 1));
    }

    for (let i = 0; i < 3; i++) {
      const frag = item.parts[6 + i];
      const baseX = (i - 1) * 25 * s;
      const baseY = (37 + (i % 2) * 11) * s;
      const flare = p < 0.4 ? (p / 0.4) * 26 : (1 - implode) * 26;
      const fx = baseX * (1 - implode * 0.75) + (i - 1) * (flare + easeBurst * 74);
      const fy = baseY * (1 - implode * 0.65) + easeBurst * (42 + (i % 2) * 24);
      frag.setPosition(fx + jitter * 0.5, fy).setScale(s * 0.8).setRotation((i - 1) * 0.4 + p * 6 * (i - 1 || 1)).setAlpha(alpha);
    }
  }

  private poseAstrolabe(item: ActiveDefeat, p: number, reduced: boolean): void {
    const s = item.scale;
    const cy = -8;
    const [outerTop, outerBottom, innerRing, torso, core] = item.parts;
    const burst = p > 0.72 ? (p - 0.72) / 0.28 : 0;
    const easeBurst = 1 - (1 - burst) ** 2;
    const alpha = reduced ? Math.max(0, 1 - p) : p > 0.72 ? Math.max(0, 1 - burst * 1.12) : 1;
    const jitter = !reduced && p < 0.72 ? Math.sin(p * 120) * (2.5 + p * 4.5) : 0;

    // Opposite of entrance lock-in: outer halves decouple & spin wild, needles fling tangentially
    const spinP = Math.min(1, p / 0.72);
    const outerRot = spinP * spinP * Math.PI * 2.1 + easeBurst * 1.2;
    const innerRot = -spinP * spinP * Math.PI * 3.4 - easeBurst * 1.8;
    const splitGap = (4 + spinP * 32 + easeBurst * 68) * s;
    const sinR = Math.sin(outerRot), cosR = Math.cos(outerRot);

    outerTop.setPosition(sinR * splitGap + jitter * 0.6, cy - cosR * splitGap).setScale(s).setRotation(outerRot).setAlpha(alpha);
    outerBottom.setPosition(-sinR * splitGap - jitter * 0.6, cy + cosR * splitGap).setScale(s).setRotation(outerRot).setAlpha(alpha);
    innerRing.setPosition(jitter * 0.5, cy + easeBurst * 14).setScale(s * (1 + easeBurst * 0.28)).setRotation(innerRot).setAlpha(alpha);
    torso.setPosition(jitter * 0.4, cy).setScale(s * (1 - easeBurst * 0.35)).setRotation(easeBurst * 0.35).setAlpha(alpha);
    core.setPosition(0, cy).setScale(s * (1 + spinP * 0.8 + easeBurst * 1.5)).setRotation(innerRot * 0.4).setAlpha(Math.max(0, 1 - burst * 1.3));

    const needleDist = (66 + spinP * 44 + easeBurst * 105) * s;
    for (let i = 0; i < 4; i++) {
      const needle = item.parts[5 + i];
      const a = (i * Math.PI) / 2 + Math.PI / 4 + outerRot * 0.65;
      needle
        .setPosition(Math.cos(a) * needleDist, cy + Math.sin(a) * needleDist)
        .setScale(s * 0.88)
        .setRotation(a + Math.PI / 2 + easeBurst * 2.6)
        .setAlpha(alpha);
    }
  }
}
