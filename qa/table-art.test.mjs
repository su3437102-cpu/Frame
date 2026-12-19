import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {supper} from '../ai-web/colorboard/atelier/supper.mjs';
import {tableArt,tableNote,tableNotes,applyDoubleRim,rimStyle,rimInks} from '../ai-web/colorboard/atelier/table-art.mjs';

const image=id=>({id,name:id,image:{width:720,height:490}});
const stock=new Map(tableArt.map(a=>[a.id,a]));
test('table art is transparent stock with muted pigment, separate from editable notes',()=>{
  assert.equal(stock.size,41);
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
  applyDoubleRim(layer);
  assert.equal(layer.rimColor,'#718654');
  for(const color of Object.values(rimInks)){
    applyDoubleRim(layer,color);
    assert.deepEqual(layer,{paperEdge:17,rimColor:color,rimStrength:28,rimWave:87,rimTransparency:30,rimPattern:'double'});
  }
});

test('table settings keep the source sequence and place the backing below all dishes',()=>{
  const patterns=new Set();
  for(let count=1;count<=4;count++)for(let seed=0;seed<60;seed++){
    const items=Array.from({length:count},(_,i)=>image('dish'+i));
    const generate=()=>supper(image('room'),items,seed,false).art;
    const art=generate();
    const kinds=a=>a.map(l=>[l.asset,l.text,l.x,l.y,l.w,l.h,l.rotation]);
    assert.deepEqual(kinds(art),kinds(generate()));
    assert.equal(art[0].asset,'room');
    const main=art.find(l=>l.name==="主体 · 全貌");
    if([2,4].includes(seed%6)){
      assert.equal(main.rimPattern,'double');
      assert.equal(main.rimColor,seed%6===2?'#efc34e':'#fffcf2');
      assert(main.paperEdge>0);
      assert(!art.some(l=>["table-gold","table-ivory"].includes(l.asset)));
    }else assert(stock.has(art[2].asset));
    const dishes=art.slice(2).filter(l=>l.kind==='photo'&&!l.tableAccent);
    assert.deepEqual(dishes.map(l=>l.asset).sort(),items.map(i=>i.id));
    assert.equal(dishes.at(-1).name,'主体 · 全貌');
    const decor=art.filter(l=>l.tableAccent&&l.kind==='photo');
    patterns.add(decor.map(l=>l.asset).join('/'));
    assert(decor.length>=2&&decor.length<=6);
    for(const l of decor){
      assert(stock.has(l.asset));
      assert(l.x>=0&&l.x<=1200&&l.y>=0&&l.y<=800);
      assert.equal(l.paperEdge,undefined);
    }
  }
  assert(patterns.size>=6);
});
