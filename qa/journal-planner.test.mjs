import test from 'node:test';
import assert from 'node:assert/strict';
import {journalPlans, validatePlan, validateRules} from '../ai-web/colorboard/atelier/journal-planner.mjs';
import {references, rules} from '../ai-web/colorboard/atelier/journal-rules.mjs';
import {strongJournalMask} from '../ai-web/colorboard/atelier/extract.mjs';

const inputs = ratios=>ratios.map((aspect,index)=>({id:'p'+index,aspect,detail:index*2}));

test('two and five photos preserve every image; seed is reproducible and has variety',()=>{
  for (const photos of [inputs([1.5,.8]),inputs([1.5,.8,2,.55,1])]) {
    const choices = journalPlans(photos,17);
    assert(choices.length>=2);
    assert.deepEqual(choices,journalPlans(photos,17));
    assert(choices.every(plan=>validatePlan(plan,photos)));
    assert(new Set(Array.from({length:128},(_,seed)=>journalPlans(photos,seed)[0].rule)).size>1);
  }
  const portraits=inputs([.7,.8]), landscapes=inputs([1.7,1.8]);
  const axis = list=>journalPlans(list,17).find(plan=>plan.rule==='axis').layers;
  assert(Math.abs(axis(portraits)[0].rect[0]-axis(portraits)[1].rect[0])>300);
  assert(Math.abs(axis(landscapes)[0].rect[1]-axis(landscapes)[1].rect[1])>300);
});

test('an extra reference adds structure using only rule data and does not leak to other inputs',()=>{
  const library = {version:2,records:[...references.records,{id:'reference-eight',source:'synthetic test',
    rights:'reference-only',enabled:true,observed:'narrow vertical prints alternate edges',
    inferred:'short portrait series benefits from stagger'}]};
  const pack = {version:2,items:[...rules.items,{id:'portrait-stack',source:'reference-eight',enabled:true,
    primitive:'stagger',min:2,max:2,orientation:'portrait',weight:1}]};
  const eligible = journalPlans(inputs([.7,.8]),8,{library,pack});
  assert.equal(eligible.length,journalPlans(inputs([.7,.8]),8).length+1);
  assert(!journalPlans(inputs([1.7,.8]),8,{library,pack}).some(plan=>plan.rule==='portrait-stack'));
  assert.throws(()=>validateRules(library,{...pack,items:[{...pack.items[0],run:'();'}]}));
});

test('unsafe JSON and plans dropping photos fail closed',()=>{
  const photos = inputs([1.5,.8]);
  const [valid] = journalPlans(photos,9);
  for (const change of [{sourceId:'unknown'},{rect:[0,0,900,1200]},{rotation:30},{mask:'alpha'}]) {
    assert(!validatePlan({...valid,layers:[{...valid.layers[0],...change},valid.layers[1]]},photos));
  }
  assert(!validatePlan({...valid,layers:valid.layers.slice(1)},photos));
});

test('foreground fixture reserves its own bounds and failure generates intact photo plans',()=>{
  const photos=inputs([1.5,.8]);
  const [base] = journalPlans(photos,22);
  const subject={id:'p1',ref:'fixture-alpha',aspect:.8};
  const foreground=journalPlans(photos,22,{subject}).find(plan=>plan.foreground);
  assert(foreground && validatePlan(foreground,photos));
  assert(!validatePlan({...foreground,foreground:{...foreground.foreground,rotation:24}},photos));
  assert(!validatePlan({...foreground,foreground:{...foreground.foreground,rect:foreground.layers[0].rect}},photos));
  assert(!base.foreground && base.layers.length===2 && validatePlan(base,photos));
  assert(!strongJournalMask(new Float32Array(200).fill(.5)));
  assert(strongJournalMask(new Float32Array(200).fill(.95,0,75)));
});
