import {references, rules} from './journal-rules.mjs';

const width = 900, height = 1200;
const primitives = ['lead','axis','stagger','foreground'];
const allowed = ['id','source','enabled','primitive','min','max','weight','orientation'];

export function validateRules(library, pack) {
  const validVersion = value => Number.isSafeInteger(value) && value > 0;
  if (!validVersion(library.version) || !validVersion(pack.version) ||
      !Array.isArray(library.records) || !Array.isArray(pack.items)) throw Error('规则包版本无效');
  const ids = new Set();
  for (const record of library.records) {
    if (['id','source','observed','inferred'].some(key=>typeof record[key]!=='string' || !record[key]) ||
        ids.has(record.id) || !['reference-only','output-allowed'].includes(record.rights) ||
        typeof record.enabled !== 'boolean') throw Error('参考记录无效');
    ids.add(record.id);
  }
  const ruleIds = new Set();
  for (const rule of pack.items) {
    if (Object.keys(rule).some(key=>!allowed.includes(key)) || typeof rule.id!=='string' || ruleIds.has(rule.id) ||
        !ids.has(rule.source) || typeof rule.enabled!=='boolean' || !primitives.includes(rule.primitive) ||
        !Number.isInteger(rule.min) || !Number.isInteger(rule.max) || rule.min<2 || rule.max>5 || rule.min>rule.max ||
        !Number.isFinite(rule.weight) || rule.weight<=0 || rule.weight>4 ||
        ![undefined,'landscape','portrait'].includes(rule.orientation)) throw Error('排版规则无效');
    ruleIds.add(rule.id);
  }
}

export function analyzeJournalPhoto(asset) {
  const image = asset.image;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  ctx.drawImage(image,0,0,32,32);
  const pixels = ctx.getImageData(0,0,32,32).data;
  let light = 0, detail = 0, transparent=0;
  const signature = new Array(16).fill(0);
  for (let i=0;i<pixels.length;i+=4) {
    const value = .2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];
    if(pixels[i+3]<32) transparent++;
    light += value;
    const offset = i/4;
    signature[Math.floor(offset/256)*4+Math.floor((offset%32)/8)] += value/64;
    if (i%128) detail += Math.abs(pixels[i]-pixels[i-4]);
  }
  return {id:asset.id, aspect:image.naturalWidth/image.naturalHeight || image.width/image.height,
    alphaFraction:transparent/1024,light:light/1024, detail:detail/1024, signature};
}

function fit(photo, [x,y,w,h], role, z) {
  const actualWidth = Math.min(w,h*photo.aspect);
  const actualHeight = actualWidth/photo.aspect;
  return {sourceId:photo.id, role, rect:[x+(w-actualWidth)/2,y+(h-actualHeight)/2,actualWidth,actualHeight],
    rotation:0, z, fit:'contain', crop:[0,0,1,1], mask:'rect'};
}

export function validatePlan(plan, photos) {
  const ids = new Set(photos.map(photo=>photo.id));
  if (!Array.isArray(plan.layers) || plan.layers.length !== ids.size) return false;
  const used = new Set(), order = new Set();
  for (const layer of plan.layers) {
    if (!ids.has(layer.sourceId) || used.has(layer.sourceId) || !Number.isInteger(layer.z) || order.has(layer.z) ||
        layer.rotation!==0 || layer.fit!=='contain' || layer.mask!=='rect' ||
        JSON.stringify(layer.crop)!=='[0,0,1,1]' || layer.rect?.length!==4 || !layer.rect.every(Number.isFinite)) return false;
    const [x,y,w,h] = layer.rect;
    if (x<0 || y<0 || w<=0 || h<=0 || x+w>width || y+h>height) return false;
    used.add(layer.sourceId);
    order.add(layer.z);
  }
  const disjoint=(a,b)=>{
    const [x,y,w,h]=a.rect, [u,v,s,t]=b.rect;
    return x+w<=u+.001 || u+s<=x+.001 || y+h<=v+.001 || v+t<=y+.001;
  };
  if (plan.foreground) {
    const {sourceId,ref,rect,rotation,z}=plan.foreground;
    if (!ids.has(sourceId) || typeof ref!=='string' || !ref || rotation!==0 || !Number.isInteger(z) ||
        z<=Math.max(...order) || rect?.length!==4 || !rect.every(Number.isFinite)) return false;
    const [x,y,w,h]=rect;
    if (x<0 || y<0 || w<=0 || h<=0 || x+w>width || y+h>height ||
        !plan.layers.every(layer=>disjoint(layer,plan.foreground))) return false;
  }
  return plan.layers.every((a,index)=>plan.layers.slice(index+1).every(b=>disjoint(a,b)));
}

function arrange(photos, primitive) {
  const gap = 24, pad = 64, span = width-2*pad, depth = height-2*pad;
  if (primitive==='axis' && photos.every(photo=>photo.aspect<1)) {
    return photos.map((photo,i)=>fit(photo,[pad+i*(span+gap)/2,pad,(span-gap)/2,depth],'pair',i));
  }
  const axis = primitive==='axis';
  const stagger = primitive==='stagger';
  const columns = stagger ? 1 : axis ? 1 : Math.min(2,photos.length-1);
  const leadHeight = axis ? (depth-gap)/2 : depth*(stagger ? .38 : .56);
  const rows = Math.ceil((photos.length-1)/columns);
  const rowHeight = (depth-leadHeight-gap*rows)/rows;
  return photos.map((photo,i)=>{
    if (!i) return fit(photo,[pad,pad,span,leadHeight],axis?'pair':'hero',i);
    const row = Math.floor((i-1)/columns);
    const column = (i-1)%columns;
    const cell = (span-gap*(columns-1))/columns;
    const x = stagger ? pad+(row%2)*span*.23 : pad+column*(cell+gap);
    return fit(photo,[x,pad+leadHeight+gap+row*(rowHeight+gap),stagger?span*.77:cell,rowHeight],
      axis?'pair':'detail',i);
  });
}

function random(seed, key) {
  let value = seed | 0;
  for (const char of key) value = Math.imul(value ^ char.charCodeAt(0),16777619);
  value = Math.imul(value ^ value>>>16,0x7feb352d);
  value = Math.imul(value ^ value>>>15,0x846ca68b);
  return ((value ^ value>>>16)>>>0)/4294967296;
}

export function journalPlans(photos, seed, {library=references, pack=rules, subject}={}) {
  validateRules(library,pack);
  if (photos.length<1 || photos.length>7 || new Set(photos.map(p=>p.id)).size!==photos.length ||
      photos.some(p=>typeof p.id!=='string' || !Number.isFinite(p.aspect) || p.aspect<=0) ||
      !Number.isSafeInteger(seed)) return [];
  if(photos.length===1 || photos.length>5){
    const layers=photos.length===1?[fit(photos[0],[64,64,772,1072],'lead',0)]:arrange(photos,'lead');
    const plan={schema:1,analyzer:1,references:library.version,rules:pack.version,seed,rule:'full',layers,score:1};
    // Keep a choice even with one photo or a full roll. All frames
    // contain the original; the two alternatives change the margins
    // or move the lead shot to a side column.
    const single=photos.length===1;
    const editions=single?[[52,64,653,796],[197,312,651,820]]:[false,true];
    const alternatives=editions.map(frame=>({...plan,layers:photos.map((photo,i)=>{
      if(single)return fit(photo,frame,'lead',0);
      const lead=frame?i===photos.length-1:i===0;
      const k=frame?i:i-1;
      const box=lead?[frame?466:48,56,386,1088]:
        [(frame?48:466)+200*(k%2),56+370*Math.floor(k/2),184,348];
      return fit(photo,box,lead?'hero':'detail',i);
    })}));
    return [plan,...alternatives].filter(p=>validatePlan(p,photos));
  }
  const ordered = [...photos].sort((a,b)=>(b.detail||0)-(a.detail||0));
  const similar = photos.length===2 && photos.every(photo=>photo.signature?.length===16) &&
    photos[0].signature.reduce((sum,value,i)=>sum+Math.abs(value-photos[1].signature[i]),0)/16 < 8;
  const enabled = new Set(library.records.filter(record=>record.enabled).map(record=>record.id));
  const seen = new Set();
  return pack.items.filter(rule=>rule.enabled && enabled.has(rule.source) && photos.length>=rule.min &&
      photos.length<=rule.max && (rule.primitive!=='foreground' || subject) && (!rule.orientation || photos.every(photo=>
        rule.orientation==='portrait'?photo.aspect<1:photo.aspect>=1)))
    .map(rule=>{
      const foreground = rule.primitive==='foreground' && subject;
      let layers = arrange(rule.primitive==='axis'?photos:ordered,foreground?'lead':rule.primitive);
      const extra = foreground ? {foreground:{...fit(subject,[305,840,290,295],'foreground',layers.length),
        ref:subject.ref}} : {};
      if (foreground) layers = layers.map(layer=>({...layer,rect:layer.rect.map((n,i)=>i===0?135+n*.7:n*.7)}));
      const fill = layers.reduce((sum,{rect})=>sum+rect[2]*rect[3],0)/(width*height);
      return {schema:1, analyzer:1, references:library.version, rules:pack.version, seed,
        rule:rule.id, layers, ...extra, score:fill + .18*rule.weight + (similar && rule.primitive==='axis'?.32:0) +
          .55*random(seed,rule.id)};
    }).sort((a,b)=>b.score-a.score || a.rule.localeCompare(b.rule))
    .filter(plan=>{
      const signature=JSON.stringify([plan.layers,plan.foreground]);
      if (seen.has(signature) || !validatePlan(plan,photos)) return false;
      seen.add(signature);
      return true;
    });
}
