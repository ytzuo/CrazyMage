import { audioFor } from '../audio/GameAudio';
import Phaser from 'phaser';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { FireFieldSpec } from '../combat/BurnSpec';
interface Field {
  x:number;y:number;age:number;remaining:number;phase:number;spec:FireFieldSpec;
  view:Phaser.GameObjects.Container;
  scorch:Phaser.GameObjects.Image;
  flamesA:Phaser.GameObjects.Image;
  flamesB:Phaser.GameObjects.Image;
}
/** Bounded ground-fire fields (<= 18, 3 cached layers each). Shared 300ms tick applies strongest overlap. */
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
    const size=spec.radius*2;
    const view=this.scene.add.container(x,y).setDepth(5);
    const scorch=this.scene.add.image(0,0,'fire-field-scorch').setDisplaySize(size*1.06,size*1.06).setRotation(phase);
    const flamesA=this.scene.add.image(0,0,'fire-field-flames').setDisplaySize(size,size).setRotation(phase*0.7).setBlendMode(Phaser.BlendModes.ADD);
    const flamesB=this.scene.add.image(0,0,'fire-field-flames').setDisplaySize(size*0.78,size*0.78).setRotation(-phase).setBlendMode(Phaser.BlendModes.ADD);
    view.add([scorch,flamesA,flamesB]).setScale(0.62);
    this.fields.push({x,y,age:0,remaining:spec.duration,phase,spec,view,scorch,flamesA,flamesB});
  }
  /** Stops combat updates immediately when a field completes a wave. */
  update(delta:number,enemies:EnemySystem):boolean {
    if(!this.fields.length){this.wait=300;return false;}
    const dtSec=delta/1000;
    for(let i=this.fields.length-1;i>=0;i--) {
      const field=this.fields[i];
      field.age+=delta;
      field.remaining-=delta;
      if(field.remaining<=0){field.view.destroy();this.fields.splice(i,1);continue;}
      // Rapid ignite bloom on spawn, smooth ember cool-down fade before expiry.
      const bloom=Math.min(1,field.age/180);
      const scale=0.62+0.38*(1-(1-bloom)**3);
      const fadeOut=Math.min(1,field.remaining/550);
      const flickerA=0.56+0.16*Math.sin(field.age/110+field.phase);
      const flickerB=0.48+0.18*Math.cos(field.age/88+field.phase*1.7);
      field.view.setScale(scale);
      field.scorch.setAlpha(fadeOut*(0.76+0.08*Math.sin(field.age/190+field.phase)));
      field.flamesA.setRotation(field.flamesA.rotation+dtSec*0.34).setAlpha(fadeOut*flickerA);
      field.flamesB.setRotation(field.flamesB.rotation-dtSec*0.48).setAlpha(fadeOut*flickerB)
        .setScale((field.spec.radius*1.56/256)*(0.94+0.09*Math.sin(field.age/95+field.phase)));
    }
    this.wait-=delta;
    if(this.wait>0)return false;
    this.wait+=300;
    // Emit sparse rising embers from at most 4 active fields per tick inside the 96-mote budget.
    const emberBudget=Math.min(4,this.fields.length);
    for(let e=0;e<emberBudget;e++){
      const f=this.fields[this.emberCursor%this.fields.length];
      this.emberCursor=(this.emberCursor+1)%this.fields.length;
      if(f.remaining>350)enemies.effects.fieldEmber(f.x,f.y,f.spec.radius,++this.seed);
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
