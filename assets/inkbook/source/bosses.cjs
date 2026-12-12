const {K,P,G,R,W,B,part,path,poly,line,oval,at,mirror,gem,star,eyes,flame,layer}=require('./press.cjs');
const {sizes}=require('./layout.json');
const bosses=[];
function put(key,x,y,angle=0,s=1,flip=1,ox=.5,oy=.5){
  const [w,h]=sizes[key];at(x,y,s*flip,s,angle,()=>layer(key,-w*ox,-h*oy));
}
const jade='#50745d',moss='#8ca560',indigo='#334579',lilac='#bc7da0';
const sides=['left','right'];
function sidePart(key,side,draw){part(key+'-'+side,1,(w,h)=>at(side==='left'?0:w,0,side==='left'?1:-1,1,0,draw))}
for(const side of sides){
  sidePart('guardian-leg',side,()=>{
    path(jade,'M11 2L39 4L40 44L2 44L5 33L14 28Z',K,2);
    path(moss,'M4 34L30 29L34 41L3 42Z');line(G,3,7,32,34,28);
  });
  sidePart('guardian-plate',side,()=>{
    path(jade,'M3 13L33 6V55L6 49Z',G,2);
    for(let x=9;x<30;x+=6)line(P,3,x,18+(27-x)*.5,x,36);
    path(R,'M29 33L33 36L33 50L23 58L24 44L20 41L21 35Z');
    star(29,39,5);
  });
}
part('guardian-core',1,()=>{oval('#8a202a',32,32,21,21,G,3);star(32,32,18,G);gem(32,32,5,10,W)});
part('weaver-arm',1,()=>{
  path(null,'M9 23L38 35L66 9L81 13L94 43',R,1.6);
  line(P,6,9,23,38,35,66,9,80,11);
  path(lilac,'M33 30L65 6L68 13L43 40Z',K,1);
  oval(G,38,35,5,5,K,1);oval(P,65,10,4);
  path(P,'M73 7L85 7L94 14L92 22L89 16L83 14L85 23L79 17L76 26L74 13Z');
});
part('weaver-core',1,()=>{path(R,'M11 8H37V40H11Z');for(let i=0;i<4;i++)line(B,1.7,12,11+i*7,36,16+i*7);line(G,5,6,8,42,8);line(G,5,6,40,42,40);gem(24,24,6,10,W)});
part('weaver-fragment',1,()=>{path(lilac,'M19 3L34 19L16 45L6 25Z',K,2);gem(18,21,5,10)});
part('foundry-foot',2,()=>{path(B,'M9 2H29L37 39H2Z',K,3);line(G,4,5,33,32,33);oval(K,19,25,4)});
part('foundry-hull',2,()=>{
  path(K,'M16 154L21 63L40 49L35 30L62 28L68 47L99 58L106 154Z',G,3);
  path('#ad6134','M27 28L62 24L68 34L30 39ZM13 63L32 51L89 49L110 62L97 69L61 59L17 72Z');
  path(R,'M37 28L32 14L62 3L58 11L96 2L68 21L58 25Z');
  path(G,'M39 29L47 15L51 21L76 10L59 23Z');
  line(B,9,60,61,60,98);for(let i=0;i<4;i++)line(G,2,51,69+i*7,69,65+i*7);
  path('#54302c','M20 92Q60 85 99 92L106 156H11Z',G,3);
  path('#ff7927','M22 147Q60 76 98 147Z',K,4);
  for(let i=0;i<5;i++)poly(K,33+i*12,112,40+i*12,112,36+i*12,139);
  line(G,3,16,150,102,150);oval(K,60,94,9,9,G,2);star(60,94,7,G);
  eyes(60,109,1.1,G);
});
part('foundry-grate-glow',2,()=>path('#ffb643','M5 20L16 9L22 18L29 4L34 16L42 1L51 17L64 6L66 17L77 12L81 20Z'));
for(const hot of [false,true]){
  const suf=hot?'-enraged':'';
  function boss(kind,size,fn){
    const id='enemy-'+kind+suf+'-detail';
    bosses.push({kind,id,hot});
    part(id,size,fn);
  }
  const armor=hot?'#9e4535':jade,trim=hot?'#ff9966':G;
  part('guardian-torso'+suf,1,()=>{
    path(armor,'M27 104L23 42L44 31L43 19L86 19L86 33L106 42L98 111L74 101L63 116L52 101Z',K,3);
    path(K,'M43 23L85 23L81 44L51 44Z');
    eyes(64,33,.88,hot?'#ff682a':W);
    path(P,hot?'M43 25L36 9L54 20L66 9L68 22L84 9L83 24Z':'M42 24L32 5L52 15L64 2L78 15L98 5L85 24Z');
    line(trim,3,31,89,64,97,97,89);
    if(hot)path(G,'M34 38L55 51L41 54L54 81L32 54L45 48Z');
  });
  for(const side of sides)part('guardian-arm-'+side+suf,1,()=>at(side==='left'?0:64,0,side==='left'?1:-1,1,0,()=>{
    path(armor,'M9 30L16 9L37 2L56 14L49 41L34 50Z',K,2);
    path(hot?R:moss,'M12 23L20 8L40 5L54 14L34 9Z');
    path(P,'M4 42L21 29L47 35L53 53L26 62L9 55Z',K,2);
    line(trim,4,7,38,22,29,50,34);
    for(let i=0;i<3;i++)line(B,1.6,16+i*10,41,21+i*10,56);
  }));
  boss('boss',1,()=>at(64,65,.84,.84,0,()=>{
    for(const [i,side] of sides.entries()){
      const d=i*2-1;put('guardian-leg-'+side,21*d,16,0,1,1,.5,0);
      put('guardian-arm-'+side+suf,42*d,-25,0,i?1:1.12,1,.5,.125);
    }
    put('guardian-torso'+suf,0,-3);put('guardian-core',0,1);
    for(const [i,side] of sides.entries())put('guardian-plate-'+side,(2*i-1)*(hot?27:9),2,(i*2-1)*(hot?.38:0));
  }));
  part('weaver-torso'+suf,1,()=>{
    const col=hot?R:'#82548c';
    path(col,'M10 32L42 12L64 18L90 10L119 32L86 23L93 43L77 35L91 96L115 114L80 107L85 122L64 103L44 122L49 104L15 113L40 87L48 35L32 43L40 23Z',K,2);
    path(P,'M45 28L64 36L83 28L78 49L64 60L50 49Z');
    eyes(64,43,.78,K);gem(64,19,9,16,trim);gem(64,108,5,15);
    if(hot)path(R,'M61 34L71 40L61 43L65 58L57 42L65 39Z');
  });
  boss('weaver',1,()=>{
    for(let d of [-1,1])for(let i=0;i<(hot?3:2);i++)
      put('weaver-arm',96+d*19,64+i*21,d*(i*.62-.54),.88,d,.15,.5);
    for(let i=-1;i<=1;i++)put('weaver-fragment',96+33*i,155-9*Math.abs(i),-i*.44,.78);
    put('weaver-torso'+suf,96,80);put('weaver-core',96,93);
  });
  const brass=hot?'#f67c4c':'#ecac51',night=hot?'#542447':indigo;
  for(const half of ['top','bottom'])part('astro-outer-'+half+suf,1,()=>at(80,half==='top'?96:0,1,half==='top'?1:-1,0,()=>{
    path(null,'M-73 0A73 73 0 0 1 73 0',brass,7);
    path(null,'M-67 0A67 67 0 0 1 67 0',P,1);
    for(let i=-3;i<=3;i++)at(0,0,1,1,i*.42,()=>gem(0,-72,4,i===0?16:7,brass));
  }));
  part('astro-inner'+suf,1,()=>{oval(night,56,56,52,52,brass,3);oval(null,56,56,47,47,P,1)});
  part('astro-torso'+suf,1,()=>{
    oval(night,64,64,44,44);oval(null,64,64,60,18,brass,4);
    path(P,'M32 10Q-5 60 46 79Q14 43 32 10');
    for(let i=0;i<12;i++)at(64,64,1,1,i*Math.PI/6,()=>poly(brass,-4,-16,0,-41,4,-16));
    path(brass,'M8 118L91 30L89 25L120 8L104 40L99 36Z',K,1);
  });
  part('astro-core'+suf,1,()=>{oval(K,32,32,18,18,brass,5);if(hot)oval(R,32,32,13);star(32,32,12)});
  part('astro-needle'+suf,1,()=>{gem(24,21,7,19,brass);line(P,2,24,18,24,45)});
  part('astro-anchor'+suf,1,()=>{oval(night,32,32,21,21,brass,3);gem(32,32,12,29,brass);star(32,32,11)});
  boss('astrolabe',1,()=>{
    put('astro-outer-top'+suf,96,96-(hot?6:0),0,1,1,.5,1);
    put('astro-outer-bottom'+suf,96,96+(hot?6:0),0,1,1,.5,0);
    for(let k of ['inner','torso','core'])put('astro-'+k+suf,96,96);
    for(let i=0;i<4;i++){const a=i*Math.PI/2+Math.PI/4;put('astro-needle'+suf,96+68*Math.cos(a),96+68*Math.sin(a),a+Math.PI/2)}
  });
  const bellows='foundry-bellows'+(hot?'-broken':'');
  part(bellows,2,()=>{
    path(B,'M6 32L16 6L49 20L62 18L62 53L44 48L17 61Z',K,2);
    for(let i=0;i<(hot?2:4);i++)line(G,4,18+10*i,8+i*4,9+10*i,32,18+10*i,59-i*3);
    if(hot){path(K,'M18 4L34 27L23 34L38 44L21 66L52 51L47 17Z');flame(35,21,.73)}
    line(G,4,59,19,59,50);
  });
  boss('foundry',2,()=>at(85,86,.95,.95,0,()=>{
    for(let x of [-48,48])for(let y of [-45,43])put('foundry-foot',x,y,0,.5);
    put('foundry-hull',0,0,0,.5);put(bellows,-55,-10,0,.5);put('foundry-bellows',55,-10,0,.5,-1);
    put('foundry-grate-glow',0,64,0,.5);
  }));
}
module.exports=bosses;
