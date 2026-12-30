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
    if(mode==='photo')assert.ok(photos.every(l=>l.mask==='rect'&&!l.gridCounters));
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
test('札幌 negative space is exposed paper between registered photos, even after remix',()=>{
  const sources=Array.from({length:16},(_,i)=>({id:'source-'+i,name:'scene'}));
  // Test the visible channels, including the diagonal cuts, in sheet coordinates.
  function covers(layer,x,y){
    const u=(3*x-layer.x)/layer.w+.5,v=(3*y-layer.y*1.5)/layer.h+.5;
    if(u<0||v<0||u>1||v>1)return false;
    if(layer.mask==='rect')return true;
    let inside=false;
    const poly=layer.points;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];
      if((b>v)!==(d>v)&&u<a+(v-b)*(c-a)/(d-b))inside=!inside;
    }
    return inside;
  }
  for(const seed of [0,1,2,7,13])for(const count of [1,3,11,12,16]){
    const layers=gridLayers(sources,{...gridDefaults,mode:'space',background:'blur',seed,count});
    const photos=layers.filter(l=>l.gridFrame);
    assert.equal(new Set(photos.map(l=>l.asset)).size,count);
    assert.ok(photos.every(l=>!l.gridCut&&!l.gridCounters&&['rect','polygon'].includes(l.mask)));
    for(const l of photos.filter(l=>l.mask==='polygon')){
      assert.ok(l.points.flat().every(v=>v>=0&&v<=1));
      if(count===16)assert.ok(photos.filter(p=>p.asset===l.asset).length>1);
    }
    for(const [x,y] of [[243,119],[243,443],[130,206],[156,341],[326,338],[448,319],[580,447],
      [400,828],[536,672],[536,998],[479,724],[667,897],[780,701],[954,725],[1029,838],
      [920,896],[810,963],[826,1072],[972,1024],[1074,1109]]){
      assert.ok(!photos.some(l=>covers(l,x,y)),`closed gap at ${x},${y}`);
    }
    for(const [x,y] of [[102,300],[202,415],[307,414],[407,275],[560,290],[585,506],
      [347,788],[466,865],[600,912],[717,779],[902,686],[936,787],[1100,910],[1020,1048]]){
      assert.ok(photos.some(l=>covers(l,x,y)),`missing print at ${x},${y}`);
    }
    assert.ok(photos.filter(l=>covers(l,540,264)).length>=2);
    assert.ok(photos.filter(l=>covers(l,160,965)||covers(l,252,965)).length>=2);
  }
});

test('北海道 · both full readings and kanji keep editable photos across all nine tiles',()=>{
  assert.equal(cleanWord('新 千 岁'),'新千歳');
  assert.equal(cleanWord('登别'),'登別');
  assert.equal(cleanWord('歲'),'歳');
  assert.equal(cleanWord('别府'),'别府');
  const sources=Array.from({length:16},(_,i)=>({id:'input-'+i,name:'winter'}));
  for(const [city,reading,id] of [['新千歳','しんちとせ','chitose'],['小樽','おたる','otaru'],['登別','のぼりべつ','noboribetsu']]){
    for(const word of [city,reading]){
      const kana=word===reading;
      assert.equal(cleanWord(word),word);
      const max=gridCapacity(word,16);
      assert.equal(max,16);
      const shapes=new Set();
      for(const mode of ['photo','space']){
        const file=id+(kana?'-kana':'')+'-'+mode;
        assert.ok(existsSync(new URL('../ai-web/colorboard/atelier/assets/grid-'+file+'.webp',import.meta.url)));
        for(const count of [1,3,max])for(const seed of [0,1,2]){
          const layers=gridLayers(sources,{...gridDefaults,word,mode,count,seed});
          const windows=layers.filter(l=>l.gridFrame);
          assert.equal(windows.some(l=>l.gridCut==='kana'),kana);
          assert.ok(!layers.some(l=>l.color==='#ffffff'));
          const used=new Set(windows.map(l=>l.asset));
          assert.equal(used.size,count);
          assert.ok(windows.every(l=>sources.some(p=>p.id===l.asset)));
          if(!seed)assert.deepEqual(used,new Set(sources.slice(0,count).map(p=>p.id)));
          assert.ok(windows.every(l=>l.x-l.w/2>=0&&l.x+l.w/2<=3600&&l.y-l.h/3>=0&&l.y+l.h/3<=2400));
          if(!seed)shapes.add(JSON.stringify(windows.map(l=>[l.x,l.y,l.w,l.h,l.points])));
        }
      }
      assert.equal(shapes.size,2);
    }
  }
});
