import { ARENA } from '../config.ts';
export const WEAVER = {
  initialRest:1300, rest:3000, teleportWarning:880, teleportImpactRadius:135, landing:420, enragedLanding:620,
  lineWarning:1020, lineLife:1300, lineRadius:22, lineLength:720,
  orbWarning:980, orbTravel:1050, orbReturnTravel:820, orbPause:520, orbDistance:560, orbRadius:18,
  orbApexRadius:72, orbApexFade:260, orbReturnCurve:78, orbRecallRadius:175, orbRecallEnragedRadius:215,
  orbsNormal:5, orbsEnraged:7,
  collapseWarning:1040, collapseStagger:360, collapseRadius:108, collapseCount:4, collapseEnragedCount:5, collapseFeedback:300,
  maximumFights:6, linesPerBoss:4, orbsPerBoss:7, wellsPerBoss:5,
} as const;
export type WeaverMove = 'teleport' | 'lines' | 'orbs' | 'collapse';
export const weaverMove = (last:WeaverMove|null):WeaverMove =>
  last==='teleport'?'lines':last==='lines'?'orbs':last==='orbs'?'collapse':'teleport';
const ORB_ANGLES_NORMAL = [-0.72, -0.36, 0, 0.36, 0.72] as const;
const ORB_ANGLES_ENRAGED = [-0.90, -0.60, -0.30, 0, 0.30, 0.60, 0.90] as const;
export const weaverOrbAngles = (enraged:boolean):readonly number[] =>
  enraged ? ORB_ANGLES_ENRAGED : ORB_ANGLES_NORMAL;
/** Curved magnetic pull-back path: starts at apex (endX,endY), bows sideways to sweep outbound gaps, and snaps back to (x,y). */
export function weaverOrbReturnPoint(
  x:number,y:number,endX:number,endY:number,progress:number,curveDir:1|-1,curve:number=WEAVER.orbReturnCurve,
):{x:number;y:number} {
  const p=progress<0?0:progress>1?1:progress;
  const eased=Math.pow(p,1.35);
  const ratio=1-eased;
  const dx=endX-x,dy=endY-y,dist=Math.hypot(dx,dy);
  const bow=dist>1e-5?Math.sin(Math.PI*eased)*curve*curveDir:0;
  const nx=dist>1e-5?-dy/dist:0,ny=dist>1e-5?dx/dist:0;
  return {x:x+dx*ratio+nx*bow,y:y+dy*ratio+ny*bow};
}
/** Clamp a Rift Collapse well cleanly inside playable arena walls. */
export function weaverCollapsePoint(px:number,py:number):{x:number;y:number} {
  const margin=ARENA.inset+WEAVER.collapseRadius;
  return {
    x:Math.max(margin,Math.min(ARENA.width-margin,px)),
    y:Math.max(margin,Math.min(ARENA.height-margin,py)),
  };
}
/** Clip a ray without bending it at the arena walls. */
export function weaverRay(x:number,y:number,angle:number,length:number,margin:number) {
  const dx=Math.cos(angle),dy=Math.sin(angle);
  let reach=length;
  if(dx>1e-8)reach=Math.min(reach,(ARENA.width-margin-x)/dx);
  if(dx< -1e-8)reach=Math.min(reach,(margin-x)/dx);
  if(dy>1e-8)reach=Math.min(reach,(ARENA.height-margin-y)/dy);
  if(dy< -1e-8)reach=Math.min(reach,(margin-y)/dy);
  reach=Math.max(0,reach);
  return {x:x+dx*reach,y:y+dy*reach,length:reach};
}
export function weaverDestination(x:number,y:number,px:number,py:number,radius:number) {
  const margin=ARENA.inset+radius,angle=Math.atan2(y-py,x-px)+Math.PI*.7;
  // Only evaluated once per cast. Prefer a visible 300px gap, with bounded wall fallback.
  let best={x,y},score=-1;
  for(let i=0;i<8;i++) {
    const a=angle+i*Math.PI/4;
    const nx=Math.max(margin,Math.min(ARENA.width-margin,px+Math.cos(a)*300));
    const ny=Math.max(margin,Math.min(ARENA.height-margin,py+Math.sin(a)*300));
    const distance=Math.hypot(nx-px,ny-py);
    if(distance>score){best={x:nx,y:ny};score=distance;}
    if(distance>=280&&Math.hypot(nx-x,ny-y)>180)return best;
  }
  return best;
}
