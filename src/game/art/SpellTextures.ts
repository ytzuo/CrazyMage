import type Phaser from 'phaser';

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
function material(scene: Phaser.Scene, key: string, paint: (ctx: CanvasRenderingContext2D) => void): void {
  if(scene.textures.exists(key))return;
  const texture=scene.textures.createCanvas(key,256,256)!;
  paint(texture.context);texture.refresh();
}
function cloud(ctx:CanvasRenderingContext2D,x:number,y:number,rx:number,ry:number,stops:[number,string][]):void {
  ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
  const gradient=ctx.createRadialGradient(0,0,0,0,0,1);
  for(const [at,color] of stops)gradient.addColorStop(at,color);
  ctx.fillStyle=gradient;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
}
function fireBurst(ctx:CanvasRenderingContext2D,nova:boolean):void {
  cloud(ctx,128,128,123,115,[[0,'#ffcf7750'],[.5,'#f26b3038'],[1,'#72251600']]);
  // Unequal overlapping flame lobes give volume without a perfect circular outline.
  for(let i=0;i<20;i++){
    const a=i*2.39996,r=30+(i%5)*13,x=128+Math.cos(a)*r,y=128+Math.sin(a)*r;
    cloud(ctx,x,y,28+(i%4)*8,24+(i%3)*10,[[0,'#ffe5aeb0'],[.22,'#ffc35eb0'],[.55,'#ff7e3880'],[.83,'#b6382430'],[1,'#69241a00']]);
  }
  for(let i=0;i<(nova?26:17);i++){
    ctx.save();ctx.translate(128,128);ctx.rotate(i*2.39996);
    const base=39+(i%3)*8,tip=91+(i%4)*8,width=7+(i%3)*3,bend=Math.sin(i*1.9)*16;
    const g=ctx.createLinearGradient(base,0,tip,0);g.addColorStop(0,'#fff4c7b0');g.addColorStop(.4,'#ffbe66cc');g.addColorStop(.75,'#f96a35a0');g.addColorStop(1,'#b8312200');ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(base,-width);ctx.bezierCurveTo(base+28,-width*2,tip-21,bend-7,tip,bend);
    ctx.bezierCurveTo(tip-29,bend+4,base+25,width*2,base,width);ctx.closePath();ctx.fill();ctx.restore();
  }
  cloud(ctx,125,123,47,43,[[0,'#fffce8e0'],[.35,'#ffe0a6bc'],[.7,'#ffac5150'],[1,'#ff7a2e00']]);
  for(let i=0;i<32;i++){
    const a=i*2.39996,r=86+(i%6)*5;ctx.fillStyle=i%2?'#ffd68fbb':'#ff9a5b88';
    ctx.beginPath();ctx.ellipse(128+Math.cos(a)*r,128+Math.sin(a)*r,1+(i%3)*.5,2+(i%2),a,0,Math.PI*2);ctx.fill();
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
  material(scene,'fire-impact-detail',ctx=>fireBurst(ctx,false));
  material(scene,'fire-nova-detail',ctx=>fireBurst(ctx,true));
  material(scene,'fire-field-scorch',ctx=>{
    // Organic scorched-ash ground patch with glowing magma fissures.
    cloud(ctx,128,128,122,118,[[0,'#1c0d0acc'],[0.45,'#26120ebb'],[0.78,'#180d0c70'],[1,'#10090800']]);
    for(let i=0;i<14;i++){
      const a=i*2.39996,r=36+(i%4)*16;
      cloud(ctx,128+Math.cos(a)*r,128+Math.sin(a)*r,34+(i%3)*9,28+(i%4)*8,[[0,'#1a0c0a99'],[0.6,'#24110c55'],[1,'#10080800']]);
    }
    cloud(ctx,128,128,88,84,[[0,'#ff6e2468'],[0.45,'#d13a1844'],[0.82,'#6e1b1018'],[1,'#42100a00']]);
    // Branching molten cracks radiating from the hot core.
    ctx.lineCap='round';ctx.lineJoin='round';
    for(let i=0;i<11;i++){
      const a=i*2.39996+0.2,len=76+(i%4)*11;
      const p1x=128+Math.cos(a)*14,p1y=128+Math.sin(a)*14;
      const p2x=128+Math.cos(a+0.12)*len*0.48,p2y=128+Math.sin(a+0.12)*len*0.48;
      const p3x=128+Math.cos(a-0.08)*len*0.78,p3y=128+Math.sin(a-0.08)*len*0.78;
      const p4x=128+Math.cos(a+0.04)*len,p4y=128+Math.sin(a+0.04)*len;
      const b1x=p2x+Math.cos(a+0.72)*24,b1y=p2y+Math.sin(a+0.72)*24;
      const b2x=p3x+Math.cos(a-0.68)*19,b2y=p3y+Math.sin(a-0.68)*19;
      for(const [w,col] of [[6.5,'#260c08cc'],[3.8,'#e84e1ecc'],[1.8,'#ffcf68ee']] as const){
        ctx.strokeStyle=col;ctx.lineWidth=w;
        ctx.beginPath();ctx.moveTo(p1x,p1y);ctx.lineTo(p2x,p2y);ctx.lineTo(p3x,p3y);ctx.lineTo(p4x,p4y);
        ctx.moveTo(p2x,p2y);ctx.lineTo(b1x,b1y);ctx.moveTo(p3x,p3y);ctx.lineTo(b2x,b2y);ctx.stroke();
      }
    }
    cloud(ctx,128,128,38,36,[[0,'#fff0b5bb'],[0.35,'#ff943888'],[0.75,'#c8341628'],[1,'#7a1c1000']]);
    // Outer glowing coal specks around the ash rim.
    for(let i=0;i<26;i++){
      const a=i*2.39996,r=62+(i%6)*10;
      const ex=128+Math.cos(a)*r,ey=128+Math.sin(a)*r;
      ctx.fillStyle=i%3===0?'#ffe292cc':i%2?'#ff8636aa':'#d4441e88';
      ctx.beginPath();ctx.arc(ex,ey,1.4+(i%3)*0.7,0,Math.PI*2);ctx.fill();
    }
  });
  material(scene,'fire-field-flames',ctx=>{
    // Additive flickering flame tongues designed to counter-swirl over fire-field-scorch.
    cloud(ctx,128,128,116,116,[[0,'#ffae4440'],[0.52,'#f05a222c'],[0.82,'#9c241414'],[1,'#4d100800']]);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8+(i%2)*0.11,r=46+(i%3)*18;
      ctx.save();ctx.translate(128+Math.cos(a)*r,128+Math.sin(a)*r);ctx.rotate(a+Math.PI/2+Math.sin(i*2.1)*0.35);
      const h=28+(i%4)*8,w=11+(i%3)*4;
      const g=ctx.createLinearGradient(0,h*0.45,0,-h*0.65);
      g.addColorStop(0,'#b82b1600');g.addColorStop(0.28,'#e85220aa');g.addColorStop(0.68,'#ffaa3cdd');g.addColorStop(1,'#fff5c4ee');
      ctx.fillStyle=g;
      ctx.beginPath();ctx.moveTo(0,-h*0.65);ctx.bezierCurveTo(w,-h*0.1,w*0.85,h*0.35,0,h*0.48);
      ctx.bezierCurveTo(-w*0.85,h*0.35,-w,-h*0.1,0,-h*0.65);ctx.closePath();ctx.fill();
      ctx.restore();
    }
    // Inner hot dancing tongues + spark flecks.
    for(let i=0;i<9;i++){
      const a=i*2.39996,r=16+(i%3)*11;
      cloud(ctx,128+Math.cos(a)*r,128+Math.sin(a)*r,18+(i%3)*5,15+(i%2)*5,[[0,'#fff5c7aa'],[0.45,'#ff9e3877'],[1,'#d63c1800']]);
    }
    for(let i=0;i<22;i++){
      const a=i*2.39996+0.5,r=28+(i%6)*15;
      ctx.fillStyle=i%2?'#ffe9a6cc':'#ff9944aa';
      ctx.beginPath();ctx.ellipse(128+Math.cos(a)*r,128+Math.sin(a)*r,1.5+(i%2),3+(i%3)*0.6,a,0,Math.PI*2);ctx.fill();
    }
  });
}
export function prepareLightningTextures(scene: Phaser.Scene): void {
  const make=(key:string,w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void)=>{
    if(scene.textures.exists(key))return;
    const tex=scene.textures.createCanvas(key,w,h)!;
    paint(tex.context);tex.refresh();
  };
  make('lightning-charge-mark',64,64,c=>{
    cloud(c,32,32,28,28,[[0,'#fff8d699'],[0.45,'#9cbaff55'],[1,'#7d5cff00']]);
    c.strokeStyle='#9874ff66';c.lineWidth=5;c.beginPath();c.arc(32,32,23,0,Math.PI*2);c.stroke();
    c.strokeStyle='#d4eaff';c.lineWidth=1.6;c.beginPath();c.arc(32,32,23,0,Math.PI*2);c.stroke();
    c.fillStyle='#fff6c8';c.strokeStyle='#a8c4ff';c.lineWidth=1.2;c.lineJoin='round';
    c.beginPath();c.moveTo(35,9);c.lineTo(20,34);c.lineTo(31,31);c.lineTo(27,55);c.lineTo(44,26);c.lineTo(34,29);c.closePath();c.fill();c.stroke();
    c.fillStyle='#eef6ff';
    for(let i=0;i<4;i++){const a=i*Math.PI/2;c.beginPath();c.arc(32+23*Math.cos(a),32+23*Math.sin(a),2.4,0,Math.PI*2);c.fill();}
  });
  make('lightning-discharge-detail',128,128,c=>{
    cloud(c,64,64,62,62,[[0,'#fff9e0cc'],[0.28,'#a8cbff66'],[0.65,'#8d68ff28'],[1,'#6238cc00']]);
    c.strokeStyle='#9cbaff55';c.lineWidth=5;c.beginPath();c.arc(64,64,49,0,Math.PI*2);c.stroke();
    c.strokeStyle='#eef4ffdd';c.lineWidth=1.8;c.beginPath();c.arc(64,64,49,0,Math.PI*2);c.stroke();
    c.lineCap='round';c.lineJoin='round';
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,cs=Math.cos(a),sn=Math.sin(a);
      for(const [width,color] of [[8,'#987aff44'],[4,'#9cc8ff99'],[2,'#fff9dc']] as const){
        c.strokeStyle=color;c.lineWidth=width;c.beginPath();
        c.moveTo(64+11*cs,64+11*sn);c.lineTo(64+29*cs-7*sn,64+29*sn+7*cs);
        c.lineTo(64+36*cs+5*sn,64+36*sn-5*cs);c.lineTo(64+59*cs,64+59*sn);c.stroke();
      }
    }
    cloud(c,64,64,14,14,[[0,'#ffffff'],[0.55,'#fff4becc'],[1,'#9cbaff00']]);
  });
  for(let variant=0;variant<3;variant++)make(`lightning-arc-detail-${variant}`,256,64,c=>{
    const points=[0,32,30,26+variant*3,49,39,71,16+variant*5,87,35,114,24,137,43-variant*4,158,25,183,38,204,20+variant*3,225,35,256,32];
    c.lineCap='round';c.lineJoin='round';
    for(const [width,color] of [[18,'#8c75df28'],[9,'#8ec4ff66'],[4.5,'#c7e4ffbb'],[2.2,'#fffbe6']] as const){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.stroke();
    }
    for(const [width,color] of [[4,'#8ebeff55'],[1.5,'#eef6ff']] as const){
      c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();c.moveTo(71,16+variant*5);c.lineTo(63,7);c.lineTo(85,10);c.lineTo(92,2);c.stroke();
      c.beginPath();c.moveTo(137,43-variant*4);c.lineTo(149,54);c.lineTo(134,52);c.lineTo(145,62);c.stroke();
      c.beginPath();c.moveTo(204,20+variant*3);c.lineTo(216,9);c.lineTo(203,12);c.stroke();
    }
  });
  make('lightning-bolt-detail',64,192,c=>{
    const points=[37,1,22,45,41,37,18,95,38,83,25,141,34,128,32,191];
    cloud(c,32,182,26,12,[[0,'#ffffffdd'],[0.45,'#a6ccff66'],[1,'#8874da00']]);
    c.lineCap='round';c.lineJoin='round';
    for(const [width,color] of [[20,'#8874da28'],[11,'#94c6ff70'],[5,'#d4ecffcc'],[2.8,'#fffbe6']] as const){
      c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      c.stroke();
    }
    for(const [width,color] of [[4.5,'#9acaff55'],[1.8,'#f2f7ff']] as const){
      c.strokeStyle=color;c.lineWidth=width;
      c.beginPath();c.moveTo(22,45);c.lineTo(8,66);c.lineTo(18,60);c.lineTo(3,89);c.stroke();
      c.beginPath();c.moveTo(38,83);c.lineTo(54,99);c.lineTo(44,98);c.lineTo(60,127);c.stroke();
    }
  });
}
