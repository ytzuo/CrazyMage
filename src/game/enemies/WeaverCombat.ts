import { bossFreezeCooldownMs, bossRestMs, enragedWarningMs, predictTargetPoint } from './difficulty';
import Phaser from 'phaser';
import { ARENA, PLAYER } from '../config';
import { segmentCircleHit } from '../combat/collision';
import type { CombatEffects } from '../effects/CombatEffects';
import type { Player } from '../entities/Player';
import type { Enemy } from './EnemySystem';
import { WeaverRig, type WeaverPose } from './WeaverRig';
import { WEAVER, weaverCollapsePoint, weaverDestination, weaverMove, weaverOrbAngles, weaverOrbReturnPoint, weaverRay, type WeaverMove } from './WeaverRules';
interface Line {
  x:number;y:number;endX:number;endY:number;wait:number;totalWait:number;life:number;hitWait:number;active:boolean;
  view:Phaser.GameObjects.Image;ends:Phaser.GameObjects.Image[];baseScaleY:number;
}
interface Orb {
  x:number;y:number;endX:number;endY:number;time:number;stage:'out'|'pause'|'return';hit:boolean;
  curveDir:1|-1;view:Phaser.GameObjects.Image;path:Phaser.GameObjects.Image;baseScale:number;
  apex:Phaser.GameObjects.Image|null;apexFade:number;apexBaseScale:number;
}
interface CollapseWell {
  x:number;y:number;wait:number;total:number;resolved:boolean;
  view:Phaser.GameObjects.Image;baseScale:number;
}
interface RecallNova {
  x:number;y:number;radius:number;wait:number;total:number;resolved:boolean;
  view:Phaser.GameObjects.Image;baseScale:number;
}
interface Fight {
  enemy:Enemy;rig:WeaverRig;phase:'idle'|'teleport'|'landing'|'lines'|'orb-warning'|'orbs'|'collapse';
  last:WeaverMove|null;timer:number;total:number;enraged:boolean;reserved:boolean;
  destination:{x:number;y:number};marker:Phaser.GameObjects.Image|null;teleportRing:Phaser.GameObjects.Image|null;
  teleportRingFade:number;teleportRingBaseScale:number;ghost:Phaser.GameObjects.Image|null;
  lines:Line[];linesFollowupAdded:boolean;orbs:Orb[];orbCurveDir:1|-1;recallNova:RecallNova|null;
  wells:CollapseWell[];wellsRemaining:number;wellWait:number;wellIndex:number;collapseLineAdded:boolean;lastWellX:number;lastWellY:number;
  angle:number;pose:WeaverPose;
}
/** At most six simultaneous casts: 24 lines, 42 orbs (5 normal / 7 enraged), 30 collapse wells, six markers and six ghosts.
 * A cast reserves its entire budget before creating objects. Owner cancellation owns cleanup.
 */
export class WeaverCombat {
  private fights=new Map<number,Fight>();private reserved=0;
  constructor(private scene:Phaser.Scene, private effects?:CombatEffects) {}
  get rigCount():number {return this.fights.size;}
  get activeCount():number {return this.reserved;}
  get lineCount():number {let n=0;for(const f of this.fights.values())n+=f.lines.length;return n;}
  get orbCount():number {let n=0;for(const f of this.fights.values())n+=f.orbs.length;return n;}
  get wellCount():number {let n=0;for(const f of this.fights.values())n+=f.wells.length;return n;}
  get markerCount():number {let n=0;for(const f of this.fights.values())n+=Number(!!f.marker);return n;}
  get ghostCount():number {let n=0;for(const f of this.fights.values())n+=Number(!!f.ghost);return n;}
  attach(enemy:Enemy):void {
    if(this.fights.has(enemy.id))return;
    this.fights.set(enemy.id,{enemy,rig:new WeaverRig(this.scene,enemy),phase:'idle',last:null,timer:0,total:1,enraged:false,reserved:false,
      destination:{x:0,y:0},marker:null,teleportRing:null,teleportRingFade:0,teleportRingBaseScale:1,ghost:null,
      lines:[],linesFollowupAdded:false,orbs:[],orbCurveDir:1,recallNova:null,
      wells:[],wellsRemaining:0,wellWait:0,wellIndex:0,collapseLineAdded:false,lastWellX:0,lastWellY:0,angle:0,
      pose:{phase:'idle',charge:0,actionProgress:0,linesActive:false,orbStage:'out',enraged:false}});
    enemy.cooldown=WEAVER.initialRest;this.pose(enemy);
  }
  inspect(id:number) {
    const f=this.fights.get(id);return f?{phase:f.phase,last:f.last,timer:f.timer,enraged:f.enraged,cooldown:f.enemy.cooldown,
      destination:{...f.destination},ghost:!!f.ghost,marker:!!f.marker,rigImages:f.rig.parts.length,
      visibleArms:f.rig.parts.slice(0,6).filter(p=>p.visible).length,
      lines:f.lines.map(l=>({x:l.x,y:l.y,endX:l.endX,endY:l.endY,wait:l.wait,life:l.life,active:l.active})),
      orbs:f.orbs.map(o=>({x:o.x,y:o.y,endX:o.endX,endY:o.endY,time:o.time,stage:o.stage,viewX:o.view.x,viewY:o.view.y})),
      wells:f.wells.map(w=>({x:w.x,y:w.y,wait:w.wait,resolved:w.resolved}))}:null;
  }
  update(enemy:Enemy,delta:number,player:Player):void {
    const f=this.fights.get(enemy.id);if(!f||delta<=0)return;
    const oldX=enemy.view.x;
    this.updateLines(f,delta,player);
    if(f.phase==='teleport') {
      f.timer=Math.max(0,f.timer-delta);enemy.windup=f.timer;
      const prog=1-f.timer/f.total;
      f.marker?.setAlpha(.28+.48*prog+Math.sin(f.timer*0.025)*0.08);
      f.teleportRing?.setAlpha(.3+.52*prog);
      if(f.timer===0) {
        f.marker?.destroy();f.marker=null;
        const fromX=enemy.view.x, fromY=enemy.view.y;
        this.effects?.bossRiftBlink(fromX,fromY,false,f.enraged);
        if(f.enraged) {
          f.ghost=this.scene.add.image(fromX,fromY-15,'enemy-weaver-enraged-detail').setScale(enemy.spec.radius/40).setAlpha(.42).setTint(0xd8a8ff).setBlendMode(Phaser.BlendModes.ADD).setDepth(8);
          const angle=Math.atan2(player.view.y-fromY,player.view.x-fromX);
          this.line(f,player.view.x,player.view.y,angle+Math.PI/4);
          this.line(f,player.view.x,player.view.y,angle-Math.PI/4);
        }
        enemy.view.setPosition(f.destination.x,f.destination.y);enemy.knockback.x=enemy.knockback.y=0;
        if(Math.hypot(player.view.x-f.destination.x,player.view.y-f.destination.y)<=WEAVER.teleportImpactRadius+PLAYER.radius) {
          player.hurt(enemy.spec.damage,f.destination.x,f.destination.y);
        }
        if(f.teleportRing) {
          f.teleportRing.setTexture('enemy-artillery-impact').setDisplaySize(WEAVER.teleportImpactRadius*2.1,WEAVER.teleportImpactRadius*2.1)
            .setTint(f.enraged?0xff92ef:0xd49eff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
          f.teleportRingBaseScale=f.teleportRing.scaleX;
          f.teleportRingFade=WEAVER.collapseFeedback;
        }
        this.effects?.bossRiftBlink(f.destination.x,f.destination.y,true,f.enraged);
        this.effects?.shake(65,0.0018);
        f.phase='landing';f.timer=f.enraged?WEAVER.enragedLanding:WEAVER.landing;
      }
    } else if(f.phase==='landing') {
      f.timer=Math.max(0,f.timer-delta);
      if(f.teleportRing) {
        f.teleportRingFade-=delta;
        if(f.teleportRingFade<=0){f.teleportRing.destroy();f.teleportRing=null;}
        else {
          const fade=f.teleportRingFade/WEAVER.collapseFeedback;
          f.teleportRing.setAlpha(fade).setScale(f.teleportRingBaseScale*(1+(1-fade)*0.22));
        }
      }
      f.ghost?.setAlpha(.28+.18*Math.sin(f.timer*0.02));
      if(f.timer===0&&!f.lines.length)this.recover(f);
    } else if(f.phase==='lines') {
      if(f.enraged&&!f.linesFollowupAdded&&f.lines.some(l=>l.active)) {
        f.linesFollowupAdded=true;
        const ang=Math.atan2(player.view.y-enemy.view.y,player.view.x-enemy.view.x);
        this.line(f,player.view.x,player.view.y,ang+1.15);
        this.line(f,player.view.x,player.view.y,ang-1.15);
      }
      if(!f.lines.length)this.recover(f);
    } else if(f.phase==='orb-warning') {
      f.timer=Math.max(0,f.timer-delta);enemy.windup=f.timer;
      for(const orb of f.orbs)orb.path.setAlpha(.25+.38*(1-f.timer/f.total));
      // Travel begins on the next update, so a long frame cannot consume the warning and outbound leg.
      if(f.timer===0){
        f.phase='orbs';
        this.effects?.bossOrbPulse(enemy.view.x,enemy.view.y,false);
        for(const o of f.orbs)o.view.setVisible(true).setBlendMode(Phaser.BlendModes.ADD);
      }
    } else if(f.phase==='orbs') {
      this.updateOrbs(f,delta,player);if(!f.orbs.length&&!f.recallNova)this.recover(f);
    } else if(f.phase==='collapse') {
      this.updateCollapse(f,delta,player);
      if(!f.wells.length&&f.wellsRemaining===0&&!f.lines.length)this.recover(f);
    } else {
      enemy.cooldown=Math.max(0,enemy.cooldown-delta);
      const dx=player.view.x-enemy.view.x,dy=player.view.y-enemy.view.y,distance=Math.hypot(dx,dy);
      if(enemy.cooldown===0&&distance<enemy.spec.range&&this.reserved<WEAVER.maximumFights)this.begin(f,player);
      else if(distance>390||distance<250) {
        const direction=distance<250?-1:1,step=Math.min(Math.abs(distance-320),enemy.spec.speed*(1-enemy.slow.strength)*delta/1000);
        const margin=ARENA.inset+enemy.spec.radius;
        if(distance>.001)enemy.view.setPosition(Math.max(margin,Math.min(ARENA.width-margin,enemy.view.x+dx/distance*step*direction)),
          Math.max(margin,Math.min(ARENA.height-margin,enemy.view.y+dy/distance*step*direction)));
      }
    }
    f.rig.advance(delta,enemy.view.x-oldX);
  }
  private begin(f:Fight,player:Player):void {
    const e=f.enemy;f.reserved=true;this.reserved++;f.last=weaverMove(f.last);f.enraged=e.health.current<=e.health.maximum/2;
    f.angle=Math.atan2(player.view.y-e.view.y,player.view.x-e.view.x);e.aim.x=Math.cos(f.angle);e.aim.y=Math.sin(f.angle);
    if(f.last==='teleport') {
      f.phase='teleport';f.timer=f.total=enragedWarningMs(WEAVER.teleportWarning,f.enraged);e.windup=f.timer;
      f.destination=weaverDestination(e.view.x,e.view.y,player.view.x,player.view.y,e.spec.radius);
      f.marker=this.scene.add.image(f.destination.x,f.destination.y-15,f.enraged?'enemy-weaver-enraged-detail':'enemy-weaver-detail')
        .setScale(e.spec.radius/40).setAlpha(.3).setTint(0xc3a0ff).setDepth(7);
      f.teleportRing=this.scene.add.image(f.destination.x,f.destination.y,'enemy-range-ranged')
        .setDisplaySize(WEAVER.teleportImpactRadius*2,WEAVER.teleportImpactRadius*2).setTint(f.enraged?0xff94ee:0xd4a6ff).setDepth(7).setAlpha(.3);
      f.teleportRingFade=0;
    } else if(f.last==='lines') {
      f.phase='lines';f.linesFollowupAdded=false;f.timer=f.total=enragedWarningMs(WEAVER.lineWarning,f.enraged);e.windup=f.timer;
      // X-cross slash directly intersecting the player's position to force immediate evasion.
      this.line(f,player.view.x,player.view.y,f.angle+0.62);
      this.line(f,player.view.x,player.view.y,f.angle-0.62);
    } else if(f.last==='orbs') {
      f.phase='orb-warning';f.timer=f.total=enragedWarningMs(WEAVER.orbWarning,f.enraged);e.windup=f.timer;
      f.orbCurveDir=f.orbCurveDir===1?-1:1;
      for(const offset of weaverOrbAngles(f.enraged)) {
        const end=weaverRay(e.view.x,e.view.y,f.angle+offset,WEAVER.orbDistance,ARENA.inset+WEAVER.orbRadius);
        const path=this.scene.add.image((e.view.x+end.x)/2,(e.view.y+end.y)/2,'weaver-line-warning').setRotation(f.angle+offset).setDisplaySize(end.length,24).setDepth(7).setAlpha(.25);
        const view=this.scene.add.image(e.view.x,e.view.y,'weaver-orb').setDisplaySize(WEAVER.orbRadius*2.4,WEAVER.orbRadius*2.4).setDepth(10).setVisible(false);
        f.orbs.push({x:e.view.x,y:e.view.y,endX:end.x,endY:end.y,time:0,stage:'out',hit:false,curveDir:f.orbCurveDir,view,path,baseScale:view.scaleX,apex:null,apexFade:0,apexBaseScale:1});
      }
    } else {
      f.phase='collapse';f.collapseLineAdded=false;f.wellIndex=0;
      const totalCount=f.enraged?WEAVER.collapseEnragedCount:WEAVER.collapseCount;
      const warnMs=enragedWarningMs(WEAVER.collapseWarning,f.enraged);
      f.wellsRemaining=totalCount-1;f.wellWait=WEAVER.collapseStagger;
      f.timer=f.total=warnMs+f.wellsRemaining*WEAVER.collapseStagger;e.windup=f.timer;
      this.spawnWell(f,player.view.x,player.view.y,warnMs);
    }
  }
  private spawnWell(f:Fight,px:number,py:number,warnMs=enragedWarningMs(WEAVER.collapseWarning,f.enraged)):void {
    if(f.wells.length>=WEAVER.wellsPerBoss)throw Error('Weaver collapse well reservation exceeded');
    const pt=weaverCollapsePoint(px,py);
    f.lastWellX=pt.x;f.lastWellY=pt.y;f.wellIndex++;
    const view=this.scene.add.image(pt.x,pt.y,'enemy-range-ranged').setDisplaySize(WEAVER.collapseRadius*2,WEAVER.collapseRadius*2).setTint(0xd4a6ff).setDepth(7).setAlpha(.42);
    f.wells.push({x:pt.x,y:pt.y,wait:warnMs,total:warnMs,resolved:false,view,baseScale:view.scaleX});
  }
  private updateCollapse(f:Fight,delta:number,player:Player):void {
    f.timer=Math.max(0,f.timer-delta);f.enemy.windup=f.timer;
    if(f.wellsRemaining>0) {
      f.wellWait-=delta;
      if(f.wellWait<=0){
        const pt=f.wellIndex%2===1
          ? predictTargetPoint(player.view.x,player.view.y,player.velocity.x,player.velocity.y,420,155)
          : {x:player.view.x,y:player.view.y};
        this.spawnWell(f,pt.x,pt.y);f.wellsRemaining--;f.wellWait=WEAVER.collapseStagger;
      }
    }
    for(let i=f.wells.length-1;i>=0;i--) {
      const w=f.wells[i];
      if(w.resolved) {
        w.wait-=delta;
        const fade=Math.max(0,1+w.wait/WEAVER.collapseFeedback);
        w.view.setAlpha(fade).setScale(w.baseScale*(1+(1-fade)*0.22));
        w.view.rotation+=delta*0.002;
        if(w.wait<=-WEAVER.collapseFeedback){w.view.destroy();f.wells.splice(i,1);}
        continue;
      }
      w.wait=Math.max(0,w.wait-delta);
      w.view.setAlpha(.42+.48*(1-w.wait/w.total));
      if(w.wait===0) {
        if(Math.hypot(player.view.x-w.x,player.view.y-w.y)<=WEAVER.collapseRadius+PLAYER.radius)player.hurt(f.enemy.spec.damage,w.x,w.y);
        w.view.setTexture('enemy-artillery-impact').setDisplaySize(WEAVER.collapseRadius*2.15,WEAVER.collapseRadius*2.15)
          .setTint(f.enraged?0xff92ef:0xd49eff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(1)
          .setRotation(Math.atan2(w.y-f.enemy.view.y,w.x-f.enemy.view.x));
        w.baseScale=w.view.scaleX;
        this.effects?.bossRiftBlink(w.x,w.y,true,f.enraged);
        this.effects?.shake(65,0.0018);
        w.resolved=true;w.wait=0;f.enemy.attackTime=230;
      }
    }
    if(f.enraged&&!f.collapseLineAdded&&f.wellsRemaining===0&&!f.wells.some(w=>!w.resolved)) {
      f.collapseLineAdded=true;
      const ang=Math.atan2(player.view.y-f.lastWellY,player.view.x-f.lastWellX);
      this.line(f,f.lastWellX,f.lastWellY,ang+Math.PI/4);
      this.line(f,f.lastWellX,f.lastWellY,ang-Math.PI/4);
    }
  }
  private line(f:Fight,x:number,y:number,angle:number):void {
    if(f.lines.length>=WEAVER.linesPerBoss)throw Error('Weaver line reservation exceeded');
    const margin=ARENA.inset+WEAVER.lineRadius;
    x=Math.max(margin,Math.min(ARENA.width-margin,x));y=Math.max(margin,Math.min(ARENA.height-margin,y));
    const start=weaverRay(x,y,angle+Math.PI,WEAVER.lineLength/2,margin),end=weaverRay(x,y,angle,WEAVER.lineLength/2,margin);
    const length=Math.hypot(end.x-start.x,end.y-start.y);
    const wait=enragedWarningMs(WEAVER.lineWarning,f.enraged);
    const view=this.scene.add.image((start.x+end.x)/2,(start.y+end.y)/2,'weaver-line-warning').setRotation(angle).setDisplaySize(length,WEAVER.lineRadius*2).setDepth(7).setAlpha(.6);
    const ends=[start,end].map(p=>this.scene.add.image(p.x,p.y,'weaver-sigil').setDisplaySize(54,54).setDepth(8).setAlpha(.75));
    f.lines.push({x:start.x,y:start.y,endX:end.x,endY:end.y,wait,totalWait:wait,life:WEAVER.lineLife,hitWait:0,active:false,view,ends,baseScaleY:view.scaleY});
  }
  private updateLines(f:Fight,delta:number,player:Player):void {
    for(let i=f.lines.length-1;i>=0;i--) {
      const l=f.lines[i];
      for(let j=0;j<l.ends.length;j++) l.ends[j].rotation += delta*(j===0?0.0028:-0.0028);
      if(!l.active) {
        l.wait=Math.max(0,l.wait-delta);l.view.setAlpha(.45+.45*(1-l.wait/l.totalWait));
        if(l.wait===0){
          l.active=true;
          l.view.setTexture('weaver-line-active').setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
          for(const end of l.ends) end.setBlendMode(Phaser.BlendModes.ADD).setDisplaySize(68,68).setAlpha(1);
          this.effects?.bossRiftCut(l.x,l.y,l.endX,l.endY,f.enraged);
        }
        else continue;
        // Active lifespan is not consumed by the frame that resolves its warning.
      } else {
        l.life=Math.max(0,l.life-delta);
        const fade=Math.min(1,l.life/220);
        const pulse=0.88+0.12*Math.sin(l.life*0.032);
        l.view.setAlpha(fade*pulse).setScale(l.view.scaleX,l.baseScaleY*(0.92+0.18*Math.sin(l.life*0.028)));
        for(const end of l.ends) end.setAlpha(fade);
      }
      if(l.life===0){l.view.destroy();for(const end of l.ends)end.destroy();f.lines.splice(i,1);continue;}
      l.hitWait=Math.max(0,l.hitWait-delta);
      if(l.hitWait===0&&segmentCircleHit(l.x,l.y,l.endX,l.endY,player.view.x,player.view.y,WEAVER.lineRadius+PLAYER.radius)!==null) {
        player.hurt(f.enemy.spec.damage,l.x,l.y);l.hitWait=400;
      }
    }
    if(!f.lines.length&&f.ghost){f.ghost.destroy();f.ghost=null;}
    if(f.phase==='lines')f.enemy.windup=Math.max(0,f.enemy.windup-delta);
  }
  private updateOrbs(f:Fight,delta:number,player:Player):void {
    let apexBurstTriggered=false;
    for(let i=f.orbs.length-1;i>=0;i--) {
      const o=f.orbs[i];
      o.view.rotation += delta*(o.stage==='pause'?0.018:o.stage==='return'?0.014:0.01);
      if(o.stage==='pause') {
        o.time=Math.min(WEAVER.orbPause,o.time+delta);
        const prog=o.time/WEAVER.orbPause;
        const pulse=Math.sin(o.time/80)**2;
        o.view.setAlpha(.75+.25*pulse).setScale(o.baseScale*(1+0.26*pulse));
        o.apex?.setAlpha(.3+.48*prog);
        if(o.time===WEAVER.orbPause){
          if(Math.hypot(player.view.x-o.endX,player.view.y-o.endY)<=WEAVER.orbApexRadius+PLAYER.radius)player.hurt(f.enemy.spec.damage,o.endX,o.endY);
          if(o.apex) {
            o.apex.setTexture('enemy-artillery-impact').setDisplaySize(WEAVER.orbApexRadius*2.15,WEAVER.orbApexRadius*2.15)
              .setTint(f.enraged?0xff92ef:0xd89eff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(1).setRotation(Math.atan2(o.endY-o.y,o.endX-o.x));
            o.apexBaseScale=o.apex.scaleX;o.apexFade=WEAVER.orbApexFade;
          }
          o.stage='return';o.time=0;o.hit=false;o.path.setTint(0xffaee8).setAlpha(0.55);o.view.setAlpha(1).setScale(o.baseScale*1.22);
          this.effects?.bossOrbPulse(o.endX,o.endY,true);
          apexBurstTriggered=true;
          if(!f.recallNova) {
            const radius=f.enraged?WEAVER.orbRecallEnragedRadius:WEAVER.orbRecallRadius;
            const view=this.scene.add.image(f.enemy.view.x,f.enemy.view.y,'enemy-range-ranged').setDisplaySize(radius*2,radius*2)
              .setTint(f.enraged?0xff94ee:0xd8a6ff).setDepth(7).setAlpha(.3);
            f.recallNova={x:f.enemy.view.x,y:f.enemy.view.y,radius,wait:WEAVER.orbReturnTravel,total:WEAVER.orbReturnTravel,resolved:false,view,baseScale:view.scaleX};
          }
        }
        continue;
      }
      if(o.apex&&o.stage==='return') {
        o.apexFade-=delta;
        if(o.apexFade<=0){o.apex.destroy();o.apex=null;}
        else {
          const fade=o.apexFade/WEAVER.orbApexFade;
          o.apex.setAlpha(fade).setScale(o.apexBaseScale*(1+(1-fade)*0.24));
        }
      }
      const oldX=o.view.x,oldY=o.view.y;
      const travel=o.stage==='out'?WEAVER.orbTravel:WEAVER.orbReturnTravel;
      o.time=Math.min(travel,o.time+delta);
      const progress=o.time/travel;
      let x:number,y:number;
      if(o.stage==='out') {
        x=o.x+(o.endX-o.x)*progress;y=o.y+(o.endY-o.y)*progress;
      } else {
        const pt=weaverOrbReturnPoint(o.x,o.y,o.endX,o.endY,progress,o.curveDir);
        x=pt.x;y=pt.y;
        o.path.setAlpha(0.55*(1-progress));
      }
      o.view.setPosition(x,y);
      if(!o.hit&&segmentCircleHit(oldX,oldY,x,y,player.view.x,player.view.y,WEAVER.orbRadius+PLAYER.radius)!==null) {
        o.hit=true;player.hurt(f.enemy.spec.damage,x,y);
      }
      if(o.time===travel) {
        if(o.stage==='out'){
          o.stage='pause';o.time=0;
          o.apex=this.scene.add.image(o.endX,o.endY,'enemy-range-ranged').setDisplaySize(WEAVER.orbApexRadius*2,WEAVER.orbApexRadius*2)
            .setTint(f.enraged?0xff9ef0:0xd8a6ff).setDepth(7).setAlpha(.3);
          o.apexBaseScale=o.apex.scaleX;
        } else {
          o.view.destroy();o.path.destroy();o.apex?.destroy();f.orbs.splice(i,1);
        }
      }
    }
    if(apexBurstTriggered)this.effects?.shake(65,0.0018);
    const n=f.recallNova;
    if(n) {
      if(!n.resolved) {
        n.wait=Math.max(0,n.wait-delta);
        n.view.setAlpha(.3+.54*(1-n.wait/n.total));
        if(n.wait===0||!f.orbs.length) {
          if(Math.hypot(player.view.x-n.x,player.view.y-n.y)<=n.radius+PLAYER.radius)player.hurt(f.enemy.spec.damage,n.x,n.y);
          n.view.setTexture('enemy-artillery-impact').setDisplaySize(n.radius*2.15,n.radius*2.15)
            .setTint(f.enraged?0xff8ef0:0xd69eff).setBlendMode(Phaser.BlendModes.ADD).setAlpha(1);
          n.baseScale=n.view.scaleX;
          this.effects?.bossRiftBlink(n.x,n.y,true,f.enraged);
          this.effects?.shake(85,0.0024);
          n.resolved=true;n.wait=0;f.enemy.attackTime=240;
        }
      } else {
        n.wait-=delta;
        const fade=Math.max(0,1+n.wait/WEAVER.collapseFeedback);
        n.view.setAlpha(fade).setScale(n.baseScale*(1+(1-fade)*0.22));
        n.view.rotation+=delta*0.0025;
        if(n.wait<=-WEAVER.collapseFeedback){n.view.destroy();f.recallNova=null;}
      }
    }
  }
  private recover(f:Fight):void {
    this.clear(f);f.phase='idle';f.enemy.windup=0;f.enemy.cooldown=bossRestMs(f.enemy);
  }
  pose(enemy:Enemy):void {
    const f=this.fights.get(enemy.id);if(!f)return;
    const p=f.pose;
    p.phase=f.phase;
    p.enraged=enemy.health.current<=enemy.health.maximum/2;
    p.linesActive=f.lines.some(l=>l.active);
    p.charge=0;
    p.actionProgress=0;
    p.orbStage=f.orbs[0]?.stage??'out';
    if(f.phase==='teleport'||f.phase==='orb-warning') {
      p.charge=Math.max(0,Math.min(1,1-f.timer/f.total));
    } else if(f.phase==='landing') {
      const landingTotal=f.enraged?WEAVER.enragedLanding:WEAVER.landing;
      p.actionProgress=Math.max(0,Math.min(1,1-f.timer/landingTotal));
    } else if(f.phase==='lines') {
      if(!p.linesActive) {
        p.charge=Math.max(0,Math.min(1,1-enemy.windup/Math.max(1,f.total)));
      } else {
        const activeLine=f.lines.find(l=>l.active);
        p.actionProgress=activeLine?Math.max(0,Math.min(1,1-activeLine.life/WEAVER.lineLife)):1;
      }
    } else if(f.phase==='orbs') {
      const lead=f.orbs[0];
      p.orbStage=lead?.stage??'return';
      const dur=p.orbStage==='pause'?WEAVER.orbPause:p.orbStage==='return'?WEAVER.orbReturnTravel:WEAVER.orbTravel;
      p.actionProgress=lead?Math.max(0,Math.min(1,lead.time/dur)):1;
    } else if(f.phase==='collapse') {
      p.actionProgress=Math.max(0,Math.min(1,1-f.timer/Math.max(1,f.total)));
      const activeWell=f.wells.find(w=>!w.resolved);
      p.charge=activeWell?Math.max(0,Math.min(1,1-activeWell.wait/activeWell.total)):1;
    }
    f.rig.pose(p);
  }
  poseEntrance(enemy:Enemy,progress:number):void {this.fights.get(enemy.id)?.rig.entrance(progress);}
  syncTint(enemy:Enemy):void {this.fights.get(enemy.id)?.rig.syncTint();}
  private clear(f:Fight):void {
    f.marker?.destroy();f.teleportRing?.destroy();f.ghost?.destroy();f.marker=f.teleportRing=f.ghost=null;f.teleportRingFade=0;
    for(const l of f.lines){l.view.destroy();for(const end of l.ends)end.destroy();}f.lines.length=0;f.linesFollowupAdded=false;
    for(const o of f.orbs){o.view.destroy();o.path.destroy();o.apex?.destroy();}f.orbs.length=0;
    f.recallNova?.view.destroy();f.recallNova=null;
    for(const w of f.wells)w.view.destroy();f.wells.length=0;
    f.wellsRemaining=f.wellWait=f.wellIndex=0;f.collapseLineAdded=false;
    if(f.reserved){this.reserved--;f.reserved=false;}
  }
  cancel(id:number,fromFreeze=false):void {
    const f=this.fights.get(id);if(!f)return;this.clear(f);f.phase='idle';f.enemy.windup=0;
    f.enemy.cooldown=Math.max(f.enemy.cooldown,fromFreeze?bossFreezeCooldownMs(f.enemy):bossRestMs(f.enemy));
  }
  remove(id:number):void {const f=this.fights.get(id);if(!f)return;this.cancel(id);f.rig.destroy();this.fights.delete(id);}
  reset():void {for(const id of this.fights.keys())this.remove(id);}
}
