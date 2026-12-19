import { LightningFlash, lightningFrame, lightningShapes } from '../effects/LightningFlash.ts';
import { audioFor } from '../audio/GameAudio';
import { prepareLightningTextures, pickVariantIndex, randomSpellVariant, SPELL_VARIANTS } from '../art/SpellTextures';
import Phaser from 'phaser';
import type { Direction } from '../config';
import type { Enemy, EnemySystem } from '../enemies/EnemySystem';
import type { LightningSpec } from '../upgrades/build';
import { preserveCooldown } from '../combat/DamageResolver';
import { chainTargets } from './chain';
import type { DamageSource } from '../ultimates/UltimateCharge';
interface Arc {flash?:LightningFlash;view:Phaser.GameObjects.Image;age:number;duration:number;diameter?:number}
type ChargeSpec=NonNullable<LightningSpec['charge']>;
interface Charge {view:Phaser.GameObjects.Image;stacks:number;remaining:number;spec:ChargeSpec;source:DamageSource}
/** Main chain, non-recursive forks and three-hit discharge share compiled parameters. */
export class LightningSpell {
  private cooldown=0;
  private arcs:Arc[]=[];
  private arcPool:Phaser.GameObjects.Image[]=[];
  private charges=new Map<number,Charge>();
  private chargePool:Phaser.GameObjects.Image[]=[];
  private chainCandidates:{id:number;x:number;y:number}[]=[];
  private chainPool:{id:number;x:number;y:number}[]=[];
  private forkCandidates:Enemy[]=[];
  private dischargeCandidates:Enemy[]=[];
  private cleared=0;
  private discharging=0;
  casts=0;
  get projectileCount():number{return 0;}
  get impactCount():number{return this.arcs.length+this.charges.size;}
  constructor(private scene:Phaser.Scene,private spec:LightningSpec) {prepareLightningTextures(scene);}
  configure(spec:LightningSpec):void{this.cooldown=preserveCooldown(this.cooldown,this.spec.cooldown,spec.cooldown);this.spec=spec;}
  private syncWave(enemies:EnemySystem):void {
    if(this.cleared===enemies.waves.cleared)return;
    this.clearObjects();this.cleared=enemies.waves.cleared;
  }
  private acquireArc(x:number,y:number,key:string):Phaser.GameObjects.Image {
    const recycled=this.arcPool.pop();
    if(recycled) return recycled.setTexture(key).setPosition(x,y).setVisible(true).setActive(true).setAlpha(1).clearTint().setFlipY(false);
    return this.scene.add.image(x,y,key);
  }
  private releaseArc(view:Phaser.GameObjects.Image):void {
    view.setVisible(false).setActive(false);
    this.arcPool.push(view);
  }
  update(delta:number,enemies:EnemySystem,cooldownRate=1):void {
    this.cooldown=Math.max(0,this.cooldown-delta*cooldownRate);this.syncWave(enemies);
    for(let i=this.arcs.length-1;i>=0;i--) {
      const arc=this.arcs[i];arc.age+=delta;
      if(arc.age>=arc.duration){this.releaseArc(arc.view);this.arcs.splice(i,1);}
      else {
        const t=arc.age/arc.duration;
        if(arc.flash)arc.flash.update(arc.view,arc.age,arc.duration);
        else arc.view.setAlpha((1-t)*(0.75+0.25*Math.cos(arc.age*0.09)**2));
        if(arc.diameter)arc.view.setDisplaySize(arc.diameter*(0.65+0.35*t),arc.diameter*(0.65+0.35*t));
      }
    }
    if(!this.charges.size)return;
    for(const [id,charge] of this.charges){
      charge.remaining-=delta;
      const enemy=enemies.find(id);
      if(!enemy||enemy.health.dead||charge.remaining<=0){this.removeCharge(id);continue;}
      const size=22+charge.stacks*7;
      charge.view.setPosition(enemy.view.x,enemy.view.y-enemy.spec.radius-20)
        .setDisplaySize(size,size).setAlpha(Math.min(1,charge.remaining/250)*(0.8+0.2*Math.cos(charge.remaining/100)**2));
    }
  }
  private remember(view:Phaser.GameObjects.Image,duration=180,diameter?:number,flash?:LightningFlash):void {
    if(this.arcs.length>=40)this.releaseArc(this.arcs.shift()!.view);
    this.arcs.push({view,age:0,duration,diameter,flash});
  }
  private arc(x:number,y:number,tx:number,ty:number,thin=false):void {
    const dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;
    const index=pickVariantIndex(lightningShapes.arc.count);
    const key=lightningFrame('arc',index);
    const view=this.acquireArc(x,y,key).setOrigin(0,0.5)
      .setDisplaySize(d,Math.min(thin?40:65,18+d*.22)).setFlipY(Math.random()<0.5).setBlendMode(Phaser.BlendModes.ADD).setRotation(Math.atan2(dy,dx)).setDepth(12);
    if(thin)view.setTint(0xc8aaff);
    this.remember(view,180,undefined,new LightningFlash('arc',index));
  }
  private removeCharge(id:number):void {
    const charge=this.charges.get(id);
    if(charge){charge.view.setVisible(false).setActive(false);this.chargePool.push(charge.view);}
    this.charges.delete(id);
  }
  accumulateCharge(enemy:Enemy,enemies:EnemySystem,burstHits:Set<number>,source:DamageSource):void {
    this.syncWave(enemies);
    this.charge(enemy,enemies,burstHits,source);
    this.syncWave(enemies);
  }
  private charge(enemy:Enemy,enemies:EnemySystem,burstHits:Set<number>,source:DamageSource='spell'):void {
    const spec=this.spec.charge;
    if(!spec||enemy.health.dead||enemy.spawning>0||enemy.burrowed||!enemies.has(enemy))return;
    let charge=this.charges.get(enemy.id);
    if(!charge){
      if(this.charges.size>=72)return;
      const recycled=this.chargePool.pop();
      const view=recycled
        ? recycled.setPosition(enemy.view.x,enemy.view.y-enemy.spec.radius-20).setDisplaySize(29,29).setAlpha(1).setVisible(true).setActive(true)
        : this.scene.add.image(enemy.view.x,enemy.view.y-enemy.spec.radius-20,'lightning-charge-mark').setDisplaySize(29,29).setDepth(17).setBlendMode(Phaser.BlendModes.ADD);
      charge={view,stacks:0,remaining:spec.duration,spec,source};this.charges.set(enemy.id,charge);
    }
    charge.stacks++;charge.remaining=spec.duration;charge.spec=spec;charge.source=source;
    if(charge.stacks<spec.threshold)return;
    this.removeCharge(enemy.id);
    this.discharge(enemy.id,enemy.view.x,enemy.view.y,enemies,spec,burstHits,source,enemy);
  }
  enemyDefeated(id:number,x:number,y:number,enemies:EnemySystem,source:DamageSource|null):void {
    const mark=this.charges.get(id);
    const validMark=mark&&mark.remaining>0?mark:undefined;
    const spec=validMark?.spec??this.spec.charge;
    const stacks=validMark?.stacks??0;
    this.removeCharge(id);
    // Uncharged deaths have a small burst; discharge deaths cannot recurse.
    if(!spec||this.discharging>0)return;
    const charge=Math.min(1,stacks/spec.threshold);
    const deathSpec={...spec,damage:spec.damage*(1+stacks)/(1+spec.threshold),radius:spec.radius*(0.5+0.5*charge)};
    this.discharge(id,x,y,enemies,deathSpec,new Set<number>(),source??validMark?.source??'spell');
  }

  private discharge(id:number,x:number,y:number,enemies:EnemySystem,spec:ChargeSpec,burstHits:Set<number>,source:DamageSource,primary?:Enemy):void {
    const candidates=this.dischargeCandidates;
    candidates.length=0;
    const r2=spec.radius*spec.radius;
    for(let i=0;i<enemies.enemies.length;i++){
      const other=enemies.enemies[i];
      if(other.id===id||other.health.dead||other.spawning>0||other.burrowed||burstHits.has(other.id))continue;
      const dx=other.view.x-x,dy=other.view.y-y;
      if(dx*dx+dy*dy<=r2)candidates.push(other);
    }
    if(candidates.length>1)candidates.sort((a,b)=>(a.view.x-x)**2+(a.view.y-y)**2-((b.view.x-x)**2+(b.view.y-y)**2)||a.id-b.id);
    if(primary){
      candidates.unshift(primary);
    }
    if(candidates.length>spec.targets)candidates.length=spec.targets;
    audioFor(this.scene)?.play('lightning_discharge',{volume:0.45,gap:0.18});
    const pulseKey=randomSpellVariant('lightning-discharge-detail',SPELL_VARIANTS.lightningDischarge);
    const pulse=this.acquireArc(x,y,pulseKey).setOrigin(0.5).setDepth(13).setDisplaySize(spec.radius*1.25,spec.radius*1.25)
      .setRotation(Math.random()*Math.PI*2).setBlendMode(Phaser.BlendModes.ADD);
    this.remember(pulse,260,spec.radius*2);
    this.discharging++;
    try{
      if(enemies.anchorCount)enemies.damageAnchorsCircle(x,y,spec.radius,spec.damage);
      for(let i=0;i<candidates.length;i++){
        const target=candidates[i];
        if(target.health.dead||burstHits.has(target.id))continue;
        burstHits.add(target.id);
        const tx=target.view.x,ty=target.view.y,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;
        // Periodic entry avoids extra knockback; no charge callbacks are installed on hit().
        if(enemies.hit(target,spec.damage,{x:dx/d,y:dy/d},source,null,true,null,false,true,'derived')){
          enemies.effects.spellHit(tx,ty,'lightning',{x:dx/d,y:dy/d});
          if(target.id!==id)this.arc(x,y,tx,ty,true);
        }
        if(enemies.waves.cleared!==this.cleared)return;
      }
    }finally{this.discharging--;candidates.length=0;}
  }

  cast(x:number,y:number,aim:Direction,enemies:EnemySystem):boolean {
    this.syncWave(enemies);
    if(this.cooldown>0)return false;
    let count=0;
    for(let i=0;i<enemies.enemies.length;i++){
      const e=enemies.enemies[i];
      if(e.spawning>0||e.burrowed||e.health.dead)continue;
      let slot=this.chainPool[count];
      if(!slot){slot={id:e.id,x:e.view.x,y:e.view.y};this.chainPool[count]=slot;}
      else{slot.id=e.id;slot.x=e.view.x;slot.y=e.view.y;}
      this.chainCandidates[count++]=slot;
    }
    if(enemies.anchorCount)count=enemies.fillAnchorTargets(this.chainCandidates,this.chainPool,count);
    this.chainCandidates.length=count;
    const targets=chainTargets(this.chainCandidates,x,y,aim,this.spec);
    this.chainCandidates.length=0;
    if(!targets.length)return false;
    this.casts++;this.cooldown=this.spec.cooldown;
    const visited=new Set(targets.map(target=>target.id)),burstHits=new Set<number>();
    let branches=0;
    for(let hop=0;hop<targets.length;hop++) {
      const target=targets[hop];
      if(target.id<0){
        const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy)||1,damage=this.spec.damage*this.spec.falloff**hop;
        if(enemies.hitAnchor(-target.id,damage)){
          enemies.effects.spellHit(target.x,target.y,'lightning',{x:dx/d,y:dy/d});
          this.arc(x,y,target.x,target.y);
        }
        x=target.x;y=target.y;continue;
      }
      const enemy=enemies.find(target.id);
      if(!enemy||enemy.health.dead)continue;
      const dx=target.x-x,dy=target.y-y,d=Math.hypot(dx,dy)||1,damage=this.spec.damage*this.spec.falloff**hop;
      const before=enemy.health.current+enemy.health.shield;
      if(enemies.hit(enemy,damage,{x:dx/d,y:dy/d})){
        enemies.effects.spellHit(target.x,target.y,'lightning',{x:dx/d,y:dy/d});
        this.arc(x,y,target.x,target.y);
        if(enemies.waves.cleared!==this.cleared){this.syncWave(enemies);return true;}
        if(enemy.health.current+enemy.health.shield<before)this.charge(enemy,enemies,burstHits);
        if(enemies.waves.cleared!==this.cleared){this.syncWave(enemies);return true;}
        const fork=this.spec.fork;
        if(fork&&branches<fork.budget){
          const extras=this.forkCandidates;
          extras.length=0;
          const r2=fork.range*fork.range;
          for(let j=0;j<enemies.enemies.length;j++){
            const other=enemies.enemies[j];
            if(other.spawning>0||other.burrowed||other.health.dead||visited.has(other.id))continue;
            const ox=other.view.x-target.x,oy=other.view.y-target.y;
            if(ox*ox+oy*oy<=r2)extras.push(other);
          }
          if(extras.length>1)extras.sort((a,b)=>(a.view.x-target.x)**2+(a.view.y-target.y)**2-((b.view.x-target.x)**2+(b.view.y-target.y)**2)||a.id-b.id);
          const limit=Math.min(extras.length,fork.perHop,fork.budget-branches);
          for(let j=0;j<limit;j++){
            const extra=extras[j];
            visited.add(extra.id);branches++;
            const tx=extra.view.x,ty=extra.view.y,fx=tx-target.x,fy=ty-target.y,length=Math.hypot(fx,fy)||1;
            if(enemies.hit(extra,damage*fork.multiplier,{x:fx/length,y:fy/length},'spell',null,false,null,false,true,'derived')){
              enemies.effects.spellHit(tx,ty,'lightning',{x:fx/length,y:fy/length});this.arc(target.x,target.y,tx,ty,true);
            }
            if(enemies.waves.cleared!==this.cleared){extras.length=0;this.syncWave(enemies);return true;}
          }
          extras.length=0;
        }
      }
      x=target.x;y=target.y;
    }
    // Remove marks for enemies killed during the synchronous chain/discharge.
    for(const id of this.charges.keys())if(!enemies.find(id))this.removeCharge(id);
    return true;
  }
  private clearObjects():void {
    for(const arc of this.arcs)arc.view.destroy();this.arcs.length=0;
    for(const view of this.arcPool)view.destroy();this.arcPool.length=0;
    for(const charge of this.charges.values())charge.view.destroy();this.charges.clear();
    for(const view of this.chargePool)view.destroy();this.chargePool.length=0;
    this.chainCandidates.length=this.forkCandidates.length=this.dischargeCandidates.length=0;
  }
  reset(_runId=0):void{this.clearObjects();this.casts=this.cooldown=this.cleared=0;}
}
