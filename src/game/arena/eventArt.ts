import type Phaser from 'phaser';
import { ARENA } from '../config.ts';
import type { MapEvents } from './MapEvents.ts';
import type { StormArt } from './StormArt.ts';

export { STRIKE } from './StormArt.ts';
export const CORE = 45, FIELD = 320;

type Ink = Phaser.GameObjects.Graphics;
const { width: W, height: H, inset } = ARENA;
const tau = Math.PI * 2;

export function paintEvent(e: MapEvents, g: Ink, sky: Ink, storm: StormArt) {
  if (e.map === 'sanctum') storm.paint(e,g,sky);
  else if (e.map === 'foundry') tide(e,g);
  else orbit(e,g);
}

function tide(e: MapEvents, g: Ink) {
  const x=e.marginX, y=e.marginY, t=e.time, u=t*.003;
  const hot=Math.min(1,t/4000,(27000-t)/5000);
  const w=W-2*x, h=H-2*y;
  if (t > 22000) {
    const scale=Math.sqrt(e.strong ? .35 : .45);
    const dx=(W/2-inset)*(1-scale), dy=(H/2-inset)*(1-scale);
    g.fillStyle(0x160f18,.52*hot).fillRect(inset,inset,W-2*inset,dy)
      .fillRect(inset,H-inset-dy,W-2*inset,dy)
      .fillRect(inset,inset+dy,dx,H-2*(inset+dy))
      .fillRect(W-inset-dx,inset+dy,dx,H-2*(inset+dy));
  }
  g.fillStyle(0xa62d17,.84*hot).fillRect(0,0,W,y).fillRect(0,H-y,W,y)
    .fillRect(0,y,x,h).fillRect(W-x,y,x,h);
  g.lineStyle(18,0xff5d18,.38*hot).strokeRect(x,y,w,h);
  g.lineStyle(3,0xffda78,.95*hot).strokeRect(x,y,w,h);
  for (let side=0;side<4;side++) {
    const horizontal=side%2===0;
    const length=horizontal?w:h, bank=horizontal?y:x;
    g.save();
    g.translateCanvas(side===0||side===3?x:W-x,side<2?y:H-y);
    g.rotateCanvas(side*Math.PI/2);
    if (t < 4000) {
      for (let j=0;j<10;j++) {
        const s=(j+.5)*length/10, d=hot*(38+25*Math.sin(j*37));
        g.lineStyle(2,0xffac45,hot).beginPath().moveTo(s,0).lineTo(s+11,d*.4)
          .lineTo(s-5,d*.62).lineTo(s+8,d).strokePath();
      }
    }
    g.lineStyle(5,0xff982d,.9*hot).beginPath().moveTo(0,0);
    for (let i=1;i<=48;i++) {
      const s=i*length/48;
      g.lineTo(s,-6+Math.sin(i*3.2+u)*5+Math.sin(i*.6-u)*4);
    }
    g.strokePath();
    for (let i=0;i<36;i++) {
      const p=(i*.38197+t*.00047)%1, s=(i*137.2+u*5)%length;
      const depth=bank*((i*13)%37)/37;
      g.lineStyle(3,0xff8229,.62*hot).lineBetween(s,-depth,s+24,-depth+6*Math.sin(i+u));
      if (i%3===0) g.fillStyle(0xffde70,(1-p)*hot).fillCircle(s,36*p-12,3*(1-p));
    }
    g.restore();
  }
}

function orbit(e: MapEvents, g: Ink) {
  const t=e.time, warm=t<3000, push=e.phase>=5000;
  const alpha=Math.min(1,t/1500,(21000-t)/2000);
  const color=push?0xe9baff:0x8ce5ff;
  for (const {x,y} of e.points) {
    g.fillStyle(0x403994,.12*alpha).fillCircle(x,y,FIELD);
    g.lineStyle(2,color,.36*alpha).strokeCircle(x,y,FIELD);
    for (let i=0;i<3;i++) {
      const p=(i/3+t*.00074)%1;
      const radius=CORE+(FIELD-CORE)*(push?p:1-p);
      g.lineStyle(2,color,alpha*.42*Math.sin(p*Math.PI)).strokeCircle(x,y,radius);
    }
    for (let i=0;i<32;i++) {
      const p=(t*.00052+i*.618)%1, r=CORE+(FIELD-CORE)*(push?p:1-p);
      const a=i*2.4+t*.0016, dx=Math.cos(a), dy=Math.sin(a);
      g.lineStyle(2,color,alpha*.8).lineBetween(x+r*dx,y+r*dy,x+(r+(push?-12:12))*dx+dy*9,y+(r+(push?-12:12))*dy-dx*9);
    }
    g.fillStyle(0x08061d,alpha*(warm?.45:.97)).fillCircle(x,y,CORE);
    g.lineStyle(4,color,alpha).strokeCircle(x,y,CORE);
    if (warm) g.lineStyle(3,0xffe6af,.8).strokeCircle(x,y,CORE+70*(1-t/3000));
    if (t>=19000) g.lineStyle(6,color,alpha).strokeCircle(x,y,CORE+(t-19000)*.16);
  }
}
