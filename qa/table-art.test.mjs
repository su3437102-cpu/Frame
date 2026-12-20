import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {contours,sketchPasses} from '../ai-web/colorboard/atelier/rim-sketch.mjs';
import {supper} from '../ai-web/colorboard/atelier/supper.mjs';
import {tableArt,trayArt,tableNote,tableNotes,applyDoubleRim,rimStyle,rimInks} from '../ai-web/colorboard/atelier/table-art.mjs';

const image=id=>({id,name:id,image:{width:720,height:490}});
const stock=new Map(tableArt.map(a=>[a.id,a]));
test('table art is transparent stock with muted pigment, separate from editable notes',()=>{
  assert.equal(stock.size,50);
  const newIds=['espresso','croissant','moka','cake','machine','fork-spoon','flan','fish','donut'];
  assert.deepEqual(trayArt.slice(0,newIds.length).map(a=>a.id),newIds.map(id=>'table-'+id));
  for(const a of trayArt.slice(0,newIds.length)){
    const png=readFileSync(new URL('../ai-web/colorboard/atelier/assets/'+a.file,import.meta.url));
    assert.equal(png[25],6); // RGBA
    assert.equal(png.readUInt32BE(16)/png.readUInt32BE(20),a.ratio);
  }
  assert.equal(trayArt.length,41);
  assert.equal(new Set(trayArt.map(a=>a.id)).size,41);
  for(const a of tableArt){
    assert(existsSync(new URL('../ai-web/colorboard/atelier/assets/'+a.file,import.meta.url)));
    assert.equal(a.kind,'cutout');
    assert(a.ratio>0);
    assert.equal(a.inkFilter,['table-ivory','table-trio','table-pop'].includes(a.id)?'':'saturate(80%)');
  }
  for(const n of tableNotes)assert.equal(tableNote(n).kind,'type');
});
test('double rim colour is independent of shape, pressure and width',()=>{
  for(const legacy of ['double-gold','double-white','double'])assert.equal(rimStyle(legacy),'double');
  const layer={paperEdge:17,rimColor:'#718654',rimStrength:28,rimWave:87,rimTransparency:30};
  applyDoubleRim(layer,undefined,42);
  assert.equal(layer.rimColor,'#718654');
  for(const color of Object.values(rimInks)){
    applyDoubleRim(layer,color);
    assert.deepEqual(layer,{paperEdge:17,rimColor:color,rimStrength:28,rimWave:87,rimTransparency:30,rimPattern:'double',rimSeed:42});
  }
});

test('sketch follows concavities and separate islands, with fixed pressure for a saved seed',()=>{
  const outside=new Uint8Array(64*32).fill(1);
  for(let y=4;y<25;y++){
    for(let x=4;x<25;x++)if(x<14||y>12)outside[y*64+x]=0;
    for(let x=32;x<52;x++)outside[y*64+x]=0;
  }
  const paths=contours(outside,64);
  assert.equal(paths.length,2);
  assert(paths[0].some(p=>p.x===14&&p.y===13));
  const variants=Array.from({length:50},(_,seed)=>sketchPasses(seed));
  assert.deepEqual(variants[23],sketchPasses(23));
  assert.equal(new Set(variants.map(a=>a.length)).size,3);
  assert.equal(new Set(variants.map(a=>a[0].start)).size,50);
  assert(variants.every(a=>a[0].weight>a[1].weight&&a.slice(2).every(s=>s.length<.4)));
});

test('table settings keep the source sequence and place the backing below all dishes',()=>{
  const patterns=new Set(),seen=new Set();
  const active=new Set(trayArt.map(a=>a.id));
  for(let count=1;count<=4;count++)for(let seed=0;seed<60;seed++){
    const items=Array.from({length:count},(_,i)=>image('dish'+i));
    const generate=()=>supper(image('room'),items,seed,false).art;
    const art=generate();
    const kinds=a=>a.map(l=>[l.asset,l.text,l.x,l.y,l.w,l.h,l.rotation,l.rimSeed]);
    assert.deepEqual(kinds(art),kinds(generate()));
    assert.equal(art[0].asset,'room');
    const main=art.find(l=>l.name==="主体 · 全貌");
    if([2,4].includes(seed%6)){
      assert.equal(main.rimPattern,'double');
      assert.equal(main.rimColor,seed%6===2?'#efc34e':'#fffcf2');
      assert(main.paperEdge>0);
      const rims=art.filter(l=>l.rimPattern==='double');
      assert.equal(rims.length,Math.min(count,2));
      assert(rims.every(l=>Number.isInteger(l.rimSeed)));
      assert.equal(new Set(rims.map(l=>l.rimSeed)).size,rims.length);
      assert(!art.some(l=>["table-gold","table-ivory"].includes(l.asset)));
    }else assert(stock.has(art[2].asset));
    const dishes=art.slice(2).filter(l=>l.kind==='photo'&&!l.tableAccent);
    assert.deepEqual(dishes.map(l=>l.asset).sort(),items.map(i=>i.id));
    assert.equal(dishes.at(-1).name,'主体 · 全貌');
    const decor=art.filter(l=>l.tableAccent&&l.kind==='photo');
    patterns.add(decor.map(l=>l.asset).join('/'));
    assert(decor.length>=2&&decor.length<=6);
    for(const l of decor){
      assert(active.has(l.asset));
      seen.add(l.asset);
      if(trayArt.slice(0,9).some(a=>a.id===l.asset))assert.equal(l.blend,'screen');
      assert(l.x>=0&&l.x<=1200&&l.y>=0&&l.y<=800);
      assert.equal(l.paperEdge,undefined);
    }
  }
  assert(patterns.size>=6);
  for(const item of trayArt.slice(0,9))assert(seen.has(item.id),item.id);
});
