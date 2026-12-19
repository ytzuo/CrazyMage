import type Phaser from 'phaser';
import type { Enemy } from './EnemySystem';
import type { AstrolabeMove } from './AstrolabeRules';
import { addSpriteImage, setSpriteKey, spriteKeyOf } from '../art/SpriteAtlas';

export interface AstrolabePose {
  move: AstrolabeMove | null;
  charge: number;
  sweeping: boolean;
  sweepAngle: number;
  venting: boolean;
  enraged: boolean;
}

/** Eight child images (two outer ring halves, inner gyro ring, prism core, four orbital needles).
 * Torso reuses enemy.body; all parts are owned by enemy.view and synced with hit/ice tints.
 */
export class AstrolabeRig {
  readonly parts: Phaser.GameObjects.Image[] = [];
  private time = 0;
  private dial = 0;
  private target = 0;
  private enraged = false;
  private tinted = false;
  private fill = false;
  private tint = 0xffffff;

  constructor(scene: Phaser.Scene, private enemy: Enemy) {
    // Order: [0] outerTop, [1] outerBottom, [2] innerRing, [3] core, [4..7] needles
    const outerTop = addSpriteImage(scene, 0, 0, 'astro-outer-top').setOrigin(0.5, 1);
    const outerBottom = addSpriteImage(scene, 0, 0, 'astro-outer-bottom').setOrigin(0.5, 0);
    const innerRing = addSpriteImage(scene, 0, 0, 'astro-inner');
    const core = addSpriteImage(scene, 0, 0, 'astro-core');
    const needles = [0, 1, 2, 3].map(() => addSpriteImage(scene, 0, 0, 'astro-needle'));
    this.parts.push(outerTop, outerBottom, innerRing, core, ...needles);
    const bodyIndex = enemy.view.getIndex(enemy.body);
    // Rings sit behind torso; core and needles sit above torso.
    enemy.view.addAt([outerTop, outerBottom, innerRing], bodyIndex);
    enemy.view.addAt([core, ...needles], enemy.view.getIndex(enemy.body) + 1);
  }

  advance(delta: number): void {
    this.time = (this.time + delta) % 60000;
    // Follow the shortest arc, including when the sweep crosses ±π.
    const diff = this.target - this.dial;
    this.dial += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-delta / 75));
  }

  pose(state: AstrolabePose): void {
    const e = this.enemy;
    const scale = e.spec.radius / 64;
    const t = this.time / 1000;
    const bob = Math.sin(t * 2.4) * 3.5;

    if (this.enraged !== state.enraged || !spriteKeyOf(e.body).startsWith('astro-torso')) {
      this.enraged = state.enraged;
      const suf = state.enraged ? '-enraged' : '';
      setSpriteKey(e.body, `astro-torso${suf}`);
      setSpriteKey(this.parts[0], `astro-outer-top${suf}`);
      setSpriteKey(this.parts[1], `astro-outer-bottom${suf}`);
      setSpriteKey(this.parts[2], `astro-inner${suf}`);
      setSpriteKey(this.parts[3], `astro-core${suf}`);
      for (let i = 4; i < 8; i++) setSpriteKey(this.parts[i], `astro-needle${suf}`);
    }

    let outerRot = t * (state.enraged ? 0.55 : 0.35);
    let innerRot = -t * (state.enraged ? 1.15 : 0.72);
    let splitGap = state.enraged ? 5.5 + Math.sin(t * 5) * 1.5 : 0;
    let needleDist = 66;
    let coreScale = 1 + Math.sin(t * 5.2) * 0.06;
    let needleRotOffset = 0;

    if (state.venting) {
      splitGap += 10;
      needleDist = 78;
      outerRot = Math.sin(t * 0.8) * 0.12;
      innerRot = -Math.sin(t * 0.8) * 0.2;
      coreScale = 0.92 + Math.sin(t * 3) * 0.04;
    } else if (state.move === 'ring') {
      splitGap += 4 + state.charge * 8;
      needleDist = 56 + state.charge * 20;
      coreScale = 1.04 + state.charge * 0.16;
    } else if (state.move === 'sweep') {
      outerRot = state.sweepAngle;
      innerRot = state.sweeping ? state.sweepAngle : -t * 1.1;
      needleDist = 74;
      needleRotOffset = Math.PI / 2;
      coreScale = 1.05 + (state.sweeping ? 0.1 : state.charge * 0.12);
    } else if (state.move === 'prism') {
      needleDist = 68 + state.charge * 16;
      innerRot = -t * 1.45;
      coreScale = 1.04 + state.charge * 0.14;
    } else if (state.move === 'cross') {
      outerRot = state.sweepAngle;
      splitGap += 6 + state.charge * 10;
      innerRot = -t * 2.4;
      needleDist = 60 + state.charge * 18;
      needleRotOffset = 0;
      coreScale = 1.06 + state.charge * 0.18;
    }

    const cy = -8 + bob;
    const tracking = !state.venting && (state.move === 'sweep' || state.move === 'cross');
    this.target = tracking ? state.sweepAngle + Math.PI / 4 : Math.sin(t * 1.5) * 0.025;
    if (tracking && state.sweeping) this.dial = this.target;
    e.body.setVisible(true).setAlpha(1).setPosition(0, cy).setScale(scale).setRotation(this.dial);

    // Outer ring halves rotate around (0, cy) and separate radially along their local Y axis.
    const sinR = Math.sin(outerRot), cosR = Math.cos(outerRot);
    const gapPx = splitGap * scale;
    this.parts[0]
      .setVisible(true)
      .setAlpha(1)
      .setPosition(sinR * gapPx, cy - cosR * gapPx)
      .setScale(scale)
      .setRotation(outerRot);
    this.parts[1]
      .setVisible(true)
      .setAlpha(1)
      .setPosition(-sinR * gapPx, cy + cosR * gapPx)
      .setScale(scale)
      .setRotation(outerRot);

    this.parts[2].setVisible(true).setAlpha(1).setPosition(0, cy).setScale(scale).setRotation(innerRot);
    this.parts[3]
      .setVisible(true)
      .setPosition(0, cy)
      .setScale(scale * coreScale)
      .setRotation(Math.sin(t * 2.1) * 0.08)
      .setAlpha(0.86 + Math.sin(t * 5.2) * 0.14);

    const activeNeedles = state.move === 'sweep' ? (state.enraged ? 3 : 2) : 4;
    for (let i = 0; i < 4; i++) {
      const needle = this.parts[4 + i];
      if (i >= activeNeedles) {
        needle.setVisible(false);
        continue;
      }
      const a = state.move === 'sweep'
        ? state.sweepAngle + (i * Math.PI * 2) / activeNeedles
        : state.move === 'cross'
          ? state.sweepAngle + (i * Math.PI) / 2
          : (i * Math.PI) / 2 + Math.PI / 4 + t * (state.enraged ? 0.52 : 0.34);
      needle
        .setVisible(true)
        .setAlpha(1)
        .setPosition(Math.cos(a) * needleDist * scale, cy + Math.sin(a) * needleDist * scale)
        .setScale(scale * 0.88)
        .setRotation(a + Math.PI / 2 + needleRotOffset);
    }

    this.syncTint();
  }

  /** Outer ring convergence, fast counter-rotating calibration spin, and crisp lock-in. */
  entrance(progress: number): void {
    const e = this.enemy;
    const scale = e.spec.radius / 64;
    if (!spriteKeyOf(e.body).startsWith('astro-torso')) {
      setSpriteKey(e.body, 'astro-torso');
      setSpriteKey(this.parts[0], 'astro-outer-top');
      setSpriteKey(this.parts[1], 'astro-outer-bottom');
      setSpriteKey(this.parts[2], 'astro-inner');
      setSpriteKey(this.parts[3], 'astro-core');
      for (let i = 4; i < 8; i++) setSpriteKey(this.parts[i], 'astro-needle');
    }
    let splitGap = 0, needleDist = 66, outerRot = 0, innerRot = 0, coreScale = 1, alpha = 1;
    if (progress < 0) {
      splitGap = 24;
      needleDist = 115;
      outerRot = -0.8;
      innerRot = 1.2;
      alpha = 0.45;
    } else if (progress < 0.32) {
      const p = 1 - (1 - progress / 0.32) ** 3;
      splitGap = 24 * (1 - p);
      needleDist = 115 - p * 49;
      outerRot = -0.8 + p * 0.8;
      innerRot = 1.2 - p * 1.2;
    } else if (progress < 0.74) {
      const p = (progress - 0.32) / 0.42;
      const spin = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
      outerRot = spin * Math.PI * 1.5;
      innerRot = -spin * Math.PI * 2.5;
      coreScale = 1 + Math.sin(p * Math.PI) * 0.26;
      needleDist = 66 - Math.sin(p * Math.PI) * 10;
    } else {
      const p = Math.min(1, (progress - 0.74) / 0.26);
      outerRot = Math.PI * 1.5 + p * 0.12;
      innerRot = -Math.PI * 2.5 - p * 0.22;
    }
    const cy = -8;
    e.body.setVisible(true).setAlpha(alpha).setPosition(0, cy).setScale(scale).setRotation(0);
    const sinR = Math.sin(outerRot), cosR = Math.cos(outerRot), gapPx = splitGap * scale;
    this.parts[0].setVisible(true).setAlpha(alpha).setPosition(sinR * gapPx, cy - cosR * gapPx).setScale(scale).setRotation(outerRot);
    this.parts[1].setVisible(true).setAlpha(alpha).setPosition(-sinR * gapPx, cy + cosR * gapPx).setScale(scale).setRotation(outerRot);
    this.parts[2].setVisible(true).setAlpha(alpha).setPosition(0, cy).setScale(scale).setRotation(innerRot);
    this.parts[3].setVisible(true).setAlpha(alpha).setPosition(0, cy).setScale(scale * coreScale).setRotation(0);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4 + outerRot * 0.5;
      this.parts[4 + i]
        .setVisible(true)
        .setAlpha(alpha)
        .setPosition(Math.cos(a) * needleDist * scale, cy + Math.sin(a) * needleDist * scale)
        .setScale(scale * 0.88)
        .setRotation(a + Math.PI / 2);
    }
    this.syncTint();
  }

  syncTint(): void {
    const b = this.enemy.body;
    if (this.tinted === b.isTinted && this.fill === b.tintFill && this.tint === b.tintTopLeft) return;
    this.tinted = b.isTinted;
    this.fill = b.tintFill;
    this.tint = b.tintTopLeft;
    for (const p of this.parts) {
      if (b.tintFill) p.setTintFill(b.tintTopLeft);
      else if (b.isTinted) p.setTint(b.tintTopLeft);
      else p.clearTint();
    }
  }

  destroy(): void {
    for (const p of this.parts) p.destroy();
    this.parts.length = 0;
  }
}
