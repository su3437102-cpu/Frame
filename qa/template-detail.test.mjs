import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDetail,bindDetail,detailFamily} from '../ai-web/colorboard/atelier/template-detail.mjs';
import {buildLilyTemplate,lilyTemplates,rearrangeJournal} from '../ai-web/colorboard/atelier/lily-templates.mjs';
import {gridDefaults,gridLayers,gridStock} from '../ai-web/colorboard/atelier/type-grid.mjs';
import {travelLayers,travelDefaults,styles} from '../ai-web/colorboard/atelier/travel.mjs';
import {soloPlan,subjects,cityTheme,general} from '../ai-web/colorboard/atelier/solo.mjs';

function verify(scene){
  const key=detailFamily(scene);
  assert.ok(key);
  bindDetail(scene);
  const baseline=structuredClone(scene);
  const weight=()=>scene.layers.reduce((s,l)=>s+(l.detailAlpha??1)*(l.detailScale??1),0);
  const high=weight();
  let prev=0;
  for(let value=0;value<=100;value++){
    applyDetail(scene,key,value);
    const mass=weight();
    assert.ok(mass>=prev&&mass>0);
    if(!value)assert.ok(mass<high,scene.style);
    prev=mass;
  }
  assert.deepEqual(scene,baseline);
}
test('all journal mounts keep user edits and the new edition at reduced detail',()=>{
  for(const recipe of lilyTemplates){
    const layers=buildLilyTemplate(recipe,gridStock,{sample:true});
    const scene={style:recipe.id,layers};
    verify(scene);
    const text=layers.find(l=>l.kind==='type');
    Object.assign(text,{hidden:true,opacity:28,text:'手记'});
    applyDetail(scene,'journal',23);
    const alphas=layers.map(l=>l.detailAlpha);
    rearrangeJournal(recipe,layers);
    assert.deepEqual(layers.map(l=>l.detailAlpha),alphas);
    applyDetail(scene,'journal',100);
    assert.equal(text.text,'手记');
    assert.equal(text.hidden,true);
    assert.equal(text.opacity,28);
  }
});
test('whole place names and travel covers keep captions, source order and layout',()=>{
  for(const word of ['札幌','おたる','新千歳','登別','しんちとせ','のぼりべつ'])for(const mode of ['photo','space']){
    const plan={...gridDefaults,mode,word,layout:1};
    verify({style:'glyph',gridPlan:plan,layers:gridLayers(gridStock,plan)});
  }
  for(const [style] of styles){
    const plan={...travelDefaults(),style};
    const scene={style:'travel',travelPlan:plan,layers:travelLayers(gridStock[0],plan)};
    verify(scene);
    applyDetail(scene,'travel',0);
    assert.ok(scene.layers.find(l=>l.travelRole==='title').detailAlpha!==0);
  }
});
test('single subject retains its main exposure and ignores added layers',()=>{
  for(const theme of [cityTheme,{...general,study:subjects[0],accent:subjects[0].accent}]){
    const p=soloPlan(theme,'lead',1,3);
    const scene={style:'journal-smart',journalPlan:p,layers:p.art};
    verify(scene);
    const added={tableAccent:true,kind:'photo',opacity:43};
    scene.layers.push(added);
    applyDetail(scene,'solo',0);
    assert.equal(scene.layers.find(l=>l.name==='主体 · 全貌').detailAlpha,undefined);
    assert.equal(added.detailAlpha,undefined);
  }
});
test('simple smart prints resize with their mounts without cropping',()=>{
  const scene={style:'journal-smart',journalPlan:{rule:'full'},layers:[{kind:'paper'},{kind:'photo'}]};
  verify(scene);
  applyDetail(scene,'smart',42);
  assert.equal(scene.layers[0].detailScale,scene.layers[1].detailScale);
});
