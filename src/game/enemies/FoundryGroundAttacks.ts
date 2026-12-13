import Phaser from 'phaser';
import { enragedWarningMs, predictTargetPoint } from './difficulty';
import { FOUNDRY_ATTACK_ART, FOUNDRY_WAVE_FLAME, foundryWarningAlpha } from '../art/FoundryAttackTextures';
import { audioFor } from '../audio/GameAudio';
import { PLAYER } from '../config';
import type { CombatEffects } from '../effects/CombatEffects';
import type { Player } from '../entities/Player';
import type { Enemy } from './EnemySystem';
import {
  FOUNDRY, foundrySlagTarget, foundryWave, foundryWaveHits, type FoundryPoint, type FoundryWave,
} from './FoundryRules';

interface WaveFront {
  view: Phaser.GameObjects.Image;
  travel: number;
  emberVolley: number;
  hit: boolean;
}
interface WaveAttack {
  kind: 'wave';
  path: FoundryWave;
  warning: Phaser.GameObjects.Image | null;
  wait: number;
  warningTotal: number;
  followWait: number;
  launched: number;
  totalWaves: number;
  fronts: WaveFront[];
}
interface SlagZone {
  point: FoundryPoint;
  view: Phaser.GameObjects.Image;
  wait: number;
  warningTotal: number;
  landed: boolean;
  hit: boolean;
}
interface SlagAttack {
  kind: 'slag';
  angle: number;
  enraged: boolean;
  zones: SlagZone[];
  total: number;
  remaining: number;
  spawnIndex: number;
  wait: number;
  falling: Phaser.GameObjects.Image;
}
export type FoundryGroundAttack = WaveAttack | SlagAttack;

const SLAG_FALL_TIME = 280;
const WAVE_EMBER_INTERVAL = 105;

export function createFoundryGroundAttack(
  scene: Phaser.Scene, enemy: Enemy, target: FoundryPoint, kind: FoundryGroundAttack['kind'],
): FoundryGroundAttack | null {
  const { x, y } = enemy.view;
  const angle = Math.atan2(target.y - y, target.x - x);
  const enraged = enemy.health.current <= enemy.health.maximum / 2;
  if (kind === 'slag') {
    const count = enraged ? FOUNDRY.enragedSlagCount : FOUNDRY.slagCount;
    const warnMs = enragedWarningMs(FOUNDRY.slagWarning, enraged);
    // Target locks are spaced further apart than the final descent, so the cast shares one sprite.
    const falling = scene.add.image(0, 0, FOUNDRY_ATTACK_ART.slagFall).setDepth(11)
      .setOrigin(0.5, 0.88).setDisplaySize(28, 65).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    return { kind, angle, enraged, zones: [createSlagZone(scene, target, warnMs)], total: count, remaining: count - 1, spawnIndex: 1, wait: FOUNDRY.slagInterval, falling };
  }
  const path = foundryWave(enemy.view, angle, enraged);
  if (!path) return null;
  const waveWarn = enragedWarningMs(FOUNDRY.waveWarning, enraged);
  const view = scene.add.image(0, 0, FOUNDRY_ATTACK_ART.waveWarning).setDepth(4)
    .setAlpha(foundryWarningAlpha(waveWarn, waveWarn));
  const halfTravel = path.travel / 2;
  placeWave(view, path, halfTravel);
  view.setDisplaySize(path.travel + FOUNDRY.waveThickness, path.left + path.right).setRotation(angle);
  return {
    kind, path, warning: view, wait: waveWarn, warningTotal: waveWarn,
    followWait: FOUNDRY.waveFollowDelay, launched: 0,
    totalWaves: enraged ? FOUNDRY.enragedWaveCount : FOUNDRY.waveCount, fronts: [],
  };
}

function placeWave(view: Phaser.GameObjects.Image, path: FoundryWave, travel: number): void {
  const shift = (path.right - path.left) / 2;
  view.setPosition(path.x + path.ux * travel - path.uy * shift, path.y + path.uy * travel + path.ux * shift);
}

function launchWaveFront(scene: Phaser.Scene, attack: WaveAttack, effects?: CombatEffects): void {
  const { path } = attack;
  const frame = FOUNDRY_WAVE_FLAME.frames[0];
  const view = attack.warning ?? scene.add.image(0, 0, FOUNDRY_ATTACK_ART.waveActive, frame).setDepth(4);
  view.setTexture(FOUNDRY_ATTACK_ART.waveActive, frame).setAlpha(1)
    .setDisplaySize(path.left + path.right, FOUNDRY.waveThickness).setRotation(path.angle + Math.PI / 2);
  placeWave(view, path, 0);
  emitWaveEmbers(view, path, 0, effects);
  audioFor(scene)?.play('fire_embers', { volume: 0.55, gap: 0.15, priority: 3 });
  attack.fronts.push({ view, travel: 0, emberVolley: 0, hit: false });
  attack.warning = null;
  attack.launched++;
}

function emitWaveEmbers(view: Phaser.GameObjects.Image, path: FoundryWave, volley: number, effects?: CombatEffects): void {
  effects?.foundryWaveEmbers(view.x + path.ux * 10, view.y + path.uy * 10, path.angle, path.left + path.right, volley);
}

function advanceWaveFront(front: WaveFront, path: FoundryWave, enemy: Enemy, player: Player, delta: number, effects?: CombatEffects): boolean {
  const { view } = front;
  const previous = front.travel;
  front.travel = Math.min(path.travel, previous + FOUNDRY.waveSpeed * delta / 1000);
  placeWave(view, path, front.travel);
  const elapsed = front.travel * 1000 / FOUNDRY.waveSpeed;
  const frames = FOUNDRY_WAVE_FLAME.frames;
  const frame = frames[Math.floor(elapsed / FOUNDRY_WAVE_FLAME.frameMs) % frames.length];
  if (view.frame.name !== frame) view.setFrame(frame, false, false);
  const volley = Math.floor(elapsed / WAVE_EMBER_INTERVAL);
  if (volley > front.emberVolley && front.travel < path.travel) {
    front.emberVolley = volley;
    emitWaveEmbers(view, path, volley, effects);
  }
  if (!front.hit && foundryWaveHits(path, previous, front.travel, player.view)) {
    front.hit = true;
    player.hurt(Math.round(enemy.spec.damage * FOUNDRY.waveDamageScale), view.x, view.y);
  }
  return front.travel >= path.travel;
}

function createSlagZone(scene: Phaser.Scene, target: FoundryPoint, warnMs: number): SlagZone {
  const point = foundrySlagTarget(target);
  const view = scene.add.image(point.x, point.y, FOUNDRY_ATTACK_ART.slagWarning).setDepth(3)
    .setDisplaySize(FOUNDRY.slagRadius * 2, FOUNDRY.slagRadius * 2)
    .setAlpha(foundryWarningAlpha(warnMs, warnMs));
  return { point, view, wait: warnMs, warningTotal: warnMs, landed: false, hit: false };
}

/** Returns true when the whole cast has finished. All durations use active simulation time. */
export function advanceFoundryGroundAttack(
  scene: Phaser.Scene, attack: FoundryGroundAttack, enemy: Enemy, player: Player, delta: number, effects?: CombatEffects,
): boolean {
  if (attack.kind === 'wave') {
    if (attack.wait > 0) {
      attack.wait = Math.max(0, attack.wait - delta);
      attack.warning?.setAlpha(foundryWarningAlpha(attack.wait, attack.warningTotal));
      if (attack.wait === 0) launchWaveFront(scene, attack, effects);
      return false;
    }
    for (let i = attack.fronts.length - 1; i >= 0; i--) {
      const front = attack.fronts[i];
      if (!advanceWaveFront(front, attack.path, enemy, player, delta, effects)) continue;
      front.view.destroy();
      attack.fronts.splice(i, 1);
    }
    if (attack.launched < attack.totalWaves) {
      attack.followWait = Math.max(0, attack.followWait - delta);
      if (attack.followWait === 0) {
        launchWaveFront(scene, attack, effects);
        attack.followWait = FOUNDRY.waveFollowDelay;
      }
    }
    return attack.launched === attack.totalWaves && attack.fronts.length === 0;
  }

  attack.falling.setVisible(false);
  for (let i = attack.zones.length - 1; i >= 0; i--) {
    const zone = attack.zones[i];
    zone.wait = Math.max(0, zone.wait - delta);
    if (!zone.landed) {
      zone.view.setAlpha(foundryWarningAlpha(zone.wait, zone.warningTotal));
      if (zone.wait > 0) {
        if (zone.wait <= SLAG_FALL_TIME) {
          const descent = 1 - zone.wait / SLAG_FALL_TIME;
          const height = 100 * (1 - descent ** 1.6);
          attack.falling.setVisible(true).setPosition(zone.point.x, zone.point.y - height).setAlpha(0.45 + 0.55 * descent);
        }
        continue;
      }
      zone.landed = true;
      zone.wait = FOUNDRY.slagLifetime;
      zone.view.setTexture(FOUNDRY_ATTACK_ART.slag).clearTint().setAlpha(1)
        .setDisplaySize(FOUNDRY.slagRadius * 2, FOUNDRY.slagRadius * 2);
      effects?.bossSlam(zone.point.x, zone.point.y, FOUNDRY.slagRadius, 0xffa15d, false);
    } else if (zone.wait === 0) {
      zone.view.destroy();
      attack.zones.splice(i, 1);
      continue;
    }
    zone.view.setAlpha(0.76 + 0.24 * Math.min(1, zone.wait / 250));
    if (!zone.hit && Math.hypot(player.view.x - zone.point.x, player.view.y - zone.point.y) <= FOUNDRY.slagRadius + PLAYER.radius) {
      zone.hit = true;
      player.hurt(Math.round(enemy.spec.damage * FOUNDRY.slagDamageScale), zone.point.x, zone.point.y);
    }
  }
  if (attack.remaining > 0) {
    attack.wait -= delta;
    if (attack.wait <= 0) {
      const warnMs = enragedWarningMs(FOUNDRY.slagWarning, attack.enraged);
      const target = attack.spawnIndex % 2 === 1
        ? predictTargetPoint(player.view.x, player.view.y, player.velocity.x, player.velocity.y, 400, 155)
        : player.view;
      attack.zones.push(createSlagZone(scene, target, warnMs));
      attack.angle = Math.atan2(player.view.y - enemy.view.y, player.view.x - enemy.view.x);
      attack.remaining--;
      attack.spawnIndex++;
      attack.wait = FOUNDRY.slagInterval;
    }
  }
  return attack.remaining === 0 && attack.zones.length === 0;
}

export function destroyFoundryGroundAttack(attack: FoundryGroundAttack): void {
  if (attack.kind === 'wave') {
    attack.warning?.destroy();
    for (const front of attack.fronts) front.view.destroy();
  } else {
    attack.falling.destroy();
    for (const zone of attack.zones) zone.view.destroy();
  }
}
