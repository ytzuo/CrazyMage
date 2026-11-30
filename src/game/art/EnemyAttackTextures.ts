import { SPECIAL_ENEMIES } from '../enemies/specialConfig';
import type Phaser from 'phaser';

/** Shared raster materials; prepare at scene creation, never in attack/update paths. */
export function prepareEnemyAttackTextures(scene: Phaser.Scene): void {
  const paint = (key: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): void => {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, width, height)!;
    draw(texture.context); texture.refresh();
  };
  for (const [kind, color] of [['melee', '#ffad76'], ['ranged', '#d4adff'], ['boss', '#ff7997']] as const) {
    paint(`enemy-range-${kind}`, 256, 256, ctx => {
      const fog = ctx.createRadialGradient(128,128,20,128,128,128);
      fog.addColorStop(0, `${color}08`); fog.addColorStop(0.75, `${color}12`); fog.addColorStop(0.96, `${color}48`); fog.addColorStop(1, `${color}00`);
      ctx.fillStyle = fog; ctx.fillRect(0,0,256,256);
      ctx.strokeStyle = color; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(128,128,126,0,Math.PI*2); ctx.stroke();
      ctx.globalAlpha = 0.5; ctx.setLineDash([5,9]);
      ctx.beginPath(); ctx.arc(128,128,114,0,Math.PI*2); ctx.stroke(); ctx.setLineDash([]);
      for (let i=0;i<12;i++) {
        const a=i*Math.PI/6, c=Math.cos(a), s=Math.sin(a);
        ctx.beginPath(); ctx.moveTo(128+c*99,128+s*99); ctx.lineTo(128+c*108,128+s*108); ctx.stroke();
      }
      if (kind==='boss') {
        ctx.globalAlpha=0.35;
        ctx.beginPath();
        for(let i=0;i<=6;i++){const a=i*Math.PI/3;const x=128+Math.cos(a)*78,y=128+Math.sin(a)*78;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
        ctx.stroke();
        ctx.beginPath();ctx.moveTo(108,128);ctx.lineTo(148,128);ctx.moveTo(128,108);ctx.lineTo(128,148);ctx.stroke();
      }
    });
  }
  for(const impact of [false,true])paint(impact?'enemy-bomb-ring-impact':'enemy-bomb-ring',256,256,ctx=>{
    const inner=128*SPECIAL_ENEMIES.bomber.ringInner/SPECIAL_ENEMIES.bomber.ringOuter;
    const glow=ctx.createRadialGradient(128,128,inner,128,128,128);
    glow.addColorStop(0,impact?'#ffdb8aaa':'#ffb56b55');glow.addColorStop(0.5,impact?'#ffb66a99':'#ffb56b18');glow.addColorStop(1,'#ffb56b44');
    ctx.fillStyle=glow;ctx.beginPath();ctx.arc(128,128,128,0,Math.PI*2);ctx.arc(128,128,inner,0,Math.PI*2,true);ctx.fill();
    ctx.strokeStyle=impact?'#ffe4a9':'#ffb56b';ctx.lineWidth=3;
    for(const radius of [inner,126]){ctx.beginPath();ctx.arc(128,128,radius,0,Math.PI*2);ctx.stroke();}
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(128+Math.cos(a)*(inner+12),128+Math.sin(a)*(inner+12));ctx.lineTo(128+Math.cos(a)*111,128+Math.sin(a)*111);ctx.stroke();}
  });
  paint('enemy-priest-shield',128,128,ctx=>{
    const shell=ctx.createRadialGradient(64,64,18,64,64,60);
    shell.addColorStop(0,'#7ff5cf0a');shell.addColorStop(0.72,'#82f0cf26');shell.addColorStop(1,'#c4ffe966');
    ctx.fillStyle=shell;ctx.beginPath();
    for(let i=0;i<=6;i++){const a=i*Math.PI/3;const x=64+Math.cos(a)*58,y=64+Math.sin(a)*58;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}
    ctx.closePath();ctx.fill();
    ctx.strokeStyle='#b7f9dc';ctx.lineWidth=3;
    for(const [radius,alpha] of [[58,0.95],[48,0.5]] as const){ctx.globalAlpha=alpha;ctx.beginPath();for(let i=0;i<=6;i++){const a=i*Math.PI/3;const x=64+Math.cos(a)*radius,y=64+Math.sin(a)*radius;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
    ctx.globalAlpha=1;
    ctx.strokeStyle='#f2e2a6';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(103,25);ctx.lineTo(98,40);ctx.lineTo(105,46);ctx.lineTo(99,59);ctx.stroke();
  });
  paint('enemy-priest-ward',256,256,ctx=>{
    const fog=ctx.createRadialGradient(128,128,12,128,128,128);fog.addColorStop(0,'#7ce8c810');fog.addColorStop(0.84,'#7ce8c82c');fog.addColorStop(1,'#b5ffea80');ctx.fillStyle=fog;ctx.beginPath();ctx.arc(128,128,128,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#b4f7de';ctx.lineWidth=3;ctx.beginPath();ctx.arc(128,128,125,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle='#f2e0a2cc';ctx.lineWidth=2;ctx.beginPath();
    for(let i=0;i<=3;i++){const a=-Math.PI/2+i*Math.PI*2/3;const x=128+Math.cos(a)*112,y=128+Math.sin(a)*112;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
    for(let i=0;i<3;i++){
      const a=-Math.PI/2+i*Math.PI*2/3,x=128+Math.cos(a)*112,y=128+Math.sin(a)*112;
      const g=ctx.createRadialGradient(x,y,2,x,y,14);g.addColorStop(0,'#ffffff');g.addColorStop(0.45,'#a6ffe4cc');g.addColorStop(1,'#62e0b800');
      ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.fill();
    }
  });
  paint('enemy-aim-detail',256,32,ctx=>{
    const glow=ctx.createLinearGradient(0,0,0,32);
    glow.addColorStop(0,'#ffffff00');glow.addColorStop(0.5,'#ffffff60');glow.addColorStop(1,'#ffffff00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,256,32);
    ctx.strokeStyle='#ffffff';ctx.lineWidth=2;ctx.setLineDash([10,9]);
    ctx.beginPath();ctx.moveTo(0,16);ctx.lineTo(240,16);ctx.stroke();ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(237,6);ctx.lineTo(254,16);ctx.lineTo(237,26);ctx.stroke();
  });
  paint('enemy-slash-detail',128,128,ctx=>{
    ctx.strokeStyle='#ffffff18';ctx.lineWidth=18;ctx.beginPath();ctx.arc(54,64,49,-1.1,1.1);ctx.stroke();
    ctx.strokeStyle='#ffffffaa';ctx.lineWidth=6;ctx.beginPath();ctx.arc(54,64,49,-1.1,1.1);ctx.stroke();
    ctx.strokeStyle='#fff3da';ctx.lineWidth=2;ctx.beginPath();ctx.arc(54,64,46,-1,0.9);ctx.stroke();
    for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(83+i*3,42+i*12);ctx.lineTo(103+i*4,37+i*13);ctx.stroke();}
  });
  paint('enemy-shot-detail',64,32,ctx=>{
    const trail=ctx.createLinearGradient(2,16,38,16);
    trail.addColorStop(0,'#a675ff00');trail.addColorStop(0.55,'#c69eff66');trail.addColorStop(1,'#f2deffcc');
    ctx.fillStyle=trail;ctx.beginPath();ctx.moveTo(2,16);ctx.lineTo(33,8);ctx.lineTo(42,16);ctx.lineTo(33,24);ctx.closePath();ctx.fill();
    const glow=ctx.createRadialGradient(36,16,2,36,16,15);
    glow.addColorStop(0,'#ffffffdd');glow.addColorStop(0.45,'#c996ff88');glow.addColorStop(1,'#8f54ff00');
    ctx.fillStyle=glow;ctx.fillRect(18,0,36,32);
    ctx.fillStyle='#c998ff';ctx.strokeStyle='#26183b';ctx.lineWidth=1.6;ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(36,7);ctx.lineTo(46,16);ctx.lineTo(36,25);ctx.lineTo(27,16);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(36,11);ctx.lineTo(41,16);ctx.lineTo(36,21);ctx.lineTo(32,16);ctx.closePath();ctx.fill();
  });
  paint('enemy-impact-detail',256,256,ctx=>{
    const glow=ctx.createRadialGradient(128,128,6,128,128,126);
    glow.addColorStop(0,'#fff5d6dd');glow.addColorStop(0.2,'#ffcb8399');glow.addColorStop(0.7,'#ea724630');glow.addColorStop(1,'#ea724600');
    ctx.fillStyle=glow;ctx.fillRect(0,0,256,256);
    for(let i=0;i<18;i++){
      const a=i*2.39996;ctx.strokeStyle=i%2?'#ffd4a399':'#d5796755';ctx.lineWidth=i%3+1;
      ctx.beginPath();ctx.moveTo(128+Math.cos(a)*22,128+Math.sin(a)*22);
      ctx.lineTo(128+Math.cos(a+0.13)*68,128+Math.sin(a+0.13)*68);
      ctx.lineTo(128+Math.cos(a)*112,128+Math.sin(a)*112);ctx.stroke();
    }
    ctx.strokeStyle='#ffcf97bb';ctx.lineWidth=3;ctx.beginPath();ctx.arc(128,128,122,0,Math.PI*2);ctx.stroke();
  });
  paint('boss-skull-mark',48,48,ctx=>{
    ctx.lineJoin='round';
    // Dark gilded medallion backing
    const bg=ctx.createRadialGradient(24,22,4,24,24,22);
    bg.addColorStop(0,'#3b2234');bg.addColorStop(1,'#18121f');
    ctx.fillStyle=bg;ctx.strokeStyle='#e8be7d';ctx.lineWidth=2.2;
    ctx.beginPath();ctx.arc(24,24,21,0,Math.PI*2);ctx.fill();ctx.stroke();
    // Sculpted ivory-gold cranium & jaw
    const bone=ctx.createLinearGradient(12,8,36,38);
    bone.addColorStop(0,'#fff3d4');bone.addColorStop(0.6,'#ebd09e');bone.addColorStop(1,'#b58e62');
    ctx.fillStyle=bone;ctx.strokeStyle='#1d1522';ctx.lineWidth=1.8;
    ctx.beginPath();
    ctx.moveTo(11,21);ctx.quadraticCurveTo(11,8,24,8);ctx.quadraticCurveTo(37,8,37,21);
    ctx.quadraticCurveTo(37,28,31,30);ctx.lineTo(31,38);ctx.lineTo(17,38);ctx.lineTo(17,30);
    ctx.quadraticCurveTo(11,28,11,21);ctx.closePath();ctx.fill();ctx.stroke();
    // Deep sockets with fiery crimson pinpoint eyes
    for(const x of [18,30]){
      ctx.fillStyle='#2a1524';ctx.beginPath();ctx.ellipse(x,21,4.2,4.8,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#ff6b4d';ctx.beginPath();ctx.arc(x,21.5,1.8,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#2a1524';ctx.beginPath();ctx.moveTo(24,24.5);ctx.lineTo(21.5,29.5);ctx.lineTo(26.5,29.5);ctx.closePath();ctx.fill();
    ctx.strokeStyle='#382230';ctx.lineWidth=1.5;
    for(const x of [20.5,24,27.5]){ctx.beginPath();ctx.moveTo(x,32.5);ctx.lineTo(x,37.5);ctx.stroke();}
  });
}
