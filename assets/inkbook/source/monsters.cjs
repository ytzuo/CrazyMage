const {K,P,G,R,W,B,part,path,poly,line,oval,at,mirror,gem,star,eyes,flame,layer}=require('./press.cjs');
const {legs}=require('./layout.json');
const violet='#8165af',jade='#65d4bd',blue='#475187',lime='#b4cd45';
const forms=[];
function make(kind,variant,draw){
  for(const alt of [false,true]){
    const id='enemy-'+kind+'-detail'+(alt?'-'+variant:'');
    forms.push({id,kind,variant:alt?variant:'normal'});
    const leg=legs[kind];
    const paint=(slot,fn)=>part(id+'-'+slot,2,fn);
    const layers=[];
    if(leg)for(const side of ['left','right']){
      const x=leg[side],y=leg.y-8;
      paint(side,(w,h)=>{
        const px=leg[side==='left'?'pivotLeft':'pivotRight']-x;
        at(px,0,side==='left'?-1:1,1,0,()=>{
          if(kind==='swift'){
            path(K,'M-6 2L6 3L11 15L16 27L1 20L-10 9Z',P,1.8);
            path(lime,'M4 13L16 27L5 21Z');
          }else if(kind==='chaser'){
            path(K,'M-9 1L8 1L12 24L-7 21L-3 16Z');oval(K,5,31,4);oval(R,-6,24,2);
          }else{
            poly(K,-9,1,8,1,7,h-13,11,h-5,10,h-3,-9,h-3);
            poly(kind==='whirlwind'?violet:G,-6,7,6,7,4,h-10,11,h-5,-6,h-6);
            line(P,2,-6,10,5,9);
          }
        });
      });
      layers.push([side,x*2,y*2]);
    }
    const add=(slot,paintPart,behind=false)=>{
      paint(slot,paintPart);
      if(behind)layers.unshift([slot]);else layers.push([slot]);
    };
    const arms=fn=>{add('arm-left',fn);add('arm-right',()=>at(128,0,-1,1,0,fn))};
    draw(alt,add,arms);
    part(id,1,()=>{for(const [slot,x,y] of layers)layer(id+'-'+slot,x,y)});
  }
}
make('chaser','splitter',(alt,add,arms)=>{
  add('torso',()=>{
    path(K,'M21 52L33 29L64 20L98 30L107 63L97 86L105 104L82 99L65 108L55 100L25 104L32 80Z');
    path(alt?'#f18d51':R,'M22 53L13 21L27 10L47 23L62 16L84 21L102 9L115 30L104 47L100 32L91 30L111 61L88 49L72 38L77 49L63 43L33 56L12 68L28 35L21 27Z');
    path(R,'M22 61L40 80L65 89L94 77L87 99L75 91L70 103L38 89Z');
    if(alt){eyes(47,60,.72);eyes(81,60,.72);path(P,'M60 19L65 48L58 60L67 88L65 62L72 46Z')}
    else eyes(64,61,1.32);
  });
  arms(()=>{path(K,'M34 69L25 61L9 71L3 82L7 94L11 81L15 80L13 91L20 99L20 82L25 81L31 93L33 79L37 74Z',P,2);poly(R,16,67,25,58,36,66,31,75)});
});
make('swift','dasher',(alt,add,arms)=>{
  const col=alt?'#ff953c':lime;
  add('torso',()=>{
    path(K,'M56 74Q23 31 2 51Q36 50 34 72Q10 56 4 88Q20 72 35 89L35 98L51 94L66 85L90 98L95 82L102 67Z',P,2);
    path(P,'M53 66Q39 41 16 41Q44 30 60 58L49 46Z');
    path(col,'M66 71L50 52L72 57L64 26L92 51L102 31L108 64L124 87L83 79Z',K,2);
    path(K,'M75 55L113 78L86 76ZM74 39L90 55L82 54Z');
    path(W,'M81 60L101 71L88 71Z');
    if(alt){path(R,'M79 50L49 38L20 9L61 27Z');line(P,3,13,20,42,32);gem(99,55,5,8)}
  });
  arms(()=>path(K,'M38 69L30 70L12 104L33 91L28 91L41 78Z',P,1.8));
});
make('brute','guardian',(alt,add,arms)=>{
  add('torso',()=>{
    path(K,'M29 38L98 38L109 98L94 115H33L18 95Z');
    path('#bb7037','M17 21L108 14L105 41L22 47ZM31 65L97 62L96 102L38 109Z',K,2);
    path(P,'M71 20L111 18L108 37L75 39ZM39 105L88 102L82 111L42 111Z');
    line(B,2,77,26,107,24);line(B,1.6,76,31,100,31);line(G,5,32,21,35,44);
    eyes(65,54,1.32);path(R,'M29 77L97 68L101 81L31 93Z');gem(65,80,12,13,G);
    if(alt){path('#507b93','M30 65L64 57L96 65L87 97L64 116L40 100Z',P,3);star(64,83,21)}
  });
  arms(()=>{path('#a56134','M33 56L15 62L4 88L7 111L35 114L43 89L30 86L41 67Z',K,3);path(P,'M8 88L32 90L33 109L10 106Z');for(let x of [14,21,27])line(B,1.5,x,93,x+1,105);line(alt?jade:G,5,12,80,35,83)});
});
make('whirlwind','gale',(alt,add,arms)=>{
  const color=alt?jade:violet;
  add('torso',()=>{
    path(K,'M32 46L63 23L93 43L85 73L102 94L72 99L65 110L26 99L46 76Z',color,2);
    path(color,'M19 53L36 26L13 22L40 17L55 32L48 7L87 21L107 46L65 32Z');
    eyes(64,54,1.12);path(color,'M29 62L84 84L97 77L89 94L66 84L49 110L55 83Z');gem(65,79,9,10);
    if(alt)path(W,'M12 33Q41 1 112 10Q51 13 12 33');
  });
  arms(()=>{line(G,6,41,61,15,68);path(alt?jade:P,'M28 15Q-23 61 29 109Q3 64 28 15');poly(W,20,54,38,63,19,74)});
});
make('ranged','volley',(alt,add)=>{
  add('torso',()=>{
    path(blue,'M92 84L70 37L68 51L37 14L40 30L6 10L14 44L5 36L17 67L9 63L24 86L37 84L31 92L67 85L54 98L79 90L83 105L87 89Z',K,2);
    path(K,'M19 36L42 50L36 33L69 56L86 85L61 73L35 81L23 67L31 67Z');
    path(P,'M23 59Q42 32 75 64Q46 85 23 59');gem(49,60,8,12,K);
    path(W,'M64 68L94 80L92 91Z');oval(violet,32,106,4,7);
  });
  add('focus',()=>{gem(97,85,10,11,G);gem(111,99,8,10,'#da92ef');if(alt){gem(114,70,8,10);gem(91,112,8,10)}});
});
make('artillery','triple',(alt,add)=>{
  add('torso',()=>{
    oval(K,64,67,37,37,G,4);oval(null,64,67,50,14,P,3);oval(null,64,67,18,43,G,3);
    gem(64,66,21,27,violet);oval(P,64,66,15,9);gem(64,66,5,10,K);gem(64,110,8,11);
    for(const x of [14,114])oval(alt?R:P,x,68,6);
  });
  add('focus',()=>{gem(64,17,11,14,alt?R:violet);if(alt){gem(29,29,10,13,R);gem(99,29,10,13,R)}});
});
make('hook','tether',(alt,add)=>{
  add('torso',()=>{
    path('#584761','M5 39L27 17L72 25L87 57L77 69L91 111L71 99L62 118L40 99L14 112L29 85L5 90L31 60L41 27Z',K,2);
    path(K,'M31 54L64 32L82 48L64 76L43 72Z',P,2);eyes(57,55,.91);
    path(P,'M42 78L24 111L44 98L52 88L57 120L62 97Z');
    for(let i=0;i<8;i++)oval(null,10+i*11,64+Math.sin(i*.42)*12,7,4,alt?jade:P,2.6);
  });
  add('focus',()=>{path(null,'M94 104L99 50Q78 35 94 24Q119 10 116 41L105 37',G,6);gem(100,65,10,17,alt?jade:R);if(alt)path(jade,'M99 21L116 4L111 21L124 18L115 34Z')});
});
make('bomber','chain',(alt,add)=>{
  add('torso',()=>{
    oval('#511c2b',64,76,35,34,P,3);
    path(R,'M31 74Q42 47 67 63Q88 51 97 63Q107 94 68 109L78 96L53 104L46 96L67 91L38 82Z');eyes(63,79,1.13);
    path(G,'M50 51L56 28L84 34L78 55Z',K,2);flame(74,21,.8);line(P,3,40,67,51,56);
    if(alt)for(const d of [-1,1]){oval(K,64+d*39,60,14,14,R,3);star(64+d*39,60,10)}
  });
});
make('priest','ward',(alt,add)=>{
  add('torso',()=>{
    mirror(()=>{path(G,'M35 69L5 41L11 62L3 60L17 76L9 78L33 88Z');
      path(P,'M64 53L32 37L36 50L23 43L29 64L64 79Z',K,1.5);
      path('#267475','M64 66L22 52L31 94L64 105Z',G,3);
      line(K,1.5,37,48,60,59);star(44,77,11);
      path(P,'M47 97L33 119L48 112L57 100Z')});
    gem(64,79,8,22,G);
  });
  add('focus',()=>{oval(null,64,31,31,8,alt?jade:G,4);star(64,17,13);if(alt)path(null,'M64 9L112 31L107 86L64 118L21 86L16 31Z',jade,4)},alt);
});
part('enemy-worm-hole',2,()=>{oval(K,48,24,45,19,B,3);path(G,'M5 22L15 11L34 5L18 15ZM61 43L91 28L83 40Z')});
for(const alt of [false,true]){
  const id='enemy-burrower-detail'+(alt?'-spine':'');
  forms.push({id,kind:'burrower',variant:alt?'spine':'normal'});
  for(const k of ['head','seg','tail'])part(id+'-worm-'+k,2,()=>{
    const accent=alt?jade:R;
    if(k==='tail'){path(accent,'M4 32L21 21L12 4L32 14L40 28L60 26L49 48L19 41Z');return}
    if(alt)path(jade,'M19 25L12 3L31 16L42 4L45 25Z');
    path(P,'M9 20Q37 3 51 22L54 43Q33 57 9 44Z',B,3);
    line(accent,6,12,21,12,43);line(B,1.5,21,23,33,20,43,22);
    path(G,'M21 48L38 52L25 61L29 55Z');
    if(k==='head'){path(K,'M24 26L60 22L59 43L22 45Z');eyes(43,33,.8);poly(W,48,42,57,42,54,50)}
    else{line(B,2,21,31,42,28);line(B,2,25,38,45,36)}
  });
  part(id,2,()=>{for(let i=0;i<5;i++){const size=i===4?46:39;layer(id+'-worm-'+(i===4?'head':i===0?'tail':'seg'),i*20,47+Math.cos(i*1.4)*5,size,size)}});
}
part('elite-crown',1,()=>{path(W,'M3 12L15 21L24 4L33 21L45 12L39 37L24 44L9 37Z',K,2);gem(24,28,6,9,K)});
module.exports=forms;
