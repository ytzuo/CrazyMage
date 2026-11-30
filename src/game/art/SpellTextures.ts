import type Phaser from 'phaser';

export const SPELL_VARIANTS = {
  fireField: 3,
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
function flameWisp(ctx:CanvasRenderingContext2D,x:number,y:number,angle:number,len:number,w:number,alpha=0.85):void {
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=alpha;
  const g=ctx.createLinearGradient(0,len*0.35,0,-len*0.7);
  g.addColorStop(0,'#c93d1c00');g.addColorStop(0.32,'#eb6228cc');g.addColorStop(0.72,'#ffb44fdd');g.addColorStop(1,'#fff5c8ee');
  ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(0,-len*0.7);ctx.bezierCurveTo(w,-len*0.1,w*0.8,len*0.28,0,len*0.38);
  ctx.bezierCurveTo(-w*0.8,len*0.28,-w,-len*0.1,0,-len*0.7);ctx.closePath();ctx.fill();
  ctx.restore();
}
/** Three distinct, restrained explosion silhouettes (0: cloud blossom, 1: 7-tongue star, 2: hollow blast ring). */
function fireBurst(ctx:CanvasRenderingContext2D,variant:number,nova:boolean):void {
  const cx=96,cy=96,boost=nova?1.08:1;
  cloud(ctx,cx,cy,78*boost,74*boost,[[0,'#ffcf7738'],[.52,'#eb622824'],[1,'#72251600']]);
  if(variant===0){
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7+0.3,r=22+(i%3)*11;
      cloud(ctx,cx+Math.cos(a)*r,cy+Math.sin(a)*r,(27+(i%3)*7)*boost,(23+(i%2)*8)*boost,[[0,'#ffe8b0a0'],[.38,'#ff964280'],[.78,'#c43b1e2e'],[1,'#69241a00']]);
    }
    cloud(ctx,cx,cy,32*boost,30*boost,[[0,'#fffce8d8'],[.45,'#ffd588a4'],[.85,'#ff8c382c'],[1,'#ff7a2e00']]);
  }else if(variant===1){
    for(let i=0;i<7;i++){
      const a=i*Math.PI*2/7+(i%2)*0.18,r=34+(i%3)*8;
      flameWisp(ctx,cx+Math.cos(a)*r*0.55,cy+Math.sin(a)*r*0.55,a+Math.PI/2,(44+(i%3)*12)*boost,(11+(i%2)*3.5)*boost,0.88);
    }
    cloud(ctx,cx,cy,26*boost,26*boost,[[0,'#fffbe6e6'],[.45,'#ffbe6099'],[1,'#e85a2400']]);
    if(nova){ctx.strokeStyle='#ffb96650';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(cx,cy,72,0,Math.PI*2);ctx.stroke();}
  }else{
    ctx.strokeStyle='#ff8a3d80';ctx.lineWidth=nova?7.5:5.5;ctx.beginPath();ctx.arc(cx,cy,54*boost,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#ffe6a6a0';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(cx,cy,54*boost,0,Math.PI*2);ctx.stroke();
    for(let i=0;i<5;i++){
      const st=i*Math.PI*2/5+0.2;
      ctx.strokeStyle='#ffb45499';ctx.lineWidth=4;ctx.lineCap='round';
      ctx.beginPath();ctx.arc(cx,cy,(44+(i%2)*14)*boost,st,st+0.68);ctx.stroke();
    }
    cloud(ctx,cx,cy,20*boost,20*boost,[[0,'#fff7d8c2'],[.5,'#ffa64a4d'],[1,'#d9462000']]);
  }
  for(let i=0;i<(nova?12:8);i++){
    const a=i*2.39996+variant,r=56+(i%4)*8;
    ctx.fillStyle=i%2?'#ffe29acc':'#ff944ca0';
    ctx.beginPath();ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.5+(i%2)*0.8,0,Math.PI*2);ctx.fill();
  }
}
/** Three distinct, understated ground-fire patches (0: open ember ring, 1: 3-cluster embers, 2: twin crescent arcs). */
function fireFieldVariant(ctx:CanvasRenderingContext2D,variant:number):void {
  const cx=96,cy=96;
  if(variant===0){
    cloud(ctx,cx,cy,82,80,[[0,'#ff96381c'],[.55,'#d94b1e26'],[.82,'#36140c22'],[1,'#180a0800']]);
    ctx.strokeStyle='#f2783066';ctx.lineWidth=3.8;ctx.beginPath();ctx.arc(cx,cy,62,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#ffd48866';ctx.lineWidth=1.4;ctx.setLineDash([12,14]);ctx.beginPath();ctx.arc(cx,cy,62,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+(i%2)*0.16;
      flameWisp(ctx,cx+Math.cos(a)*58,cy+Math.sin(a)*58,a+Math.PI/2+0.25,22+(i%3)*4.5,7.5+(i%2)*2,0.72);
    }
  }else if(variant===1){
    const clusters=[[cx-26,cy-18,32],[cx+29,cy-10,28],[cx-4,cy+27,30]];
    for(let i=0;i<clusters.length;i++){
      const [x,y,r]=clusters[i];
      cloud(ctx,x,y,r*1.12,r,[[0,'#26100c3d'],[.7,'#1a0b0a1c'],[1,'#14080800']]);
      cloud(ctx,x,y,r*0.88,r*0.8,[[0,'#ffc66a5e'],[.45,'#eb5e243e'],[1,'#96261200']]);
      flameWisp(ctx,x-5,y-3,-0.25+i*0.3,21+i*2,7.5,0.74);
      flameWisp(ctx,x+7,y+4,0.35-i*0.2,17,6,0.64);
    }
  }else{
    cloud(ctx,cx,cy,78,76,[[0,'#ffb05222'],[.55,'#cc421c1c'],[1,'#240d0a00']]);
    ctx.lineCap='round';
    for(const st of [0.25,Math.PI+0.25]){
      ctx.strokeStyle='#ea632860';ctx.lineWidth=6.5;ctx.beginPath();ctx.arc(cx,cy,55,st,st+1.82);ctx.stroke();
      ctx.strokeStyle='#ffe19c7a';ctx.lineWidth=1.8;ctx.beginPath();ctx.arc(cx,cy,55,st+0.15,st+1.62);ctx.stroke();
    }
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+0.55;
      flameWisp(ctx,cx+Math.cos(a)*47,cy+Math.sin(a)*47,a+Math.PI/2,20+(i%2)*4.5,7,0.7);
    }
    cloud(ctx,cx,cy,20,20,[[0,'#ffe7a850'],[.6,'#f0742c22'],[1,'#b8341600']]);
  }
  for(let i=0;i<9;i++){
    const a=i*2.39996+variant*1.1,r=22+(i%5)*13;
    ctx.fillStyle=i%2?'#ffd88890':'#ff8a3d80';
    ctx.beginPath();ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.3+(i%2)*0.65,0,Math.PI*2);ctx.fill();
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
  // Three distinct discharge burst styles (0: 6-spike star, 1: broken crackle ring, 2: 4-way cross pulse).
  for(let v=0;v<SPELL_VARIANTS.lightningDischarge;v++)make(`lightning-discharge-detail-${v}`,128,128,c=>{
    cloud(c,64,64,54,54,[[0,'#fff8dfaa'],[0.35,'#a6cbff48'],[0.75,'#8d68ff1c'],[1,'#6238cc00']]);
    const passes=[[6,'#987aff38'],[3,'#9cc8ff90'],[1.6,'#fff9dc']] as const;
    if(v===0){
      c.strokeStyle='#b8d6ff70';c.lineWidth=1.5;c.beginPath();c.arc(64,64,45,0,Math.PI*2);c.stroke();
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3+(i%2)*0.16,cs=Math.cos(a),sn=Math.sin(a),len=48+(i%2)*9;
        strokePath(c,[64+10*cs,64+10*sn,64+26*cs-6*sn,64+26*sn+6*cs,64+36*cs+4*sn,64+36*sn-4*cs,64+len*cs,64+len*sn],passes);
      }
    }else if(v===1){
      for(let i=0;i<4;i++){
        const st=i*Math.PI/2+0.18,pts:number[]=[];
        for(let k=0;k<=5;k++){
          const a=st+k*0.24,r=43+(k%2?7:-6);
          pts.push(64+Math.cos(a)*r,64+Math.sin(a)*r);
        }
        strokePath(c,pts,passes);
      }
      cloud(c,64,64,12,12,[[0,'#ffffff'],[0.6,'#d2e8ff99'],[1,'#9cbaff00']]);
    }else{
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+Math.PI/4,cs=Math.cos(a),sn=Math.sin(a);
        strokePath(c,[64+8*cs,64+8*sn,64+26*cs+7*sn,64+26*sn-7*cs,64+42*cs-5*sn,64+42*sn+5*cs,64+58*cs,64+58*sn],passes);
      }
      c.strokeStyle='#e2f0ffcc';c.lineWidth=1.8;c.beginPath();
      c.moveTo(64,44);c.lineTo(84,64);c.lineTo(64,84);c.lineTo(44,64);c.closePath();c.stroke();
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
