import type Phaser from 'phaser';

export const SPELL_VARIANTS = {
  fireField: 3,
  fireTongue: 4,
  fireImpact: 3,
  fireNova: 3,
  lightningArc: 3,
  lightningBolt: 3,
  lightningDischarge: 3,
} as const;

export function pickVariantIndex(count: number, random: () => number = Math.random): number {
  if (count <= 1) return 0;
  return Math.floor(Math.max(0, Math.min(0.999999, random())) * count);
}

export function randomSpellVariant(prefix: string, count = 3, random: () => number = Math.random): string {
  return `${prefix}-${pickVariantIndex(count, random)}`;
}

/** Rasterize once; flight, hit and ultimate effects only transform cached images. */
function cached(scene: Phaser.Scene, key: string, w: number, h: number, paint: (g: Phaser.GameObjects.Graphics) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({}, false);
  paint(g); g.generateTexture(key, w, h); g.destroy();
}
function polygon(g: Phaser.GameObjects.Graphics, points: number[], color: number, alpha = 1): void {
  g.fillStyle(color, alpha).beginPath().moveTo(points[0], points[1]);
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.closePath().fillPath();
}
/** Soft material layers are prepared once on a small canvas, never during update. */
function material(scene: Phaser.Scene, key: string, paint: (ctx: CanvasRenderingContext2D) => void, size = 256): void {
  if(scene.textures.exists(key))return;
  const texture=scene.textures.createCanvas(key,size,size)!;
  paint(texture.context);texture.refresh();
}
function cloud(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,stops:[number,string][]):void {
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
}
/** Upright S-curved flame tongue following real fire temperature gradient: white-yellow core -> amber -> wispy red-orange tip. */
function drawFlameTongue(ctx:CanvasRenderingContext2D,frame:number):void {
  const sway=[-7,6,-4,8][frame%4];
  const mid=[-4,5,3,-5][frame%4];
  const tipY=[11,8,14,9][frame%4];
  const baseY=84;
  // Soft warm ambient glow around the flame body.
  cloud(ctx,32+mid*0.35,58,25,30,[[0,'#ffaa3855'],[0.45,'#f0551c30'],[1,'#961c0800']]);
  // Outer fiery red-orange S-curved silhouette (rooted wide at bottom, tapering to rising wisp tip).
  const outerG=ctx.createLinearGradient(32,baseY,32+sway*0.5,tipY);
  outerG.addColorStop(0,'#e84414ee');outerG.addColorStop(0.32,'#ff6e1ef2');outerG.addColorStop(0.7,'#ff9b28dd');outerG.addColorStop(1,'#d9341000');
  ctx.fillStyle=outerG;
  ctx.beginPath();
  ctx.moveTo(32+sway,tipY);
  ctx.bezierCurveTo(32+sway+10,tipY+18,49+mid,48,47,69);
  ctx.quadraticCurveTo(46,baseY,32,baseY+4);
  ctx.quadraticCurveTo(18,baseY,17,69);
  ctx.bezierCurveTo(15+mid,48,32+sway-10,tipY+20,32+sway,tipY);
  ctx.closePath();ctx.fill();
  // Secondary side lick for organic flame asymmetry.
  const lickSide=frame%2===0?1:-1;
  const lickX=32+lickSide*13+mid*0.4,lickTipY=34+(frame%3)*5;
  const lickG=ctx.createLinearGradient(lickX,72,lickX+lickSide*4,lickTipY);
  lickG.addColorStop(0,'#ff641ccc');lickG.addColorStop(0.6,'#ff9a2e99');lickG.addColorStop(1,'#d9381000');
  ctx.fillStyle=lickG;
  ctx.beginPath();
  ctx.moveTo(lickX+lickSide*5,lickTipY);
  ctx.quadraticCurveTo(lickX+lickSide*10,54,32+lickSide*10,74);
  ctx.quadraticCurveTo(32+lickSide*2,68,lickX+lickSide*5,lickTipY);
  ctx.closePath();ctx.fill();
  // Mid bright golden-amber flame body.
  const midG=ctx.createLinearGradient(32,baseY-2,32+sway*0.35,tipY+18);
  midG.addColorStop(0,'#ffd866f5');midG.addColorStop(0.5,'#ffae38ee');midG.addColorStop(1,'#ff5e1800');
  ctx.fillStyle=midG;
  ctx.beginPath();
  ctx.moveTo(32+sway*0.55,tipY+18);
  ctx.bezierCurveTo(32+sway*0.55+7,tipY+30,42+mid*0.6,56,41,72);
  ctx.quadraticCurveTo(39,baseY-1,32,baseY+1);
  ctx.quadraticCurveTo(25,baseY-1,23,72);
  ctx.bezierCurveTo(22+mid*0.6,56,32+sway*0.55-7,tipY+30,32+sway*0.55,tipY+18);
  ctx.closePath();ctx.fill();
  // Inner incandescent white-yellow core near the base.
  const coreG=ctx.createRadialGradient(32+mid*0.2,71,1,32+mid*0.2,69,14);
  coreG.addColorStop(0,'#fffef0');coreG.addColorStop(0.45,'#ffeb96e8');coreG.addColorStop(1,'#ffae3800');
  ctx.fillStyle=coreG;
  ctx.beginPath();ctx.ellipse(32+mid*0.2,70,9,13,mid*0.03,0,Math.PI*2);ctx.fill();
  // Tiny detached rising flame wisp above the curling tip on alternate frames.
  if(frame===1||frame===3){
    cloud(ctx,32+sway*1.15,tipY-3,3.5,5.5,[[0,'#ffcf6acc'],[0.55,'#ff6a2088'],[1,'#c82c1000']]);
  }
}
/** Short outward flame plume for explosions (hottest at base, fiery orange-red fading at outer tip). */
function explosionPlume(ctx:CanvasRenderingContext2D,x:number,y:number,angle:number,len:number,w:number):void {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const g=ctx.createLinearGradient(0,len*0.25,0,-len*0.75);
  g.addColorStop(0,'#ffe799cc');g.addColorStop(0.45,'#ff8c2ecc');g.addColorStop(0.8,'#d93b1688');g.addColorStop(1,'#8a1a0c00');
  ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(0,-len*0.75);ctx.bezierCurveTo(w,-len*0.18,w*0.85,len*0.2,0,len*0.3);
  ctx.bezierCurveTo(-w*0.85,len*0.2,-w,-len*0.18,0,-len*0.75);ctx.closePath();ctx.fill();
  ctx.restore();
}
/** Three cohesive, organically varied explosion puffs (true fire gradient: white-hot core -> orange clouds -> crimson rim). */
function fireBurst(ctx:CanvasRenderingContext2D,variant:number,nova:boolean):void {
  const cx=96,cy=96,boost=nova?1.08:1;
  cloud(ctx,cx,cy,78*boost,74*boost,[[0,'#ffba5244'],[.48,'#e84e1c2e'],[1,'#721a0e00']]);
  const lobeSets:readonly (readonly [number,number,number,number])[][]=[
    [[0.15,24,30,25],[1.22,28,26,24],[2.35,23,29,23],[3.48,30,25,22],[4.62,25,28,25],[5.58,27,24,22]],
    [[0.45,27,31,24],[1.55,21,27,25],[2.68,31,25,22],[3.72,24,29,24],[4.85,29,24,21],[5.82,22,27,24]],
    [[0.05,29,26,23],[1.05,23,31,26],[2.12,28,25,23],[3.25,24,28,25],[4.32,31,26,22],[5.35,23,29,24]],
  ];
  const lobes=lobeSets[variant%3];
  for(let i=0;i<lobes.length;i++){
    const [a,r,rx,ry]=lobes[i];
    cloud(ctx,cx+Math.cos(a)*r*boost,cy+Math.sin(a)*r*boost,rx*boost,ry*boost,[[0,'#ffdf8eb0'],[.38,'#ff862c8c'],[.74,'#c9321438'],[1,'#69180e00']]);
  }
  const flickCount=nova?6:5;
  const phase=[0.18,0.62,1.05][variant%3];
  for(let i=0;i<flickCount;i++){
    const a=i*Math.PI*2/flickCount+phase+(i%2)*0.16;
    const dist=(22+(i%3)*5)*boost;
    const len=(26+((i+variant)%3)*6)*boost;
    const w=(9+((i+variant)%2)*2.5)*boost;
    explosionPlume(ctx,cx+Math.cos(a)*dist,cy+Math.sin(a)*dist,a+Math.PI/2+(variant-1)*0.1,len,w);
  }
  const coreShift=[[-2,-1],[3,-2],[-1,3]][variant%3];
  cloud(ctx,cx+coreShift[0],cy+coreShift[1],32*boost,30*boost,[[0,'#fffdece8'],[.4,'#ffd678b8'],[.82,'#ff7e2638'],[1,'#d9381400']]);
  for(let i=0;i<(nova?10:7);i++){
    const a=i*2.39996+variant*0.9,r=(52+(i%4)*8)*boost;
    ctx.fillStyle=i%2?'#ffe29ac4':'#ff8a3899';
    ctx.beginPath();ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.4+(i%2)*0.8,0,Math.PI*2);ctx.fill();
  }
}
/** Three cohesive, understated 2.5D ground ember beds (soft scorched hearth + warm glow; upright flames render on top). */
function fireFieldVariant(ctx:CanvasRenderingContext2D,variant:number):void {
  const cx=96,cy=98;
  const rx=[78,82,75][variant%3],ry=[60,57,63][variant%3];
  // Soft dark scorch halo sitting flat in 2.5D perspective on the stone floor.
  cloud(ctx,cx,cy,rx,ry,[[0,'#1e0b0848'],[.58,'#1a0a082e'],[.86,'#12080612'],[1,'#10080600']]);
  // Warm amber-orange hearth glow radiating across the scorched patch.
  cloud(ctx,cx,cy,rx*0.84,ry*0.8,[[0,'#ff94324c'],[.48,'#dc4a1834'],[.82,'#8c220e14'],[1,'#54120800']]);
  const coalSets:readonly (readonly [number,number,number])[][]=[
    [[-26,-6,22],[24,-4,20],[-4,16,24],[8,-18,18]],
    [[-22,10,21],[28,-8,19],[0,-14,23],[16,14,18]],
    [[-28,-10,20],[20,12,22],[-8,14,20],[18,-14,19]],
  ];
  for(const [ox,oy,sz] of coalSets[variant%3]){
    cloud(ctx,cx+ox,cy+oy,sz,sz*0.75,[[0,'#ffd2704a'],[.5,'#e85a1e2c'],[1,'#8c1e0c00']]);
  }
  const shift=[[-3,-1],[4,1],[-1,3]][variant%3];
  cloud(ctx,cx+shift[0],cy+shift[1],26,20,[[0,'#ffe79e66'],[.55,'#f2702430'],[1,'#a82a1000']]);
  for(let i=0;i<7;i++){
    const a=i*2.39996+variant*1.1,r=18+(i%4)*13;
    ctx.fillStyle=i%2?'#ffda8499':'#ff7e3088';
    ctx.beginPath();ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.75,1.4+(i%2)*0.6,0,Math.PI*2);ctx.fill();
  }
}
/** Layered frozen ground: translucent plates, branched fractures and edge frost. */
function frozenGround(ctx:CanvasRenderingContext2D,fan:boolean):void {
  ctx.save();ctx.beginPath();
  if(fan){ctx.moveTo(128,128);ctx.arc(128,128,123,-Math.PI*5/18,Math.PI*5/18);ctx.closePath();}
  else ctx.arc(128,128,123,0,Math.PI*2);
  ctx.clip();
  cloud(ctx,128,128,126,126,[[0,'#255d8540'],[.45,'#67b8da48'],[.8,'#b5f2fa65'],[1,'#d8ffff00']]);
  for(let i=0;i<32;i++){
    const a=i*2.39996,r=20+Math.sqrt(i/31)*94,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
    const size=12+(i%4)*5;
    const gradient=ctx.createLinearGradient(x-size,y-size,x+size,y+size);
    gradient.addColorStop(0,'#e9ffff50');gradient.addColorStop(.5,'#87cde52b');gradient.addColorStop(1,'#285e8725');
    ctx.fillStyle=gradient;ctx.strokeStyle='#bdefff35';ctx.lineWidth=.8;
    ctx.beginPath();
    for(let j=0;j<6;j++){const angle=j*Math.PI/3+a;const px=x+Math.cos(angle)*size,py=y+Math.sin(angle)*size*.75;if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}
    ctx.closePath();ctx.fill();ctx.stroke();
  }
  for(let i=0;i<18;i++){
    const angle=i*2.39996,end=90+(i%4)*8;
    ctx.save();ctx.translate(128,128);ctx.rotate(angle);
    ctx.strokeStyle='#285e8366';ctx.lineWidth=2.6;
    ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(42,7);ctx.lineTo(69,-4);ctx.lineTo(end,4);ctx.stroke();
    ctx.strokeStyle='#d7ffffab';ctx.lineWidth=.8;ctx.stroke();
    ctx.beginPath();ctx.moveTo(42,7);ctx.lineTo(53,22);ctx.moveTo(69,-4);ctx.lineTo(80,-20);ctx.stroke();ctx.restore();
  }
  for(let i=0;i<42;i++){
    const angle=i*2.39996,r=100+(i%4)*4,x=128+Math.cos(angle)*r,y=128+Math.sin(angle)*r;
    cloud(ctx,x,y,15+(i%3)*3,9+(i%4)*2,[[0,'#eeffff66'],[.5,'#c5f4ff22'],[1,'#b1edff00']]);
    ctx.fillStyle='#ecffffaa';ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+2,y);ctx.lineTo(x,y+4);ctx.lineTo(x-2,y);ctx.closePath();ctx.fill();
  }
  ctx.restore();
}
export function prepareIceTextures(scene:Phaser.Scene):void {
  cached(scene,'ice-shard-flight',96,48,g=>{
    g.fillStyle(0x8cecff,.08).fillEllipse(57,24,76,38);
    polygon(g,[0,24,49,13,76,24,49,35],0x75ddff,.25);
    polygon(g,[9,24,54,20,77,24,54,28],0xcaffff,.65);
    polygon(g,[39,24,65,6,94,24,65,42],0x3988bd,.95);
    polygon(g,[39,24,65,6,94,24],0xc9faff);
    polygon(g,[65,6,65,42,94,24],0x81daf4);
    polygon(g,[54,24,69,15,94,24,69,29],0xf4ffff);
    g.lineStyle(2,0xf0ffff,.95).lineBetween(39,24,65,6).lineBetween(65,6,94,24);
    g.lineStyle(1,0xb9faff,.8).lineBetween(12,16,37,18).lineBetween(7,33,33,30);
  });
  cached(scene,'ice-shard-impact',64,64,g=>{
    g.fillStyle(0x92eaff,.12).fillCircle(32,32,30);
    g.fillStyle(0xd6ffff,.3).fillCircle(32,32,15);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
      polygon(g,[32+c*8-s*3,32+s*8+c*3,32+c*29,32+s*29,32+c*8+s*3,32+s*8-c*3],i%2?0x9be3ff:0xeaffff,.95);
    }
    g.fillStyle(0xffffff,.95).fillCircle(32,32,5);
  });
  material(scene,'ice-domain-detail',ctx=>frozenGround(ctx,false));
  if(!scene.textures.exists('ice-lance-detail')){
    const tex=scene.textures.createCanvas('ice-lance-detail',96,24)!;
    const ctx=tex.context;
    const wake=ctx.createLinearGradient(0,12,72,12);
    wake.addColorStop(0,'#7ce8ff00');wake.addColorStop(0.55,'#7ce8ff55');wake.addColorStop(1,'#e6ffffaa');
    ctx.fillStyle=wake;
    ctx.beginPath();ctx.moveTo(0,12);ctx.lineTo(36,4);ctx.lineTo(72,8);ctx.lineTo(94,12);ctx.lineTo(72,16);ctx.lineTo(36,20);ctx.closePath();ctx.fill();
    const body=ctx.createLinearGradient(18,3,94,21);
    body.addColorStop(0,'#4ba3cc');body.addColorStop(0.55,'#8ce6ff');body.addColorStop(1,'#f2ffff');
    ctx.fillStyle=body;ctx.strokeStyle='#1d4d70';ctx.lineWidth=1.4;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(18,12);ctx.lineTo(61,3);ctx.lineTo(94,12);ctx.lineTo(61,21);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#e6ffffdd';
    ctx.beginPath();ctx.moveTo(22,12);ctx.lineTo(61,4);ctx.lineTo(93,12);ctx.closePath();ctx.fill();
    ctx.fillStyle='#ffffff';
    ctx.beginPath();ctx.moveTo(42,12);ctx.lineTo(66,8);ctx.lineTo(92,12);ctx.lineTo(66,15);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#d6ffffcc';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(6,12);ctx.lineTo(38,12);ctx.stroke();
    tex.refresh();
  }
  material(scene,'ice-fan-ground',ctx=>frozenGround(ctx,true));
  cached(scene,'ice-ground-spike',64,96,g=>{
    g.fillStyle(0x81d8ef,.18).fillEllipse(32,85,58,18);
    polygon(g,[4,84,13,47,22,81],0x8fddf1,.8);
    polygon(g,[40,86,51,33,62,85],0x6bbddc,.8);
    polygon(g,[40,86,51,33,51,84],0xd7fcff,.8);
    polygon(g,[9,83,25,25,34,4,55,80,34,91],0x55a7ce,.8);
    polygon(g,[25,25,34,4,34,91,9,83],0xc5f7ff,.9);
    polygon(g,[34,4,55,80,42,73],0x8cdbea,.85);
    g.lineStyle(2,0xefffff,.95).lineBetween(25,25,34,4).lineBetween(34,4,55,80);
    g.lineStyle(1,0xffffff,.6).lineBetween(34,20,34,76);
  });
  material(scene,'ice-frost-detail',ctx=>{
    cloud(ctx,128,128,121,118,[[0,'#b4eaff0a'],[.45,'#83cce71c'],[.8,'#daffff28'],[1,'#c4f6ff00']]);
    for(let i=0;i<24;i++){
      const a=i*2.39996,r=73+(i%4)*11;
      cloud(ctx,128+Math.cos(a)*r,128+Math.sin(a)*r,24+(i%3)*8,14+(i%4)*4,[[0,'#e7ffff30'],[.45,'#b7eafa20'],[1,'#a4dcf000']]);
    }
    for(let i=0;i<22;i++){
      ctx.save();ctx.translate(128,128);ctx.rotate(i*2.39996);
      const end=91+(i%4)*7,start=18+(i%3)*9,bend=Math.sin(i*2.1)*8;
      ctx.strokeStyle='#c5f6ff85';ctx.lineWidth=i%3===0?1.8:1;ctx.beginPath();ctx.moveTo(start,0);ctx.lineTo(47,bend);ctx.lineTo(72,-bend*.5);ctx.lineTo(end,bend);ctx.stroke();
      ctx.strokeStyle='#eefeff77';ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(47,bend);ctx.lineTo(59,bend+14);ctx.moveTo(72,-bend*.5);ctx.lineTo(83,-bend*.5-12);ctx.stroke();
      const width=4+(i%3)*2,base=end-21,tip=end+6;
      ctx.fillStyle='#80c7e982';ctx.beginPath();ctx.moveTo(base,-width);ctx.lineTo(tip,0);ctx.lineTo(base,width);ctx.lineTo(base-7,0);ctx.closePath();ctx.fill();
      ctx.fillStyle='#e7ffffb0';ctx.beginPath();ctx.moveTo(base-7,0);ctx.lineTo(base,-width);ctx.lineTo(tip,0);ctx.closePath();ctx.fill();ctx.restore();
    }
    for(let i=0;i<95;i++){
      const a=i*2.39996,r=24+Math.sqrt(i/94)*94,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
      ctx.fillStyle=i%3?'#c6efff60':'#f3ffffb0';ctx.fillRect(x,y,i%4===0?2:1,i%4===0?2:1);
    }
  });
}
export function prepareIcePrisonTexture(scene:Phaser.Scene):void {
  material(scene,'ice-prison-detail',ctx=>{
    const gradient=ctx.createLinearGradient(35,30,204,227);gradient.addColorStop(0,'#eaffffb8');gradient.addColorStop(.35,'#82c8e554');gradient.addColorStop(.7,'#4185bf80');gradient.addColorStop(1,'#c9f7ffc4');
    ctx.fillStyle=gradient;ctx.strokeStyle='#defaffdc';ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(70,25);ctx.lineTo(174,21);ctx.lineTo(219,69);ctx.lineTo(212,208);ctx.lineTo(165,237);ctx.lineTo(55,224);ctx.lineTo(32,174);ctx.lineTo(39,63);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#e6ffff4d';ctx.beginPath();ctx.moveTo(70,25);ctx.lineTo(85,69);ctx.lineTo(39,63);ctx.closePath();ctx.fill();
    ctx.fillStyle='#366da450';ctx.beginPath();ctx.moveTo(174,21);ctx.lineTo(164,81);ctx.lineTo(165,237);ctx.lineTo(212,208);ctx.lineTo(219,69);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#eaffffb0';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(39,63);ctx.lineTo(85,69);ctx.lineTo(164,81);ctx.lineTo(219,69);ctx.moveTo(85,69);ctx.lineTo(75,203);ctx.lineTo(55,224);ctx.moveTo(164,81);ctx.lineTo(165,237);ctx.stroke();
    ctx.strokeStyle='#f3ffffb0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(54,84);ctx.lineTo(51,153);ctx.moveTo(97,40);ctx.lineTo(143,39);ctx.stroke();
    ctx.strokeStyle='#93d5f480';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(117,94);ctx.lineTo(103,120);ctx.lineTo(115,138);ctx.lineTo(106,172);ctx.moveTo(103,120);ctx.lineTo(86,123);ctx.stroke();
  });
}

export function prepareFireTextures(scene: Phaser.Scene): void {
  if(!scene.textures.exists('fireball-detail')){
    const tex=scene.textures.createCanvas('fireball-detail',96,64)!;
    const ctx=tex.context;
    // Soft molten aura + tapered flame comet tail
    cloud(ctx,58,32,37,28,[[0,'#ffaa4455'],[0.55,'#eb542428'],[1,'#7a1c1200']]);
    const outer=ctx.createLinearGradient(6,32,86,32);
    outer.addColorStop(0,'#b82b1c00');outer.addColorStop(0.28,'#d94624cc');outer.addColorStop(0.75,'#ff7f2eee');outer.addColorStop(1,'#ffd066ff');
    ctx.fillStyle=outer;
    ctx.beginPath();ctx.moveTo(4,24);ctx.quadraticCurveTo(32,12,56,16);ctx.quadraticCurveTo(78,16,86,32);
    ctx.quadraticCurveTo(78,48,56,48);ctx.quadraticCurveTo(32,52,6,42);ctx.quadraticCurveTo(22,33,4,24);ctx.closePath();ctx.fill();
    const mid=ctx.createLinearGradient(20,32,82,32);
    mid.addColorStop(0,'#ff6b2622');mid.addColorStop(0.4,'#ff9b38dd');mid.addColorStop(1,'#ffe894ff');
    ctx.fillStyle=mid;
    ctx.beginPath();ctx.moveTo(18,28);ctx.quadraticCurveTo(44,18,66,20);ctx.quadraticCurveTo(80,23,82,32);
    ctx.quadraticCurveTo(80,41,66,44);ctx.quadraticCurveTo(44,46,20,38);ctx.quadraticCurveTo(34,33,18,28);ctx.closePath();ctx.fill();
    cloud(ctx,67,32,15,13,[[0,'#ffffff'],[0.4,'#fff4be'],[0.8,'#ffbe5588'],[1,'#ff8c2e00']]);
    for(const [x,y,r] of [[13,18,2.2],[23,49,1.8],[9,36,1.4],[31,15,1.5],[38,48,1.6]]){
      ctx.fillStyle='#ffd478cc';ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    tex.refresh();
  }
  for(let v=0;v<SPELL_VARIANTS.fireImpact;v++){
    material(scene,`fire-impact-detail-${v}`,ctx=>fireBurst(ctx,v,false),192);
    material(scene,`fire-nova-detail-${v}`,ctx=>fireBurst(ctx,v,true),192);
    material(scene,`fire-field-${v}`,ctx=>fireFieldVariant(ctx,v),192);
  }
  for(let f=0;f<SPELL_VARIANTS.fireTongue;f++){
    const key=`fire-tongue-${f}`;
    if(!scene.textures.exists(key)){
      const tex=scene.textures.createCanvas(key,64,96)!;
      drawFlameTongue(tex.context,f);
      tex.refresh();
    }
  }
}
function strokePath(c:CanvasRenderingContext2D,pts:readonly number[],passes:readonly (readonly [number,string])[]):void {
  c.lineCap='round';c.lineJoin='round';
  for(const [width,color] of passes){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);
    c.stroke();
  }
}
export function prepareLightningTextures(scene: Phaser.Scene): void {
  const make=(key:string,w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void)=>{
    if(scene.textures.exists(key))return;
    const tex=scene.textures.createCanvas(key,w,h)!;
    paint(tex.context);tex.refresh();
  };
  make('lightning-charge-mark',64,64,c=>{
    cloud(c,32,32,26,26,[[0,'#fff8d688'],[0.45,'#9cbaff44'],[1,'#7d5cff00']]);
    c.strokeStyle='#9874ff55';c.lineWidth=4;c.beginPath();c.arc(32,32,23,0,Math.PI*2);c.stroke();
    c.strokeStyle='#d4eaff';c.lineWidth=1.5;c.beginPath();c.arc(32,32,23,0,Math.PI*2);c.stroke();
    c.fillStyle='#fff6c8';c.strokeStyle='#a8c4ff';c.lineWidth=1.2;c.lineJoin='round';
    c.beginPath();c.moveTo(35,9);c.lineTo(20,34);c.lineTo(31,31);c.lineTo(27,55);c.lineTo(44,26);c.lineTo(34,29);c.closePath();c.fill();c.stroke();
  });
  // Three cohesive center-outward jagged lightning discharge bursts (no outer rings or geometric frames).
  const dischargeSets:readonly (readonly [number,number,number,number])[][]=[
    [[0.08,56,6,1],[1.12,48,-5,0],[2.18,58,7,1],[3.24,46,-6,0],[4.28,54,5,1],[5.36,50,-7,0]],
    [[0.35,58,-6,1],[1.18,44,5,0],[1.98,55,-7,1],[2.92,48,6,0],[3.82,60,-5,1],[4.76,45,7,1],[5.62,52,-5,0]],
    [[0.22,52,7,1],[1.32,59,-6,1],[2.38,45,6,0],[3.42,57,-7,1],[4.52,48,5,0],[5.58,55,-6,1]],
  ];
  for(let v=0;v<SPELL_VARIANTS.lightningDischarge;v++)make(`lightning-discharge-detail-${v}`,128,128,c=>{
    cloud(c,64,64,48,48,[[0,'#fffce6cc'],[0.28,'#a8ceff58'],[0.65,'#8d68ff20'],[1,'#6238cc00']]);
    const passes=[[6.5,'#987aff38'],[3.2,'#9cc8ff92'],[1.7,'#fffbe6']] as const;
    const subPasses=[[3,'#94c4ff50'],[1.2,'#eef6ff']] as const;
    const rays=dischargeSets[v%3];
    for(let i=0;i<rays.length;i++){
      const [a,len,bend,fork]=rays[i],cs=Math.cos(a),sn=Math.sin(a);
      const r1=len*0.36,r2=len*0.68;
      const p1x=64+r1*cs-bend*sn,p1y=64+r1*sn+bend*cs;
      const p2x=64+r2*cs+bend*0.85*sn,p2y=64+r2*sn-bend*0.85*cs;
      const p3x=64+len*cs,p3y=64+len*sn;
      strokePath(c,[64+4*cs,64+4*sn,p1x,p1y,p2x,p2y,p3x,p3y],passes);
      if(fork){
        const fa=a+(i%2===0?0.46:-0.46),fl=14+(i%3)*4;
        strokePath(c,[p2x,p2y,p2x+Math.cos(fa)*fl*0.55,p2y+Math.sin(fa)*fl*0.55,p2x+Math.cos(fa+(i%2?0.18:-0.18))*fl,p2y+Math.sin(fa+(i%2?0.18:-0.18))*fl],subPasses);
      }
    }
    cloud(c,64,64,14,14,[[0,'#ffffff'],[0.5,'#fff4c2cc'],[1,'#9cbaff00']]);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+0.4+v*0.5,r=42+(i%3)*7;
      c.fillStyle=i%2?'#fff8d6cc':'#b4d6ffaa';
      c.beginPath();c.arc(64+Math.cos(a)*r,64+Math.sin(a)*r,1.5+(i%2)*0.6,0,Math.PI*2);c.fill();
    }
  });
  // Three distinct arc styles (0: sharp zigzag, 1: twin intertwined filaments, 2: rapid crackle + big mid fork).
  for(let v=0;v<SPELL_VARIANTS.lightningArc;v++)make(`lightning-arc-detail-${v}`,256,64,c=>{
    const mainPasses=[[13,'#8c75df22'],[6.5,'#8ec4ff58'],[3.2,'#d0e8ffbb'],[1.8,'#fffbe6']] as const;
    const subPasses=[[3.5,'#8ebeff48'],[1.3,'#eef6ff']] as const;
    if(v===0){
      strokePath(c,[0,32,36,21,68,42,108,16,144,44,186,22,220,38,256,32],mainPasses);
      strokePath(c,[68,42,84,54,96,52],subPasses);
      strokePath(c,[144,44,162,56,174,50],subPasses);
    }else if(v===1){
      strokePath(c,[0,32,42,18,86,38,132,18,176,40,218,22,256,32],mainPasses);
      strokePath(c,[0,32,34,42,78,22,124,44,170,20,214,40,256,32],[[7,'#987aff2e'],[2.8,'#b6d8ff99'],[1.2,'#fff7d6']]);
    }else{
      strokePath(c,[0,32,20,26,38,38,58,24,78,39,102,20,124,35,148,18,172,41,196,26,218,36,238,28,256,32],mainPasses);
      strokePath(c,[102,20,122,9,144,11,160,3],subPasses);
      strokePath(c,[172,41,190,53,210,56],subPasses);
    }
  });
  // Three distinct sky-bolt styles (0: crisp single strike, 1: Y-forked twin bolt, 2: sweeping S-curve bolt).
  for(let v=0;v<SPELL_VARIANTS.lightningBolt;v++)make(`lightning-bolt-detail-${v}`,64,192,c=>{
    cloud(c,32,182,22,10,[[0,'#ffffffcc'],[0.45,'#a6ccff55'],[1,'#8874da00']]);
    const mainPasses=[[15,'#8874da22'],[8,'#94c6ff62'],[3.8,'#d4ecffcc'],[2.2,'#fffbe6']] as const;
    const subPasses=[[3.5,'#9acaff4c'],[1.5,'#f2f7ff']] as const;
    if(v===0){
      strokePath(c,[36,2,23,48,40,42,20,98,38,88,26,144,35,134,32,190],mainPasses);
      strokePath(c,[23,48,10,72,18,68,6,92],subPasses);
      strokePath(c,[38,88,52,110,44,108,56,132],subPasses);
    }else if(v===1){
      strokePath(c,[18,2,24,44,16,74,30,116,25,150,32,190],mainPasses);
      strokePath(c,[48,4,39,48,46,78,30,116],[[10,'#8874da24'],[5,'#9bcaff60'],[1.8,'#fff8dc']]);
      strokePath(c,[25,150,12,166,18,174],subPasses);
    }else{
      strokePath(c,[26,2,42,34,48,66,30,96,16,128,28,158,32,190],mainPasses);
      strokePath(c,[48,66,58,86,52,96],subPasses);
      strokePath(c,[16,128,6,148,12,158],subPasses);
    }
  });
}
