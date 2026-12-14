import test from 'node:test';
import assert from 'node:assert/strict';
import {printPlans} from '../ai-web/colorboard/atelier/print-plans.mjs';
import {validStudy} from '../ai-web/colorboard/atelier/composition.mjs';
import {finishStock} from '../ai-web/colorboard/atelier/print-edge.mjs';

test('journal print studies retain each user image once and keep typography separate',()=>{
  for(let n=1;n<=5;n++){
    const photos=Array.from({length:n},(_,i)=>({id:'source-'+i,aspect:i%2?.62:1.6}));
    for(const seed of [21,22]){
      const plans=printPlans(photos,seed);
      assert.equal(plans.length,3);
      for(const plan of plans){
        assert.ok(validStudy(plan,photos));
        for(const p of photos)assert.equal(plan.art.filter(l=>l.asset===p.id).length,1);
        assert.ok(plan.art.some(l=>l.textPath));
        assert.equal(plan.art.filter(l=>l.asciiEdge).length,1);
      }
    }
  }
});

test('only transparent stock receives finishing defaults',()=>{
  const disc={asset:'lily-media-disc-photo',kind:'photo',mask:'rect'};
  assert.deepEqual(finishStock({...disc},{kind:'photo'}),disc);
  assert.equal(finishStock({...disc},{kind:'cutout'}).paperEdge,7);
  assert.equal(finishStock({...disc},{kind:'cutout'}).asciiEdge,true);
});

import {bloomPlan} from '../ai-web/colorboard/atelier/bloom.mjs';
test('Afterimage keeps original sources, registration lines and decorations separate',()=>{
  for(let n=1;n<=5;n++){
    const photos=Array.from({length:n},(_,i)=>({id:'user-'+i,aspect:n%2?.65:1.6}));
    const [plan]=bloomPlan(photos,32);
    assert.ok(validStudy(plan,photos));
    for(const p of photos)assert.equal(plan.art.filter(l=>l.asset===p.id).length,1);
    assert.ok(plan.art.some(l=>l.registration));
    assert.ok(plan.art.some(l=>l.scan&&l.asciiEdge));
    assert.equal(plan.art.filter(l=>l.screenDots).length,1);
  }
});
