import test from 'node:test';
import assert from 'node:assert/strict';
import {streetPlan} from '../ai-web/colorboard/atelier/street.mjs';
import {subjects,soloPlan} from '../ai-web/colorboard/atelier/solo.mjs';

test('street retains the unfiltered scene and samples six windows within bounds',()=>{
  for(const aspect of [.55,.8,1,1.55,2.45]){
    const analysis={bands:[0,.33,.68,1],points:[[.02,.12],[.9,.59],[.45,.98]],seams:true};
    for(let seed=0;seed<6;seed++){
      const plan=streetPlan('input',aspect,analysis,seed);
      const hero=plan.art.find(l=>l.name==='主体 · 全貌');
      assert.equal(hero.asset,'input');
      assert.equal(hero.fit,'contain');
      assert.ok(!hero.asciiEdge&&!hero.split);
      assert.equal(plan.art.filter(l=>l.soloAux).length,3);
      assert.equal(plan.art.filter(l=>l.asciiEdge).length,1);
      for(const [x,y,w,h] of [...plan.details,...plan.extras]){
        assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1&&y+h<=1);
      }
    }
  }
});
test('each subject retains its main image across three distinct arrangements',()=>{
  for(const subject of subjects){
    const plans=[0,1,2].map(n=>soloPlan(subject,'source',1,n));
    const centres=plans.map(p=>p.art.find(l=>l.name==='主体 · 全貌'));
    assert.equal(new Set(centres.map(l=>l.x)).size,3);
    assert.ok(centres.every(l=>l.asset==='source'&&!l.asciiEdge));
    assert.ok(plans.every(p=>p.art.some(l=>l.soloAux)&&p.art.filter(l=>l.asciiEdge&&l.asciiFeather>0).length===2));
  }
});
