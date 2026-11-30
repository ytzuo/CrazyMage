import { audioFor } from '../audio/GameAudio';
import type Phaser from 'phaser';
import { randomSpellVariant, SPELL_VARIANTS } from '../art/SpellTextures';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { FireFieldSpec } from '../combat/BurnSpec';
interface Field {
  x:number;y:number;age:number;remaining:number;phase:number;spec:FireFieldSpec;
  view:Phaser.GameObjects.Image;
}
/** Bounded ground-fire fields (<= 18, single cached variant image each). Shared 300ms tick applies strongest overlap. */
export class FireFields {
  private fields:Field[]=[];
  private wait=300;
  private seed=0;
  private emberCursor=0;
  get count():number{return this.fields.length;}
  constructor(private scene:Phaser.Scene){}
  add(x:number,y:number,spec:FireFieldSpec):void {
    audioFor(this.scene)?.play('fire_embers',{volume:0.18,gap:0.8,priority:0});
    if(this.fields.length>=18) this.fields.shift()!.view.destroy();
    const phase=++this.seed*1.618;
    const key=randomSpellVariant('fire-field',SPELL_VARIANTS.fireField);
    const size=spec.radius*2;
    const view=this.scene.add.image(x,y,key)
      .setDepth(5)
      .setDisplaySize(size*0.78,size*0.78)
      .setRotation(Math.random()*Math.PI*2)
      .setFlipX(Math.random()<0.5)
      .setAlpha(0.45);
    this.fields.push({x,y,age:0,remaining:spec.duration,phase,spec,view});
  }
  /** Stops combat updates immediately when a field completes a wave. */
  update(delta:number,enemies:EnemySystem):boolean {
    if(!this.fields.length){this.wait=300;return false;}
    for(let i=this.fields.length-1;i>=0;i--) {
      const field=this.fields[i];
      field.age+=delta;
      field.remaining-=delta;
      if(field.remaining<=0){field.view.destroy();this.fields.splice(i,1);continue;}
      const bloom=Math.min(1,field.age/160);
      const breathe=0.97+0.04*Math.sin(field.age/170+field.phase);
      const size=field.spec.radius*2*(0.78+0.22*(1-(1-bloom)**2))*breathe;
      const fadeOut=Math.min(1,field.remaining/480);
      field.view
        .setDisplaySize(size,size)
        .setAlpha(fadeOut*(0.46+0.08*Math.sin(field.age/135+field.phase)));
    }
    this.wait-=delta;
    if(this.wait>0)return false;
    this.wait+=300;
    // Emit sparse subtle rising embers from at most 2 active fields per tick inside the 96-mote budget.
    const emberBudget=Math.min(2,this.fields.length);
    for(let e=0;e<emberBudget;e++){
      const f=this.fields[this.emberCursor%this.fields.length];
      this.emberCursor=(this.emberCursor+1)%this.fields.length;
      if(f.remaining>400)enemies.effects.fieldEmber(f.x,f.y,f.spec.radius,++this.seed);
    }
    const cleared=enemies.waves.cleared;
    const activeFields=[...this.fields];
    for(const enemy of [...enemies.enemies]) {
      if(enemy.spawning>0||enemy.health.dead)continue;
      let damage=0;
      for(const field of activeFields) if((enemy.view.x-field.x)**2+(enemy.view.y-field.y)**2<=(field.spec.radius+enemy.spec.radius)**2) damage=Math.max(damage,field.spec.damage);
      if(damage>0)enemies.hit(enemy,damage,{x:0,y:0},'spell',null,true);
      if(enemies.waves.cleared!==cleared)return true;
    }
    if(enemies.anchorCount)for(const field of activeFields)enemies.damageAnchorsCircle(field.x,field.y,field.spec.radius,field.spec.damage);
    return false;
  }
  reset():void{for(const field of this.fields)field.view.destroy();this.fields=[];this.wait=300;this.emberCursor=0;}
}
