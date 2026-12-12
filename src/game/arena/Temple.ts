import { drawTidalWhale } from '../effects/TidalWhale.ts';
import type Phaser from 'phaser';
import { ARENA, PLAYER, type Direction } from '../config.ts';
import type { Player } from '../entities/Player';
import type { EnemySystem } from '../enemies/EnemySystem';
import { isBoss } from '../enemies/roster.ts';

const {width:W,height:H,inset} = ARENA;
type Ink = Phaser.GameObjects.Graphics;
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
const zero={x:0,y:0};
const track=(x:number,side:number)=>900+side*(350+115*Math.sin(x/310));

export class TempleWater {
  time=0;
  private springs:(Direction & {life:number;tick:number})[]=[];
  private ink?:Ink;
  reset(){this.time=0;this.springs.length=0;this.ink?.destroy();this.ink=undefined;}
  spring(x:number,y:number){
    if(this.springs.length>=6)this.springs.shift();
    this.springs.push({x,y,life:5000,tick:1000});
  }
  private get flow(){return (Math.floor(this.time/15000)%2?-1:1)*Math.min(1,(15000-this.time%15000)/2000);}
  speed(p:Direction,dir:Direction){
    const side=p.y<900?-1:1;
    if(Math.abs(p.y-track(p.x,side))>66)return 1;
    const dot=(dir.x+dir.y*side*115/310*Math.cos(p.x/310))*side*this.flow;
    return dot===0?1:1+(dot>0?.35:-.2)*Math.abs(this.flow);
  }
  update(scene:Phaser.Scene,dt:number,player:Player,paused:boolean,healing:number){
    const g=(this.ink??=scene.add.graphics().setDepth(3)).clear();
    for(let i=0;i<30;i++){
      const x=140+i*619%2100, y=150+i*383%1500;
      const phase=this.time*.001+i;
      g.lineStyle(2,0x7ef3ec,.085).beginPath().moveTo(x-40,y)
        .lineTo(x,y+9*Math.sin(phase)).lineTo(x+48,y-9).strokePath();
      g.lineStyle(1,0x96ebef,.24).strokeCircle(x,y-(this.time*.027+i*23)%175,2+i%5);
    }
    if(!paused){
      this.time+=dt;
      for(const side of [-1,1]){
        g.lineStyle(132,0x31bebe,.15).beginPath().moveTo(inset,track(inset,side));
        for(let x=inset+32;x<W-inset;x+=32)g.lineTo(x,track(x,side));
        g.strokePath();
        const dir=side*Math.sign(this.flow),warn=this.time%15000>=13000;
        for(let i=0;i<18;i++){
          const x=inset+((i*122+2208+dir*(this.time%15000)*.12)%2208),y=track(x,side);
          g.lineStyle(3,warn?0xffda85:0x79f7ed,.65).beginPath().moveTo(x-dir*16,y-11).lineTo(x,y).lineTo(x-dir*16,y+11).strokePath();
        }
      }
    }
    for(let i=this.springs.length-1;i>=0;i--){
      const p=this.springs[i];p.life-=dt;p.tick-=dt;
      if(p.tick<=0){
        p.tick+=1000;
        if(Math.hypot(player.view.x-p.x,player.view.y-p.y)<=102)player.health.heal(3*healing);
      }
      g.fillStyle(0x40eeaa,.25).fillCircle(p.x,p.y,102);
      g.lineStyle(3,0x88ffbd,.8).strokeCircle(p.x,p.y,102);
      g.fillStyle(0xcaffdd,.96).fillRect(p.x-15,p.y-4,30,8).fillRect(p.x-4,p.y-15,8,30);
      if(p.life<=0)this.springs.splice(i,1);
    }
  }
}

const directions = [
  { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 },
];
const pitch = 520, depth = 21, warning = 1400, speed = 0.52;
interface Front {
  dx: number; dy: number; angle: number;
  start: number; run: number; span: number;
  bands: { lo: number; hi: number }[];
  hit: Set<number>; playerHit: boolean;
}

// Coordinates relative to the arena centre, rotated so each wave travels along local +X.
function touchesWave(f: Front, x: number, pos: Direction, radius: number) {
  const u = pos.x - W / 2, v = pos.y - H / 2;
  const along = Math.max(0, Math.abs(u * f.dx + v * f.dy - x) - depth);
  if (along > radius) return false;
  const across = v * f.dx - u * f.dy;
  for (const band of f.bands) {
    const side = Math.max(0, band.lo - across, across - band.hi);
    if (along * along + side * side <= radius * radius) return true;
  }
  return false;
}

export class WhalePass {
  readonly fronts: Front[] = [];

  start(strong: boolean, random: () => number) {
    this.fronts.length = 0;
    const { x: dx, y: dy } = directions[Math.floor(random() * directions.length)];
    const run = (dx ? W : H) / 2 - inset;
    const span = (dx ? H : W) / 2 - inset;
    const half = strong ? 140 : 120;
    const shift = random() < 0.5 ? -1 : 1;
    for (let i = 0; i < (strong ? 8 : 6); i++) {
      const bands: Front['bands'] = [];
      // Only the lanes alternate. The whale sets the heading for the entire pass.
      const offset = shift * (i % 2 ? 90 : -90);
      for (let c = offset - 2 * pitch; c <= span + half; c += pitch) {
        const lo = Math.max(-span, c - half), hi = Math.min(span, c + half);
        if (hi - lo >= 60) bands.push({ lo, hi });
      }
      this.fronts.push({
        dx, dy, angle: Math.atan2(dy, dx), run, span, bands,
        start: 7500 + i * (strong ? 1250 : 1750), hit: new Set(), playerHit: false,
      });
    }
  }

  step(t: number, player: Player, sys: EnemySystem, g: Ink) {
    g.fillStyle(0x031727,.32*Math.min(1,t/3000,(21000-t)/3000)).fillRect(0,0,W,H);
    const lead = this.fronts[0];
    if (!lead) return;
    if (t < lead.start) {
      for (let i = 0; i < 48; i++) {
        const x = 100 + i * 457 % 2200, y = H - ((i * 279 + t * .32) % H);
        g.lineStyle(2,0x82ecf0,.37).strokeCircle(x,y,3+i%9);
      }
      const progress = clamp((t - 1600) / 5900, 0, 1);
      const x = (lead.run + inset + 800) * (2 * progress - 1);
      const sway = 76 * Math.sin(t * .002);
      drawTidalWhale(g, W/2 + lead.dx*x - lead.dy*sway, H/2 + lead.dy*x + lead.dx*sway,
        lead.angle, 1320, .8, true, t);
    }
    for (const f of this.fronts) {
      const age = t - f.start;
      if (age < -warning || age * speed > 2 * f.run + depth) continue;
      const x = Math.max(age, 0) * speed - f.run;
      g.save().translateCanvas(W / 2, H / 2).rotateCanvas(f.angle);
      for (const { lo, hi } of f.bands) {
        const length = hi - lo;
        if (age < 0) {
          const progress = 1 + age / warning;
          g.fillStyle(0x3cd7fa, .045 + .07 * progress).fillRect(x, lo, 2 * f.run, length);
          g.lineStyle(2, 0xa5fff5, .32 + .4 * progress)
            .lineBetween(x, lo, f.run, lo).lineBetween(x, hi, f.run, hi);
          const y = (lo + hi) / 2;
          for (let a = x + 36 + progress * 140; a < f.run; a += 360) {
            g.lineStyle(4, 0xcaffff, .8).lineBetween(a - 14, y - 13, a, y).lineBetween(a, y, a - 14, y + 13);
          }
          continue;
        }
        // The rolling lip stays inside the hit band. The fading wake trails behind it.
        const phase = age * .009 + lo * .032;
        const steps = Math.ceil(length / 15);
        g.fillStyle(0x07699d,.72).beginPath().moveTo(x - depth,lo);
        for (let j = 0; j <= steps; j++) {
          const u = j / steps;
          g.lineTo(x + 7 + 13 * Math.sin(Math.PI*u), lo + u*length);
        }
        for (let j = steps; j >= 0; j--) {
          g.lineTo(x - depth - 8 * Math.sin(phase + j*1.8), lo + length*j/steps);
        }
        g.closePath().fillPath();
        let prev = x;
        for (let j = 0; j <= steps; j++) {
          const u = j / steps, y = lo + u*length;
          const lip = x + 3 + 12*Math.sin(Math.PI*u) + 3*Math.sin(j*1.25 - phase);
          if (j) {
            const y0 = y - length/steps;
            g.lineStyle(16,0x1ce2de,.62).lineBetween(prev-7,y0,lip-7,y);
            g.lineStyle(4,0xe2ffff,.96).lineBetween(prev,y0,lip,y);
          }
          if (j && j < steps) {
            const drift = (age*.0025 + j*.618) % 1;
            g.fillStyle(0xbefff9,.94-drift*.6).fillCircle(lip-38*drift*drift,y,5-3*drift);
            if (j % 3 === 1) {
              g.lineStyle(3,0x75f9ff,.38).lineBetween(x-12,y,x-40-24*drift,y+5*Math.sin(phase+j));
            }
          }
          prev = lip;
        }
      }
      g.restore();
      if (age < 0) continue;
      if (!f.playerHit && touchesWave(f, x, player.view, PLAYER.radius)) {
        f.playerHit = true;
        if (player.hurt(12, player.view.x - f.dx * 50, player.view.y - f.dy * 50, 500)) {
          player.moveTo(player.view.x + 180 * f.dx, player.view.y + 180 * f.dy);
        }
        if (player.health.dead) return;
      }
      for (let i = sys.enemies.length - 1; i >= 0; i--) {
        const e = sys.enemies[i];
        if (!e || e.spawning || e.burrowed || e.health.dead || isBoss(e.spec.kind) || f.hit.has(e.id)) continue;
        const r = e.spec.radius;
        if (!touchesWave(f, x, e.view, r)) continue;
        f.hit.add(e.id);
        const push = e.elite ? 90 : 180;
        e.view.x = clamp(e.view.x + f.dx * push, inset + r, W - inset - r);
        e.view.y = clamp(e.view.y + f.dy * push, inset + r, H - inset - r);
        sys.hit(e, e.health.maximum * (e.elite ? .1 : .25), zero, 'spell', null, true, null, false, false, 'derived', true);
        if (sys.combatStopped) return;
      }
    }
  }
}
