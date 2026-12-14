import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {additions,materialGroups,resolveStock,fillJournal} from '../ai-web/colorboard/atelier/journal-stock.mjs';
import {lilyPhotoLibrary,lilySamples} from '../ai-web/colorboard/atelier/lily-photo-pack.mjs';
import {studies,stockStudies} from '../ai-web/colorboard/atelier/studies.mjs';
import {compositions,validStudy} from '../ai-web/colorboard/atelier/composition.mjs';
const shared=[...lilyPhotoLibrary.filter(p=>!p.privateSample),...additions];
const images=new Map(shared.map(p=>[p.id,p]));
test('every bundled material exists and no restricted original is served',()=>{
 for(const a of [...lilyPhotoLibrary,...additions]){
   assert.equal(existsSync(new URL('../ai-web/colorboard/atelier/assets/'+a.file,import.meta.url)),!a.privateSample,a.file);
   assert(images.has(resolveStock(a.id,images)));
 }
 assert.deepEqual(Object.values(materialGroups(images)).map(items=>items.length),[20,3,9]);
});
test('all seven journals preserve input priority and use available stock for empty roles',()=>{
 for(const [id,slots] of lilySamples){
   for(let n=0;n<=9;n++){
     const ids=Array.from({length:n},(_,i)=>'input'+i);
     const assets=new Map([...images,...ids.map(key=>[key,{id:key}])]);
     const {photos,extra}=fillJournal(id,ids,assets);
     assert.equal(photos.length,slots.length);
     assert(photos.every(p=>assets.has(p.id)));
     assert.deepEqual(photos.map(p=>p.id).filter(k=>ids.includes(k)),ids.slice(0,slots.length));
     assert.equal(extra,Math.max(0,n-slots.length));
   }
 }
});
test('stock-assisted smart layouts retain every input and resolve private roles locally',()=>{
 for(let n=2;n<=5;n++){
   const inputs=Array.from({length:n},(_,i)=>({id:'input'+i,aspect:1,alphaFraction:0}));
   const plans=compositions(inputs,21,{...studies,records:stockStudies});
   assert(plans.length);
   for(const plan of plans){
     for(const l of plan.art)if(l.asset&&!l.asset.startsWith('input')){
       l.asset=resolveStock(l.asset,images);
       assert(images.has(l.asset));
     }
     assert(validStudy(plan,inputs));
   }
 }
});
test('public album does not repeat substitutes across the seven supporting prints',()=>{
 const library=new Map(images);
 library.set('mine',{id:'mine'});
 const {photos}=fillJournal('lily-disc',['mine'],library);
 assert.equal(new Set(photos.map(p=>p.id)).size,9);
});
