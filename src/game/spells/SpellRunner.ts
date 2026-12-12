import { audioFor } from '../audio/GameAudio';
import { WaterSpell, type SurfRider } from './WaterSpell';
import type Phaser from 'phaser';
import type { Direction } from '../config';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { DamageSource } from '../ultimates/UltimateCharge';
import type { EffectiveBuild } from '../upgrades/build';
import { FireballSpell } from './FireballSpell';
import { IceSpell } from './IceSpell';
import { LightningSpell } from './LightningSpell';
import type { LightningChargeHit } from '../combat/LightningChargeHit';
/** Exactly one active school per run; switching releases every old spell object. */
export class SpellRunner {
  get water(){return this.active instanceof WaterSpell?this.active:undefined;}
  private active:WaterSpell|FireballSpell|IceSpell|LightningSpell;
  private school:EffectiveBuild['school'];
  constructor(private scene:Phaser.Scene,effective:EffectiveBuild){this.school=effective.school;this.active=this.create(effective);}
  private create(effective:EffectiveBuild){return effective.school==='water'?new WaterSpell(this.scene, effective.water, id => {
      const audio = audioFor(this.scene);
      if (id === 'impact') audio?.impact('water');
      else audio?.play(id, { priority: 2 });
    }):effective.school==='ice'?new IceSpell(this.scene,effective.ice):effective.school==='lightning'?new LightningSpell(this.scene,effective.lightning):new FireballSpell(this.scene,effective.fireball);}
  get casts(){return this.active.casts;}
  get projectileCount(){return this.active.projectileCount;}
  get impactCount(){return this.active.impactCount;}
  configure(effective:EffectiveBuild):void {
    if(this.school!==effective.school){this.active.reset();this.school=effective.school;this.active=this.create(effective);}
    else if(this.active instanceof FireballSpell)this.active.configure(effective.fireball);
    else if(this.active instanceof IceSpell)this.active.configure(effective.ice);
    else if(this.active instanceof WaterSpell)this.active.configure(effective.water);
    else this.active.configure(effective.lightning);
  }
  enemyDefeated(id:number,x:number,y:number,enemies:EnemySystem,source:DamageSource|null):void {
    if(this.active instanceof LightningSpell)this.active.enemyDefeated(id,x,y,enemies,source);
  }
  readonly accumulateLightning:LightningChargeHit=(enemy,enemies,burstHits,source)=>{
    if(this.active instanceof LightningSpell)this.active.accumulateCharge(enemy,enemies,burstHits,source);
  };
  update(delta:number,enemies:EnemySystem,origin?:Direction,cooldownRate=1,player?:SurfRider){if(this.active instanceof WaterSpell)this.active.update(delta,enemies,origin,cooldownRate,player);else if(this.active instanceof FireballSpell||this.active instanceof IceSpell)this.active.update(delta,enemies,origin,cooldownRate);else this.active.update(delta,enemies,cooldownRate);}
  updateVisuals(delta:number):void {
    if(this.active instanceof FireballSpell||this.active instanceof WaterSpell)this.active.updateVisuals(delta);
  }
  cast(x:number,y:number,aim:Direction,enemies:EnemySystem){
    const cast=this.active instanceof WaterSpell||this.active instanceof FireballSpell?this.active.cast(x,y,aim):this.active.cast(x,this.active instanceof IceSpell?y-12:y,aim,enemies);
    if(cast)enemies.effects.cast(x,y,this.school,aim);
    return cast;
  }
  reset(runId=0){this.active.reset(runId);}
}
