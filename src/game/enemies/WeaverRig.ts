import type Phaser from 'phaser';
import type { Enemy } from './EnemySystem';
import { computeWeaverPose, type WeaverPose } from './weaverAnimation';
import { addSpriteImage, setSpriteKey, spriteKeyOf } from '../art/SpriteAtlas';

export type { WeaverPose } from './weaverAnimation';

/** Six arms, three floating shards and a core; hidden arms are reused at half health. */
export class WeaverRig {
  readonly parts:Phaser.GameObjects.Image[]=[];
  private spool=0;
  private target=0;
  private time=0;private drift=0;private tinted=false;private fill=false;private tint=0xffffff;
  constructor(scene:Phaser.Scene,private enemy:Enemy) {
    for(let i=0;i<10;i++)this.parts.push(addSpriteImage(scene,0,0,i<6?'weaver-arm':i<9?'weaver-fragment':'weaver-core'));
    enemy.view.addAt(this.parts.slice(0,9),enemy.view.getIndex(enemy.body));
    enemy.view.addAt(this.parts[9],enemy.view.getIndex(enemy.body)+1);
  }
  advance(delta:number,dx:number):void {
    this.spool+=(this.target-this.spool)*(1-Math.exp(-delta/65));
    this.time=(this.time+delta)%12000;this.drift+=(Math.max(-8,Math.min(8,-dx*.7))-this.drift)*(1-Math.exp(-delta/220));
  }
  pose(input:WeaverPose|number):void {
    const e=this.enemy,scale=e.spec.radius/40,enraged=e.health.current<e.health.maximum/2;
    const poseInput:WeaverPose=typeof input==='number'
      ? {phase:input>0?'lines':'idle',charge:input,actionProgress:0,linesActive:false,orbStage:'out',enraged}
      : input;
    const out=computeWeaverPose(poseInput,this.time,this.drift,scale);
    const key=poseInput.enraged?'weaver-torso-enraged':'weaver-torso';if(spriteKeyOf(e.body)!==key)setSpriteKey(e.body,key);
    e.body.setVisible(true).setAlpha(out.torsoAlpha).setPosition(out.torsoX,out.torsoY).setScale(out.torsoScaleX,out.torsoScaleY).setRotation(out.torsoRotation);
    for(let i=0;i<6;i++) {
      const side=i%2===0?-1:1,arm=out.arms[i],a=this.parts[i];
      a.setVisible(arm.visible).setAlpha(out.torsoAlpha).setOrigin(side<0?.85:.15,.5).setScale(arm.scaleX,arm.scaleY).setFlipX(side<0)
        .setPosition(arm.x,arm.y).setRotation(arm.rotation);
    }
    for(let i=0;i<3;i++) {
      const sh=out.shards[i];
      this.parts[6+i].setVisible(true).setAlpha(out.torsoAlpha).setScale(sh.scale).setPosition(sh.x,sh.y).setRotation(sh.rotation);
    }
    const winding=poseInput.charge*Math.PI*.75;
    const unwind=Math.sin(poseInput.actionProgress*Math.PI)*.6;
    this.target=winding-unwind;
    this.parts[9].setVisible(true).setRotation(out.torsoRotation+this.spool).setPosition(out.torsoX,out.coreY).setScale(out.coreScale).setAlpha(out.coreAlpha);
    this.syncTint();
  }
  /** Horizontal void rift unfold, dramatic four-arm bloom, then settle into idle stance. */
  entrance(progress:number):void {
    const e=this.enemy,scale=e.spec.radius/40;
    if(progress<0){
      setSpriteKey(e.body,'weaver-torso').setVisible(true).setPosition(0,-15).setScale(scale*0.08,scale).setRotation(0).setAlpha(0.35);
      for(let i=0;i<9;i++)this.parts[i].setVisible(false);
      this.parts[9].setVisible(true).setPosition(0,-6).setScale(scale*0.45).setAlpha(0.5);
      return;
    }
    setSpriteKey(e.body,'weaver-torso').setVisible(true).setAlpha(1);
    for(let i=0;i<10;i++)this.parts[i].setVisible(i<4||i>=6);
    let sx=1,armSpread=0,fragSpread=0;
    if(progress<0.28){
      const p=1-(1-progress/0.28)**3;
      sx=0.08+p*0.92;fragSpread=(1-p)*52;armSpread=-0.3;
    }else if(progress<0.68){
      const p=1-(1-(progress-0.28)/0.4)**3;
      armSpread=-0.3+p*0.85;
    }else{
      const p=(progress-0.68)/0.32;
      armSpread=0.55*(1-(p<0.5?4*p*p*p:1-(-2*p+2)**3/2));
    }
    e.body.setPosition(0,-15).setScale(scale*sx,scale).setRotation(0);
    for(let i=0;i<4;i++){
      const side=i%2===0?-1:1,row=Math.floor(i/2);
      this.parts[i].setOrigin(side<0?.85:.15,.5).setScale(scale*sx,scale).setFlipX(side<0)
        .setPosition(side*20*scale*sx,(-42+row*18)*scale)
        .setRotation(side*((row-1)*.38-armSpread));
    }
    for(let i=0;i<3;i++){
      this.parts[6+i].setScale(scale*.8).setPosition((i-1)*(25+fragSpread)*scale,(37+(i%2)*11)*scale).setRotation((i-1)*.3);
    }
    this.parts[9].setPosition(0,-6).setScale(scale*(0.8+Math.max(0,armSpread)*0.32)).setAlpha(0.95);
    this.syncTint();
  }
  syncTint():void {
    const b=this.enemy.body;if(this.tinted===b.isTinted&&this.fill===b.tintFill&&this.tint===b.tintTopLeft)return;
    this.tinted=b.isTinted;this.fill=b.tintFill;this.tint=b.tintTopLeft;
    for(const p of this.parts)if(b.tintFill)p.setTintFill(b.tintTopLeft);else if(b.isTinted)p.setTint(b.tintTopLeft);else p.clearTint();
  }
  destroy():void {for(const p of this.parts)p.destroy();this.parts.length=0;}
}
