import { prepareIceTextures } from '../art/SpellTextures';
import type Phaser from 'phaser';
import { ARENA, type Direction } from '../config';
import type { Enemy, EnemySystem } from '../enemies/EnemySystem';
import type { IceSpec } from '../upgrades/build';
import { preserveCooldown } from '../combat/DamageResolver';
import { segmentCircleHit } from '../combat/collision';
import { skillEndpoint } from './SchoolSkill';
import { IceLanceFields } from './IceLanceFields';
interface Lance {view:Phaser.GameObjects.Image;aim:Direction;spec:IceSpec;distance:number;reach:number;range:number;delay:number;hits:Set<number>}
/** Directional piercing lances retain launch snapshots, including delayed follow-up shots. */
export class IceSpell {
  private cooldown=0;
  private lances:Lance[]=[];
  private viewPool:Phaser.GameObjects.Image[]=[];
  private setPool:Set<number>[]=[];
  private hits:{enemy:Enemy;t:number}[]=[];
  private fields:IceLanceFields;
  private cleared=0;
  casts=0;
  get projectileCount():number{return this.lances.length;}
  get impactCount():number{return this.fields.count*2;}
  constructor(private scene:Phaser.Scene,private spec:IceSpec){prepareIceTextures(scene);this.fields=new IceLanceFields(scene);}
  configure(spec:IceSpec):void{this.cooldown=preserveCooldown(this.cooldown,this.spec.cooldown,spec.cooldown);this.spec=spec;}
  private acquireView(x:number,y:number,angle:number,visible:boolean):Phaser.GameObjects.Image {
    const recycled=this.viewPool.pop();
    if(recycled) return recycled.setPosition(x,y).setRotation(angle).setDisplaySize(88,28).setVisible(visible).setActive(true);
    return this.scene.add.image(x,y,'ice-lance-detail').setDepth(12).setRotation(angle).setDisplaySize(88,28).setVisible(visible);
  }
  private releaseLance(lance:Lance):void {
    lance.hits.clear();
    if(this.setPool.length<48)this.setPool.push(lance.hits);
    if(this.viewPool.length<48)this.viewPool.push(lance.view.setVisible(false).setActive(false));
    else lance.view.destroy();
  }
  cast(x:number,y:number,direction:Direction,enemies:EnemySystem):boolean {
    const count=Math.min(4,this.spec.pulses);
    if(this.cooldown>0||this.lances.length+count>48)return false;
    const length=Math.hypot(direction.x,direction.y)||1,aim={x:direction.x/length,y:direction.y/length};
    if(!aim.x&&!aim.y)aim.x=1;
    x=Math.max(ARENA.inset,Math.min(ARENA.width-ARENA.inset,x));
    y=Math.max(ARENA.inset,Math.min(ARENA.height-ARENA.inset,y));
    const angle=Math.atan2(aim.y,aim.x);
    for(let i=0;i<count;i++){
      const range=(this.spec.reach??560)*(1-0.25*i);
      const end=skillEndpoint(x,y,aim,range),reach=Math.hypot(end.x-x,end.y-y);
      const view=this.acquireView(x,y,angle,i===0);
      const hits=this.setPool.pop() ?? new Set<number>();
      this.lances.push({view,aim,spec:this.spec,distance:0,reach,range,delay:i*this.spec.echoDelay,hits});
    }
    this.cleared=enemies.waves.cleared;this.casts++;this.cooldown=this.spec.cooldown;return true;
  }
  update(delta:number,enemies:EnemySystem,origin?:Direction,cooldownRate=1):void {
    this.cooldown=Math.max(0,this.cooldown-delta*cooldownRate);
    if(enemies.waves.cleared!==this.cleared){this.clearObjects();this.cleared=enemies.waves.cleared;return;}
    if(this.fields.update(delta,enemies)){this.clearObjects();this.cleared=enemies.waves.cleared;return;}
    if(!this.lances.length)return;
    for(let i=this.lances.length-1;i>=0;i--){
      const lance=this.lances[i];let step=delta;
      for(const id of lance.hits)if(id>=0&&!enemies.find(id))lance.hits.delete(id);
      if(lance.delay>0){
        lance.delay-=delta;if(lance.delay>0)continue;
        step=-lance.delay;lance.delay=0;
        // Sample the caster only at release; airborne lances keep their own trajectory.
        const ox=Math.max(ARENA.inset,Math.min(ARENA.width-ARENA.inset,origin?.x??lance.view.x));
        const oy=Math.max(ARENA.inset,Math.min(ARENA.height-ARENA.inset,origin?.y??lance.view.y));
        const end=skillEndpoint(ox,oy,lance.aim,lance.range);
        lance.reach=Math.hypot(end.x-ox,end.y-oy);
        lance.view.setPosition(ox,oy).setVisible(true);
      }
      const px=lance.view.x,py=lance.view.y,travel=Math.min(lance.reach-lance.distance,(lance.spec.speed??620)*step/1000);
      const x=px+lance.aim.x*travel,y=py+lance.aim.y*travel;
      const minX=px<x?px:x,maxX=px>x?px:x,minY=py<y?py:y,maxY=py>y?py:y;
      this.hits.length=0;
      const hitRadius=lance.spec.hitRadius??16;
      for(let j=0;j<enemies.enemies.length;j++){
        const enemy=enemies.enemies[j];
        if(enemy.spawning>0||enemy.burrowed||enemy.health.dead||lance.hits.has(enemy.id))continue;
        const pad=enemy.spec.radius+hitRadius;
        const ex=enemy.view.x,ey=enemy.view.y;
        if(ex+pad<minX||ex-pad>maxX||ey+pad<minY||ey-pad>maxY)continue;
        const t=segmentCircleHit(px,py,x,y,ex,ey,pad);
        if(t!==null)this.hits.push({enemy,t});
      }
      if(this.hits.length>1)this.hits.sort((a,b)=>a.t-b.t);
      for(let j=0;j<this.hits.length;j++){
        const enemy=this.hits[j].enemy;
        if(enemy.health.dead)continue;
        const ex=enemy.view.x,ey=enemy.view.y;
        if(enemies.hit(enemy,lance.spec.damage,lance.aim,'spell',null,false,lance.spec.effects)){
          lance.hits.add(enemy.id);enemies.slow(enemy,lance.spec.slow,lance.spec.duration);
          enemies.effects.spellHit(ex,ey,'ice',lance.aim);
          if(lance.spec.effects?.hitShards&&enemies.waves.cleared===this.cleared)
            enemies.burstIceOnHit(ex,ey,lance.spec.effects.hitShards,enemy.id);
        }
        if(enemies.waves.cleared!==this.cleared){this.hits.length=0;this.clearObjects();this.cleared=enemies.waves.cleared;return;}
      }
      this.hits.length=0;
      if(enemies.anchorCount){
        const anchorHits=enemies.damageAnchorsSegment(px,py,x,y,hitRadius,lance.spec.damage,lance.hits);
        for(let j=0;j<anchorHits.length;j++)enemies.effects.spellHit(anchorHits[j].x,anchorHits[j].y,'ice',lance.aim);
      }
      lance.distance+=travel;lance.view.setPosition(x,y);
      if(lance.distance>=lance.reach){
        this.fields.add(x,y,lance.spec);this.releaseLance(lance);this.lances.splice(i,1);
      }
    }
  }
  private clearObjects():void{
    for(const lance of this.lances)lance.view.destroy();this.lances.length=0;
    for(const view of this.viewPool)view.destroy();this.viewPool.length=0;
    this.setPool.length=0;
    this.hits.length=0;this.fields.reset();
  }
  reset(_runId=0):void{this.clearObjects();this.casts=this.cooldown=this.cleared=0;}
}
