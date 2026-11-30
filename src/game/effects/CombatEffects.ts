import { audioFor } from '../audio/GameAudio';
import Phaser from 'phaser';
import { prepareEnemyAttackTextures } from '../art/EnemyAttackTextures';
import type { Direction } from '../config';
import type { School } from '../upgrades/definitions';
interface Mote { view:Phaser.GameObjects.Image; age:number; life:number; vx:number; vy:number; size:number; grow:number; spin:number }
export const SCHOOL_COLOR:Record<School,number>={fire:0xffb36a,ice:0xa4eaff,lightning:0xeee3a0};
/** Cosmetic only: at most 96 images, lifetime ≤650 ms, active game time. */
export class CombatEffects {
  static readonly limit=96;
  private motes:Mote[]=[];
  get count():number{return this.motes.length;}
  constructor(private scene:Phaser.Scene){
    prepareEnemyAttackTextures(scene);
    if(scene.textures.exists('feedback-spark')&&scene.textures.exists('feedback-frost'))return;
    const make=(key:string,w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void)=>{
      if(scene.textures.exists(key))return;
      const tex=scene.textures.createCanvas(key,w,h)!;
      paint(tex.context);tex.refresh();
    };
    make('feedback-spark',32,32,c=>{
      const g=c.createRadialGradient(16,16,1,16,16,15);
      g.addColorStop(0,'#ffffff');g.addColorStop(0.35,'#ffffffaa');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,32,32);
      c.fillStyle='#ffffff';c.beginPath();
      c.moveTo(16,1);c.lineTo(20,13);c.lineTo(29,16);c.lineTo(20,19);c.lineTo(16,31);c.lineTo(12,19);c.lineTo(3,16);c.lineTo(12,13);
      c.closePath();c.fill();
    });
    make('feedback-ring',64,64,c=>{
      const g=c.createRadialGradient(32,32,19,32,32,31);
      g.addColorStop(0,'#ffffff00');g.addColorStop(0.62,'#ffffff38');g.addColorStop(0.84,'#ffffffdd');g.addColorStop(0.95,'#ffffff66');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,64,64);
      c.strokeStyle='#ffffff';c.lineWidth=2;c.beginPath();c.arc(32,32,26,0,Math.PI*2);c.stroke();
      c.strokeStyle='#ffffffaa';c.lineWidth=1.2;
      for(let i=0;i<8;i++){const a=i*Math.PI/4;c.beginPath();c.moveTo(32+Math.cos(a)*21,32+Math.sin(a)*21);c.lineTo(32+Math.cos(a)*26,32+Math.sin(a)*26);c.stroke();}
    });
    make('feedback-ember',32,32,c=>{
      const g=c.createRadialGradient(16,18,1,16,18,14);
      g.addColorStop(0,'#ffffff');g.addColorStop(0.42,'#ffffffbb');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,32,32);
      c.fillStyle='#ffffff';c.beginPath();
      c.moveTo(16,2);c.quadraticCurveTo(25,14,22,24);c.quadraticCurveTo(16,30,10,24);c.quadraticCurveTo(7,14,16,2);
      c.closePath();c.fill();
    });
    make('feedback-frost',32,32,c=>{
      const g=c.createRadialGradient(16,16,1,16,16,15);
      g.addColorStop(0,'#ffffff');g.addColorStop(0.35,'#ffffff88');g.addColorStop(1,'#ffffff00');
      c.fillStyle=g;c.fillRect(0,0,32,32);
      c.strokeStyle='#ffffff';c.lineWidth=2;c.lineCap='round';
      for(let i=0;i<3;i++){
        const a=i*Math.PI/3;
        c.beginPath();c.moveTo(16-Math.cos(a)*13,16-Math.sin(a)*13);c.lineTo(16+Math.cos(a)*13,16+Math.sin(a)*13);c.stroke();
      }
      c.fillStyle='#ffffff';c.beginPath();
      c.moveTo(16,8);c.lineTo(23,16);c.lineTo(16,24);c.lineTo(9,16);c.closePath();c.fill();
    });
    make('feedback-zap',32,32,c=>{
      c.strokeStyle='#ffffff66';c.lineWidth=6;c.lineCap='round';c.lineJoin='round';
      c.beginPath();c.moveTo(22,2);c.lineTo(9,15);c.lineTo(19,14);c.lineTo(8,30);c.stroke();
      c.strokeStyle='#ffffff';c.lineWidth=2.2;c.stroke();
    });
  }
  private schoolMote(school:School):string { return school==='fire'?'feedback-ember':school==='ice'?'feedback-frost':'feedback-zap'; }
  private add(x:number,y:number,color:number,size:number,life:number,vx=0,vy=0,grow=0,ring=false,texture?:string,rotation?:number,additive=true):void{
    if(this.motes.length>=CombatEffects.limit)this.motes.shift()!.view.destroy();
    const view=this.scene.add.image(x,y,texture ?? (ring?'feedback-ring':'feedback-spark')).setTint(color).setDepth(13).setDisplaySize(size,size);
    if(additive)view.setBlendMode(Phaser.BlendModes.ADD);
    if(rotation!==undefined)view.setRotation(rotation);
    else if(!ring)view.setRotation(Math.atan2(vy,vx)+Math.PI/2);
    this.motes.push({view,age:0,life,vx,vy,size,grow,spin:ring||rotation!==undefined?0:2});
  }
  private burst(x:number,y:number,color:number,count:number,size:number,speed:number,texture?:string):void{
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count+Math.PI/8;
      this.add(x,y,color,size,380+(i%3)*80,Math.cos(angle)*speed,Math.sin(angle)*speed,0.2,false,texture);
    }
  }
  hit(x:number,y:number,direction:Direction):void{
    for(let i=0;i<3;i++){
      const angle=Math.atan2(direction.y,direction.x)+(i-1)*0.65;
      this.add(x,y,0xffe2ba,9,240,Math.cos(angle)*110,Math.sin(angle)*110,-0.6);
    }
  }
  muzzle(x:number,y:number,school:School,aim:Direction):void{
    const color=SCHOOL_COLOR[school], mx=x+aim.x*26, my=y-10+aim.y*26, tex=this.schoolMote(school);
    this.add(mx,my,color,28,170,0,0,0.75,true);
    for(const side of [-1,1]){
      const vx=aim.x*125-aim.y*side*42, vy=aim.y*125+aim.x*side*42;
      this.add(mx,my,side>0?0xfff6dc:color,school==='fire'?11:12,185,vx,vy,-0.55,false,tex);
    }
  }
  spellHit(x:number,y:number,school:School,direction:Direction):void{
    audioFor(this.scene)?.impact(school);
    const fire=school==='fire', ice=school==='ice', color=fire?0xffb557:ice?SCHOOL_COLOR.ice:0xc4d4ff;
    const tex=this.schoolMote(school);
    this.add(x,y,color,fire?32:ice?36:40,260,0,0,0.9,true);
    for(let i=0;i<4;i++){
      const angle=Math.atan2(direction.y,direction.x)+Math.PI/4+i*Math.PI/2;
      this.add(x,y,i%2?color:0xfff4d6,fire?12:ice?13:16,270+(i%2)*80,Math.cos(angle)*115,Math.sin(angle)*115,-0.55,false,tex);
    }
  }
  shatter(x:number,y:number,radius:number):void {
    audioFor(this.scene)?.play('ice_shatter', { volume: 0.35, gap: 0.2 });
    this.burst(x,y,0xd2f7ff,12,14,145,'feedback-frost');
    this.add(x,y,0x9de6ff,radius*2.8,350,0,0,0.6,true);
  }
  block(x:number,y:number,radius:number):void{
    this.add(x,y,0xbcecff,radius*2.3,280,0,0,0.3,true);
    this.burst(x,y,0x9bd9ef,4,9,70);
  }
  death(x:number,y:number,color:number,radius:number):void{
    this.burst(x,y,color,8,12,85);this.add(x,y,color,radius*1.4,450,0,0,1.4,true);
  }
  attack(x:number,y:number,direction:Direction,ranged:boolean):void{
    const color=ranged?0xd9a8ff:0xff966b;
    this.add(x+direction.x*22,y+direction.y*22,color,ranged?46:72,240,0,0,0.45,true,ranged?'enemy-range-ranged':'enemy-slash-detail',Math.atan2(direction.y,direction.x),false);
    for(let i=-1;i<=1;i++)this.add(x,y,color,10,260,direction.x*100-direction.y*i*45,direction.y*100+direction.x*i*45,-0.6);
  }
  cast(x:number,y:number,school:School,aim:Direction):void{
    const color=SCHOOL_COLOR[school], tex=this.schoolMote(school);
    this.add(x,y-8,color,42,240,0,0,0.8,true);
    for(let i=-1;i<=1;i++)this.add(x+aim.x*24,y-8+aim.y*24,i===0?0xfff5d6:color,school==='lightning'?15:12,220,aim.x*120-aim.y*i*55,aim.y*120+aim.x*i*55,-0.55,false,tex);
  }
  skillBurst(x:number,y:number,school:School,radius:number,aim?:Direction):void{
    const color=SCHOOL_COLOR[school], tex=this.schoolMote(school);
    this.add(x,y,color,Math.max(48,radius*1.45),340,0,0,0.9,true);
    this.add(x,y,0xfff6dc,Math.max(28,radius*0.85),230,0,0,0.75,true);
    const baseAngle=aim?Math.atan2(aim.y,aim.x):0;
    const spread=aim?Math.PI*0.75:Math.PI*2;
    for(let i=0;i<8;i++){
      const angle=aim?baseAngle-spread/2+(spread*i)/7:i*Math.PI/4+0.2;
      const speed=i%2===0?165:115;
      this.add(x,y,i%2===0?color:0xfff4d6,i%2===0?14:11,320+(i%3)*60,Math.cos(angle)*speed,Math.sin(angle)*speed,-0.3,false,tex);
    }
  }
  fieldEmber(x:number,y:number,radius:number,seed:number):void{
    const angle=seed*2.39996, dist=radius*(0.18+(seed%5)*0.16);
    const ex=x+Math.cos(angle)*dist, ey=y+Math.sin(angle)*dist;
    const driftX=Math.cos(seed*1.7)*22, riseY=-52-(seed%3)*14;
    this.add(ex,ey,seed%2===0?0xffc96b:0xff7e38,seed%3===0?11:8,420+(seed%3)*65,driftX,riseY,-0.45,false,'feedback-ember');
  }
  empower(x:number,y:number,school:School):void{
    const color=SCHOOL_COLOR[school];
    this.burst(x,y-8,color,12,14,120,this.schoolMote(school));
    this.add(x,y,color,76,620,0,0,1.45,true);
    this.add(x,y,0xfff6dc,44,420,0,0,1.15,true);
  }
  clear(x:number,y:number):void{this.burst(x,y,0xc0e6aa,12,10,130);this.add(x,y,0xc0e6aa,72,600,0,0,2,true);}
  bossEnrage(x:number,y:number,color:number,radius:number):void {
    this.burst(x,y,color,12,14,155);
    this.add(x,y,color,radius*2.2,480,0,0,1.45,true);
    this.add(x,y,0xfff0c8,radius*1.4,340,0,0,1.15,true);
  }
  bossDefeatSpark(x:number,y:number,color:number,radius:number):void {
    this.burst(x,y,color,6,11,125);
    this.add(x,y,0xfff2cc,radius*1.3,260,0,0,0.9,true);
  }
  bossDefeatBlast(x:number,y:number,color:number,radius:number):void {
    for(let i=0;i<16;i++){
      const angle=i*Math.PI*2/16+(i%2)*0.11;
      const speed=i%2===0?195:135;
      this.add(x,y,i%2===0?color:0xfff2cc,i%2===0?15:11,460+(i%3)*70,Math.cos(angle)*speed,Math.sin(angle)*speed,0.25);
    }
    this.add(x,y,color,radius*2.5,520,0,0,1.65,true);
    this.add(x,y,0xfff2cc,radius*1.5,360,0,0,1.3,true);
  }
  /** Ultra-brief camera micro-shake; respects system reduced-motion preference and scene pause clock. */
  shake(duration:number,intensity:number):void {
    if(typeof window!=='undefined'&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    this.scene.cameras?.main?.shake(duration,intensity,false);
  }
  update(delta:number):void{
    for(let i=this.motes.length-1;i>=0;i--){
      const mote=this.motes[i];mote.age+=delta;
      if(mote.age>=mote.life){mote.view.destroy();this.motes.splice(i,1);continue;}
      const t=mote.age/mote.life,size=mote.size*(1+mote.grow*t);
      mote.view.x+=mote.vx*delta/1000;mote.view.y+=mote.vy*delta/1000;
      mote.view.rotation+=mote.spin*delta/1000;
      mote.view.setDisplaySize(size,size).setAlpha((1-t)**2);
    }
  }
  reset():void{for(const mote of this.motes)mote.view.destroy();this.motes.length=0;}
}
