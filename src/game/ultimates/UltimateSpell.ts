import { FireWall, fireFront, FIRE_HALF_ANGLE } from '../effects/FireWall.ts';
import { audioFor } from '../audio/GameAudio';
import { IceZone } from '../spells/IceZone';
import type { LightningChargeHit } from '../combat/LightningChargeHit';
import { prepareFireTextures, prepareLightningTextures, prepareIceTextures, randomSpellVariant, SPELL_VARIANTS } from '../art/SpellTextures';
import Phaser from 'phaser';
import type { EnemySystem } from '../enemies/EnemySystem';
import type { Direction } from '../config';
import type { School } from '../upgrades/definitions';
import { UltimateCharge } from './UltimateCharge';
import { ultimateSpec, type UltimateSpec } from './definitions';
interface Sequence { spec:UltimateSpec; x:number; y:number; enemies:EnemySystem; elapsed:number; next:number; aim:Direction; fireHits:number[][]; fireBlastHits:Set<number>[] }
interface WallView { view: Phaser.GameObjects.Graphics; age: number; life: number; range: number; round: number }
interface Visual { view:Phaser.GameObjects.Image; age:number; life:number; size:number; ring:boolean }
/** One bounded sequence at a time; snapshots and timers advance only with active game time. */
export class UltimateSpell {
  readonly charge = new UltimateCharge();
  private readonly flames = new FireWall();
  private wall?: WallView;
  private visuals:Visual[]=[];
  private sequence:Sequence|null=null;
  private iceZone:IceZone|null=null;
  spec:UltimateSpec=ultimateSpec('fire',1);
  casts=0;
  get effectCount():number{return this.visuals.length+Number(!!this.wall)+Number(!!this.iceZone)+Number(!!this.runner?.water?.surging);}
  constructor(private scene:Phaser.Scene,private onLightningHit?:LightningChargeHit,private runner?:import('../spells/SpellRunner').SpellRunner){
    prepareFireTextures(scene);prepareLightningTextures(scene);prepareIceTextures(scene);
    if(scene.textures.exists('ultimate-ring'))return;
    const tex=scene.textures.createCanvas('ultimate-ring',256,256)!;
    const c=tex.context;
    const glow=c.createRadialGradient(128,128,68,128,128,126);
    glow.addColorStop(0,'#ffffff00');glow.addColorStop(0.65,'#ffffff28');glow.addColorStop(0.88,'#ffffffaa');glow.addColorStop(1,'#ffffff00');
    c.fillStyle=glow;c.fillRect(0,0,256,256);
    c.strokeStyle='#ffffff';c.lineWidth=3.6;c.beginPath();c.arc(128,128,118,0,Math.PI*2);c.stroke();
    c.strokeStyle='#ffffffaa';c.lineWidth=1.8;c.setLineDash([12,10]);c.beginPath();c.arc(128,128,104,0,Math.PI*2);c.stroke();c.setLineDash([]);
    c.strokeStyle='#ffffff66';c.lineWidth=1.4;c.beginPath();c.arc(128,128,74,0,Math.PI*2);c.stroke();
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,cs=Math.cos(a),sn=Math.sin(a),inner=i%2===0?86:98;
      c.strokeStyle=i%2===0?'#ffffffdd':'#ffffff88';c.lineWidth=i%2===0?2.6:1.6;
      c.beginPath();c.moveTo(128+cs*inner,128+sn*inner);c.lineTo(128+cs*116,128+sn*116);c.stroke();
    }
    tex.refresh();
  }
  configure(school:School | UltimateSpec,level=1):void{
    this.spec=typeof school==='string'?ultimateSpec(school,level):school;
    this.charge.configure(this.spec.killsRequired);
  }
  private visual(x:number,y:number,size:number,ring:boolean,life=800,texture?:string):void {
    if(this.visuals.length>=(this.wall ? 39 : 40))this.visuals.shift()!.view.destroy();
    const key=texture ?? (ring?(this.spec.school==='fire'?randomSpellVariant('fire-nova-detail',SPELL_VARIANTS.fireNova):this.spec.school==='ice'?'ice-frost-detail':'ultimate-ring'):randomSpellVariant('lightning-bolt-detail',SPELL_VARIANTS.lightningBolt));
    const view=this.scene.add.image(x,y,key).setTint(ring && (!texture || texture==='ultimate-ring')?0xb8caff:0xffffff).setDepth(ring?8:14);
    if(ring){
      view.setDisplaySize(size,size).setRotation(Math.random()*Math.PI*2);
      if(key==='ultimate-ring')view.setBlendMode(Phaser.BlendModes.ADD);
    }else{
      view.setOrigin(0.5,1).setDisplaySize(64,size).setFlipX(Math.random()<0.5).setBlendMode(Phaser.BlendModes.ADD);
    }
    this.visuals.push({view,age:0,life,size,ring});
  }
  private targets(seq:Sequence) {
    const checkRadius=seq.spec.school==='water'?seq.spec.radius+320:seq.spec.radius;
    return seq.enemies.enemies.filter(e=>e.spawning===0&&!e.burrowed&&!e.health.dead&&(e.view.x-seq.x)**2+(e.view.y-seq.y)**2<=(checkRadius+e.spec.radius)**2)
      .filter(e=>seq.spec.school!=='fire'||this.inFan(seq,e.view.x,e.view.y,e.spec.radius))
      .sort((a,b)=>((a.view.x-seq.x)**2+(a.view.y-seq.y)**2)-((b.view.x-seq.x)**2+(b.view.y-seq.y)**2)||a.id-b.id).slice(0,seq.spec.targets);
  }
  cast(x:number,y:number,enemies:EnemySystem,aim:Direction={x:1,y:0}):boolean {
    if(this.runner?.water?.surging || !this.charge.ready || this.sequence || this.iceZone)return false;
    const length=Math.hypot(aim.x,aim.y);
    const seq:Sequence={spec:this.spec,x,y,enemies,elapsed:0,next:1,aim:length>0?{x:aim.x/length,y:aim.y/length}:{x:1,y:0},fireHits:Array.from({length:this.spec.pulses},()=>[]),fireBlastHits:Array.from({length:this.spec.pulses},()=>new Set<number>())};
    if(!this.targets(seq).length)return false;
    this.charge.consume();this.casts++;
    if(seq.spec.school==='water'){
      this.runner?.water?.summon(x,y,seq.aim,seq.spec);
      audioFor(this.scene)?.play('water_ultimate',{priority:2});
      return true;
    }
    if(seq.spec.school==='ice'){
      audioFor(this.scene)?.play('ice_ultimate',{priority:2});
      const spec=seq.spec;
      this.iceZone=new IceZone(this.scene,enemies,x,y,seq.aim,{radius:spec.radius,damage:spec.damage,duration:spec.duration,interval:spec.interval,fan:false,source:'ultimate',frost:spec.frostGain,freeze:spec.freeze});
      enemies.effects.empower(x,y,'ice');enemies.effects.shake(85,0.002);return true;
    }
    this.sequence=seq;
    this.pulse(seq);
    if(seq.spec.school==='fire')this.fireDamage(seq);
    enemies.effects.empower(x,y,seq.spec.school);enemies.effects.shake(95,0.0024);
    return true;
  }
  private pulse(seq:Sequence):void {
    const {x,y,spec,enemies}=seq;
    audioFor(this.scene)?.play(`${spec.school}_ultimate`, {priority:2, gap:0.1, duration:spec.school==='lightning'?0.42:undefined});
    const cleared=enemies.waves.cleared,burstHits=new Set<number>();
    const targets=spec.school==='fire'?[]:this.targets(seq);
    for(const enemy of [...targets]){
      if(enemy.health.dead)continue;
      const tx=enemy.view.x,ty=enemy.view.y,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy)||1;
      const before=enemy.health.current+enemy.health.shield;
      const hit=enemies.hit(enemy,spec.damage,{x:dx/d,y:dy/d},'ultimate');

      if(spec.school==='lightning'){
        this.visual(tx,ty,260,false,400);this.visual(tx,ty,70,true,400);
        enemies.effects.spellHit(tx,ty,'lightning',{x:dx/d,y:dy/d});
        if(enemies.waves.cleared!==cleared){this.sequence=null;return;}
        if(hit&&enemy.health.current+enemy.health.shield<before)
          this.onLightningHit?.(enemy,enemies,burstHits,'ultimate');
      }
      if(enemies.waves.cleared!==cleared){this.sequence=null;return;}
    }
    if(spec.school==='lightning'&&enemies.anchorCount)enemies.damageAnchorsCircle(x,y,spec.radius,spec.damage);
    if(spec.school==='fire'){
      const round = seq.next - 1;
      const view = this.wall?.view ?? this.scene.add.graphics().setDepth(8);
      if (this.visuals.length >= 40) this.visuals.shift()!.view.destroy();
      view.setPosition(x, y).setRotation(Math.atan2(seq.aim.y, seq.aim.x));
      this.wall = { view, age: 0, life: spec.interval, range: spec.radius, round };
      if (!round) this.flames.draw(view.clear(), fireFront(spec.radius, 0), 0, round);
    }
    // Do not carry an old damage sequence into a newly spawned wave after clearing.
    if(!enemies.enemies.length)this.sequence=null;
  }
  private inFan(seq:Sequence,x:number,y:number,radius:number):boolean {
    const dx=x-seq.x,dy=y-seq.y,d=Math.hypot(dx,dy);
    return dx*seq.aim.x+dy*seq.aim.y>=d*Math.cos(FIRE_HALF_ANGLE)-radius;
  }
  private fireDamage(seq:Sequence):void {
    if(this.sequence!==seq)return;
    const cleared=seq.enemies.waves.cleared;
    for(let wave=0;wave<seq.spec.pulses;wave++){
      const age=seq.elapsed-wave*seq.spec.interval;
      if(age<0||age>seq.spec.interval)continue;
      const front=fireFront(seq.spec.radius, age/seq.spec.interval);
      for(const enemy of [...seq.enemies.enemies]){
        if(seq.fireHits[wave].length>=seq.spec.targets)break;
        if(this.sequence!==seq)return;
        const dx=enemy.view.x-seq.x,dy=enemy.view.y-seq.y,d=Math.hypot(dx,dy);
        if(enemy.spawning>0||enemy.burrowed||enemy.health.dead||d>seq.spec.radius+enemy.spec.radius||seq.fireHits[wave].includes(enemy.id)||Math.abs(d-front)>55+enemy.spec.radius||!this.inFan(seq,enemy.view.x,enemy.view.y,enemy.spec.radius))continue;
        seq.fireHits[wave].push(enemy.id);
        const tx=enemy.view.x,ty=enemy.view.y;
        if(seq.enemies.hit(enemy,seq.spec.damage,{x:dx/(d||1),y:dy/(d||1)},'ultimate')){
          seq.enemies.effects.spellHit(tx,ty,'fire',seq.aim);
          this.fireExplosion(seq,wave,tx,ty,cleared);
        }
        if(seq.enemies.waves.cleared!==cleared){this.sequence=null;return;}
      }
      if(seq.enemies.anchorCount)seq.enemies.damageAnchorsCircle(seq.x,seq.y,Math.min(seq.spec.radius,front+55),seq.spec.damage,seq.aim);
      if(!seq.enemies.enemies.length){this.sequence=null;return;}
    }
  }
  private fireExplosion(seq:Sequence,wave:number,x:number,y:number,cleared:number):void {
    const explosion=seq.spec.explosion;
    if(!explosion)return;
    this.visual(x,y,explosion.radius*1.9,true,270,randomSpellVariant('fire-nova-detail',SPELL_VARIANTS.fireNova));
    this.visual(x,y,explosion.radius*1.3,true,210,randomSpellVariant('fire-impact-detail',SPELL_VARIANTS.fireImpact));
    if(seq.enemies.waves.cleared!==cleared)return;
    const hits=seq.fireBlastHits[wave];
    // Each wall can splash a target once; splash never creates another explosion.
    for(const enemy of [...seq.enemies.enemies]){
      if(hits.size>=seq.spec.targets)break;
      if(enemy.spawning>0||enemy.burrowed||enemy.health.dead||hits.has(enemy.id))continue;
      const dx=enemy.view.x-x,dy=enemy.view.y-y,d=Math.hypot(dx,dy);
      if(d>explosion.radius+enemy.spec.radius)continue;
      hits.add(enemy.id);
      seq.enemies.hit(enemy,seq.spec.damage*explosion.multiplier,{x:dx/(d||1),y:dy/(d||1)},'ultimate-explosion',null,true);
      if(seq.enemies.waves.cleared!==cleared)return;
    }
  }
  update(delta:number,origin?:Direction):void {
    if(this.iceZone&&!this.iceZone.update(delta,origin))this.iceZone=null;
    const seq=this.sequence;
    if(seq){
      seq.elapsed+=delta;
      while(this.sequence===seq&&seq.next<seq.spec.pulses&&seq.elapsed>=seq.next*seq.spec.interval){
        seq.next++;this.pulse(seq);
      }
      if(seq.spec.school==='fire')this.fireDamage(seq);
      if((seq.spec.school==='fire'?seq.elapsed>=seq.spec.pulses*seq.spec.interval:seq.next>=seq.spec.pulses) || !seq.enemies.enemies.length)this.sequence=null;
    }
    this.updateVisuals(delta);
  }
  updateVisuals(delta:number):void {
    const wall = this.wall;
    if (wall) {
      // Use the damage clock across pulse boundaries, including overshoot on slow frames.
      const seq = this.sequence;
      wall.age = seq?.spec.school === 'fire' ? seq.elapsed - wall.round * wall.life : wall.age + delta;
      const progress = wall.age / wall.life;
      if (progress >= 1) {
        wall.view.destroy();
        this.wall = undefined;
      } else {
        this.flames.draw(wall.view.clear(), fireFront(wall.range, progress), progress, wall.round);
      }
    }
    for(let i=this.visuals.length-1;i>=0;i--){
      const v=this.visuals[i];v.age+=delta;
      if(v.age>=v.life){v.view.destroy();this.visuals.splice(i,1);continue;}
      const t=v.age/v.life;
      v.view.setAlpha((1-t)*(v.ring?1:0.75+0.25*Math.cos(v.age*0.07)**2));
      if(v.ring)v.view.setDisplaySize(v.size*(0.78+0.26*t),v.size*(0.78+0.26*t)).setRotation(t*0.55);
    }
  }
  reset(school:School='fire'):void{this.wall?.view.destroy();this.wall=undefined;this.iceZone?.reset();this.iceZone=null;for(const v of this.visuals)v.view.destroy();this.visuals.length=0;this.sequence=null;this.charge.reset();this.casts=0;this.configure(school,1);}
}
