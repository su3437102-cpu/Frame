import test from 'node:test';
import assert from 'node:assert/strict';
import {composeArt,autoLevel,editions,panels,applyArtEffects} from '../ai-web/colorboard/atelier/art-panels.mjs';
import {trace} from '../ai-web/colorboard/atelier/art-ink.mjs';

const photos=Array.from({length:16},(_,i)=>({id:'upload-'+i,name:'test'+i,image:{width:i%2?1800:900,height:1200}}));
const plan={seed:0,shape:0,edition:editions[0],level:12};
const build=(opts={},n=1)=>composeArt(photos.slice(0,n),{...plan,...opts}).layers;

test('all initial shapes project the source in register across overlapping windows',()=>{
  for(let shape=0;shape<panels.length;shape++)for(let seed=0;seed<16;seed++){
    const plates=build({shape,seed}).filter(l=>l.artUV);
    assert.ok(plates.length>=4);
    for(const l of plates){
      const [x,y,w,h]=l.artUV;
      assert.ok(Math.abs((l.x-l.w/2)/12-(x*94+3))<.001);
      assert.ok(Math.abs((l.y-l.h/4)/8-(y*94+3))<.001);
      assert.ok(Math.abs(w/h-(l.w/l.h)/.75)<.001);
    }
  }
});
test('automatic complexity uses every upload and stays in geometric mode',()=>{
  assert.deepEqual([1,2,3,4,5,6,16].map(autoLevel),[12,32,52,72,92,100,100]);
  for(const edition of editions)for(let n=1;n<=16;n++){
    const layers=build({edition,level:autoLevel(n)},n);
    for(const asset of photos.slice(0,n))assert.ok(layers.some(l=>l.asset===asset.id),asset.name);
    assert.ok(layers.length<=128);
    assert.ok(layers.every(l=>l.w>0&&l.h>0&&Number.isFinite(l.scale)));
    assert.equal(new Set(layers.map(l=>l.id)).size,layers.length);
  }
});
test('manual reduction can simplify a large batch, reshuffle is reproducible',()=>{
  assert.ok(build({level:0},16).length<build({level:75},16).length);
  const shape=seed=>build({seed}).map(l=>[l.x,l.y,l.w,l.h]);
  assert.deepEqual(shape(18),shape(18));
  assert.notDeepEqual(shape(18),shape(19));
});
test('press accents, monochrome contours and registered colour windows are independent',()=>{
  for(const poster of [true,false])for(const color of [true,false])for(const lines of [true,false]){
    const layers=build({poster,color,lines});
    assert.equal(layers.some(l=>l.pattern==='grid'),poster);
    assert.equal(layers.some(l=>!!l.artInk),lines);
    if(color)assert.ok(layers.some(l=>l.tone==='original'&&l.kind==='photo'));
    if(color&&!poster)assert.equal(layers[0].tone,'mono');
    if(lines)assert.ok(layers.some(l=>l.artInk===(color?'#fff9ed':'#ffab27')));
  }
  assert.equal(composeArt([photos[1]],{...plan,color:true}).aspect,'journal');
});
test('line drawing follows an actual gradient and ignores a blank exposure',()=>{
  const pixels=new Uint8Array(80*80);
  assert.deepEqual(trace(pixels,80,80),[]);
  for(let i=0;i<pixels.length;i++)if(i%80>35)pixels[i]=200;
  assert.ok(trace(pixels,80,80).some(line=>line.every(([x])=>Math.abs(x-35)<=1)));
});

const geometry=l=>[l.kind,l.name,l.asset,l.x,l.y,l.w,l.h,l.mask,l.artBorder,l.artUV,l.opacity,l.fadeDirection,l.fadeStrength];
test('raising complexity retains the chosen windows across 80 and 100',()=>{
  for(const shape of panels.keys())for(const seed of [0,5,23])for(const poster of [false,true]){
    const main=level=>build({level,shape,seed,poster}).filter(l=>l.name.startsWith('主景切片'));
    const initial=main(12);
    for(const level of [78,79,80,81,99,100]){
      const windows=main(level);
      assert.equal(windows.length,initial.length);
      const previous=main(level-1);
      for(const [i,l] of windows.entries()){
        for(const key of ['x','y','w','h'])assert.ok(Math.abs(l[key]-previous[i][key])<1);
      }
    }
  }
  assert.ok(build({level:100}).some(l=>l.asset==='montage-flock'));
  for(const edition of editions){
    const classic=build({classic:true,edition,level:79});
    assert.ok(classic.length>0&&!classic.some(l=>l.name.startsWith('主景切片')));
  }
});
test('colour and ink leave framing, manual edits and source crops intact',()=>{
  for(const shape of panels.keys())for(const poster of [true,false]){
    const opts={shape,poster,seed:42,level:85};
    const base=build(opts,5);
    for(const color of [true,false])for(const lines of [true,false]){
      const layers=build({...opts,color,lines},5);
      assert.deepEqual(layers.map(geometry),base.map(geometry));
      if(color)for(const tone of ['original','mono'])assert.ok(layers.some(l=>l.artColor!==undefined&&l.tone===tone));
    }
    const photo=base.find(l=>l.artColor!==undefined);
    photo.x+=70;photo.tone='warm';photo.fadeStrength=38;
    const before=base.map(geometry);
    applyArtEffects(base,{color:true,lines:true});
    applyArtEffects(base,{color:false,lines:false});
    assert.deepEqual(base.map(geometry),before);
    assert.equal(photo.tone,'warm');
  }
});
test('print accents stay local, and the fade layout keeps its central exposure solid',()=>{
  const poster=build({poster:true});
  assert.equal(poster.filter(l=>l.split||l.asciiEdge).length,2);
  const split=poster.find(l=>l.split);
  split.split=14;
  applyArtEffects(poster,{signal:false});
  assert.ok(!poster.some(l=>l.split||l.asciiEdge||l.artSignalMark&&!l.hidden));
  applyArtEffects(poster,{signal:true});
  assert.equal(split.split,14);
  const layers=build({shape:3}).filter(l=>l.kind==='photo');
  assert.ok(!layers[0].fadeStrength);
  assert.equal(new Set(layers.slice(1).map(l=>l.fadeDirection)).size,4);
  assert.ok(!build().some(l=>l.fadeStrength||l.artPrint));
});
