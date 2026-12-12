import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareLightningTextures } from '../src/game/art/SpellTextures.ts';
import { LightningFlash, lightningFrame, lightningShapes } from '../src/game/effects/LightningFlash.ts';

test('lightning channels are cached once with fixed endpoints for every return stroke', () => {
  const bank = new Map();
  const scene = { textures: {
    exists: key => bank.has(key),
    createCanvas(key, width, height) {
      const paths = [];
      const context = {
        save(){}, restore(){}, translate(){}, scale(){}, fill(){}, arc(){}, closePath(){},
        createRadialGradient: () => ({addColorStop(){}}),
        beginPath(){this.path=[];},
        moveTo(x,y){this.path.push([x,y]);},
        lineTo(x,y){this.path.push([x,y]);},
        stroke(){paths.push(this.path);},
      };
      assert.ok(!bank.has(key));
      bank.set(key,{width,height,paths});
      return { context, refresh(){} };
    },
  }};
  prepareLightningTextures(scene);
  prepareLightningTextures(scene);
  for (const [kind,{width,height,count}] of Object.entries(lightningShapes)) {
    const variants=new Set();
    for(let i=0;i<count;i++){
      const texture=bank.get(lightningFrame(kind,i));
      assert.equal(texture.width,width);
      assert.equal(texture.height,height);
      const trunk=texture.paths.find(path=>path.length>15);
      assert.ok(trunk.flat().every(Number.isFinite));
      if(kind!=='bolt')assert.deepEqual(trunk[0],[0,height/2]);
      assert.deepEqual(trunk.at(-1),kind==='bolt'?[width/2,height]:[width,height/2]);
      variants.add(JSON.stringify(trunk));
    }
    assert.equal(variants.size,count);
  }
});

test('each strike changes cached frames at most twice and fades to zero', () => {
  for(const [kind,life] of [['arc',180],['beam',260],['bolt',350]]){
    const flash = new LightningFlash(kind,2);
    const frames=[];
    let alpha=0;
    const view={setAlpha(v){alpha=v;},setTexture(k){frames.push(k);}};
    for(let ms=0;ms<=life;ms++){
      flash.update(view,ms,life);
      assert.ok(alpha>=0 && alpha<=1);
    }
    assert.deepEqual(frames,[lightningFrame(kind,0),lightningFrame(kind,1)]);
    assert.equal(alpha,0);
  }
});
