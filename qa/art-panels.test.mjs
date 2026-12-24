import test from 'node:test';
import assert from 'node:assert/strict';
import {composeArt,autoLevel,editions,shapeCount,applyArtEffects,applyArtFade} from '../ai-web/colorboard/atelier/art-panels.mjs';
import {trace} from '../ai-web/colorboard/atelier/art-ink.mjs';

const photos=Array.from({length:16},(_,i)=>({id:'upload-'+i,name:'test'+i,image:{width:i%2?1800:900,height:1200}}));
const plan={seed:0,shape:0,edition:editions[0],level:12};
const build=(opts={},n=1)=>composeArt(photos.slice(0,n),{...plan,...opts}).layers;

test('all initial shapes project the source in register across overlapping windows',()=>{
  for(let shape=0;shape<shapeCount;shape++)for(let seed=0;seed<16;seed++){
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
    if(color)assert.ok(layers.some(l=>l.tone==='mono'&&l.kind==='photo'));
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

test('poster reserves one uninterrupted main photograph and a separate type column',()=>{
  assert.equal(shapeCount,6);
  for(let shape=0;shape<shapeCount;shape++)for(const level of [0,12,100]){
    const layers=build({poster:true,level,shape,seed:shape+6,fade:100},16);
    const heroes=layers.filter(l=>l.artCore);
    assert.equal(heroes.length,1);
    const [hero]=heroes;
    assert.ok(hero.w>=450&&hero.h>=600);
    assert.ok(layers.filter(l=>l.kind==='type').length>=12);
    assert.ok(layers.filter(l=>l.pressStock).length>=5);
    for(const l of layers.slice(layers.indexOf(hero)+1)){
      assert.ok(Math.abs(l.x-hero.x)>=(l.w+hero.w)/2||Math.abs(l.y-hero.y)>=(l.h+hero.h)/4,l.name);
    }
    if(level===100)for(const p of photos)assert.ok(layers.some(l=>l.asset===p.id));
  }
});

test('manual colour and line areas remain independent across edits',()=>{
  const colorAreas=[[.25,.2,.2,.4],[.4,.3,.3,.25]],lineAreas=[[.3,.5,.4,.3]];
  for(const poster of [true,false]){
    const layers=build({poster,color:true,lines:true,colorAreas,lineAreas});
    const photos=layers.filter(l=>l.kind==='photo');
    for(const l of photos){
      assert.deepEqual(l.artColorAreas,colorAreas);
      assert.deepEqual(l.artLineAreas,lineAreas);
      assert.equal(l.tone,'mono');
    }
    applyArtEffects(layers,{lines:true,lineAreas});
    assert.ok(photos.every(l=>!l.artColorAreas&&l.artLineAreas===lineAreas));
    applyArtEffects(layers,{color:true});
    assert.ok(photos.every(l=>!l.artLineAreas&&!l.artInk));
    assert.ok(photos.some(l=>l.tone==='original'));
  }
});

const geometry=l=>[l.kind,l.name,l.asset,l.x,l.y,l.w,l.h,l.mask,l.artBorder,l.artUV,l.opacity,l.fadeDirection,l.fadeStrength];
test('raising complexity retains the chosen windows across 80 and 100',()=>{
  for(const shape of Array(shapeCount).keys())for(const seed of [0,5,23])for(const poster of [false,true]){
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
  for(let shape=0;shape<shapeCount;shape++){
    const full=build({level:100,shape});
    const cuts=full.filter(l=>l.kind==='photo');
    assert.ok(cuts.length<=8&&full.length<=14);
    assert.ok(cuts.every(l=>l.artUV));
    assert.equal(cuts.length,build({shape}).filter(l=>l.kind==='photo').length+2);
  }
  for(const edition of editions){
    const classic=build({classic:true,edition,level:79});
    assert.ok(classic.length>0&&!classic.some(l=>l.name.startsWith('主景切片')));
  }
});
test('colour and ink leave framing, manual edits and source crops intact',()=>{
  for(const shape of Array(shapeCount).keys())for(const poster of [true,false]){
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
test('print accents stay local and fading is opt-in',()=>{
  const poster=build({poster:true});
  assert.equal(poster.filter(l=>l.split||l.asciiEdge).length,2);
  const split=poster.find(l=>l.split);
  split.split=14;
  applyArtEffects(poster,{signal:false});
  assert.ok(!poster.some(l=>l.split||l.asciiEdge||l.artSignalMark&&!l.hidden));
  applyArtEffects(poster,{signal:true});
  assert.equal(split.split,14);
  assert.ok(!build().some(l=>l.fadeStrength||l.artPrint));
});

test('a shared fade updates photo and paper cuts without shifting layers or losing custom directions',()=>{
  for(let shape=0;shape<shapeCount;shape++)for(const poster of [false,true]){
    const layers=build({shape,poster,level:100,fade:100});
    const core=layers.find(l=>l.artCore);
    assert.ok(core.fadeStrength>0&&core.fadeStrength<100);
    assert.ok(layers.some(l=>l.kind==='paper'&&l.fadeStrength===100));
    if(!poster&&shape>=3)assert.ok(layers.some(l=>l.mask==='circle'&&l.fadeStrength===100));
    assert.ok(layers.every(l=>l.kind!=='type'||!l.fadeStrength));
    core.x+=100;core.fadeDirection='right';
    const before=layers.map(l=>[l.id,l.x,l.y,l.artUV]);
    applyArtFade(layers,0);
    assert.ok(layers.every(l=>!l.fadeStrength));
    assert.deepEqual(layers.map(l=>[l.id,l.x,l.y,l.artUV]),before);
    assert.equal(core.fadeDirection,'right');
  }
});

test('folios grow with density and stay clear of every cut regardless of seed',()=>{
  for(let shape=0;shape<shapeCount;shape++)for(let seed=0;seed<16;seed++){
    const title=level=>build({shape,seed,level}).find(l=>l.kind==='type');
    assert.ok(title(100).h>title(12).h&&title(100).h<=title(12).h*1.25);
    for(const level of [0,12,49,79,80,92,100]){
      const layers=build({shape,seed,level},16),t=layers.at(-1);
      assert.equal(t.kind,'type');
      assert.equal(t.x,600);
      assert.equal(t.align,'center');
      assert.ok(t.y-t.h/4>0&&t.y+t.h/4<800);
      for(const l of layers.slice(0,-1)){
        assert.ok(Math.abs(t.y-l.y)>(t.h+l.h)/4);
      }
    }
  }
});

test('geometry adds print only on peripheral cuts at 70 and up',()=>{
  for(let shape=0;shape<shapeCount;shape++){
    for(const level of [12,40,69,70,81,100]){
      const layers=build({level,shape,seed:5});
      const targets=layers.filter(l=>l.artPrintOn&&l.artPrint);
      assert.equal(targets.length,level<70?0:2);
      if(level<70)continue;
      assert.ok(targets.every(l=>!l.artCore&&l.name.startsWith('边缘拼片')));
      assert.ok(targets.some(l=>l.asciiEdge&&l.asciiFeather&&l.asciiRough));
      assert.ok(targets.some(l=>l.split&&l.echo&&l.trail&&l.paperEdge));
      const before=layers.map(geometry);
      applyArtEffects(layers,{signal:false});
      assert.ok(targets.every(l=>!l.split&&!l.echo&&!l.asciiEdge&&!l.trail&&!l.paperEdge));
      applyArtEffects(layers,{signal:true});
      assert.deepEqual(layers.map(geometry),before);
    }
  }
});

test('multi-photo posters keep every distinct exposure in full across portrait and landscape layouts',()=>{
  for(const aspect of [.55,.75,1,1.5,2])for(let shape=0;shape<shapeCount;shape++)for(let n=2;n<=16;n++){
    const batch=photos.slice(0,n).map((p,i)=>i?p:{...p,image:{width:1200*aspect,height:1200}});
    const layers=composeArt(batch,{...plan,poster:true,shape,level:autoLevel(n)}).layers;
    const frames=layers.filter(l=>l.kind==='photo');
    assert.equal(frames.length,n);
    for(const p of batch){
      const frame=frames.find(l=>l.asset===p.id);
      assert.ok(frame&&!frame.artUV);
      assert.ok(frame.fit==='contain'||Math.abs(frame.w/frame.h-p.image.width/p.image.height)<1e-6);
      assert.ok(frame.x>=frame.w/2&&frame.x+frame.w/2<=1200&&frame.y>=frame.h/4&&frame.y+frame.h/4<=800);
      for(const l of layers.filter(l=>l!==frame&&['photo','type'].includes(l.kind))){
        assert.ok(Math.abs(l.x-frame.x)+.001>=(l.w+frame.w)/2||Math.abs(l.y-frame.y)+.001>=(l.h+frame.h)/4,
          [aspect,shape,n,l.name,frame.name].join('/'));
      }
    }
  }
});
