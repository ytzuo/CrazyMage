import { audioFor } from '../audio/GameAudio';
import type Phaser from 'phaser';
import { pickVariantIndex, SPELL_VARIANTS } from '../art/SpellTextures';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { FireFieldSpec } from '../combat/BurnSpec';
interface Tongue {
  view:Phaser.GameObjects.Image;
  baseScale:number;
  phase:number;
  speed:number;
  frame:number;
  frameWait:number;
}
interface Field {
  x:number;y:number;age:number;remaining:number;phase:number;spec:FireFieldSpec;
  view:Phaser.GameObjects.Container;
  base:Phaser.GameObjects.Image;
  tongues:Tongue[];
}
/** Three cohesive upright flame-cluster layouts (relative to field radius: [dx, dy, scale]). */
const TONGUE_LAYOUTS:readonly (readonly [number,number,number])[][]=[
  [[-0.36,-0.04,0.44],[0.34,0.02,0.42],[-0.04,0.18,0.54],[0.12,-0.22,0.38]],
  [[-0.32,0.12,0.46],[0.36,-0.08,0.4],[0.02,0.04,0.56],[-0.14,-0.22,0.38]],
  [[-0.38,-0.1,0.42],[0.28,0.16,0.48],[0.06,-0.06,0.52],[-0.1,0.24,0.36]],
];
/** Bounded ground-fire fields (<= 18, upright flickering tongues over ember bed). Shared 300ms tick applies strongest overlap. */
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
    const variant=pickVariantIndex(SPELL_VARIANTS.fireField);
    const flip=Math.random()<0.5?-1:1;
    const size=spec.radius*2;
    const view=this.scene.add.container(x,y).setDepth(5);
    // Keep the hearth upright in 2.5D perspective (flipX only, never rotate flames upside-down).
    const base=this.scene.add.image(0,0,`fire-field-${variant}`)
      .setDisplaySize(size,size)
      .setFlipX(flip<0)
      .setAlpha(0.75);
    const tongues:Tongue[]=[];
    const layout=TONGUE_LAYOUTS[variant%TONGUE_LAYOUTS.length];
    const children:Phaser.GameObjects.Image[]=[base];
    for(let i=0;i<layout.length;i++){
      const [ox,oy,scale]=layout[i];
      const frame=(this.seed+i)%SPELL_VARIANTS.fireTongue;
      const baseScale=(spec.radius/56)*scale;
      const img=this.scene.add.image(ox*spec.radius*flip,oy*spec.radius,`fire-tongue-${frame}`)
        .setOrigin(0.5,0.88)
        .setScale(baseScale,baseScale*0.25)
        .setFlipX((i+this.seed)%2===0)
        .setAlpha(0.85);
      children.push(img);
      tongues.push({view:img,baseScale,phase:phase+i*1.9,speed:0.88+(i%3)*0.16,frame,frameWait:60+i*25});
    }
    view.add(children);
    this.fields.push({x,y,age:0,remaining:spec.duration,phase,spec,view,base,tongues});
  }
  /** Stops combat updates immediately when a field completes a wave. */
  update(delta:number,enemies:EnemySystem):boolean {
    if(!this.fields.length){this.wait=300;return false;}
    for(let i=this.fields.length-1;i>=0;i--) {
      const field=this.fields[i];
      field.age+=delta;
      field.remaining-=delta;
      if(field.remaining<=0){field.view.destroy();this.fields.splice(i,1);continue;}
      const ignite=Math.min(1,field.age/180);
      const rise=1-(1-ignite)**3;
      const cool=Math.min(1,field.remaining/480);
      const glowPulse=0.72+0.1*Math.sin(field.age/150+field.phase);
      field.base.setAlpha(cool*glowPulse);
      for(let j=0;j<field.tongues.length;j++){
        const t=field.tongues[j];
        t.frameWait-=delta;
        if(t.frameWait<=0){
          t.frameWait+=92+(j%3)*18;
          t.frame=(t.frame+1)%SPELL_VARIANTS.fireTongue;
          t.view.setTexture(`fire-tongue-${t.frame}`);
        }
        const wave=field.age*0.0085*t.speed+t.phase;
        const stretch=0.86+0.19*Math.sin(wave)+0.07*Math.sin(wave*2.3);
        const width=0.93+0.09*Math.cos(wave*1.3);
        const sway=Math.sin(wave*0.85)*0.14;
        const lifeScale=rise*(0.28+0.72*cool);
        t.view
          .setScale(t.baseScale*width,t.baseScale*stretch*lifeScale)
          .setRotation(sway)
          .setAlpha(cool*(0.76+0.16*Math.sin(wave*1.4)));
      }
    }
    this.wait-=delta;
    if(this.wait>0)return false;
    this.wait+=300;
    // Emit sparse rising sparks from at most 2 active fields per tick inside the 96-mote budget.
    const emberBudget=Math.min(2,this.fields.length);
    for(let e=0;e<emberBudget;e++){
      const f=this.fields[this.emberCursor%this.fields.length];
      this.emberCursor=(this.emberCursor+1)%this.fields.length;
      if(f.remaining>400)enemies.effects.fieldEmber(f.x,f.y,f.spec.radius,++this.seed);
    }
    const cleared=enemies.waves.cleared;
    const activeFields=[...this.fields];
    for(const enemy of [...enemies.enemies]) {
      if(enemy.spawning>0||enemy.burrowed||enemy.health.dead)continue;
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
