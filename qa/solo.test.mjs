import test from 'node:test';
import assert from 'node:assert/strict';
import {subjects,soloPlan,nextLayoutSeed,general,generalExtras,pickExtra} from '../ai-web/colorboard/atelier/solo.mjs';
import {additions} from '../ai-web/colorboard/atelier/journal-stock.mjs';

test('single-subject templates retain one exposure through every editable crop',()=>{
  assert.deepEqual(subjects.map(t=>t.key),['flower','cloud','coffee','food']);
  for(const theme of subjects){
    for(const id of [theme.sample,theme.accent])assert.ok(additions.some(a=>a.id===id));
    for(const aspect of [.35,.82,1.33,2.2,4]){
      const plan=soloPlan(theme,'user',aspect);
      const panes=plan.art.filter(l=>l.windowUV);
      assert.equal(panes.length,6);
      assert.ok(panes.some(l=>l.windowUV.join()==='0,0,1,1'));
      for(const l of panes){
        assert.equal(l.asset,'user');
        const [x,y,w,h]=l.windowUV;
        assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1);
        assert.ok(Math.abs(l.w/l.h-aspect*w/h)<.001);
      }
      assert.equal(plan.art.filter(l=>l.asset===theme.accent).length,1);
    }
  }
});

test('shuffle avoids recent directions and replays a layout without changing the source',()=>{
  let seed=0;
  const history=[],centres=new Set();
  for(let i=0;i<64;i++){
    const next=nextLayoutSeed(seed,history,Math.imul(i,2654435761)>>>0);
    assert.notEqual(next%3,seed%3);
    history.push(seed%6);
    assert.ok(!history.slice(-4).includes(next%6));
    const plan=soloPlan(subjects[0],'photo',.8,next);
    // Each new instance has its own editable layer IDs.
    const contents=p=>p.art.map(({id,...layer})=>layer);
    assert.deepEqual(contents(plan),contents(soloPlan(subjects[0],'photo',.8,next)));
    const hero=plan.art.find(l=>l.name==='主体 · 全貌');
    assert.equal(hero.asset,'photo');
    assert.ok(Math.abs(hero.x*.75-450)<=40);
    assert.ok(hero.y*1.5>=500&&hero.y*1.5<=600);
    assert.ok(hero.h*.75>=741||hero.w*.75>=660);
    assert.ok(hero.paperEdge&&!hero.split&&!hero.trail);
    centres.add([Math.round(hero.x),Math.round(hero.y)].join());
    seed=next;
  }
  assert.ok(centres.size>55);
});

test('subject studies reserve the print edge for the hero and dispersion for one inset',()=>{
  for(const theme of subjects)for(const seed of [0,1,2]){
    const {art}=soloPlan(theme,'user',.84,seed);
    const hero=art.find(l=>l.name==='主体 · 全貌');
    assert.ok(hero.paperEdge>0&&!hero.split&&!hero.trail&&!hero.asciiEdge);
    assert.equal(art.filter(l=>l.split).length,1);
    assert.ok(art.every(l=>!l.trail&&!l.echo));
    assert.ok(art.some(l=>l.name==='错位窄片'&&l.asset===hero.asset));
  }
});

test('general template retains four original sample pairs and an intact central cutout',()=>{
  for(const [i,study] of subjects.entries()){
    assert.ok(generalExtras.includes(study.accent));
    const {art}=soloPlan({...general,study,accent:study.accent,tilt:study.tilt,title:study.title},study.sample,1);
    assert.equal(art.find(l=>l.soloAux).asset,study.accent);
    assert.ok(art.some(l=>l.text==='STUDY   /   0'+(i+1)));
    assert.ok(art.some(l=>l.fineTitle&&l.text===study.title));
    assert.ok(art.find(l=>l.name==='主体 · 全貌').paperEdge);
    assert.equal(art.filter(l=>l.asset===study.sample).length,6);
  }
});

test('general shuffles use real stock, exclude the source and avoid four recent accents',()=>{
  for(const id of generalExtras)assert.ok(additions.some(a=>a.id===id));
  const seen=new Set(),source=subjects[1].sample;
  let history=[];
  for(let seed=1;seed<=100;seed++){
    const accent=pickExtra(seed,source,history);
    assert.equal(accent,pickExtra(seed,source,history));
    assert.ok(!history.includes(accent)&&accent!==source);
    const {art}=soloPlan({...general,accent,tilt:0},source,1.75,seed);
    assert.equal(art.find(l=>l.soloAux).asset,accent);
    assert.equal(art.find(l=>l.name==='主体 · 全貌').asset,source);
    history=[...history.slice(-3),accent];
    seen.add(accent);
  }
  assert.equal(seen.size,generalExtras.length-1);
});

test('general shuffles stay just inside the original exposure across all six directions',()=>{
  const theme={...general,accent:subjects[0].accent,tilt:0};
  for(const aspect of [.35,.8,1441/1500,1,1.52,1.8,4]){
    const hero=seed=>soloPlan(theme,'photo',aspect,seed).art.find(l=>l.name==='主体 · 全貌');
    const base=hero(0);
    for(let seed=1;seed<=6;seed++){
      const layer=hero(seed);
      const scale=layer.w/base.w;
      assert.ok(scale>=.87&&scale<=.976);
      assert.ok(Math.abs(layer.h/base.h-scale)<1e-9);
      assert.ok(Math.abs(layer.x*.75-450)<=40);
      assert.equal(layer.paperEdge,base.paperEdge);
    }
  }
});
