import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {gridLayers,gridDefaults,gridStock,gridCapacity,cleanWord} from '../ai-web/colorboard/atelier/type-grid.mjs';

test('Sapporo keeps editable upright photographic strokes across the nine panels',()=>{
  const scene=gridLayers([],gridDefaults),photos=scene.filter(l=>l.kind==='photo');
  assert.ok(photos.every(l=>l.fit==='cover'&&!l.rotation&&!l.gridCut));
  assert.ok(photos.every(l=>l.gridFrame));
  assert.equal(photos.filter(l=>l.gridCounters).length,0);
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
    assert.ok(photos.every(l=>l.mask==='rect'&&!l.gridCounters));
    assert.ok(photos.filter(l=>l.artBorder).length<photos.length/2);
  }
});
test('幌 keeps a single upright street and staggered horizontal gaps on remix',()=>{
  const sources=Array.from({length:16},(_,i)=>({id:'photo-'+i,name:'photo'}));
  const frames=(seed,count)=>gridLayers(sources,{...gridDefaults,seed,count}).filter(l=>l.gridFrame).slice(10);
  const left=l=>(l.x-l.w/2)/3,right=l=>(l.x+l.w/2)/3;
  const top=l=>l.y/2-l.h/6,bottom=l=>l.y/2+l.h/6;
  for(const count of [1,3,8,11,12,16])for(let seed=0;seed<25;seed++){
    const parts=frames(seed,count);
    const [stem,bridge,west,east,first,middle,last,inset,sign,tram,foot,tip,a,b]=parts;
    assert.ok(parts.every(l=>l.mask==='rect'&&!l.gridCounters&&!l.gridCut));
    assert.ok([west,east,stem].every(l=>l.asset===bridge.asset));
    assert.ok(top(stem)<top(bridge)-60&&bottom(stem)>Math.max(bottom(west),bottom(east))+85);
    assert.ok(bottom(bridge)>Math.max(top(west),top(east))+30);
    assert.ok(right(west)+8<left(stem)&&right(stem)+8<left(east));
    assert.ok([first,middle,last].every(l=>l.w>4*l.h&&l.asset===first.asset));
    // Additional uploads take the two low windows, then the panorama.
    assert.equal(first.asset===tram.asset,count<14);
    assert.ok(Math.abs(left(first)-left(middle))>40&&Math.abs(left(last)-left(middle))>35);
    assert.ok(bottom(first)+12<top(middle)&&bottom(middle)+12<top(last));
    // One registered print bridges just part of the two horizontal gaps.
    assert.equal(inset.asset,first.asset);
    assert.ok(top(inset)<bottom(first)-20&&bottom(inset)>top(last)+15);
    assert.ok(inset.w<middle.w/2&&left(inset)<right(middle)&&right(inset)>left(middle));
    assert.ok([inset,west,east,a,b].every(l=>l.artBorder===3));
    assert.ok(left(a)<right(east)-25&&top(a)<bottom(east)-25);
    assert.ok(right(a)<left(sign)&&right(sign)<left(b)&&bottom(sign)>top(tram));
    assert.ok(tram.w>3*tram.h&&tram.h>=330);
    for(const corner of [foot,tip]){
      const overlap=bottom(tram)-top(corner);
      assert.ok(overlap>10&&overlap<tram.h/6);
    }
    assert.ok(right(foot)+50<left(tip)&&foot.w>foot.h&&tip.w>tip.h);
    if(count===11){
      assert.equal(new Set(parts.map(l=>l.asset)).size,4);
      assert.ok([foot,tip,sign].every(l=>l.asset===tram.asset));
    }
  }
  assert.notEqual(frames(0,11)[4].w,frames(1,11)[4].w);
});
