import test from 'node:test';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { MapEvents, eventWave, tideScale } from '../src/game/arena/MapEvents.ts';

// Exercise Phaser's real command builder without initializing a DOM or GPU.
globalThis.importScripts = () => {};
globalThis.window = {};
globalThis.document = { documentElement: {} };
const Graphics = createRequire(import.meta.url)('phaser/src/gameobjects/graphics/Graphics');
delete globalThis.importScripts;
delete globalThis.window;
delete globalThis.document;

const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, `${a} != ${b}`);
function fixture(map,wave=3,random=()=>0) {
  let created=0, destroyed=0, strikes=0;
  const sprites=[];
  const scene={cameras:{main:{displayHeight:1080}},add:{
    image(x,y,key) {
      const sprite={
        x,y,key,scene,
        setTexture(value){this.key=value;return this},
        setVisible(value){this.visible=value;return this},
        setScale(x,y=x){this.scaleX=x;this.scaleY=y;return this},
        setAlpha(value){this.alpha=value;return this},
        setOrigin(x,y){this.originX=x;this.originY=y;return this},
        setPosition(x,y){this.x=x;this.y=y;return this},
        setRotation(){return this},setDepth(){return this},setFlipX(){return this},
        destroy(){this.destroyed=true},
      };
      sprites.push(sprite);
      return sprite;
    },
    graphics(){
    created++;
    return Object.assign(Object.create(Graphics.prototype), {
      commandBuffer: [], setDepth(){return this}, destroy(){destroyed++},
    });
  }}};
  const event=new MapEvents(scene,random);
  const player={view:{x:1200,y:900},health:{dead:false},hits:[],
    moveTo(x,y){Object.assign(this.view,{x,y})},hurt(d){this.hits.push(d)}};
  const system={enemies:[],combatStopped:false,hit(e,d,...args){
    assert.equal(args.at(-1),true);
    e.damage+=d;
  }};
  function enemy(x,y,kind='chaser',elite=null){
    const e={view:{x,y,setPosition(x,y){Object.assign(this,{x,y})}},spec:{radius:15,kind},
      elite,spawning:0,health:{maximum:100,dead:false},damage:0};
    system.enemies.push(e);
    return e;
  }
  function step(ms) {
    while(ms>0){
      const dt=Math.min(ms,50);
      event.update(dt,map,wave,player,system,()=>strikes++);
      for (const layer of [event.ground,event.sky]) {
        assert.ok(layer.commandBuffer.length < 12000);
        if (!event.active) assert.equal(layer.commandBuffer.length,0);
      }
      ms-=dt;
    }
  }
  return {event,step,player,system,enemy,sprites,counts:()=>[created,destroyed,strikes]};
}

test('wave scheduling skips bosses and repeats on endless waves',()=>{
  assert.deepEqual(Array.from({length:40},(_,i)=>i+1).filter(eventWave),[3,7,12,17,22,27,32,37]);
  for(const map of ['sanctum','foundry','observatory','temple']){
    const {step,event,counts}=fixture(map,5);
    step(5000);
    assert.equal(event.active,false);
    assert.deepEqual(counts(),[2,0,0]);
  }
});

test('storm locks before striking, observes damage tiers and strikes exactly eight times',()=>{
  for(const wave of [3,12]){
    const {step,event,player,enemy,counts}=fixture('sanctum',wave);
    const a=enemy(1200,900),b=enemy(1200,900,'brute','haste'),c=enemy(1200,900,'boss');
    const d=enemy(1200,900);d.burrowed=true;
    step(3000);
    assert.equal(event.points.length,wave===3?3:5);
    player.moveTo(500,500);
    step(999);
    assert.equal(a.damage,0);
    step(1);
    near(a.damage,35);near(b.damage,15);near(c.damage,1.5);near(d.damage,0);
    assert.equal(player.hits.length,0);
    step(13000);
    assert.equal(event.active,false);
    assert.deepEqual(player.hits,Array(7).fill(15));
    assert.deepEqual(counts(),[2,0,8]);
  }
});

test('storm art stays locked, strikes on the damage frame and returns all pooled images',()=>{
  for(const wave of [3,12]){
    const {event,player,step,sprites}=fixture('sanctum',wave);
    const count=wave===3?3:5;
    const visible=()=>sprites.filter(s=>s.visible);
    const keys=key=>visible().filter(s=>s.key===key);
    assert.equal(sprites.length,10);
    step(2999);
    assert.deepEqual(visible(),[]);
    step(1);
    assert.equal(keys('tempest-mark').length,count);
    player.moveTo(1100,1350);
    step(999);
    assert.equal(visible().length,count);
    assert.equal(keys('tempest-mark')[0].x,1200);
    step(1);
    assert.equal(keys('tempest-scar').length,count);
    const bolts=visible().filter(s=>s.key!=='tempest-scar');
    assert.equal(bolts.length,count);
    bolts.forEach((b,i)=>{
      assert.equal(b.x,event.points[i].x);
      assert.equal(b.y,event.points[i].y);
      assert.equal(b.originX,.5);
      near(b.originY*880,800);
      assert.ok(800*b.scaleY>=Math.min(1080,b.y));
    });
    step(300);
    assert.equal(visible().length,count);
    assert.ok(bolts.every(b=>!b.visible));
    step(200);
    assert.equal(keys('tempest-mark').length,count);
    step(1000);
    assert.equal(visible().length,count*2);
    event.finish();
    assert.deepEqual(visible(),[]);
    event.reset();
    step(15000);
    assert.deepEqual(visible(),[]);
    assert.equal(sprites.length,10);
    event.destroy();
    assert.ok(sprites.every(s=>s.destroyed));
  }
});

test('tide respects area, damage cadence, retreat, and boss immunity',()=>{
  for(const wave of [7,17]){
    const {event,step,player,enemy}=fixture('foundry',wave);
    player.moveTo(115,900);
    const a=enemy(120,900),b=enemy(120,900,'brute','haste'),c=enemy(120,900,'boss');
    step(4000);near(event.scale,1);
    step(8000);
    near(event.scale**2,wave===7?.45:.35);
    near((2400-2*event.marginX)*(1800-2*event.marginY)/(2208*1608),event.scale**2);
    near(a.damage,96);near(b.damage,40);near(c.damage,0);
    assert.deepEqual(player.hits,Array(16).fill(5));
    step(10000);near(event.scale,tideScale(12000,wave===17));
    step(5000);near(event.scale,1);assert.equal(event.tide,false);
  }
});

test('gravity reverses twice, respects starflow, elite resistance and boss immunity',()=>{
  const {event,step,player,enemy}=fixture('observatory',12,()=>.25);
  step(3000);
  assert.equal(event.points.length,4);
  player.moveTo(1200,1250);
  const a=enemy(1200,1250),b=enemy(1200,1250,'brute','haste'),c=enemy(1200,1250,'boss');
  step(50);
  near(player.view.y,1251.35);near(a.view.y,1259);near(b.view.y,1254.5);near(c.view.y,1250);
  step(4900);
  assert.ok(player.hits.length>0);
  step(100);
  assert.ok(player.view.x>1200);
  step(3000);assert.ok(event.phase<5000);
  step(5000);assert.ok(event.phase>=5000);
  step(6000);assert.equal(event.active,false);
});

test('clear only cancels the owning wave and reset releases all event state',()=>{
  for(const map of ['sanctum','foundry','observatory','temple']){
    const {event,step,counts}=fixture(map);
    step(3500);event.finish(2);assert.equal(event.active,true);
    event.finish(3);step(30000);
    assert.equal(event.active,false);assert.equal(event.points.length,0);
    event.reset();step(3500);assert.equal(event.active,true);
    event.destroy();assert.deepEqual(counts(),[2,2,0]);
  }
});

test('rising tide reserves safe spawn space through the warning',()=>{
  const {event,step}=fixture('foundry',12);
  step(8000);
  const x=event.spawnMargin(2400,500),y=event.spawnMargin(1800,500);
  assert.ok(x>event.marginX && y>event.marginY);
  step(500);near(event.marginX,x);near(event.marginY,y);
  event.finish();
  assert.equal(event.spawnMargin(2400,500),96);
});

test('repeated waves reuse two graphics layers through three simulated minutes',()=>{
  for(const map of ['sanctum','foundry','observatory','temple']){
    const {event,step,counts}=fixture(map,22);
    for(let run=0;run<6;run++){
      step(30000);
      assert.equal(event.active,false);
      event.reset();
    }
    event.destroy();
    assert.deepEqual(counts(),[2,2,map==='sanctum'?48:0]);
  }
});
