import type Phaser from 'phaser';

export const FIRE_HALF_ANGLE = Math.PI * 5 / 18;
export const fireFront = (range: number, progress: number) => 60 + (range - 60) * progress;

type Ink = Phaser.GameObjects.Graphics;
const segments = 64;
const cos = new Float64Array(segments + 1);
const sin = new Float64Array(segments + 1);
for (let i = 0; i <= segments; i++) {
  const angle = (2 * i / segments - 1) * FIRE_HALF_ANGLE;
  cos[i] = Math.cos(angle);
  sin[i] = Math.sin(angle);
}

// A shared moving edge keeps the hot core and its wider translucent bands aligned.
function band(g: Ink, edge: Float64Array, width: number, offset: number, color: number, alpha: number) {
  g.fillStyle(color, alpha).beginPath();
  for (let i = 0; i <= segments; i++) {
    const r = edge[i] + offset + width * (.34 + .16 * Math.sin(Math.PI * i / segments));
    if (!i) g.moveTo(r*cos[i], r*sin[i]);
    else g.lineTo(r*cos[i], r*sin[i]);
  }
  for (let i = segments; i >= 0; i--) {
    const r = Math.max(8, edge[i] + offset - width * (.24 + .26 * Math.sin(Math.PI * i / segments)));
    g.lineTo(r*cos[i], r*sin[i]);
  }
  g.closePath().fillPath();
}

// Each tongue bends twice along its trail. Its inner flame follows the same bend.
function tongue(g: Ink, length: number, half: number, bend: number, color: number, alpha: number) {
  const tip = -bend * .76;
  g.fillStyle(color,alpha).beginPath().moveTo(4,-half)
    .lineTo(-length*.18,-half*.98+bend*.24)
    .lineTo(-length*.36,-half*.83+bend*.74)
    .lineTo(-length*.47,-half*.63+bend)
    .lineTo(-length*.56,-half*.52+bend*.91)
    .lineTo(-length*.71,-half*.28+bend*.28)
    .lineTo(-length*.84,-half*.22+tip*.8)
    .lineTo(-length,tip+.26*bend)
    .lineTo(-length*.85,tip*.54+half*.08)
    .lineTo(-length*.74,half*.26+bend*.36)
    .lineTo(-length*.58,half*.36+bend*1.04)
    .lineTo(-length*.42,half*.71+bend*.94)
    .lineTo(-length*.25,half*.92+bend*.31)
    .lineTo(4,half).closePath().fillPath();
}

export class FireWall {
  private readonly edge = new Float64Array(segments + 1);

  draw(g: Ink, radius: number, t: number, round: number) {
    const phase = 12*t + round*2.4;
    const intensity = Math.min(1, (1-t)*8);
    const scale = Math.min(1, radius/220);
    // Keep each tongue at its own angle for the entire pulse.
    const count = 24;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      this.edge[i] = radius + scale * (5*Math.sin(u*36-phase) + 3*Math.sin(u*89+phase*1.6)
        + 2*Math.cos(u*151-phase*.7));
    }
    band(g,this.edge,114*scale,-12*scale,0xff3b07,.12*intensity);
    band(g,this.edge,82*scale,-9*scale,0xff5411,.23*intensity);

    for (let i = 0; i < count; i++) {
      const u = (i+.5+.22*Math.sin(i*7.87+round))/count;
      const a = (2*u-1)*FIRE_HALF_ANGLE;
      const r = this.edge[Math.round(u*segments)];
      const flicker = Math.sin(phase*1.6 + i*4.17);
      const length = scale*(72 + 33*Math.sin(i*3.68+round) + 17*flicker + 24*Math.sin(Math.PI*u));
      const width = radius*FIRE_HALF_ANGLE/count;
      const bend = Math.min(width, 23)*(.99*Math.sin(i*2.8-phase*.62) + .48*Math.cos(phase*.5+i));
      g.save().rotateCanvas(a).translateCanvas(r,0);
      if (i % 3 !== 1) {
        const f = (t*2.2+i*.732+round*.34)%1;
        g.save().translateCanvas(-length*.68-f*scale*87, -bend*.56+width*.48);
        tongue(g,scale*(29-17*f),scale*5,bend*.26,0xff6b0c,(1-f)*intensity);
        g.restore();
      }
      tongue(g,length,width*1.29,bend,0xed3109,.75*intensity);
      tongue(g,length*.79,width*1.03,bend*.86,0xff7412,.94*intensity);
      tongue(g,length*(.44+.11*flicker),width*.78,bend*.52,0xffcf39,.96*intensity);
      if (i % 2) {
        g.save().translateCanvas(-8*scale,-width*.72);
        tongue(g,length*.59,width*.42,-bend*.47,0xff9717,.87*intensity);
        g.restore();
      }
      g.restore();
    }
    band(g,this.edge,42*scale,0,0xff7010,.94*intensity);
    band(g,this.edge,24*scale,3*scale,0xffc436,intensity);
    band(g,this.edge,10*scale,6*scale,0xfff6b9,intensity);
    // Bright shards roll ahead of the crest, then peel off into the wake.
    for (let i = 0; i < 56; i++) {
      const f = (i*.72741+t*2.3+round*.31)%1;
      const a = FIRE_HALF_ANGLE*(2*((i*.38197+.1*round)%1)-1) + .035*Math.sin(i+f*5);
      const r = radius + scale*(20+Math.sin(Math.PI*f)*(24+i%17)-f*f*(92+i%9*12));
      const tail = r - scale*(4+i%11);
      const dx = Math.cos(a), dy = Math.sin(a);
      g.lineStyle(2+i%3, i%3 ? 0xffb52d : 0xfff7ae, intensity*(1-f*f))
        .lineBetween(dx*r,dy*r,dx*tail,dy*tail);
    }
  }
}
