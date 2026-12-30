import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {essayDefaults,essayLayers,essayLimit} from '../ai-web/colorboard/atelier/photo-essay.mjs';
import {gridStock} from '../ai-web/colorboard/atelier/type-grid.mjs';

const pool=Array.from({length:essayLimit},(_,i)=>({id:'upload-'+i,name:'sample'}));
const frames=layers=>layers.filter(l=>l.kind==='photo');
test('nine-photo essay uses only selected photos and keeps all nine panels populated',()=>{
  for(const count of [1,2,5,12,13,14,15,16])for(const seed of [0,1,11]){
    for(const density of [0,1,20,37,50,54,55,75,100]){
      const layers=essayLayers(pool,{...essayDefaults,count,seed,density});
      const photos=frames(layers);
      assert.equal(new Set(photos.map(l=>l.asset)).size,count);
      assert.ok(photos.every(l=>pool.some(p=>p.id===l.asset)));
      assert.ok(layers.every(l=>l.gridPart&&l.w>0&&l.h>0&&Number.isFinite(l.x+l.y)&&!l.gridCut));
      for(const x of [600,1800,3000])for(const y of [400,1200,2000]){
        assert.ok(photos.some(l=>Math.abs(l.x-x)<600+l.w/2&&Math.abs(l.y-y)<400+l.h/3));
      }
      if(count===1)assert.ok(photos.filter(l=>l.gridFrame).length>=12);
    }
  }
});
test('density preserves source order and moves the primary frames continuously',()=>{
  let previous,first;
  for(let density=0;density<=100;density++){
    const photos=frames(essayLayers(pool,{...essayDefaults,density}));
    const main=photos.find(l=>l.essaySlot===0);
    if(previous){
      assert.equal(main.asset,previous.asset);
      assert.ok(Math.abs(main.w-previous.w)<13);
    }else first=main;
    previous=main;
  }
  assert.ok(first.x+first.w/2>1200&&previous.x+previous.w/2<1200);
});
test('essay samples, remixes, optional text and overrides are repeatable',()=>{
  for(const key of ['air','mix','dense'])assert.ok(existsSync(new URL('../ai-web/colorboard/atelier/assets/essay-'+key+'.webp',import.meta.url)));
  const run=opts=>essayLayers(gridStock,{...essayDefaults,...opts},true).map(({id,...l})=>l);
  const quiet=run({density:0,copy:{line1:'北国来信'}});
  assert.ok(quiet.some(l=>l.text==='北国来信'));
  assert.ok(run({notes:false}).filter(l=>l.essayNote).every(l=>l.hidden));
  assert.ok(frames(quiet).length<frames(run({density:50})).length);
  assert.ok(frames(run({density:50})).length<frames(run({density:100})).length);
  assert.deepEqual(run({seed:22}),run({seed:22}));
  assert.notDeepEqual(run({seed:22}),run({seed:23}));
});
