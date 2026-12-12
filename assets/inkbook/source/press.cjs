// Asset compiler only. No native dependencies are needed by the game.
const {createCanvas,Path2D}=require('@napi-rs/canvas');
const {sizes}=require('./layout.json');
const images=new Map();
const K='#171823',P='#ffe3af',G='#f2ac47',R='#db5038',W='#fff2cb',B='#744032';
let c;
function part(key,scale,paint) {
  if(images.has(key))throw Error('duplicate '+key);
  const [w,h]=sizes[key],cv=createCanvas(w,h);
  c=cv.getContext('2d');c.scale(scale,scale);
  c.lineJoin='bevel';c.lineCap='round';
  paint(w/scale,h/scale);
  // Dry ink: sparse broken edges, fibres and staggered ink coverage, seeded by key.
  let seed=Array.from(key).reduce((a,v)=>Math.imul(a,31)+v.charCodeAt(0),1);
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const data=c.getImageData(0,0,w,h),a=data.data;
  for(let i=0;i<a.length;i+=4){
    if(!a[i+3])continue;
    const l=(random()+random()-1)*16;
    for(let j=0;j<3;j++)a[i+j]+=l;
    if(random()<.012)a[i+3]*=.62;
  }
  c.resetTransform();c.putImageData(data,0,0);c.globalCompositeOperation='source-atop';
  for(let j=0;j<w*h/103;j++){
    const x=random()*w,y=random()*h,r=.3+random()**5*3.3;
    c.globalAlpha=.11+random()**3*.68;
    poly(random()<.63?K:P,x-r,y+r*.7,x,y-r*.35,x+r*1.6,y-r,x+r*.6,y+r*.16);
  }
  c.globalCompositeOperation='source-over';c.globalAlpha=1;images.set(key,cv);
}
function path(fill,d,stroke,width=1){
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function poly(fill,...xy){const p=new Path2D();p.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)p.lineTo(xy[i],xy[i+1]);p.closePath();c.fillStyle=fill;c.fill(p)}
function line(col,w,...xy){c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
function oval(fill,x,y,rx,ry=rx,stroke,width=1){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function at(x,y,sx,sy,angle,fn){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);fn();c.restore();
}
function mirror(fn,x=64){fn();at(x*2,0,-1,1,0,fn)}
function gem(x,y,w,h,col=G){poly(col,x-w,y,x,y-h,x+w,y,x,y+h);poly(P,x-w,y,x,y-h,x,y);poly('#291e363f',x,y,x+w,y,x,y+h)}
function star(x,y,r,col=P){at(x,y,r,r,0,()=>path(col,'M0 -1L.16 -.21L.76 -.57L.28 -.1L1 0L.21 .15L.6 .7L.1 .3L0 1L-.16 .18L-.86 .55L-.35 .06L-1 0L-.2 -.12L-.6 -.74L-.12 -.3Z'))}
function eyes(x,y,s=1,col=W){at(x,y,s,s,0,()=>{path(col,'M-18 -7L-2 2Q-16 13 -18 -7M18 -7L2 2Q16 13 18 -7')})}
function flame(x,y,s=1){at(x,y,s,s,0,()=>{
  path(G,'M0 23C-3 11 -24 12 -14 -9L-11 -1Q-10 -12 5 -24Q2 -9 10 -10L15 -15Q24 6 6 13Z');
  path(W,'M1 17Q-12 8 -5 -4L-3 3L4 -9L4 1L9 -1Q10 8 1 17');
})}
function layer(key,x=0,y=0,w,h){const img=images.get(key);if(!img)throw Error(key);c.drawImage(img,x,y,w??img.width,h??img.height)}
module.exports={K,P,G,R,W,B,part,path,poly,line,oval,at,mirror,gem,star,eyes,flame,images,layer};
