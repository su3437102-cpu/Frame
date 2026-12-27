import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {gridLayers,gridDefaults,gridStock,cleanWord} from '../ai-web/colorboard/atelier/type-grid.mjs';

test('Sapporo keeps editable upright photographic strokes across the nine panels',()=>{
  const scene=gridLayers([],gridDefaults),photos=scene.filter(l=>l.kind==='photo');
  assert.ok(photos.every(l=>l.fit==='cover'&&!l.rotation&&!l.gridCut));
  assert.ok(photos.some(l=>l.gridCounters));
  assert.ok(photos.some(l=>l.mask==='polygon'));
  assert.equal(new Set(photos.map(l=>l.asset)).size,12);
  for(const stock of gridStock)assert.ok(existsSync(new URL('../ai-web/colorboard/atelier/assets/'+stock.file,import.meta.url)));
  for(const x of [600,1800,3000])for(const y of [400,1200,2000]){
    assert.ok(photos.some(l=>Math.abs(l.x-x)<600+l.w/2&&Math.abs(l.y-y)<400+l.h/3));
  }
});
test('grid uses uploaded sources exclusively, including blur and all sixteen photos',()=>{
  for(const word of ['札幌','東 京','雪','北海道','さっぽろ'])for(const mode of ['photo','space']){
    for(const n of [1,3,9,16]){
      const photos=Array.from({length:n},(_,i)=>({id:'upload-'+i,name:'photo'}));
      const plan={...gridDefaults,word,mode,background:'blur'};
      const layers=gridLayers(photos,plan);
      assert.equal(layers[0].gridBackdrop,true);
      assert.equal(layers[0].asset,photos[0].id);
      assert.deepEqual(new Set(layers.slice(1).filter(l=>l.kind==='photo').map(l=>l.asset)),new Set(photos.map(l=>l.id)));
      assert.equal(layers.some(l=>l.gridCut),word!=='札幌'||mode==='space');
      assert.ok(layers.every(l=>l.x>=0&&l.x<=3600&&l.y>=0&&l.y<=2400));
    }
  }
});
test('caption is optional, bounds are per character and remix is repeatable',()=>{
  assert.equal(cleanWord(' さっぽろ 市'),'さっぽろ');
  assert.equal(cleanWord(' '),'札幌');
  const recipe=seed=>gridLayers([],{...gridDefaults,caption:'',seed}).map(({id,...item})=>item);
  assert.deepEqual(recipe(1),recipe(1));
  assert.notDeepEqual(recipe(1),recipe(2));
  assert.ok(!recipe(0).some(l=>l.gridCaption));
});
