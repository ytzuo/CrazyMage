import type Phaser from 'phaser';

type Ink = Phaser.GameObjects.Graphics;

// Sample cubic outlines once, in a 550-unit nose-to-tail frame.
function curve(x: number, y: number, ...segments: number[]) {
  const points = [x, y];
  for (let j = 0; j < segments.length; j += 6) {
    const [a,b,c,d,endX,endY] = segments.slice(j, j + 6);
    for (let i = 1; i <= 8; i++) {
      const t = i / 8, u = 1 - t;
      points.push(u**3*x + 3*u*u*t*a + 3*u*t*t*c + t**3*endX,
                  u**3*y + 3*u*u*t*b + 3*u*t*t*d + t**3*endY);
    }
    x = endX; y = endY;
  }
  return points;
}

const body = curve(-212,-11,
  -129,-15,-53,-76,73,-78, 161,-81,250,-58,250,0,
  250,58,161,81,73,78, -53,76,-129,15,-212,11,
  -223,5,-223,-5,-212,-11);
const fluke = curve(-200,0,
  -214,-56,-248,-86,-300,-103, -283,-63,-298,-30,-261,0,
  -298,30,-283,63,-300,103, -248,86,-214,56,-200,0);
const fin = curve(74,51, 35,102,-38,162,-101,158,
  -45,132,-36,83,14,53, 32,41,58,41,74,51);
const finRay = curve(46,62, 21,96,-32,136,-68,146);
const tailRay = curve(-218,12, -240,40,-250,66,-281,82);
const flank = curve(-185,12, -77,32,-29,73,104,67,
  174,64,212,42,233,15, 185,54,110,57,48,49, -61,33,-95,14,-185,12);
const head = curve(113,54, 184,58,229,25,236,0);
const glint = curve(-102,-19, 12,-32,71,-69,182,-37,
  95,-53,30,-10,-102,-19);

function path(g: Ink, points: number[], side = 1) {
  g.beginPath().moveTo(points[0], points[1] * side);
  for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i+1] * side);
  return g;
}

export function drawTidalWhale(g: Ink, x: number, y: number, angle: number,
  length: number, alpha: number, shadow: boolean, time: number) {
  if (alpha <= 0) return;
  const s = length / 550, beat = time * .0046;
  const rim = shadow ? 0x309aa7 : 0xbafff7;
  const skin = shadow ? 0x021524 : 0x087597;
  const edge = alpha * (shadow ? .24 : .93);
  g.save().translateCanvas(x,y).rotateCanvas(angle).scaleCanvas(s,s);
  // Anchor each appendage at its joint, keeping the head steady.
  g.save().translateCanvas(-204,0).rotateCanvas(.21*Math.sin(beat))
    .scaleCanvas(1,.88+.12*Math.cos(beat)).translateCanvas(204,0);
  g.fillStyle(skin,alpha).lineStyle(2,rim,edge);
  path(g,fluke).closePath().fillPath().strokePath();
  if (!shadow) {
    g.lineStyle(4,0x56eae4,.7*alpha);
    path(g,tailRay).strokePath();
    path(g,tailRay,-1).strokePath();
  }
  g.restore();
  for (let side = -1; side <= 1; side += 2) {
    g.save().translateCanvas(40,side*53).rotateCanvas(side*.115*Math.sin(beat-.9))
      .translateCanvas(-40,-side*53);
    g.fillStyle(skin,alpha).lineStyle(2,rim,edge);
    path(g,fin,side).closePath().fillPath().strokePath();
    if (!shadow) {
      g.lineStyle(5,0x40e9e5,.8*alpha);
      path(g,finRay,side).strokePath();
    }
    g.restore();
  }
  g.fillStyle(skin,alpha*.93).lineStyle(3,rim,edge);
  path(g,body).closePath().fillPath().strokePath();
  if (!shadow) {
    g.fillStyle(0x17bed2,.5*alpha);
    path(g,glint).closePath().fillPath();
  }
  for (let side = -1; side <= 1; side += 2) {
    g.fillStyle(shadow ? 0x1c5260 : 0x5bfff2,alpha*(shadow ? .2 : .63));
    path(g,flank,side).closePath().fillPath();
    g.lineStyle(2,rim,edge);
    path(g,head,side).strokePath();
    g.fillStyle(0x72fff6,alpha*.3).fillCircle(131,side*52,10);
    g.fillStyle(0xe1ffff,alpha*.94).fillCircle(131,side*52,4);
  }
  if (!shadow) {
    for (let i = 0; i < 6; i++) {
      const cx = 151 - i * 54, r = 16 - i * 1.6;
      const pulse = .72 + .26 * Math.sin(time*.009 - i*.83);
      g.lineStyle(2.6,0xdfffff,alpha*pulse).beginPath().moveTo(cx+r,0)
        .lineTo(cx,-r*.7).lineTo(cx-r,0).lineTo(cx,r*.7).closePath().strokePath();
      g.fillStyle(0xcfffff,alpha*pulse).fillCircle(cx,0,r*.22);
    }
    for (let i = 0; i < 14; i++) {
      const t = (time*.0017 + i*.38197) % 1, side = i%2 ? 1 : -1;
      const px = 209 - t*466, py = side*(62+Math.sin(t*Math.PI)*(34+i%4*11));
      g.lineStyle(2,0x6fffea,alpha*(1-t)*.7).lineBetween(px,py,px+16,py-side*4);
      g.fillStyle(0xeaffff,alpha*(1-t)).fillCircle(px,py,2+i%4);
    }
  }
  g.restore();
}
