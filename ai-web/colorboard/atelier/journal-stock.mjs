import {lilyPhotoLibrary,lilySamples} from './lily-photo-pack.mjs';

export const additions=[
 ['solo-cloud.webp','云层','cutout'],['solo-moon.webp','月色'],['solo-cup.webp','奶泡咖啡','cutout'],
 ['solo-bean.webp','咖啡豆','cutout'],['solo-berry.webp','草莓','cutout'],
 ['specimen-B.webp','蓝花','cutout'],['specimen-T.webp','白三叶','cutout'],['specimen-D.webp','帝王蝶','cutout'],
 ['petals.png','白花','cutout'],['night-fern.png','蕨叶','cutout'],
 ['notepad-source.png','方格线圈本','cutout'],['cd-source.png','虹彩光盘','cutout'],
 ['earbud-left-cutout.webp','左耳塞','cutout'],['earbud-right-cutout.webp','右耳塞','cutout'],
 ['white-lily-cc0.jpg','手捧白花'],['white-dress-meadow-1280.jpg','草甸白裙'],
 ['night-fern.jpg','暗光蕨叶'],['forest-trail-960.jpg','林间晨光'],
 ['notepad-source.jpg','桌上笔记本'],['cd-source.jpg','光盘原片']
].map(([file,name,kind='source'])=>({id:'journal-stock-'+file,name,kind,file:'lily-real/'+file}));

const fallback={
 'meadow-dress':'white-dress-meadow-1280.jpg','forest-page':'forest-trail-960.jpg',
 'wooded-path':'forest-trail-960.jpg','forest-diptych':'forest-trail-960.jpg',
 'fern-floor':'night-fern.jpg','lily-in-grass':'white-lily-cc0.jpg',
 'lily-outfit':'white-dress-meadow-1280.jpg','lily-cradle':'white-lily-cc0.jpg',
 'lily-field':'white-dress-meadow-1280.jpg','lily-hand':'white-lily-cc0.jpg',
 'lily-close':'white-lily-cc0.jpg','grass-shadow':'night-fern.jpg',
 'clock-scene':'white-lily-cc0.jpg','lily-floating':'petals.png'
};
export function resolveStock(id,images){
 if(images.has(id))return id;
 const file=fallback[id.slice('lily-media-'.length)];
 return file?'journal-stock-'+file:id;
}
// Preserve intentional repeats from the private originals. Only diversify public substitutes.
export function stockResolver(images){
 const seen=new Set();
 const palette=['night-fern.jpg','forest-trail-960.jpg','white-lily-cc0.jpg','white-dress-meadow-1280.jpg',
   'notepad-source.jpg','cd-source.jpg'].map(file=>'journal-stock-'+file);
 palette.splice(1,0,'lily-media-fern-bright');
 palette.push('lily-media-phone-frame');
 return id=>{
   let value=resolveStock(id,images);
   if(!images.has(id)&&seen.has(value)&&palette.includes(value)){
     value=palette.find(key=>!seen.has(key)&&images.has(key))||value;
   }
   seen.add(value);
   return value;
 };
}
export function fillJournal(id,inputs,images){
 let cursor=0;
 const stock=stockResolver(images);
 const samples=lilySamples.get(id);
 const photos=samples.map((slot,index)=>{
   const prop=slot.kind==='cutout';
   // Save enough slots for extra user photographs before inserting optional props.
   if(!prop || inputs.length-cursor>=samples.length-index)
     if(cursor<inputs.length)return images.get(inputs[cursor++]);
   return images.get(stock(slot.id));
 });
 return {photos,extra:inputs.length-cursor};
}
export function materialGroups(images){
 const stock=[...lilyPhotoLibrary,...additions].map(a=>images.get(a.id)).filter(Boolean);
 return {
  props:stock.filter(a=>a.kind==='cutout'),
  paper:stock.filter(a=>a.id.startsWith('lily-media-paper-') && a.kind!=='cutout'),
  full:stock.filter(a=>a.kind!=='cutout'&&!a.id.startsWith('lily-media-paper-'))
 };
}

// Private packs are local to the current browser origin and never fetched from a CDN.
export function localPack(records){
 return new Promise((resolve,reject)=>{
   const req=indexedDB.open('framelab-journal-materials',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('packs');
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
     const db=req.result;
     const tx=db.transaction('packs',records?'readwrite':'readonly');
     const store=tx.objectStore('packs');
     const action=records?store.put(records,'private'):store.get('private');
     tx.oncomplete=()=>{db.close();resolve(action.result)};
     tx.onabort=()=>{db.close();reject(tx.error)};
   };
 });
}
