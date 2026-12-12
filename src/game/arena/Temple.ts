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

export class WhalePass {
  fronts:{gap:number;dir:number;start:number;hit:Set<number>;playerHit:boolean}[]=[];
  half=130;
  start(strong:boolean,random:()=>number){
    this.fronts.length=0;
    this.half=strong?105:130;
    let gap=900;
    for(let i=0;i<(strong?4:3);i++){
      // Counter-travelling fronts must leave a common corridor when they cross.
      const offset=strong&&i===3?65:160+random()*150;
      gap+=gap>1170?-offset:gap<630?offset:random()<.5?-offset:offset;
      this.fronts.push({gap,dir:strong&&i===3?-1:1,start:9000+i*(strong?1400:2100),hit:new Set(),playerHit:false});
    }
  }
  step(t:number,player:Player,sys:EnemySystem,g:Ink){
    g.fillStyle(0x031727,.32*Math.min(1,t/3000,(21000-t)/3000)).fillRect(0,0,W,H);
    if(t<9000){
      for(let i=0;i<48;i++){
        const x=100+i*457%2200,y=H-((i*279+t*.32)%H);
        g.lineStyle(2,0x82ecf0,.37).strokeCircle(x,y,3+i%9);
      }
      const x=-680+Math.max(0,t-3000)*.65;
      g.save().translateCanvas(x,900+80*Math.sin(t*.002)).fillStyle(0x021221,.76);
      g.fillEllipse(0,0,1080,410).fillTriangle(-650,0,-195,-182,-195,182)
        .fillTriangle(-548,0,-800,-234,-739,0).fillTriangle(-548,0,-800,234,-739,0)
        .fillTriangle(25,-141,-250,-387,-92,-105).fillTriangle(25,141,-250,387,-92,105);
      g.fillStyle(0x93eeec,.7).fillCircle(364,-90,7).restore();
    }
    for(const f of this.fronts){
      const age=t-f.start;
      if(age< -1800||age>4800)continue;
      const x=f.dir===1?inset+Math.max(age,0)*.48:W-inset-Math.max(age,0)*.48;
      const top=f.gap-this.half,bottom=f.gap+this.half;
      for(const y of [top,bottom]){
        g.lineStyle(4,0xa5fff5,.8).lineBetween(x,y,x+f.dir*(age<0?W:440),y);
      }
      if(age<0)continue;
      g.lineStyle(76,0x218fcd,.68).lineBetween(x,0,x,top).lineBetween(x,bottom,x,H);
      g.lineStyle(7,0xcdffff,.95).lineBetween(x,0,x,top).lineBetween(x,bottom,x,H);
      for(let y=0;y<H;y+=24)if(y<top||y>bottom)g.fillStyle(0xbffaff,.7).fillCircle(x+12*Math.sin(y+t*.009),y,9);
      if(!f.playerHit&&Math.abs(player.view.x-x)<38+PLAYER.radius&&Math.abs(player.view.y-f.gap)>this.half-PLAYER.radius){
        f.playerHit=true;
        if(player.hurt(12,player.view.x-f.dir*50,player.view.y,500))player.moveTo(player.view.x+180*f.dir,player.view.y);
        if(player.health.dead)return;
      }
      for(let i=sys.enemies.length-1;i>=0;i--){
        const e=sys.enemies[i];
        if(!e||e.spawning||e.burrowed||e.health.dead||isBoss(e.spec.kind)||f.hit.has(e.id))continue;
        if(Math.abs(e.view.x-x)>38+e.spec.radius||Math.abs(e.view.y-f.gap)<=this.half-e.spec.radius)continue;
        f.hit.add(e.id);
        e.view.x=clamp(e.view.x+f.dir*(e.elite?90:180),inset+e.spec.radius,W-inset-e.spec.radius);
        sys.hit(e,e.health.maximum*(e.elite?.1:.25),zero,'spell',null,true,null,false,false,'derived',true);
        if(sys.combatStopped)return;
      }
    }
  }
}
