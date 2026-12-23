const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {images}=require('./press.cjs');
const mages=require('./mages.cjs'),enemies=require('./monsters.cjs'),bosses=require('./bosses.cjs');
const {sizes,...joints}=require('./layout.json');
const root=path.resolve(__dirname,'..');
function write(name,data){
  const file=path.join(root,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,data);
}
const save=(name,canvas)=>write(name+'.png',canvas.toBuffer('image/png'));
const frames={};
const atlas=createCanvas(4096,4096),pen=atlas.getContext('2d');
let x=2,y=2,row=0;
const keys=Object.keys(sizes).sort((a,b)=>sizes[b][1]-sizes[a][1]);
assert.equal(images.size,keys.length);
for(const key of keys){
  const cv=images.get(key),[w,h]=sizes[key];
  assert.deepEqual([cv.width,cv.height],[w,h]);
  const rgba=cv.getContext('2d').getImageData(0,0,w,h).data;
  let pixels=0,edge=0;
  for(let i=0;i<w*h;i++)if(rgba[i*4+3]>20){
    pixels++;
    if(i%w===0||i%w===w-1||i<w||i>=w*(h-1))edge++;
  }
  assert(pixels>10&&pixels<w*h,key);
  if(edge && !key.startsWith('astro-outer-'))throw Error('Check outer pixels: '+key);
  if(x+w+2>atlas.width){x=2;y+=row+4;row=0}
  assert(y+h+2<=atlas.height);
  pen.drawImage(cv,x,y);
  frames[key]={frame:{x,y,w,h},rotated:false,trimmed:false,spriteSourceSize:{x:0,y:0,w,h},sourceSize:{w,h}};
  x+=w+4;row=Math.max(row,h);
  save('png/'+key,cv);
}
const sheet=createCanvas(atlas.width,y+row+2);
sheet.getContext('2d').drawImage(atlas,0,0);
save('inkbook',sheet);
write('inkbook.webp',sheet.encodeSync('webp',90));
write('inkbook.json',JSON.stringify({frames,meta:{image:'inkbook.png',format:'RGBA8888',size:{w:sheet.width,h:sheet.height},scale:'1'}},null,2)+'\n');
write('catalog.json',JSON.stringify({mages,enemies,bosses,joints,legOverlap:8,mage:{res:2,body:[128,192],leg:{y:167,left:39,right:64},pivots:{torso:[64,128],cape:[63,114],head:[63,111],arm:[43,116]}}},null,2)+'\n');
console.log(keys.length,'textures',sheet.width,sheet.height);
function draw(c,unit,x,y,w,h){
  const img=images.get(unit.id);
  const s=Math.min(w/img.width,h/img.height);
  x-=img.width*s/2;y-=img.height*s/2;
  c.drawImage(img,x,y,img.width*s,img.height*s);
  if(unit.staff)c.drawImage(images.get(unit.staff),x+86*s*4/3,y+118*s*4/3,128*s,224*s);
}
function card(name,rows,width,height){
  const cv=createCanvas(width,height),c=cv.getContext('2d');
  c.fillStyle='#192823';c.fillRect(0,0,width,height);
  rows.forEach((row,i)=>{
    const dx=width/row.length,dy=height/rows.length;
    if(i%2){c.fillStyle='#16241f';c.fillRect(0,i*dy,width,dy)}
    row.forEach((u,j)=>draw(c,u,(j+.5)*dx,(i+.5)*dy,dx*.93,dy*.91));
  });
  save('preview/'+name,cv);
}
card('mages',[mages.filter(m=>m.sex==='male'),mages.filter(m=>m.sex==='female')],1008,792);
card('enemies',Array.from({length:4},(_,i)=>enemies.slice(i*5,i*5+5)),1250,1000);
card('bosses',[bosses.filter(b=>!b.hot),bosses.filter(b=>b.hot)],1280,660);
const small=createCanvas(1000,330),sc=small.getContext('2d');
sc.fillStyle='#192823';sc.fillRect(0,0,1000,330);
mages.forEach((u,i)=>draw(sc,u,(i+.5)*small.width/mages.length,52,64,96));
const radii={chaser:20,swift:14,ranged:16,brute:36,whirlwind:22,hook:19,burrower:19,artillery:18,bomber:18,priest:15};
enemies.forEach((u,i)=>{const w=128*radii[u.kind]/(u.kind==='brute'?58:40);draw(sc,u,53+i%10*99,157+103*Math.floor(i/10),w,w)});
save('preview/small',small);
