const {K,P,G,R,W,B,part,path,poly,line,oval,at,mirror,gem,star,flame,layer}=require('./press.cjs');
const palettes={
  fire:['#c64a2d','#f17238','#732c2a','#fa5730'],
  lightning:['#845688','#bc7792','#432849','#fcbd42'],
  ice:['#447998','#80c1c8','#243b5a','#96ecdd'],
  water:['#13867f','#62d7bd','#103d53','#40ead0']
};
const skin='#ffbf81';
const looks=[];
for(const [school,[coat,light,dark,ribbon]] of Object.entries(palettes)){
  const staff='mage-staff'+(school==='fire'?'':'-'+school)+'-detail';
  part(staff,2,()=>{
    path(B,'M25 108L30 47L31 36L43 27L43 19L52 21L50 30L40 39L37 51L30 109Z');
    line('#e8a35c',2,26,106,32,47,34,37,46,28,46,22);
    if(school==='fire')flame(48,19,.69);
    else if(school==='ice'){
      gem(48,17,8,15,'#85dbef');gem(36,21,3,7,W);gem(59,19,3,10,light);
    }else if(school==='water'){
      // Three prongs sit on the common staff socket; keep the hand and shaft pivots.
      path(G,'M48 2L54 12L50 11L50 21L56 17L56 12L53 13L60 6L62 17L59 15L59 20L49 28H45L36 20V15L33 17L35 6L42 13L39 12L40 18L46 21V11L42 12Z',K,1.3);
      gem(48,17,4,8,ribbon);
      line(W,1.2,47,16,48,13);
    }else{star(48,18,15,'#ffd859');star(48,18,9,W)}
    line(G,3,40,29,52,32);
    oval(skin,31,55,7,7,K,1.4);line('#ce7146',1,28,56,35,55);
  });
  for(const sex of ['male','female']){
    const female=sex==='female';
    const id=school==='fire'&&!female?'mage-body-detail':'mage-body-'+school+(female?'-female':'')+'-detail';
    const draw=(type,fn)=>part(id+'-'+type,2,fn);
    const hair=female?(school==='ice'?W:G):(school==='ice'?P:K);
    draw('cape',()=>{
      path(dark,'M53 111L84 118L106 170L69 175L14 169L30 162L20 161L42 138Z');
      path(ribbon,'M66 115Q39 137 23 131L4 141L10 129L1 130Q16 114 28 119Q46 126 56 109Z');
      path(dark,'M56 114L43 126L21 125L37 130L24 131L14 135L30 134L45 130Z');
    });
    for(const side of ['left','right'])draw(side,()=>{
      at(side==='left'?26:0,0,side==='left'?-1:1,1,0,()=>{
        path(K,'M5 1L18 1L16 19L23 27L24 32L3 31Z');
        path('#ba7138','M5 14L18 13L16 19L23 28L4 29Z');line(G,2,5,16,16,15);
      });
    });
    draw('torso',()=>{
      path(coat,'M51 110L79 111L102 164L96 164L103 172L78 170L64 176L43 173L23 169L29 161L26 162Z',K,2);
      path(dark,'M51 118L62 130L43 169L29 164ZM69 132L79 121L100 166L81 164Z');
      path(light,'M54 134L36 162L44 161ZM72 139L87 164L80 165Z');
      path(P,'M27 161Q44 160 46 166L64 169L66 133L69 168L87 164L98 165L102 173L82 170L65 176L42 173L23 169Z');
      path(K,'M25 167Q36 163 49 171L37 168ZM76 171L90 166L99 170L89 168Z');
      path(coat,'M76 113L97 123L93 144L75 136Z',K,1.7);
      path(P,'M90 119L98 122L94 144L86 141Z');
      line(K,5,47,129,80,135);gem(65,132,10,10,P);gem(65,132,6,6,K);
      path(ribbon,'M44 105L60 109L84 103L88 116L65 123L44 118Z',K,1.4);
      line(dark,2,50,112,71,118,81,113);
    });
    draw('arm',()=>{
      path(coat,'M47 118L34 123L26 140L43 149L54 129Z',K,1.5);
      oval(skin,33,147,6.5,7,K,1.2);
      path(P,'M28 135L45 142L43 148L24 140Z');
    });
    draw('head',()=>{
      path(K,'M22 77L103 75L96 93L102 107L83 104L71 114L40 108L29 112L32 100L19 103Z');
      path(skin,'M39 86L82 80Q94 106 75 110L52 111Q37 108 39 86');
      oval('#e68057',47,103,5,3.5);oval('#e68057',79,102,4,3.5);
      oval(K,55,98,2.8,3.7);oval(K,75,97,2.8,3.7);
      path(hair,'M34 82L96 78L94 96L80 85L65 94L68 86L53 92L56 86L38 103Z');
      if(female)for(const d of [-1,1])at(65+24*d,93,d,1,d*.04,()=>{
        path(dark,'M-4 9L5 1L15 33L7 48L2 33Z');
        for(let i=0;i<3;i++){
          const x=i===1?10:6,y=i*12+9;
          poly(hair,x-7,y-5,x+2,y-10,x+8,y,x+2,y+6,x-6,y+4);
          line('#aa5e34',1,x-4,y+4,x+5,y+1);
        }
        poly(ribbon,1,38,12,37,15,49,6,44,1,48);
      });
      path(coat,'M7 88L33 76L58 26L38 52L24 45L21 61L6 57L13 55L22 31L78 3L103 69L119 82L91 79L55 86L25 99Z',K,1.8);
      path(light,'M22 31L78 3L51 28L37 43ZM78 3L103 69L90 57L92 63L78 35Z');
      path(dark,'M22 31L36 40L61 20L38 52L24 45L21 61ZM59 25L53 59L65 43L53 67L34 77Z');
      path(K,'M9 88L65 78L92 72L119 82L89 80L25 99Z');
      path(light,'M7 88L35 73L94 65L119 82L86 73L45 84Z');
      path(P,'M8 88L26 87L34 96L24 99Z');
      if(school==='fire'){
        path(W,'M72 65Q48 62 66 39L66 48Q76 43 71 24Q84 35 80 48L87 42Q96 59 72 65');
        path(light,'M72 65L73 54L80 62Z');
      }else if(school==='ice'){
        for(let n=0;n<6;n++)at(74,47,1,1,n*Math.PI/3,()=>{line(W,2.8,0,0,0,-17);line(W,2,-4,-13,0,-9,4,-13)});
      }else if(school==='water'){
        path(W,'M74 25Q72 33 62 44Q50 62 72 66Q89 67 89 52Q89 45 74 25Z');
        path(light,'M61 52Q66 48 74 53Q81 57 85 50Q86 62 74 62Q63 62 61 52Z');
        line(coat,1.8,66,46,71,39);
      }else path('#ffda70','M73 27L89 22L74 42L89 39L58 72L68 49L56 51Z');
    });
    part(id,1,()=>{
      layer(id+'-cape');layer(id+'-left',78,318);layer(id+'-right',128,318);
      for(const k of ['torso','head','arm'])layer(id+'-'+k);
    });
    looks.push({id,staff,sex,school});
  }
}
module.exports=looks;
