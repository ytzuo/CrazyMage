import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCHOOLS } from '../src/game/upgrades/definitions.ts';

const load = name => JSON.parse(readFileSync(new URL('../assets/inkbook/'+name,import.meta.url),'utf8'));
const { frames,meta } = load('inkbook.json');
const { mages } = load('catalog.json');

test('every playable mage has a full preview, staff and six matching combat layers',()=>{
  for(const school of SCHOOLS) for(const sex of ['male','female']){
    const mage=mages.find(m=>m.school===school && m.sex===sex);
    assert.ok(mage,school+' '+sex);
    const ref=mages.find(m=>m.school==='ice' && m.sex===sex);
    for(const suffix of ['', '-cape','-torso','-arm','-head','-left','-right','-staff']){
      const key=m=>suffix==='-staff'?m.staff:m.id+suffix;
      const entry=frames[key(mage)];
      assert.ok(entry,key(mage));
      assert.deepEqual(entry.sourceSize,frames[key(ref)].sourceSize,key(mage));
      const {x,y,w,h}=entry.frame;
      assert.ok(x>=0 && y>=0 && x+w<=meta.size.w && y+h<=meta.size.h,key(mage));
    }
  }
});
