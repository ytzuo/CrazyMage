import { StormArt, stormStart, stormEnd, stormInterval, stormWarning } from './StormArt.ts';
import { WhalePass } from './Temple.ts';
import type Phaser from 'phaser';
import { ARENA, PLAYER } from '../config.ts';
import type { EnemySystem, Enemy } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster.ts';
import type { Player } from '../entities/Player';
import { ARENA_MAP_SPECS, inStarflowLane, type ArenaMapId, type Point2D } from './maps.ts';
import { CORE, FIELD, STRIKE, paintEvent } from './eventArt.ts';

const duration = { temple:21000, sanctum: stormEnd + 2000, foundry: 27000, observatory: 21000 };
export const eventWave = (wave: number) => wave === 3 || (wave >= 7 && wave % 5 === 2);
export { STRIKE };
const { width, height, inset } = ARENA;
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function tideScale(ms: number, strong: boolean) {
  const progress = clamp(Math.min((ms - 4000) / 8000, (27000 - ms) / 5000), 0, 1);
  return 1 - progress * (1 - Math.sqrt(strong ? .35 : .45));
}

function touches(points: readonly Point2D[], pos: Point2D, radius: number) {
  return points.some(p => (p.x-pos.x)**2 + (p.y-pos.y)**2 <= radius**2);
}

const zero = { x: 0, y: 0 };
/** One reusable pair of graphics layers. All clocks are active combat milliseconds. */
export class MapEvents {
  readonly whale=new WhalePass();
  wave = 0;
  map: ArenaMapId = 'sanctum';
  time = 0;
  active = false;
  readonly points: Point2D[] = [];
  private round = -1;
  private struck = false;
  private nextTick = 0;
  private readonly stormArt: StormArt;
  private ground: Phaser.GameObjects.Graphics;
  private sky: Phaser.GameObjects.Graphics;
  private readonly random: () => number;
  constructor(scene: Phaser.Scene, random: () => number) {
    this.random = random;
    this.stormArt = new StormArt(scene);
    this.ground = scene.add.graphics().setDepth(4);
    // Keep the strike and its sparks behind enemies (9) and the mage (10).
    this.sky = scene.add.graphics().setDepth(8.5);
  }

  get strong() { return this.wave >= 12; }
  get tide() { return this.active && this.map === 'foundry'; }
  get scale() { return this.tide ? tideScale(this.time, this.strong) : 1; }
  get phase() { return (this.time - 3000) % 8000; }
  get strikeAge() { return (this.time - stormStart) % stormInterval; }
  // Reserve the edge at the end of the spawn telegraph, not just at its start.
  spawnMargin(size: number, warning: number) {
    if (!this.tide) return inset;
    const scale = Math.min(this.scale, tideScale(this.time + warning, this.strong));
    return inset + (size/2 - inset) * (1-scale);
  }
  get marginX() { return inset + (width / 2 - inset) * (1 - this.scale); }
  get marginY() { return inset + (height / 2 - inset) * (1 - this.scale); }

  finish(wave = this.wave) {
    if (wave !== this.wave) return;
    this.active = false;
    this.whale.fronts.length=0;
    this.points.length = 0;
    this.ground.clear();
    this.sky.clear();
    this.stormArt.hide();
  }
  reset() { this.finish(); this.wave = this.time = 0; }
  destroy() { this.stormArt.destroy(); this.ground.destroy(); this.sky.destroy(); }

  private start(map: ArenaMapId, wave: number) {
    this.finish();
    this.wave = wave;
    this.map = map;
    this.time = 0;
    this.round = -1;
    this.active = eventWave(wave);
    if(this.active && map==='temple')this.whale.start(this.strong,this.random);
    this.nextTick = map === 'foundry' ? 4500 : 4000;
    if (this.active && map === 'observatory') {
      const count = this.strong ? 4 : 3;
      const angle = this.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = angle + i * Math.PI * 2 / count;
        this.points.push({ x: width/2 + 530*Math.cos(a), y: height/2 + 480*Math.sin(a) });
      }
    }
  }

  update(delta: number, map: ArenaMapId, wave: number, player: Player, enemies: EnemySystem,
    onStrike: (points: readonly Point2D[]) => void) {
    if (wave !== this.wave) this.start(map, wave);
    if (!this.active || delta <= 0) return;
    this.time += delta;
    if (this.time >= duration[map]) { this.finish(); return; }
    if(map==='temple'){
      this.whale.step(this.time,player,enemies,this.ground.clear());
      if(player.health.dead)this.finish();
      return;
    }
    if (map === 'sanctum') this.storm(player, enemies, onStrike);
    else if (map === 'foundry') this.lava(player, enemies);
    else if (this.time >= 3000 && this.time < 19000) this.gravity(delta, player, enemies);
    if (player.health.dead) this.finish();
    if (this.active) paintEvent(this, this.ground.clear(), this.sky.clear(), this.stormArt);
  }

  private storm(player: Player, enemies: EnemySystem, onStrike: (points: readonly Point2D[]) => void) {
    if (this.time < stormStart || this.time >= stormEnd) return;
    const round = Math.floor((this.time - stormStart) / stormInterval);
    if (round !== this.round) {
      this.round = round;
      this.struck = false;
      const { x, y } = player.view;
      this.points.length = 0;
      this.points.push({ x, y });
      const count = this.strong ? 4 : 2;
      const angle = this.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = angle + 2*Math.PI*i/count;
        const r = 220 + this.random()*180;
        const px = x + Math.cos(a)*r, py = y + Math.sin(a)*r;
        // Reflect off walls instead of piling warnings onto the player's feet.
        const reflect = (v: number, size: number) => v < inset ? 2*inset-v : v > size-inset ? 2*(size-inset)-v : v;
        this.points.push({ x: reflect(px,width), y: reflect(py,height) });
      }
    }
    if (this.struck || this.strikeAge < stormWarning) return;
    this.struck = true;
    onStrike(this.points);
    const hit = this.points.find(p => Math.hypot(player.view.x-p.x,player.view.y-p.y) <= STRIKE + PLAYER.radius);
    if (hit) player.hurt(15,hit.x,hit.y);
    if (!player.health.dead) this.damage(enemies, .35, .15, .015);
  }

  private submerged(p: Point2D) {
    return p.x < this.marginX || p.x > width-this.marginX || p.y < this.marginY || p.y > height-this.marginY;
  }
  private lava(player: Player, enemies: EnemySystem) {
    if (this.time < this.nextTick) return;
    const damageEnemies = this.nextTick % 1000 === 0;
    this.nextTick += 500;
    if (this.submerged(player.view)) player.hurt(5,player.view.x,player.view.y,150);
    if (!player.health.dead && damageEnemies) this.damage(enemies,.12,.05,0);
  }

  private damage(enemies: EnemySystem, normal: number, elite: number, boss: number) {
    // Death can remove an enemy and append fission children in the same tick.
    for (const e of [...enemies.enemies]) {
      if (e.health.dead || e.burrowed || e.spawning > 0) continue;
      if (this.tide ? !this.submerged(e.view) : !touches(this.points,e.view,STRIKE + e.spec.radius)) continue;
      const ratio = isBoss(e.spec.kind) ? boss : e.elite ? elite : normal;
      if (ratio) enemies.hit(e,e.health.maximum*ratio,zero,'spell',null,true,null,false,false,'derived',true);
      if (!this.active || enemies.combatStopped) break;
    }
  }

  private gravity(delta: number, player: Player, enemies: EnemySystem) {
    const lane = ARENA_MAP_SPECS.observatory.starflow!;
    const speed = inStarflowLane(player.view.x,player.view.y,lane) ? 27 : 90;
    this.pull(player, speed * delta / 1000);
    if (this.time >= this.nextTick) {
      this.nextTick += 1000;
      const p = this.points.find(p => Math.hypot(p.x-player.view.x,p.y-player.view.y) <= CORE);
      if (p) player.hurt(10,p.x,p.y);
    }
    for (const e of enemies.enemies) {
      if (e.spawning <= 0 && !e.burrowed && !e.health.dead && !isBoss(e.spec.kind))
        this.pull(e,(e.elite ? 90 : 180)*delta/1000);
    }
  }

  private pull(unit: Player | Enemy, step: number) {
    const { x,y } = unit.view;
    for (const p of this.points) {
      const dx = x-p.x, dy = y-p.y, r = Math.hypot(dx,dy);
      if (r >= FIELD) continue;
      const push = this.phase >= 5000;
      const travel = step * Math.min(1,(FIELD-r)/100);
      const amount = push ? travel : -Math.min(r,travel);
      const tx = x + (r ? dx/r : 1)*amount, ty = y + (r ? dy/r : 0)*amount;
      if ('moveTo' in unit) unit.moveTo(tx,ty);
      else {
        const margin = inset + unit.spec.radius;
        unit.view.setPosition(clamp(tx,margin,width-margin),clamp(ty,margin,height-margin));
      }
      break;
    }
  }
}
