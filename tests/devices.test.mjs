import test from 'node:test';
import assert from 'node:assert/strict';
import { Sluices } from '../src/game/arena/Sluices.ts';
import { Health } from '../src/game/combat/Health.ts';

function fixture(Device){
  let images=0;
  const scene={add:{image(x,y){
    images++;
    return new Proxy({x,y,destroy(){images--}}, {get(target, prop, receiver){
      return prop in target?target[prop]:()=>receiver;
    }});
  }}};
  const device=new Device(scene);
  const player={view:{x:1200,y:900},health:new Health(120),moving:true, movementBlockers:[],
    moveTo(x,y){Object.assign(this.view,{x,y})}};
  const enemies={enemies:[],hit(e,amount){e.damage+=amount},freeze(e,ms){e.frozen=ms},
    effects:{skillBurst(){},empower(){}},shots:{clears:0,clearWithin(){this.clears++}}};
  function enemy(x,y,kind='chaser'){
    const e={view:{x,y},health:{dead:false},spec:{radius:15,kind},damage:0};
    enemies.enemies.push(e);return e;
  }
  const events={wave:1,tide:false,active:false};
  function step(ms=25,healing=1){
    while(ms>0){const dt=Math.min(25,ms);device.update(dt,player,enemies,events,healing);ms-=dt;}
  }
  return {device,player,events,enemies,enemy,step,sites:device.markers,images:()=>images};
}

test('sluices sweep inward after warning, ignore buried enemies, and close for a flood',()=>{
  const {device,player,events,enemy,step,sites,images}=fixture(Sluices);
  assert.equal(sites.length,4);
  const g=sites[0];
  const outer=enemy(g.x-490,g.y),inner=enemy(g.x-90,g.y),other=enemy(g.x-490,g.y+90);
  const buried=enemy(g.x-490,g.y);buried.burrowed=true;
  player.moveTo(g.x,g.y);
  step(680);assert.equal(outer.damage,0);
  step(180);assert.equal(inner.damage,0);
  step(300);assert.ok(outer.damage>0);assert.equal(inner.damage,0);
  step(500);assert.ok(inner.damage>0);
  assert.equal(other.damage+buried.damage,0);
  const before=outer.damage;
  events.tide=true;step(4000);assert.equal(outer.damage,before);
  events.tide=false;step(20000);assert.equal(g.level,1);
  assert.equal(outer.damage,before,'standing still cannot retrigger');
  device.reset();assert.ok(sites.every(s=>s.level===1));device.destroy();assert.equal(images(),0);
});
