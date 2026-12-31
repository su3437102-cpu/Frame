import {studies,anchors,transparentRoles} from './studies.mjs';
import {editorialParts} from './lily-editorial.mjs';
import {graphicParts} from './lily-graphic.mjs';
import {buildLilyTemplate} from './lily-templates.mjs';
import {lilyPhotoLibrary,lilyMediaById} from './lily-photo-pack.mjs';

const parts = new Map(Object.entries({...editorialParts,...graphicParts}));
import {additions} from './journal-stock.mjs';
const props = new Set([...lilyPhotoLibrary,...additions].map(p=>p.id));
export function validStudy(plan,photos){
 const ids = new Set(photos.map(p=>p.id));
 if(!plan?.art?.length || !plan.art.every(l=>[l.x,l.y,l.w,l.h,l.rotation].every(Number.isFinite)
    && l.w>0 && l.h>0 && l.x>=0 && l.x<=1200 && l.y>=0 && l.y<=800 &&
    (l.kind!=='photo'||ids.has(l.asset)||props.has(l.asset)))) return false;
 return photos.every(p=>plan.art.some(l=>l.asset===p.id));
}
export function compositions(photos,seed,pack=studies){
 const out=[];
 for(const r of pack.records){
  if(!r.enabled || r.count!==photos.length || !r.parts.every(k=>parts.has(k)) ||
   !r.roles.every(i=>lilyMediaById.has(i)||(Number.isInteger(i)&&i>=0&&i<photos.length))) continue;
  const assigned=r.roles.map(i=>lilyMediaById.get(i)??photos[i]);
  if(r.parts.some(k=>assigned[transparentRoles[k]]?.alphaFraction<.02))continue;
  const art=buildLilyTemplate({build:tools=>r.parts.reduce((layers,k)=>{
    const block=parts.get(k)(tools);
    const constraint=anchors[k];
    if(constraint && layers.length){
     const [parent,dx,dy,ratio]=constraint;
     const base=layers[parent], item=block[0];
     const source=photos.find(p=>p.id===item.asset);
     const width=base.w*ratio;
     item.x=base.x+dx*base.w;
     item.y=base.y+dy*base.h/2;
     item.h*=width/item.w;
     item.w=width;
     if(source && item.fit==='cover'){
       item.h=Math.min(item.h*1.06,Math.max(item.h*.94,width/source.aspect));
     }
    }
    return layers.concat(block.map(l=>({...l,journalPart:k})));
  },[])},assigned,{sample:true});
  // Avoid changing the established reading order. Use crop pressure to rank alternatives.
  const penalty=art.reduce((total,l)=>{
   const p=photos.find(p=>p.id===l.asset);
   return total+(p?Math.abs(Math.log(p.aspect*l.h/l.w)):0);
  },0)/assigned.length;
  const plan={schema:2,analyzer:1,rules:pack.version,seed,rule:r.id,art,
   score:1/(1+penalty)+Math.sin(seed+r.parts.length*17+r.id.length)*.2};
  if(validStudy(plan,photos)) out.push(plan);
 }
 return out.sort((a,b)=>b.score-a.score);
}
