import type Phaser from 'phaser';
import {
  ENEMY_ART_RES,
  enemyArmLayout,
  enemyFocusLayout,
  enemyLegLayout,
  LEG_OVERLAP,
  type EnemyArmLayout,
  type EnemyFocusLayout,
} from '../art/EnemyLegTextures';
import { computeEnemyPose, type EnemyPoseOutput } from './enemyAnimation';
import { computeWormSegments, type WormPoseOutput } from './wormAnimation';
import { addSpriteImage, hasSpriteKey, setSpriteKey, spriteKeyOf } from '../art/SpriteAtlas';
import type { EnemyKind } from './roster';
import type { EnemyVariant } from './variants';

/** Distance-driven gait & active-time idle/arm/focus/worm motion. Every sub-image is owned by the enemy container. */
export class EnemyLocomotion {
  readonly legs: Phaser.GameObjects.Image[] = [];
  readonly arms: Phaser.GameObjects.Image[] = [];
  readonly focus: Phaser.GameObjects.Image | null = null;
  readonly wormSegments: Phaser.GameObjects.Image[] = [];
  readonly wormHole: Phaser.GameObjects.Image | null = null;
  phase: number;
  idlePhase: number;
  amount = 0;
  facing = 1;
  private dx = 1;
  private dy = 0;
  private lastFlipX: boolean | null = null;
  private lastTintMode = -1;
  private lastTintTL = 0;
  private lastTintTR = 0;
  private lastTintBL = 0;
  private lastTintBR = 0;
  private readonly layout;
  private readonly armLayout: EnemyArmLayout | null;
  private readonly focusLayout: EnemyFocusLayout | null;
  private readonly shadowBaseScaleX: number;
  private readonly shadowBaseScaleY: number;

  get isWorm(): boolean { return this.wormSegments.length > 0; }

  constructor(
    scene: Phaser.Scene,
    view: Phaser.GameObjects.Container,
    body: Phaser.GameObjects.Image,
    private shadow: Phaser.GameObjects.Image,
    private kind: EnemyKind,
    seed: number,
    private variant: EnemyVariant = 'normal',
  ) {
    this.shadowBaseScaleX = shadow.scaleX;
    this.shadowBaseScaleY = shadow.scaleY;
    this.phase = (seed * 2.39996) % (Math.PI * 2);
    this.idlePhase = (seed * 1.61803) % (Math.PI * 2);
    this.layout = enemyLegLayout(kind);
    this.armLayout = enemyArmLayout(kind);
    this.focusLayout = enemyFocusLayout(kind, variant);
    const key = spriteKeyOf(body);
    if (kind === 'burrower' && hasSpriteKey(scene, `${key}-worm-head`)) {
      const hole = addSpriteImage(scene, 0, 10, 'enemy-worm-hole').setVisible(false);
      this.wormHole = hole;
      // Create 5 segments ordered [0=head, 1..3=seg, 4=tail]; add tail -> head in container so head overlaps cleanly on top!
      const partNames = ['head', 'seg', 'seg', 'seg', 'tail'] as const;
      for (const part of partNames) {
        this.wormSegments.push(addSpriteImage(scene, 0, 0, `${key}-worm-${part}`));
      }
      const bodyIndex = view.getIndex(body);
      view.addAt([hole, ...[...this.wormSegments].reverse()], bodyIndex);
      body.setVisible(false);
      this.applyWormPose(
        body,
        computeWormSegments({
          facing: this.facing,
          aimX: 1,
          idlePhase: this.idlePhase,
          walkPhase: this.phase,
          walkAmount: 0,
          burrowPhase: 'surface',
          phaseProgress: 0,
          flash: 0,
          sizeScale: 1,
        }),
      );
      return;
    }
    if (this.layout) {
      for (const side of ['left', 'right']) this.legs.push(addSpriteImage(scene, 0, 0, `${key}-${side}`).setOrigin(0, 0));
      view.addAt(this.legs, view.getIndex(body));
      setSpriteKey(body, `${key}-torso`);
    }
    if (this.armLayout && hasSpriteKey(scene, `${key}-arm-left`) && hasSpriteKey(scene, `${key}-arm-right`)) {
      for (const side of ['left', 'right']) this.arms.push(addSpriteImage(scene, 0, 0, `${key}-arm-${side}`));
      view.addAt(this.arms, view.getIndex(body) + 1);
    } else if (!this.layout && this.focusLayout && hasSpriteKey(scene, `${key}-torso`) && hasSpriteKey(scene, `${key}-focus`)) {
      const focusImg = addSpriteImage(scene, 0, 0, `${key}-focus`);
      const bodyIndex = view.getIndex(body);
      view.addAt(focusImg, this.focusLayout.behind ? bodyIndex : bodyIndex + 1);
      setSpriteKey(body, `${key}-torso`);
      this.focus = focusImg;
    }
    this.applyPose(
      body,
      computeEnemyPose({
        kind,
        variant,
        baseScale: body.scaleX,
        facing: this.facing,
        aimX: 1,
        aimY: 0,
        idlePhase: this.idlePhase,
        walkPhase: this.phase,
        walkAmount: 0,
        moveDx: 0,
        moveDy: 0,
        charge: 0,
        strike: 0,
        dashing: false,
        flash: 0,
        windupMs: 0,
      }),
    );
  }

  get moveDx(): number { return this.dx; }
  get moveDy(): number { return this.dy; }

  advance(delta: number, dx: number, dy: number): void {
    if (delta <= 0) return;
    this.idlePhase = (this.idlePhase + (delta / 1000) * Math.PI * 2 * 0.55) % (Math.PI * 200);
    const distance = Math.hypot(dx, dy);
    const moving = distance > 0.001;
    const blend = 1 - Math.exp(-delta / (moving ? 65 : 90));
    this.amount += (Number(moving) - this.amount) * blend;
    if (this.amount < 0.001) this.amount = 0;
    if (!moving) return;
    this.dx = dx / distance;
    this.dy = dy / distance;
    if (Math.abs(this.dx) > 0.15) this.facing = this.dx < 0 ? -1 : 1;
    const stride = this.kind === 'swift' ? 58 : this.kind === 'brute' ? 58 : this.kind === 'whirlwind' ? 56 : this.kind === 'burrower' ? 48 : this.kind === 'bomber' ? 46 : 60;
    this.phase = (this.phase + (distance / stride) * Math.PI * 2) % (Math.PI * 2);
  }

  stop(): void { this.amount = 0; }

  setPartsVisible(visible: boolean): void {
    for (const leg of this.legs) leg.setVisible(visible);
    for (const arm of this.arms) arm.setVisible(visible);
    for (const seg of this.wormSegments) seg.setVisible(visible);
    if (!visible) this.wormHole?.setVisible(false);
    this.focus?.setVisible(visible);
    this.shadow.setVisible(visible);
  }

  applyWormPose(body: Phaser.GameObjects.Image, pose: WormPoseOutput): void {
    body.setVisible(false);
    const scaleFactor = 0.52 / ENEMY_ART_RES;
    if (this.wormHole) {
      this.wormHole
        .setVisible(pose.holeVisible)
        .setPosition(pose.holeX, pose.holeY)
        .setScale((0.55 / ENEMY_ART_RES) * pose.holeScale);
    }
    for (let i = 0; i < this.wormSegments.length; i++) {
      const img = this.wormSegments[i];
      const tr = pose.segments[i];
      img
        .setVisible(tr.visible)
        .setPosition(tr.x, tr.y)
        .setRotation(tr.rotation)
        .setScale(tr.scaleX * scaleFactor, tr.scaleY * scaleFactor)
        .setFlipY(tr.flipY);
    }
    this.shadow.setVisible(pose.shadowVisible).setScale(this.shadowBaseScaleX * pose.shadowScaleX, this.shadowBaseScaleY * pose.shadowScaleY);
    this.syncTint(body);
  }

  apply(body: Phaser.GameObjects.Image, attacking: boolean): void {
    this.applyPose(
      body,
      computeEnemyPose({
        kind: this.kind,
        variant: this.variant,
        baseScale: body.scaleX,
        facing: this.facing,
        aimX: this.facing,
        aimY: 0,
        idlePhase: this.idlePhase,
        walkPhase: this.phase,
        walkAmount: this.amount,
        moveDx: this.dx,
        moveDy: this.dy,
        charge: attacking ? 0.5 : 0,
        strike: 0,
        dashing: false,
        flash: 0,
        windupMs: 0,
      }),
    );
  }

  applyPose(body: Phaser.GameObjects.Image, pose: EnemyPoseOutput): void {
    body.setPosition(pose.bodyX, pose.bodyY);
    body.setScale(pose.scaleX, pose.scaleY);
    body.setRotation(pose.rotation);
    body.setFlipX(pose.flipX);

    const flip = pose.flipX ? -1 : 1;
    const cos = Math.cos(pose.rotation);
    const sin = Math.sin(pose.rotation);
    const logicalScaleX = pose.scaleX * ENEMY_ART_RES;
    const logicalScaleY = pose.scaleY * ENEMY_ART_RES;

    const flipChanged = pose.flipX !== this.lastFlipX;
    this.lastFlipX = pose.flipX;

    if (this.layout) {
      const { layout } = this;
      const activeWalk = pose.legsLocked ? 0 : this.amount;
      for (let i = 0; i < 2; i++) {
        const leg = this.legs[i];
        const step = Math.sin(this.phase + i * Math.PI);
        const lift = Math.max(0, Math.cos(this.phase + i * Math.PI)) * activeWalk;
        const pivot = i === 0 ? layout.pivotLeft : layout.pivotRight;
        const spread = (i === 0 ? -1 : 1) * pose.legSpread;
        const x = (pivot - 64 + spread) * flip * logicalScaleX + step * activeWalk * this.dx * pose.legStrideX;
        const y = (layout.y - 64) * logicalScaleY + step * activeWalk * this.dy * pose.legStrideY - lift * pose.legLiftScale;
        if (flipChanged) {
          const origin = (pivot - (i === 0 ? layout.left : layout.right)) / layout.width;
          leg.setOrigin(pose.flipX ? 1 - origin : origin, (LEG_OVERLAP * ENEMY_ART_RES) / leg.height);
          leg.setFlipX(pose.flipX);
        }
        leg.setPosition(body.x + x * cos - y * sin, body.y + x * sin + y * cos + pose.bob);
        leg.setScale(body.scaleX, body.scaleY);
        leg.setRotation(pose.legsLocked ? body.rotation : body.rotation + step * activeWalk * pose.legSwingScale * flip);
      }
    }

    if (this.arms.length === 2 && this.armLayout) {
      const al = this.armLayout;
      for (let i = 0; i < 2; i++) {
        const arm = this.arms[i];
        const isLeft = i === 0;
        const px = isLeft ? al.leftPivotX : al.rightPivotX;
        const py = isLeft ? al.leftPivotY : al.rightPivotY;
        const ax = (px - 64 + (isLeft ? pose.leftArmX : pose.rightArmX)) * flip * logicalScaleX;
        const ay = (py - 64 + (isLeft ? pose.leftArmY : pose.rightArmY)) * logicalScaleY;
        const armRot = (isLeft ? pose.leftArmRotation : pose.rightArmRotation) * flip;
        if (flipChanged) {
          const ox = px / 128;
          const oy = py / 128;
          arm.setOrigin(pose.flipX ? 1 - ox : ox, oy);
          arm.setFlipX(pose.flipX);
        }
        arm.setPosition(body.x + ax * cos - ay * sin, body.y + ax * sin + ay * cos);
        arm.setScale(body.scaleX * pose.armScaleX, body.scaleY * pose.armScaleY);
        arm.setRotation(body.rotation + armRot);
      }
    }

    if (this.focus && this.focusLayout) {
      const lx = (this.focusLayout.pivotX - 64) * flip * logicalScaleX;
      const ly = (this.focusLayout.pivotY - 64) * logicalScaleY;
      if (flipChanged) {
        const ox = this.focusLayout.pivotX / 128;
        const oy = this.focusLayout.pivotY / 128;
        this.focus.setOrigin(pose.flipX ? 1 - ox : ox, oy);
        this.focus.setFlipX(pose.flipX);
      }
      this.focus.setPosition(body.x + lx * cos - ly * sin + pose.focusX, body.y + lx * sin + ly * cos + pose.focusY);
      this.focus.setScale(body.scaleX * pose.focusScaleX, body.scaleY * pose.focusScaleY);
      this.focus.setRotation(body.rotation + pose.focusRotation);
    }

    this.shadow.setScale(this.shadowBaseScaleX * pose.shadowScaleX, this.shadowBaseScaleY * pose.shadowScaleY);
    this.syncTint(body);
  }

  private applyPartTint(img: Phaser.GameObjects.Image, mode: number, tl: number, tr: number, bl: number, br: number): void {
    if (mode === 2) img.setTintFill(tl, tr, bl, br);
    else if (mode === 1) img.setTint(tl, tr, bl, br);
    else img.clearTint();
  }

  syncTint(body: Phaser.GameObjects.Image): void {
    const mode = body.tintFill ? 2 : body.isTinted ? 1 : 0;
    const tl = body.tintTopLeft, tr = body.tintTopRight, bl = body.tintBottomLeft, br = body.tintBottomRight;
    if (mode === this.lastTintMode && (mode === 0 || (tl === this.lastTintTL && tr === this.lastTintTR && bl === this.lastTintBL && br === this.lastTintBR))) {
      return;
    }
    this.lastTintMode = mode;
    this.lastTintTL = tl; this.lastTintTR = tr; this.lastTintBL = bl; this.lastTintBR = br;
    for (let i = 0; i < this.legs.length; i++) this.applyPartTint(this.legs[i], mode, tl, tr, bl, br);
    for (let i = 0; i < this.arms.length; i++) this.applyPartTint(this.arms[i], mode, tl, tr, bl, br);
    for (let i = 0; i < this.wormSegments.length; i++) this.applyPartTint(this.wormSegments[i], mode, tl, tr, bl, br);
    if (this.focus) this.applyPartTint(this.focus, mode, tl, tr, bl, br);
  }
}
