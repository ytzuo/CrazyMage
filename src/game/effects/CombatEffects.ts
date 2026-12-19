import { audioFor } from '../audio/GameAudio';
import Phaser from 'phaser';
import { FOUNDRY_ATTACK_ART } from '../art/FoundryAttackTextures';
import { prepareEnemyAttackTextures } from '../art/EnemyAttackTextures';
import { fillOrganicAnnulus, paintOrganicPuffs } from '../art/OrganicVfx';
import type { Direction } from '../config';
import type { EnemyKind } from '../enemies/roster';
import type { EnemyVariant } from '../enemies/variants';
import type { School } from '../upgrades/definitions';
interface Mote { view:Phaser.GameObjects.Image; age:number; life:number; vx:number; vy:number; size:number; grow:number; spin:number }
export const SCHOOL_COLOR:Record<School,number>={fire:0xffb36a,ice:0xa4eaff,lightning:0xeee3a0,water:0x56efdc};
const reducedMotionMedia = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null : null;
/** Cosmetic only: at most 96 images, lifetime ≤650 ms, active game time. */
export class CombatEffects {
  static readonly limit=96;
  private motes:Mote[]=[];
  private pool:Phaser.GameObjects.Image[]=[];
  private seq=0;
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
      fillOrganicAnnulus(c,32,32,14,26,3,5,7.3,[[0,'#ffffff00'],[0.4,'#ffffff55'],[0.72,'#ffffffdd'],[1,'#ffffff00']],3);
      paintOrganicPuffs(c,32,32,10,16,26,3,6,'#ffffff66','#ffffff00',9.1);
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
  private schoolMote(school:School):string { return school==='fire'?'feedback-ember':school==='ice'||school==='water'?'feedback-frost':'feedback-zap'; }
  private acquire(x:number,y:number,key:string):Phaser.GameObjects.Image {
    const recycled=this.pool.pop();
    if(recycled) return recycled.setTexture(key).setPosition(x,y).setVisible(true).setActive(true).setAlpha(1);
    return this.scene.add.image(x,y,key).setDepth(13);
  }
  private release(view:Phaser.GameObjects.Image):void {
    view.setVisible(false).setActive(false);
    this.pool.push(view);
  }
  private add(x:number,y:number,color:number,size:number,life:number,vx=0,vy=0,grow=0,ring=false,texture?:string,rotation?:number,additive=true):void{
    const key=texture ?? (ring?'feedback-ring':'feedback-spark');
    let mote:Mote;
    if(this.motes.length>=CombatEffects.limit){
      mote=this.motes.shift()!;
      mote.view.setTexture(key).setPosition(x,y).setVisible(true).setActive(true).setAlpha(1);
    }else{
      mote={view:this.acquire(x,y,key),age:0,life,vx,vy,size,grow,spin:0};
    }
    const view=mote.view;
    view.setTint(color).setDisplaySize(size,size).setBlendMode(additive?Phaser.BlendModes.ADD:Phaser.BlendModes.NORMAL);
    if(rotation!==undefined)view.setRotation(rotation);
    else if(ring)view.setRotation((++this.seq*2.39996)%(Math.PI*2));
    else view.setRotation(Math.atan2(vy,vx)+Math.PI/2);
    mote.age=0;mote.life=life;mote.vx=vx;mote.vy=vy;mote.size=size;mote.grow=grow;
    mote.spin=rotation!==undefined?0:ring?0.8:2;
    this.motes.push(mote);
  }
  private burst(x:number,y:number,color:number,count:number,size:number,speed:number,texture?:string):void{
    for(let i=0;i<count;i++){
      const angle=i*Math.PI*2/count+Math.PI/8;
      this.add(x,y,color,size,380+(i%3)*80,Math.cos(angle)*speed,Math.sin(angle)*speed,0.2,false,texture);
    }
  }
  hit(x:number,y:number,direction:Direction):void{
    this.add(x,y,0xfff2d6,26,165,0,0,0.85,true);
    for(let i=0;i<3;i++){
      const angle=Math.atan2(direction.y,direction.x)+(i-1)*0.65;
      this.add(x,y,i===1?0xffffff:0xffd89e,10,220,Math.cos(angle)*128,Math.sin(angle)*128,-0.55);
    }
  }
  muzzle(x:number,y:number,school:School,aim:Direction):void{
    const color=SCHOOL_COLOR[school], mx=x+aim.x*26, my=y-10+aim.y*26, tex=this.schoolMote(school);
    this.add(mx,my,color,22,145,0,0,0.65,true);
    for(const side of [-1,1]){
      const vx=aim.x*115-aim.y*side*36, vy=aim.y*115+aim.x*side*36;
      this.add(mx,my,side>0?0xfff6dc:color,9,160,vx,vy,-0.55,false,tex);
    }
  }
  spellHit(x:number,y:number,school:School,direction:Direction):void{
    audioFor(this.scene)?.impact(school);
    const fire=school==='fire', ice=school==='ice', color=fire?0xffb557:ice?SCHOOL_COLOR.ice:0xc4d4ff;
    const tex=this.schoolMote(school);
    this.add(x,y,color,fire?28:ice?32:34,230,0,0,0.8,true);
    for(let i=0;i<3;i++){
      const angle=Math.atan2(direction.y,direction.x)+(i-1)*0.95+(i%2)*0.25;
      this.add(x,y,i===1?0xfff4d6:color,fire?10:ice?11:13,240+(i%2)*70,Math.cos(angle)*105,Math.sin(angle)*105,-0.55,false,tex);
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
  attack(x:number,y:number,direction:Direction,rangedOrKind:boolean|EnemyKind,variant:EnemyVariant='normal'):void{
    const angle=Math.atan2(direction.y,direction.x);
    if(typeof rangedOrKind==='boolean') {
      const color=rangedOrKind?0xd9a8ff:0xff966b;
      this.add(x+direction.x*22,y+direction.y*22,color,rangedOrKind?48:76,240,0,0,0.48,true,rangedOrKind?'enemy-range-ranged':'enemy-slash-detail',angle,true);
      for(let i=-1;i<=1;i++)this.add(x,y,color,10,250,direction.x*105-direction.y*i*45,direction.y*105+direction.x*i*45,-0.6);
      return;
    }
    const kind=rangedOrKind;
    if(kind==='ranged') {
      const color=variant==='volley'?0xff8ce0:0xd49eff;
      const mx=x+direction.x*24, my=y+direction.y*24;
      this.add(mx,my,color,48,220,0,0,0.55,true,'enemy-range-ranged',angle,true);
      this.add(mx,my,0xffffff,24,150,0,0,0.75,true);
      for(let i=-1;i<=1;i++)this.add(mx,my,i===0?0xffffff:color,9.5,230,direction.x*125-direction.y*i*42,direction.y*125+direction.x*i*42,-0.55);
      return;
    }
    if(kind==='artillery') {
      const color=variant==='triple'?0xf5a2eb:0xb89cff;
      this.add(x,y-8,color,64,290,0,0,0.55,true,'enemy-artillery-sigil',angle,true);
      for(let i=0;i<4;i++){
        const a=i*Math.PI*0.5+0.4;
        this.add(x,y-10,i%2?0xfff2ff:color,9.5,280,Math.cos(a)*75,Math.sin(a)*55-45,-0.45);
      }
      return;
    }
    if(kind==='priest') {
      const color=variant==='ward'?0xffe49e:0x7cf5cf;
      this.add(x,y,color,74,320,0,0,0.9,true);
      for(let i=0;i<4;i++){
        const a=i*Math.PI*0.5+0.35;
        this.add(x+Math.cos(a)*14,y+Math.sin(a)*10,i%2?0xffffff:color,9,320,Math.cos(a)*68,Math.sin(a)*48-38,-0.4);
      }
      return;
    }
    if(kind==='bomber') {
      const color=variant==='chain'?0xff7c3b:0xffad54;
      this.add(x,y,color,92,320,0,0,1.25,true);
      this.burst(x,y,color,8,13,155,'feedback-ember');
      return;
    }
    if(kind==='brute') {
      const color=variant==='guardian'?0x9ce8ff:0xffba63;
      const sx=x+direction.x*32, sy=y+direction.y*32;
      this.add(sx,sy,color,96,260,0,0,0.52,true,'enemy-slash-detail',angle,true);
      this.add(sx,sy,0xfff0cc,64,250,0,0,1.15,true);
      for(let i=0;i<4;i++){
        const a=angle+(i-1.5)*0.48;
        this.add(sx,sy,i%2?0xfff4d6:color,11.5,270,Math.cos(a)*135,Math.sin(a)*135,-0.5);
      }
      return;
    }
    if(kind==='swift') {
      const color=variant==='dasher'?0xffa24a:0xa4f57a;
      const sx=x+direction.x*22, sy=y+direction.y*22;
      this.add(sx,sy,color,variant==='dasher'?82:78,210,0,0,0.58,true,'enemy-slash-detail',angle,true);
      if(variant==='dasher') this.add(x,y,0xffcf80,44,210,0,0,1.1,true);
      for(let i=-1;i<=1;i++)this.add(sx,sy,i===0?0xfff8d8:color,10,220,direction.x*145-direction.y*i*54,direction.y*145+direction.x*i*54,-0.55);
      return;
    }
    if(kind==='whirlwind') {
      const gale=variant==='gale';
      const color=gale?0x78efff:0xffa854;
      this.add(x,y,color,gale?172:142,210,0,0,0.22,true,'enemy-whirlwind-vortex',angle,true);
      for(let i=0;i<3;i++){
        const a=angle+i*(Math.PI*2/3);
        const r=gale?54:44;
        this.add(x+Math.cos(a)*r,y+Math.sin(a)*r,i===0?0xfff6dc:color,9.5,200,-Math.sin(a)*135+Math.cos(a)*40,Math.cos(a)*135+Math.sin(a)*40,-0.55);
      }
      return;
    }
    if(kind==='burrower') {
      const spine=variant==='spine';
      const color=spine?0x68f5d4:0xebb067;
      this.add(x,y,color,spine?144:128,270,0,0,0.45,true,'enemy-impact-detail',angle,true);
      for(let i=0;i<6;i++){
        const a=i*(Math.PI/3)+0.3;
        this.add(x+Math.cos(a)*14,y+Math.sin(a)*14,i%2===0?0xfff4d6:color,spine?11.5:10.5,280,Math.cos(a)*132,Math.sin(a)*110-32,-0.5,false,spine?'feedback-frost':'feedback-ember');
      }
      this.shake(50,0.0014);
      return;
    }
    if(kind==='hook') {
      const tether=variant==='tether';
      const color=tether?0x6cecff:0xffbe6b;
      const mx=x+direction.x*22, my=y+direction.y*22;
      this.add(mx,my,color,54,220,0,0,0.55,true);
      for(let i=-1;i<=1;i++)this.add(mx,my,i===0?0xffffff:color,10,230,direction.x*150-direction.y*i*46,direction.y*150+direction.x*i*46,-0.55,false,tether?'feedback-zap':'feedback-spark');
      return;
    }
    // Chaser / Splitter: fierce crescent claw swipe + ember or spore sparks
    const color=variant==='splitter'?0x72f5d4:0xff6e6e;
    const sx=x+direction.x*24, sy=y+direction.y*24;
    this.add(sx,sy,color,76,235,0,0,0.5,true,'enemy-slash-detail',angle,true);
    for(let i=-1;i<=1;i++)this.add(sx,sy,i===0?0xfff0d4:color,10,240,direction.x*118-direction.y*i*48,direction.y*118+direction.x*i*48,-0.55);
  }
  artilleryRuneBurst(x:number,y:number,color:number):void {
    this.add(x,y,color,88,260,0,0,0.58,true);
    for(let i=0;i<5;i++){
      const a=i*(Math.PI*2/5)+0.35;
      this.add(x+Math.cos(a)*16,y+Math.sin(a)*16,i%2===0?0xfff4ff:color,10.5,290,Math.cos(a)*118,Math.sin(a)*118-24,-0.5);
    }
  }
  burrowTrail(x:number,y:number,spine:boolean):void {
    const color=spine?0x68f5d4:0xd99b57;
    this.add(x,y+4,color,30,220,0,0,0.42,true);
    this.add(x,y+2,spine?0xd8fff6:0xffe4b8,8.5,200,(this.seq%2===0?1:-1)*28,-48,-0.55,false,spine?'feedback-frost':'feedback-ember');
  }
  cast(x:number,y:number,school:School,aim:Direction):void{
    const color=SCHOOL_COLOR[school], tex=this.schoolMote(school);
    this.add(x,y-8,color,42,240,0,0,0.8,true);
    for(let i=-1;i<=1;i++)this.add(x+aim.x*24,y-8+aim.y*24,i===0?0xfff5d6:color,school==='lightning'?15:12,220,aim.x*120-aim.y*i*55,aim.y*120+aim.x*i*55,-0.55,false,tex);
  }
  skillBurst(x:number,y:number,school:School,radius:number,aim?:Direction):void{
    const color=SCHOOL_COLOR[school], tex=this.schoolMote(school);
    this.add(x,y,color,Math.max(40,radius*1.25),290,0,0,0.8,true);
    const baseAngle=aim?Math.atan2(aim.y,aim.x):0;
    const spread=aim?Math.PI*0.7:Math.PI*2;
    for(let i=0;i<6;i++){
      const angle=aim?baseAngle-spread/2+(spread*i)/5:i*Math.PI/3+0.25;
      const speed=i%2===0?140:100;
      this.add(x,y,i%2===0?color:0xfff4d6,i%2===0?11:9,280+(i%3)*50,Math.cos(angle)*speed,Math.sin(angle)*speed,-0.35,false,tex);
    }
  }
  fieldEmber(x:number,y:number,radius:number,seed:number):void{
    const angle=seed*2.39996, dist=radius*(0.2+(seed%5)*0.15);
    const ex=x+Math.cos(angle)*dist, ey=y+Math.sin(angle)*dist;
    const driftX=Math.cos(seed*1.7)*16, riseY=-40-(seed%3)*10;
    this.add(ex,ey,seed%2===0?0xffcf78:0xff8844,seed%3===0?8:6.5,380+(seed%3)*55,driftX,riseY,-0.5,false,'feedback-ember');
  }
  empower(x:number,y:number,school:School):void{
    const color=SCHOOL_COLOR[school];
    this.burst(x,y-8,color,8,11,105,this.schoolMote(school));
    this.add(x,y,color,66,520,0,0,1.25,true);
  }
  clear(x:number,y:number):void{this.burst(x,y,0xc0e6aa,12,10,130);this.add(x,y,0xc0e6aa,72,600,0,0,2,true);}
  bossEnrage(x:number,y:number,color:number,radius:number):void {
    this.burst(x,y,color,12,14,155);
    this.add(x,y,color,radius*2.2,480,0,0,1.45,true);
    this.add(x,y,0xfff0c8,radius*1.4,340,0,0,1.15,true);
  }
  bossSweep(x:number,y:number,angle:number,radius:number,enraged:boolean):void {
    const color=enraged?0xff7642:0xffb85c;
    const sx=x+Math.cos(angle)*(radius*0.42), sy=y+Math.sin(angle)*(radius*0.42);
    this.add(sx,sy,color,radius*1.35,280,0,0,0.28,true,'enemy-slash-detail',angle,true);
    for(let i=-2;i<=2;i++){
      const a=angle+i*0.36;
      const dist=radius*0.55;
      this.add(x+Math.cos(a)*dist,y+Math.sin(a)*dist,i%2===0?0xfff3cc:color,13,320,Math.cos(a)*165,Math.sin(a)*165,-0.5,false,'feedback-ember');
    }
    this.shake(85,0.0024);
  }
  bossSlam(x:number,y:number,radius:number,color:number,heavy=true):void {
    this.add(x,y,color,radius*1.65,310,0,0,0.45,true);
    this.add(x,y,0xfff3d4,radius*0.95,220,0,0,0.72,true);
    const count=heavy?8:5;
    for(let i=0;i<count;i++){
      const a=i*(Math.PI*2/count)+(heavy?0.2:0.45);
      const speed=heavy?160:118;
      this.add(x+Math.cos(a)*radius*0.25,y+Math.sin(a)*radius*0.25,i%2===0?0xfff2cc:color,heavy?12.5:10,320+(i%2)*60,Math.cos(a)*speed,Math.sin(a)*speed,-0.48,false,'feedback-ember');
    }
    if(heavy) this.shake(95,0.0028);
  }
  bossCrack(x:number,y:number,angle:number,length:number,enraged:boolean):void {
    const color=enraged?0xff6c3d:0xffb259;
    const ca=Math.cos(angle), sa=Math.sin(angle);
    for(let i=1;i<=4;i++){
      const d=(length*i)/4.5;
      const side=i%2===0?1:-1;
      this.add(x+ca*d,y+sa*d,i%2===0?0xfff0c4:color,11.5,290,-sa*side*95+ca*45,ca*side*95+sa*45,-0.5,false,'feedback-ember');
    }
  }
  foundryWaveEmbers(x: number, y: number, angle: number, width: number, volley: number): void {
    const ux = Math.cos(angle), uy = Math.sin(angle);
    for (let i = 0; i < 4; i++) {
      const seed = volley * 37 + i * 29;
      const across = width * ((i + 0.18 + (seed % 17) * 0.038) / 4 - 0.5);
      const flung = (i + volley) % 2 === 0;
      const forward = (flung ? 360 : 115) + (seed % 7) * 19;
      const sideways = (seed % 9 - 4) * 20;
      const vx = ux * forward - uy * sideways, vy = uy * forward + ux * sideways - 55;
      this.add(x - uy * across, y + ux * across, flung ? 0xffdfa3 : 0xff9c54, flung ? 22 : 15,
        270 + (seed % 3) * 45, vx, vy, -0.35, false, FOUNDRY_ATTACK_ART.waveSpark, Math.atan2(vy, vx) + Math.PI / 2);
    }
  }
  bossDashTrail(x:number,y:number,angle:number,enraged:boolean):void {
    const color=enraged?0xff6a3d:0xffb25c;
    const bx=x-Math.cos(angle)*32, by=y-Math.sin(angle)*32;
    this.add(bx,by,color,12,240,-Math.cos(angle)*70+(Math.sin(angle)*40),-Math.sin(angle)*70-(Math.cos(angle)*40),-0.55,false,'feedback-ember');
    this.add(bx,by,0xfff2cc,9,210,-Math.cos(angle)*65-(Math.sin(angle)*35),-Math.sin(angle)*65+(Math.cos(angle)*35),-0.55,false,'feedback-spark');
  }
  bossRiftBlink(x:number,y:number,arrival:boolean,enraged:boolean):void {
    const color=enraged?0xff80ea:0xc994ff;
    this.add(x,y,color,arrival?112:88,arrival?310:240,0,0,arrival?0.72:-0.45,true);
    this.add(x,y,0xfff2ff,arrival?56:44,210,0,0,arrival?0.85:-0.4,true);
    for(let i=0;i<6;i++){
      const a=i*(Math.PI/3)+0.25;
      const spd=arrival?135:-85;
      const r=arrival?14:46;
      this.add(x+Math.cos(a)*r,y+Math.sin(a)*r,i%2===0?0xffffff:color,10.5,260,Math.cos(a)*spd,Math.sin(a)*spd,-0.45,false,'feedback-spark');
    }
  }
  bossRiftCut(x1:number,y1:number,x2:number,y2:number,enraged:boolean):void {
    const color=enraged?0xff7ce8:0xc896ff;
    for(const [px,py] of [[x1,y1],[x2,y2]] as const){
      this.add(px,py,color,62,280,0,0,0.75,true);
    }
    const dx=x2-x1, dy=y2-y1, len=Math.max(1,Math.hypot(dx,dy));
    const nx=-dy/len, ny=dx/len;
    for(let i=1;i<=5;i++){
      const t=i/6;
      const side=i%2===0?1:-1;
      this.add(x1+dx*t,y1+dy*t,i%2===0?0xfff2ff:color,11.5,280,nx*side*92,ny*side*92,-0.5,false,'feedback-zap');
    }
    this.shake(70,0.0018);
  }
  bossOrbPulse(x:number,y:number,returning:boolean):void {
    const color=returning?0xffb8e6:0xd49eff;
    this.add(x,y,color,returning?54:42,220,0,0,0.68,true);
    for(let i=0;i<4;i++){
      const a=i*Math.PI*0.5+0.4;
      this.add(x,y,i%2===0?0xffffff:color,9.5,230,Math.cos(a)*95,Math.sin(a)*95,-0.5,false,'feedback-spark');
    }
  }
  bossAnnulusBurst(x:number,y:number,inner:number,outer:number,enraged:boolean):void {
    const color=enraged?0xff7c57:0x6cf2c8;
    const mid=(inner+outer)*0.5;
    for(let i=0;i<8;i++){
      const a=i*(Math.PI/4);
      this.add(x+Math.cos(a)*mid,y+Math.sin(a)*mid,i%2===0?0xfff3cc:color,13.5,330,Math.cos(a)*110,Math.sin(a)*110,-0.45,false,'feedback-spark');
    }
    this.add(x,y,0xffcf8f,outer*1.9,300,0,0,0.16,true);
    this.shake(90,0.0024);
  }
  bossBeamIgnite(x:number,y:number,angle:number,enraged:boolean):void {
    const color=enraged?0xff7c57:0x76f5cf;
    this.add(x,y,0xfff4d6,76,250,0,0,0.65,true);
    for(let i=-1;i<=1;i++){
      const a=angle+i*0.32;
      this.add(x+Math.cos(a)*26,y+Math.sin(a)*26,i===0?0xffffff:color,11,260,Math.cos(a)*165,Math.sin(a)*165,-0.5,false,'feedback-spark');
    }
    this.shake(75,0.002);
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
    if(reducedMotionMedia?.matches)return;
    this.scene.cameras?.main?.shake(duration,intensity,false);
  }
  update(delta:number):void{
    for(let i=this.motes.length-1;i>=0;i--){
      const mote=this.motes[i];mote.age+=delta;
      if(mote.age>=mote.life){
        this.release(mote.view);
        const last=this.motes.pop()!;
        if(i<this.motes.length)this.motes[i]=last;
        continue;
      }
      const t=mote.age/mote.life,size=mote.size*(1+mote.grow*t);
      mote.view.x+=mote.vx*delta/1000;mote.view.y+=mote.vy*delta/1000;
      mote.view.rotation+=mote.spin*delta/1000;
      mote.view.setDisplaySize(size,size).setAlpha((1-t)**2);
    }
  }
  reset():void{
    for(const mote of this.motes)mote.view.destroy();
    this.motes.length=0;
    for(const view of this.pool)view.destroy();
    this.pool.length=0;
  }
}
