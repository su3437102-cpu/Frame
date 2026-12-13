import test from 'node:test';
import assert from 'node:assert/strict';
import {compositions,validStudy} from '../ai-web/colorboard/atelier/composition.mjs';
import {journalPlans} from '../ai-web/colorboard/atelier/journal-planner.mjs';
import {studies} from '../ai-web/colorboard/atelier/studies.mjs';
const photos=n=>Array.from({length:n},(_,i)=>({id:'s'+i,aspect:1+i/5,detail:i}));
test('seven studies preserve inputs and provide full-frame fallback',()=>{
 for(let n=1;n<=7;n++){
 const inputs=photos(n);
 assert(journalPlans(inputs,3).length);
 const plans=compositions(inputs,3);
 assert.equal(plans.length,[0,2,0,3,0,0,1,1][n]);
 for(const p of plans)assert(validStudy(p,inputs));
 }
});
test('additional two-photo study uses data alone',()=>{
 const pack=structuredClone(studies);
 pack.records.push({enabled:true,id:'fixture',count:2,parts:['blur','caption','banner'],roles:[0,0,1]});
 assert.equal(compositions(photos(2),7,pack).length,1);
 assert.equal(compositions(photos(3),7,pack).length,3);
 assert.equal(compositions(photos(2),7).length,0);
});
test('composition rank responds to seed and aspect',()=>{
 const ids=(p,s)=>compositions(p,s).map(plan=>plan.rule).join();
 const a=photos(3), b=a.map(p=>({...p,aspect:0.45}));
 const seeds=Array.from({length:50},(_,i)=>i);
 assert(seeds.some(i=>ids(a,i)!==ids(b,i)));
 assert(new Set(seeds.map(i=>ids(a,i))).size>1);
});
