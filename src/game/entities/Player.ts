import { audioFor } from '../audio/GameAudio';
import Phaser from 'phaser';
import { ARENA, PLAYER, type Direction } from '../config';
import { slideCircle, type CircleObstacle } from '../combat/collision';
import { Health } from '../combat/Health';
import { SCHOOL_COLOR } from '../effects/CombatEffects';
import type { School } from '../upgrades/definitions';
import { MAGE_ART, MAGE_LEGS, mageBodyTexture, mageStaffTexture, type CharacterGender } from '../art/CharacterSpecs';
import { prepareSharedPrimitives, SHARED_PIXEL_KEY, SHARED_SHADOW_KEY } from '../art/SharedPrimitives';
import { addSpriteImage, setSpriteKey } from '../art/SpriteAtlas';

export type CastKind = 'basic' | 'skill' | 'ultimate';

const CAST_DURATION: Record<CastKind, number> = { basic: 280, skill: 380, ultimate: 560 };
const TURN_DURATION = 95;
const HURT_DURATION = 240;
const DUST_COUNT = 4;
const PLAYER_MARGIN = ARENA.inset + PLAYER.radius;
const PLAYER_BOUNDS = { minX: PLAYER_MARGIN, minY: PLAYER_MARGIN, maxX: ARENA.width - PLAYER_MARGIN, maxY: ARENA.height - PLAYER_MARGIN };

interface DustPuff {
  sprite: Phaser.GameObjects.Image;
  baseScaleX: number;
  baseScaleY: number;
  age: number;
  life: number;
  vx: number;
  vy: number;
}

export class Player {
  readonly view: Phaser.GameObjects.Container;
  movementBlockers: readonly CircleObstacle[] = [];
  private cape: Phaser.GameObjects.Image;
  private mage: Phaser.GameObjects.Image;
  private head: Phaser.GameObjects.Image;
  private leftArm: Phaser.GameObjects.Image;
  private handGlow: Phaser.GameObjects.Arc;
  private sleeve: Phaser.GameObjects.Image;
  private staff: Phaser.GameObjects.Image;
  private leftLeg: Phaser.GameObjects.Image;
  private rightLeg: Phaser.GameObjects.Image;
  private tintParts: Phaser.GameObjects.Image[];
  private lastAuraMode = -1;
  private lastAuraSchool: School | null = null;
  private school: School = 'fire';
  private gender: CharacterGender = 'male';
  private figure: Phaser.GameObjects.Container;
  private shadow: Phaser.GameObjects.Image;
  private shadowBaseScaleX: number;
  private shadowBaseScaleY: number;
  private aura: Phaser.GameObjects.Arc;
  private wand: Phaser.GameObjects.Container;
  private wandGlow: Phaser.GameObjects.Arc;
  private castRing: Phaser.GameObjects.Arc;
  private dust: DustPuff[] = [];
  private dustCursor = 0;
  private lastStepIndex = 0;

  private castTime = 0;
  private castDuration: number = CAST_DURATION.basic;
  private castKind: CastKind = 'basic';
  private castAim = { x: 1, y: 0 };
  get casting(): boolean { return this.castTime > 0; }

  private facing = 1;
  private turnTime = 0;
  private look = { x: 1, y: 0 };
  get aimDirection(): Direction { return { ...this.look }; }

  private idleTime = 0;
  private idleRestTime = 0;
  private walkTime = 0;
  private moveBlend = 0;
  private moveLeanX = 0;
  distance = 0;
  moving = false;
  readonly velocity = { x: 0, y: 0 };
  readonly health = new Health(PLAYER.health);
  private knockback = { x: 0, y: 0 };
  private flashTime = 0;
  private hurtTime = 0;
  private hurtDir = -1;
  private tinted = false;
  speed: number = PLAYER.speed;
  invulnerable = false;

  constructor(private scene: Phaser.Scene, private onHurt?: (healthLost: number, shieldLost: number) => void) {
    prepareSharedPrimitives(scene);
    this.view = scene.add.container(ARENA.width / 2, ARENA.height / 2).setDepth(10);
    this.aura = scene.add.circle(0, 0, 28, 0x94e3ab, 0.025).setStrokeStyle(1, 0x9be3b4, 0.25);
    this.shadow = scene.add.image(0, 9, SHARED_SHADOW_KEY).setDisplaySize(40, 16).setTint(0x000000).setAlpha(0.35);
    this.shadowBaseScaleX = this.shadow.scaleX;
    this.shadowBaseScaleY = this.shadow.scaleY;

    for (let i = 0; i < DUST_COUNT; i++) {
      const sprite = scene.add.image(0, 12, SHARED_SHADOW_KEY).setDisplaySize(8, 4.5).setTint(0xc8d2be).setAlpha(0).setVisible(false);
      this.dust.push({ sprite, baseScaleX: sprite.scaleX, baseScaleY: sprite.scaleY, age: 0, life: 0, vx: 0, vy: 0 });
    }

    this.figure = scene.add.container(0, -7);
    const bodyKey = mageBodyTexture(this.school, this.gender);
    const s = MAGE_ART.scale;
    const { cape, torso, head, leftArm } = MAGE_ART.pivots;

    this.cape = addSpriteImage(scene, (cape.x - 64) * 0.5, (cape.y - 128) * 0.5, `${bodyKey}-cape`)
      .setOrigin(cape.x / MAGE_ART.width, cape.y / MAGE_ART.height).setScale(s);
    this.leftLeg = addSpriteImage(scene, -6, 19.5, `${bodyKey}-left`)
      .setOrigin(0.5, MAGE_LEGS.overlap / MAGE_LEGS.height).setScale(s);
    this.rightLeg = addSpriteImage(scene, 6.5, 19.5, `${bodyKey}-right`)
      .setOrigin(0.5, MAGE_LEGS.overlap / MAGE_LEGS.height).setScale(s);
    this.mage = addSpriteImage(scene, (torso.x - 64) * 0.5, (torso.y - 128) * 0.5, `${bodyKey}-torso`)
      .setOrigin(torso.x / MAGE_ART.width, torso.y / MAGE_ART.height).setScale(s);
    this.head = addSpriteImage(scene, (head.x - 64) * 0.5, (head.y - 128) * 0.5, `${bodyKey}-head`)
      .setOrigin(head.x / MAGE_ART.width, head.y / MAGE_ART.height).setScale(s);
    this.leftArm = addSpriteImage(scene, (leftArm.x - 64) * 0.5, (leftArm.y - 128) * 0.5, `${bodyKey}-arm`)
      .setOrigin(leftArm.x / MAGE_ART.width, leftArm.y / MAGE_ART.height).setScale(s);
    this.handGlow = scene.add.circle(-14, 9, 6.5, SCHOOL_COLOR[this.school], 0)
      .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);

    this.sleeve = scene.add.image(8, -2, SHARED_PIXEL_KEY).setOrigin(0, 0.5).setDisplaySize(1, 6).setTint(0x292033);
    this.wand = scene.add.container(12, 3).setName('mage-wand');
    this.wandGlow = scene.add.circle(8, -19, 10, SCHOOL_COLOR[this.school], 0.28).setBlendMode(Phaser.BlendModes.ADD);
    this.castRing = scene.add.circle(8, -19, 8, SCHOOL_COLOR[this.school], 0)
      .setStrokeStyle(1.6, 0xfff4d6, 0.9).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.staff = addSpriteImage(scene, 0, 0, mageStaffTexture(this.school)).setScale(s);
    this.wand.add([this.wandGlow, this.castRing, this.staff]);
    this.tintParts = [this.cape, this.mage, this.head, this.leftArm, this.staff, this.leftLeg, this.rightLeg];

    this.figure.add([this.cape, this.leftLeg, this.rightLeg, this.sleeve, this.mage, this.head, this.leftArm, this.handGlow, this.wand]);
    this.view.add([this.aura, this.shadow, ...this.dust.map(d => d.sprite), this.figure]);
    this.pose();
  }

  setGender(gender: CharacterGender): void {
    this.gender = gender;
    this.refreshLimbs();
  }

  setSchool(school: School): void {
    if (this.school !== school) {
      this.school = school;
      this.refreshLimbs();
      setSpriteKey(this.staff, mageStaffTexture(school));
    }
    const color = SCHOOL_COLOR[school];
    this.wandGlow.setFillStyle(color);
    this.handGlow.setFillStyle(color);
    this.castRing.setStrokeStyle(1.6, color, 0.9);
    this.pose();
  }

  moveTo(x: number, y: number): void {
    const bounds = PLAYER_BOUNDS;
    const targetX = Phaser.Math.Clamp(x, bounds.minX, bounds.maxX);
    const targetY = Phaser.Math.Clamp(y, bounds.minY, bounds.maxY);
    if (this.movementBlockers.length === 0) this.view.setPosition(targetX, targetY);
    else slideCircle(this.view, targetX, targetY, PLAYER.radius, this.movementBlockers, bounds);
  }

  update(direction: Direction, delta: number, aim: Direction | null = null): void {
    // Movement never changes the stored casting direction.
    if (aim) {
      const length = Math.hypot(aim.x, aim.y);
      if (length > 0) {
        this.look.x = aim.x / length;
        this.look.y = aim.y / length;
      }
    }
    if (delta === 0) {
      this.velocity.x = 0;
      this.velocity.y = 0;
      this.pose();
      return;
    }
    this.idleTime += delta;
    this.health.update(delta);
    this.castTime = Math.max(0, this.castTime - delta);
    this.flashTime = Math.max(0, this.flashTime - delta);
    this.turnTime = Math.max(0, this.turnTime - delta);
    this.hurtTime = Math.max(0, this.hurtTime - delta);

    const previousX = this.view.x;
    const previousY = this.view.y;
    const step = this.speed * delta / 1000;
    this.moveTo(previousX + direction.x * step + this.knockback.x * delta / 1000,
      previousY + direction.y * step + this.knockback.y * delta / 1000);
    const decay = Math.exp(-delta / 100);
    this.knockback.x *= decay;
    this.knockback.y *= decay;

    const dx = this.view.x - previousX;
    const dy = this.view.y - previousY;
    const traveled = Math.hypot(dx, dy);
    const invSec = 1000 / delta;
    this.velocity.x = dx * invSec;
    this.velocity.y = dy * invSec;
    this.distance += traveled;
    const hasInput = direction.x !== 0 || direction.y !== 0;
    this.moving = traveled > 0.01 && hasInput;

    const facingX = this.casting ? this.castAim.x : aim?.x || direction.x;
    if (facingX !== 0) {
      const nextFacing = Math.sign(facingX);
      if (nextFacing !== this.facing) {
        this.facing = nextFacing;
        this.turnTime = TURN_DURATION;
      }
    }

    if (this.moving) {
      this.idleRestTime = 0;
      const walkStep = Math.min(traveled, Math.hypot(direction.x * step, direction.y * step));
      this.walkTime += walkStep;
      const stepIndex = Math.floor(this.walkTime / 36);
      if (stepIndex !== this.lastStepIndex) {
        this.lastStepIndex = stepIndex;
        this.spawnDust(stepIndex % 2 === 0 ? -5 : 5, -direction.x, -direction.y);
      }
    } else if (this.casting || this.hurtTime > 0) {
      this.idleRestTime = 0;
    } else {
      this.idleRestTime += delta;
    }

    const blendRate = 1 - Math.exp(-delta / 75);
    this.moveBlend += ((this.moving ? 1 : 0) - this.moveBlend) * blendRate;
    const targetLean = this.moving ? direction.x : 0;
    this.moveLeanX += (targetLean - this.moveLeanX) * blendRate;

    this.updateDust(delta, dx, dy);
    this.pose();
  }

  private spawnDust(footX: number, dirX: number, dirY: number): void {
    const puff = this.dust[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dust.length;
    puff.age = 0;
    puff.life = 250;
    puff.vx = dirX * 14;
    puff.vy = dirY * 8 - 6;
    puff.sprite.setPosition(footX * this.facing, 11).setScale(puff.baseScaleX * 0.65, puff.baseScaleY * 0.65).setAlpha(0.36).setVisible(true);
  }

  private updateDust(delta: number, moveDx: number, moveDy: number): void {
    const dt = delta / 1000;
    for (const puff of this.dust) {
      if (puff.life <= 0) continue;
      puff.age += delta;
      if (puff.age >= puff.life) {
        puff.life = 0;
        puff.sprite.setVisible(false);
        continue;
      }
      const t = puff.age / puff.life;
      puff.sprite.x += puff.vx * dt - moveDx;
      puff.sprite.y += puff.vy * dt - moveDy;
      const sc = 0.65 + t * 0.95;
      puff.sprite.setScale(puff.baseScaleX * sc, puff.baseScaleY * sc).setAlpha((1 - t) * 0.34);
    }
  }

  private refreshLimbs(): void {
    const key = mageBodyTexture(this.school, this.gender);
    setSpriteKey(this.cape, `${key}-cape`);
    setSpriteKey(this.mage, `${key}-torso`);
    setSpriteKey(this.head, `${key}-head`);
    setSpriteKey(this.leftArm, `${key}-arm`);
    setSpriteKey(this.leftLeg, `${key}-left`);
    setSpriteKey(this.rightLeg, `${key}-right`);
  }

  /** Successful casts animate the articulated body, arm, cape, and hinged staff; never delay damage. */
  cast(aim: Direction, school: School, kind: CastKind = 'basic'): void {
    const len = Math.hypot(aim.x, aim.y) || 1;
    this.look.x = aim.x / len;
    this.look.y = aim.y / len;
    this.castKind = kind;
    this.castDuration = CAST_DURATION[kind];
    this.castTime = this.castDuration;
    this.idleRestTime = 0;
    this.castAim.x = this.look.x;
    this.castAim.y = this.look.y;
    if (Math.abs(aim.x) > 0.01) {
      const nextFacing = Math.sign(aim.x);
      if (nextFacing !== this.facing) {
        this.facing = nextFacing;
        this.turnTime = TURN_DURATION;
      }
    }
    const color = SCHOOL_COLOR[school];
    this.wandGlow.setFillStyle(color);
    this.handGlow.setFillStyle(color);
    this.castRing.setStrokeStyle(1.6, color, 0.9);
    this.pose();
  }

  private setHitTint(active: boolean): void {
    if (active === this.tinted) return;
    this.tinted = active;
    if (active) {
      for (let i = 0; i < this.tintParts.length; i++) this.tintParts[i].setTintFill(0xffe1d4);
    } else {
      for (let i = 0; i < this.tintParts.length; i++) this.tintParts[i].clearTint();
    }
  }

  private pose(): void {
    const s = MAGE_ART.scale;
    const breath = Math.sin(this.idleTime * 0.0032);
    const breeze = Math.sin(this.idleTime * 0.0024);

    // Periodic layered idle flourishes after standing calmly (>2.6s): glance -> inspect crystal -> arcane hover
    let idleGlance = 0;
    let idleInspect = 0;
    let idleFloat = 0;
    if (!this.moving && !this.casting && this.hurtTime === 0 && this.idleRestTime > 2600) {
      const restElapsed = this.idleRestTime - 2600;
      const cycleMs = 4600;
      const kind = Math.floor(restElapsed / cycleMs) % 3;
      const local = restElapsed % cycleMs;
      if (local < 1450) {
        const w = Math.sin((local / 1450) * Math.PI);
        if (kind === 0) idleGlance = w * Math.sin((local / 1450) * Math.PI * 2);
        else if (kind === 1) idleInspect = w;
        else idleFloat = w;
      }
    }

    // Distance-driven walk cycle (neutral 0 when not moving)
    const stridePhase = this.walkTime * (Math.PI * 2 / 72);
    const swing = this.moving ? Math.sin(stridePhase) : 0;
    const doubleBeat = this.moving ? Math.abs(swing) : 0;
    const walkBob = this.moving ? -doubleBeat * 1.45 : -breath * 0.45 - idleFloat * 2.4;

    // Smooth turn-flip squash (keeps sign strictly = this.facing on frame 1)
    const turnEase = 1 - this.turnTime / TURN_DURATION;
    const turnWidth = this.turnTime > 0 ? 0.72 + 0.28 * Math.sin(turnEase * Math.PI * 0.5) : 1;

    // Hurt recoil curve (purely visual; preserves invulnerability blink & physics)
    const hurtP = this.hurtTime > 0 ? this.hurtTime / HURT_DURATION : 0;
    const hurtKick = Math.sin(hurtP * Math.PI);
    this.setHitTint(this.hurtTime > HURT_DURATION - 90);

    // Cast motion curves differentiated by basic / skill / ultimate
    const p = this.casting ? 1 - this.castTime / this.castDuration : 0;
    let stroke = 0;
    let raise = 0;
    let levitate = 0;
    let slam = 0;
    if (this.casting) {
      if (this.castKind === 'basic') {
        raise = Math.sin(Math.min(1, p * 3.2) * Math.PI * 0.5) * (1 - p);
        stroke = Math.sin(p * Math.PI);
      } else if (this.castKind === 'skill') {
        raise = p < 0.28 ? Math.sin((p / 0.28) * Math.PI * 0.5) : Math.max(0, 1 - (p - 0.28) / 0.45);
        stroke = p < 0.2 ? 0 : Math.sin(Math.min(1, (p - 0.2) / 0.8) * Math.PI);
      } else {
        // Ultimate: graceful levitation + overhead charge (0..0.46), then decisive release slam (0.46..1)
        levitate = Math.sin(Math.min(1, p / 0.72) * Math.PI);
        raise = p < 0.46 ? Math.sin((p / 0.46) * Math.PI * 0.5) : Math.max(0, 1 - (p - 0.46) / 0.3);
        slam = p < 0.42 ? 0 : Math.sin(Math.min(1, (p - 0.42) / 0.58) * Math.PI);
        stroke = Math.max(slam, raise * 0.35);
      }
    }

    const castReach = this.castKind === 'skill' ? 6.2 : this.castKind === 'ultimate' ? 4.5 : 4.2;
    const lungeX = this.castAim.x * stroke * castReach + this.hurtDir * hurtKick * 3.5;
    const lungeY = this.castAim.y * stroke * (castReach * 0.7) - levitate * 8.5;
    const squashX = 1 + stroke * 0.045 + slam * 0.055 - levitate * 0.04 - idleFloat * 0.02 + (doubleBeat - 0.5) * 0.025 * this.moveBlend;
    const squashY = 1 - stroke * 0.04 - slam * 0.06 + levitate * 0.05 + idleFloat * 0.025 + (0.5 - doubleBeat) * 0.025 * this.moveBlend;

    this.figure
      .setPosition(lungeX, -7 + walkBob + lungeY)
      .setScale(this.facing * turnWidth * squashX, squashY);
    this.figure.rotation =
      swing * 0.03 +
      this.facing * this.moveLeanX * 0.065 +
      idleGlance * 0.035 +
      this.facing * this.castAim.x * stroke * (this.castKind === 'skill' ? 0.14 : 0.095) -
      this.hurtDir * hurtKick * 0.16;

    // Articulated torso subtle breathing
    const breathScale = this.moving ? 1 : 1 + breath * 0.018;
    this.mage.setPosition(0, this.moving ? 0 : -breath * 0.3).setScale(s, s * breathScale);

    // Legs: crisp alternating stride when moving, dangling softly during Q levitation, neutral 0 at idle
    const floatLeg = levitate * 0.13;
    const leftLift = this.moving ? Math.max(0, swing) * 2.2 : 0;
    const rightLift = this.moving ? Math.max(0, -swing) * 2.2 : 0;
    this.leftLeg
      .setPosition(-6 - swing * 2.3, 19.5 - walkBob * 0.55 - leftLift + levitate * 1.6)
      .setRotation(swing * 0.21 + floatLeg);
    this.rightLeg
      .setPosition(6.5 + swing * 2.3, 19.5 - walkBob * 0.55 - rightLift + levitate * 1.6)
      .setRotation(-swing * 0.21 - floatLeg);

    // Articulated flowing back cape with breeze, velocity trail & cast whip
    const capeBaseY = (MAGE_ART.pivots.cape.y - 128) * 0.5;
    const capeRot =
      breeze * 0.055 +
      idleFloat * 0.1 +
      this.moveBlend * 0.16 +
      swing * 0.08 +
      stroke * (this.castKind === 'basic' ? 0.14 : 0.28) +
      levitate * 0.12 +
      hurtKick * 0.22;
    this.cape
      .setPosition(-this.moveBlend * 1.2 - stroke * 1.5, capeBaseY)
      .setRotation(capeRot)
      .setScale(s * (1 + this.moveBlend * 0.12 + stroke * 0.14 + breeze * 0.03 + idleFloat * 0.06), s * (1 + levitate * 0.1 + idleFloat * 0.04));

    // Articulated head & wizard hat with aim tracking, secondary bounce, idle glance & cast/hurt tilt
    const headBaseY = (MAGE_ART.pivots.head.y - 128) * 0.5;
    const headBob = this.moving ? -Math.abs(Math.sin(stridePhase - 0.55)) * 0.9 : -Math.sin(this.idleTime * 0.0032 - 0.5) * 0.65;
    const headTilt =
      this.look.y * 0.085 -
      swing * 0.04 +
      idleGlance * 0.13 +
      idleInspect * 0.09 -
      raise * (this.castKind === 'ultimate' ? 0.18 : 0.08) +
      stroke * 0.06 -
      hurtKick * 0.18;
    this.head.setPosition(stroke * 0.8 + idleInspect * 0.6, headBaseY + headBob).setRotation(headTilt);

    // Articulated left bell-sleeve & casting hand
    const armBaseX = (MAGE_ART.pivots.leftArm.x - 64) * 0.5;
    const armBaseY = (MAGE_ART.pivots.leftArm.y - 128) * 0.5;
    const armCastRot =
      this.castKind === 'ultimate'
        ? raise * 1.25 + slam * 0.4
        : this.castKind === 'skill'
          ? raise * 0.82 + stroke * 0.55
          : raise * 0.22 + stroke * 0.34;
    const armRot = (this.moving ? -swing * 0.28 - 0.08 * this.moveBlend : breath * 0.045 + idleFloat * 0.26 + idleGlance * 0.08) + armCastRot - hurtKick * 0.28;
    this.leftArm.setPosition(armBaseX, armBaseY + (this.moving ? 0 : -breath * 0.25)).setRotation(armRot);

    // Arcane casting glow at left hand during E skill / Q ultimate or idle arcane hover
    const handPower = this.casting && this.castKind !== 'basic' ? Math.max(raise, stroke) : idleFloat * 0.45;
    if (handPower > 0.05) {
      const hx = this.leftArm.x - Math.sin(armRot) * 15.5 - Math.cos(armRot) * 5;
      const hy = this.leftArm.y + Math.cos(armRot) * 15.5 - Math.sin(armRot) * 5;
      this.handGlow.setPosition(hx, hy).setScale(0.7 + handPower * 1.05).setAlpha(handPower * 0.65).setVisible(true);
    } else {
      this.handGlow.setVisible(false);
    }

    // Hinged school staff & wand crystal glow + cast ring
    const wandWalkX = -swing * 1.3;
    const wandWalkRot = -swing * 0.075;
    const wandIdleY = this.moving ? 0 : -breath * 1.15 - idleInspect * 3.8 - idleFloat * 3.0;
    const wandIdleRot = this.moving ? wandWalkRot : -idleInspect * 0.22 + idleFloat * 0.09;
    // Keep the grip within reach. Each school accents a different part of the same cast.
    const fire = this.school === 'fire';
    const ice = this.school === 'ice';
    const snap = fire || ice ? 0 : Math.sin(p * Math.PI * 4) * stroke;
    const reach = stroke * (this.castKind === 'skill' ? 7 : 5);
    const lift = raise * (this.castKind === 'ultimate' ? 10 : 7);
    const gripX = 12 + wandWalkX - idleInspect * 1.6 + reach * (ice ? 0.65 : 1) + snap * 1.8;
    const gripY = 3 + wandIdleY - lift - (ice ? stroke * 3 : 0) + slam * 4;
    const tilt = wandIdleRot - raise * (ice ? 0.54 : 0.37)
      + stroke * (fire ? 1.02 : ice ? 0.52 : 0.85) + snap * 0.24 + slam * 0.14;
    this.wand.setPosition(gripX, gripY).setRotation(tilt);
    const dx = gripX - this.sleeve.x, dy = gripY - this.sleeve.y;
    this.sleeve.setRotation(Math.atan2(dy, dx)).setDisplaySize(Math.hypot(dx, dy), 6);

    const idleGlowPulse = 0.26 + breath * 0.04 + idleInspect * 0.34 + idleFloat * 0.28;
    const glowBoost = this.castKind === 'ultimate' ? 1.65 : this.castKind === 'skill' ? 1.35 : 1.15;
    const glowPower = Math.max(stroke, raise * 0.7);
    this.wandGlow
      .setScale(1 + (this.casting ? glowPower * glowBoost : breath * 0.08 + idleInspect * 0.38 + idleFloat * 0.32))
      .setAlpha(this.casting ? Math.min(1, 0.42 + glowPower * 0.58) : Math.min(0.85, idleGlowPulse));

    if (this.casting && (stroke > 0.08 || (this.castKind === 'ultimate' && raise > 0.2))) {
      const ringT = this.castKind === 'ultimate' ? Math.max(raise * 0.6, slam) : stroke;
      this.castRing
        .setScale(0.75 + ringT * (this.castKind === 'ultimate' ? 2.2 : this.castKind === 'skill' ? 1.75 : 1.25))
        .setAlpha(Math.max(0, (1 - p) * 0.75))
        .setVisible(true);
    } else {
      this.castRing.setVisible(false);
    }

    // Ground shadow responds to walk bounce & Q levitation
    const shadowShrink = 1 - levitate * 0.24;
    this.shadow.setScale(this.shadowBaseScaleX * (1 + Math.abs(walkBob) * 0.03) * shadowShrink, this.shadowBaseScaleY * shadowShrink).setAlpha(0.35 - levitate * 0.14);

    const shielded = this.health.shield > 0;
    const lowHp = this.health.current <= this.health.maximum * 0.3;
    const surfing = this.invulnerable;
    this.aura
      .setAlpha(surfing ? 0.95 : this.moving ? 0.78 : 1)
      .setScale(surfing ? 1.32 : this.casting ? 1 + glowPower * (this.castKind === 'ultimate' ? 0.24 : 0.1) : 1 + breath * 0.015);
    const auraMode = surfing ? 4 : this.health.protected ? 3 : shielded ? 2 : lowHp ? 1 : 0;
    if (auraMode !== this.lastAuraMode || (auraMode === 0 && this.lastAuraSchool !== this.school)) {
      this.lastAuraMode = auraMode;
      this.lastAuraSchool = this.school;
      this.aura.setFillStyle(
        surfing ? 0x62fff2 : this.health.protected ? 0xff9b85 : shielded ? 0x82caf5 : lowHp ? 0xff6e5a : SCHOOL_COLOR[this.school],
        surfing ? 0.22 : this.health.protected ? 0.1 : shielded ? 0.065 : lowHp ? 0.06 : 0.035,
      );
      this.aura.setStrokeStyle(
        surfing || this.health.protected || shielded ? 2.2 : 1.3,
        surfing ? 0xcaffff : this.health.protected ? 0xffa18b : shielded ? 0x8ad8ff : lowHp ? 0xff8270 : SCHOOL_COLOR[this.school],
        surfing ? 0.95 : this.health.protected ? 0.9 : shielded ? 0.65 : lowHp ? 0.6 : 0.35,
      );
    }
    this.figure.setAlpha(surfing ? 0.62 : this.health.protected && Math.floor(this.flashTime / 75) % 2 === 0 ? 0.4 : 1);
  }

  hurt(damage: number, sourceX: number, sourceY: number, hazardInterval?: number): boolean {
    if (this.invulnerable) return false;
    const health = this.health.current, shield = this.health.shield;
    if (!this.health.hurt(damage, hazardInterval ?? PLAYER.invulnerability)) return false;
    this.onHurt?.(Math.max(0, health - this.health.current), Math.max(0, shield - this.health.shield));
    const audio = audioFor(this.scene);
    if (shield > 0 && this.health.shield === 0) audio?.play('shield_break', { priority: 3 });
    if (this.health.dead) audio?.play('defeat', { combat: false, priority: 3 });
    else if (this.health.current < health) {
      audio?.variant('hurt', this.gender === 'male' ? ['player_hurt_01', 'player_hurt_03'] : ['player_hurt_02', 'player_hurt_04'], { priority: 3, volume: 0.85 });
    }
    if (hazardInterval) {
      this.flashTime = hazardInterval;
      return true;
    }
    const dx = this.view.x - sourceX;
    const dy = this.view.y - sourceY;
    const length = Math.hypot(dx, dy) || 1;
    this.knockback.x = (dx === 0 && dy === 0 ? 1 : dx / length) * 330;
    this.knockback.y = dy / length * 330;
    this.hurtDir = dx === 0 ? -this.facing : Math.sign(dx);
    this.hurtTime = HURT_DURATION;
    this.flashTime = PLAYER.invulnerability;
    return true;
  }

  reset(): void {
    this.view.setPosition(ARENA.width / 2, ARENA.height / 2);
    this.distance = 0;
    this.idleTime = 0;
    this.idleRestTime = 0;
    this.walkTime = 0;
    this.moveBlend = 0;
    this.moveLeanX = 0;
    this.lastStepIndex = 0;
    this.moving = false;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.facing = 1;
    this.turnTime = 0;
    this.hurtTime = 0;
    this.look.x = 1;
    this.look.y = 0;
    this.health.reset();
    this.knockback.x = this.knockback.y = 0;
    this.invulnerable = false;
    this.flashTime = this.castTime = 0;
    this.castKind = 'basic';
    this.castDuration = CAST_DURATION.basic;
    this.setHitTint(false);
    for (const puff of this.dust) {
      puff.life = 0;
      puff.age = 0;
      puff.sprite.setVisible(false);
    }
    const color = SCHOOL_COLOR[this.school];
    this.wandGlow.setFillStyle(color);
    this.handGlow.setFillStyle(color);
    this.castRing.setStrokeStyle(1.6, color, 0.9);
    this.update({ x: 0, y: 0 }, 0);
  }
}
