import { drawTidalWhale } from '../effects/TidalWhale.ts';
import { prepareTempleTextures, WATER_ART } from '../art/WaterTextures.ts';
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
  private lanesBuilt=false;
  private laneView?:Ink;
  private bubbles:Phaser.GameObjects.Image[]=[];
  private chevrons:Phaser.GameObjects.Image[]=[];
  private springViews:Phaser.GameObjects.Image[]=[];
  reset(){
    this.time=0;this.springs.length=0;
    this.laneView?.destroy();this.laneView=undefined;this.lanesBuilt=false;
    for(const b of this.bubbles)b.destroy();this.bubbles.length=0;
    for(const c of this.chevrons)c.destroy();this.chevrons.length=0;
    for(const s of this.springViews)s.destroy();this.springViews.length=0;
  }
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
  private ensureSprites(scene:Phaser.Scene):void {
    if(this.lanesBuilt)return;
    this.lanesBuilt=true;
    prepareTempleTextures(scene);
    // Paint static sinusoidal current corridors once; never clear/redraw per frame.
    const lanes=scene.add.graphics().setDepth(3);
    for(const side of [-1,1]){
      lanes.lineStyle(132,0x31bebe,.15).beginPath().moveTo(inset,track(inset,side));
      for(let x=inset+32;x<W-inset;x+=32)lanes.lineTo(x,track(x,side));
      lanes.strokePath();
    }
    this.laneView=lanes;
    for(let i=0;i<24;i++){
      const r=2+i%5;
      this.bubbles.push(scene.add.image(0,0,WATER_ART.templeBubble).setDisplaySize(r*2.4,r*2.4).setAlpha(0.32).setDepth(3));
    }
    for(let i=0;i<36;i++){
      this.chevrons.push(scene.add.image(0,0,WATER_ART.templeChevron).setDisplaySize(22,22).setAlpha(0.65).setDepth(3.1));
    }
    for(let i=0;i<6;i++){
      this.springViews.push(scene.add.image(0,0,WATER_ART.templeSpring).setDisplaySize(224,224).setDepth(3.2).setVisible(false));
    }
  }
  update(scene:Phaser.Scene,dt:number,player:Player,paused:boolean,healing:number){
    if(!paused) this.time+=dt;
    for(let i=this.springs.length-1;i>=0;i--){
      const p=this.springs[i];p.life-=dt;p.tick-=dt;
      if(p.tick<=0){
        p.tick+=1000;
        if(Math.hypot(player.view.x-p.x,player.view.y-p.y)<=102)player.health.heal(3*healing);
      }
      if(p.life<=0)this.springs.splice(i,1);
    }
    if(!scene.textures || typeof scene.add.image!=='function') return;
    this.ensureSprites(scene);
    const cam=scene.cameras?.main?.worldView;
    const cull=!!cam&&cam.width>0&&cam.height>0;
    const minX=cull?cam.x-120:-Infinity,maxX=cull?cam.right+120:Infinity;
    const minY=cull?cam.y-120:-Infinity,maxY=cull?cam.bottom+120:Infinity;

    for(let i=0;i<this.bubbles.length;i++){
      const bx=140+(i*619)%2100;
      const by=150+(i*383)%1500-((this.time*.027+i*23)%175);
      const b=this.bubbles[i];
      const vis=bx>=minX&&bx<=maxX&&by>=minY&&by<=maxY;
      b.setVisible(vis);
      if(vis)b.setPosition(bx,by);
    }
    if(this.laneView)this.laneView.setVisible(!paused);
    const warn=this.time%15000>=13000;
    const tint=warn?0xffda85:0x79f7ed;
    const flowSign=Math.sign(this.flow);
    const shift=(this.time%15000)*.12;
    let ci=0;
    for(const side of [-1,1]){
      const dir=side*flowSign;
      const rot=dir<0?Math.PI:0;
      for(let i=0;i<18;i++){
        const ch=this.chevrons[ci++];
        if(paused){ch.setVisible(false);continue;}
        const x=inset+((i*122+2208+dir*shift)%2208);
        const y=track(x,side);
        const vis=x>=minX&&x<=maxX&&y>=minY&&y<=maxY;
        ch.setVisible(vis);
        if(vis)ch.setPosition(x,y).setRotation(rot).setTint(tint);
      }
    }
    for(let i=0;i<this.springViews.length;i++){
      const sv=this.springViews[i];
      if(i<this.springs.length){
        const p=this.springs[i];
        sv.setPosition(p.x,p.y).setAlpha(Math.min(1,p.life/500)).setVisible(true);
      }else{
        sv.setVisible(false);
      }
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
