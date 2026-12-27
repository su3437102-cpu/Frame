import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {gridLayers,gridDefaults,gridStock,gridCapacity,cleanWord} from '../ai-web/colorboard/atelier/type-grid.mjs';

test('Sapporo keeps editable upright photographic strokes across the nine panels',()=>{
  const scene=gridLayers([],gridDefaults),photos=scene.filter(l=>l.kind==='photo');
  assert.ok(photos.every(l=>l.fit==='cover'&&!l.rotation&&!l.gridCut));
  assert.ok(photos.every(l=>l.gridFrame));
  assert.equal(photos.filter(l=>l.gridCounters).length,1);
  assert.ok(photos.some(l=>l.artBorder>0));
  assert.equal(new Set(photos.map(l=>l.asset)).size,11);
  for(const stock of gridStock)assert.ok(existsSync(new URL('../ai-web/colorboard/atelier/assets/'+stock.file,import.meta.url)));
  for(const x of [600,1800,3000])for(const y of [400,1200,2000]){
    assert.ok(photos.some(l=>Math.abs(l.x-x)<600+l.w/2&&Math.abs(l.y-y)<400+l.h/3));
  }
});
test('grid uses only uploads and caps the initial exposure count without losing the pool',()=>{
  for(const word of ['札幌','東 京','雪','北海道','さっぽろ'])for(const mode of ['photo','space']){
    for(const n of [1,3,9,16]){
      const photos=Array.from({length:n},(_,i)=>({id:'upload-'+i,name:'photo'}));
      const plan={...gridDefaults,word,mode,background:'blur'};
      const layers=gridLayers(photos,plan);
      assert.equal(layers[0].gridBackdrop,true);
      assert.equal(layers[0].asset,photos[0].id);
      assert.deepEqual(new Set(layers.slice(1).filter(l=>l.kind==='photo').map(l=>l.asset)),new Set(photos.slice(0,Math.min(11,gridCapacity(word,n))).map(l=>l.id)));
      assert.equal(layers.some(l=>l.gridCut),word!=='札幌');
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
test('count varies independently of the outline and one photo shares one crop',()=>{
  const sources=Array.from({length:16},(_,i)=>({id:'input-'+i,name:'source'}));
  for(const word of ['札幌','東京','雪','北海道','さっぽろ'])for(const mode of ['photo','space']){
    const scene=count=>gridLayers(sources,{...gridDefaults,word,mode,count}).filter(l=>l.kind==='photo');
    const outline=layers=>layers.map(({x,y,w,h,points})=>[x,y,w,h,points]);
    const single=scene(1);
    for(const count of [1,2,4,6,7,8,9,12,16]){
      const photos=scene(count);
      assert.deepEqual(outline(photos),outline(single));
      assert.equal(new Set(photos.map(l=>l.asset)).size,gridCapacity(word,count));
      if(word==='札幌')assert.ok(photos.every(l=>!l.gridCut));
      const crops=new Map();
      for(const {x,y,w,h,asset,gridFrame:[u,v,a,b]} of photos){
        const crop=[x-w/2-u*w/a,y*1.5-h/2-v*h/b,w/a,h/b].map(Math.round);
        if(crops.has(asset))assert.deepEqual(crop,crops.get(asset));
        crops.set(asset,crop);
      }
    }
  }
});
test('both Sapporo layouts keep broad photos and only a few fine inset edges',()=>{
  for(const mode of ['photo','space']){
    const exposures=background=>gridLayers([],{...gridDefaults,mode,background}).filter(l=>l.gridFrame);
    const photos=exposures('white');
    const geometry=layers=>layers.map(({asset,x,y,w,h,gridFrame})=>[asset,x,y,w,h,gridFrame]);
    assert.deepEqual(geometry(photos),geometry(exposures('blur')));
    assert.equal(new Set(photos.map(l=>l.asset)).size,11);
    assert.ok(photos.filter(l=>l.w*l.h>=750*600).length>=3);
    assert.ok(photos.every(l=>!l.gridCut&&l.artBorder<=3));
    assert.ok(photos.filter(l=>mode==='space'||l.y<1180||l.x<1100).every(l=>l.mask==='rect'&&!l.gridCounters));
    assert.ok(photos.filter(l=>l.artBorder).length<photos.length/2);
  }
});
test('the openings in 幌 survive changing photographs and shuffling',()=>{
  for(const count of [1,3,8,11,12])for(let seed=0;seed<25;seed++){
    const layers=gridLayers([],{...gridDefaults,seed,count}).filter(l=>l.gridFrame);
    const [stem,bridge,right,beam,foot,hook,day]=layers.slice(-7);
    const x=(l,u)=>l.x/3+(u-.5)*l.w/3;
    const y=(l,v)=>l.y/2+(v-.5)*l.h/3;
    assert.ok(day.gridCounters);
    assert.ok(y(day,.715)<y(beam,0));
    assert.ok(y(right,1)<y(beam,1));
    assert.ok(x(bridge,bridge.points[5][0])+12<x(stem,0));
    assert.ok(x(stem,1)+12<x(bridge,bridge.points[3][0]));
    assert.ok(y(stem,1)>y(bridge,1)+60);
    assert.ok(x(foot,1)<x(hook,0));
    assert.ok(y(beam,1)+75<Math.min(y(hook,1),y(foot,1)));
  }
});
