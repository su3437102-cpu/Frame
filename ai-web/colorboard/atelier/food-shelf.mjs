import {traceRim,localRegion} from './plates.mjs';
import {createCutoutEngine} from './extract.mjs';

async function dish(image,uv){
 const [x,y,w,h]=uv, c=document.createElement('canvas');
 const scale=Math.min(1,1400/(w*image.width));
 c.width=Math.round(image.width*w*scale);c.height=Math.round(image.height*h*scale);
 const g=c.getContext('2d');
 traceRim(image,uv).forEach(([u,v],i)=>i?g.lineTo(u*c.width,v*c.height):g.moveTo(u*c.width,v*c.height));
 g.closePath();g.clip();
 g.drawImage(image,x*image.width,y*image.height,w*image.width,h*image.height,0,0,c.width,c.height);
 return new Promise(resolve=>c.toBlob(resolve));
}

// Trim phone chrome only when two broad horizontal cuts enclose a photograph.
function content(image){
 const c=document.createElement('canvas'),g=c.getContext('2d');
 c.width=160;c.height=Math.round(160*image.height/image.width);
 if(c.height<290||c.height>500)return image;
 g.drawImage(image,0,0,c.width,c.height);
 const data=g.getImageData(0,0,c.width,c.height).data;
 const edges=[];
 for(let y=2;y<c.height-2;y++){
  let votes=0;
  for(let x=0;x<c.width;x++){
   const i=(y*160+x)*4;
   if(Math.abs(data[i-640]-data[i+640])+Math.abs(data[i-639]-data[i+641])+Math.abs(data[i-638]-data[i+642])>75)votes++;
  }
  if(votes>120)edges.push(y);
 }
 const top=edges.filter(y=>y<c.height*.28).pop(),bottom=edges.find(y=>y>c.height*.68);
 if(!top||!bottom)return image;
 const y=(top+1)*image.height/c.height,h=(bottom-top-2)*image.height/c.height;
 c.width=image.width;c.height=Math.round(h);g.drawImage(image,0,y,image.width,h,0,0,c.width,c.height);
 return c;
}

export function foodShelf({signal,canvas,prepare,place,detect}){
 const found=new WeakMap();
 let queue=Promise.resolve(),drag,visible;
 const type='application/x-frame-food';
 canvas.addEventListener('dragover',e=>{
  if(drag&&e.dataTransfer.types.includes(type)){e.preventDefault();e.dataTransfer.dropEffect='copy'}
 });
 canvas.addEventListener('drop',e=>{
  if(!drag||e.dataTransfer.getData(type)!==drag.id)return;
  e.preventDefault();e.stopPropagation();place(drag,e);drag=null;
 });
 function scan(a){
  const record={items:[],pending:true};found.set(a,record);
  queue=queue.then(async()=>{
   signal.throwIfAborted();
   const add=async(blob,label)=>{
    if(!blob)return;
    record.items.push(await prepare(blob,label+' · '+a.name));
    visible?.();
   };
   const {extra,uv}=detect(a);
   if(uv==='transparent'){record.items.push(a);return}
   for(const rim of extra)if(rim===extra[0]||rim[2]>=.4)await add(await dish(a.image,rim),'餐盘');
   const controller=new AbortController();
   try{
    const model=createCutoutEngine(AbortSignal.any([signal,controller.signal]));
    const src=content(a.image);
    // Probe open space beside the dishes where small cups and flatware get lost.
    const windows=[src];
    if(extra.length){
     const [x,y,w,h]=extra[1]||extra[0];
     const scale=a.image.width/a.image.height;
     for(const [l,r] of [[0,x],[x+w,1]]){
      const width=Math.min(.38,r-l+.07),height=width*scale*1.5;
      if(width<.23)continue;
      const left=l===0?Math.max(0,r-width+.05):Math.min(1-width,l-.05);
      windows.push(localRegion(a.image,[left,Math.max(0,y+h*.28-height/2),width,height]));
     }
    }
    for(const window of windows){
    let parts;
    try{parts=await model.extract(window)}catch{signal.throwIfAborted();continue}

    for(const p of parts){
     if(p.width<32||p.height<32||p.width*p.height>.84*window.width*window.height || (extra.length && p.width>window.width*.9) || (window!==src && (p.height>window.height*.94||p.width*p.height<window.width*window.height*.04)))continue;
     await add(p.blob,'物件');
    }
    }
   }finally{controller.abort()}
  }).catch(()=>{record.failed=true}).finally(()=>{record.pending=false;if(!signal.aborted)visible?.()});
  return record;
 }
 return (list,sources)=>{
  visible=null;
  if(!sources.length)return;
  const records=sources.map(a=>found.get(a)||scan(a));
  const section=document.createElement('div');
  section.className='food-extracts';section.style.cssText='grid-column:1/-1;width:100%;min-width:0';
  list.append(section);
  visible=()=>{
   if(signal.aborted||drag)return;
   const title=document.createElement('div'),items=records.flatMap(r=>r.items);
   title.style.cssText='font-size:12px;margin:4px 0 8px';
   title.textContent='照片提取 · '+items.length+(records.some(r=>r.pending)?'　识别中…':items.length?'　点图添加或拖到画布':'　未找到独立物件');
   const grid=document.createElement('div');
   grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fill,minmax(68px,1fr));gap:6px;margin-bottom:10px';
   for(const asset of items){
    const cell=document.createElement('div'),b=document.createElement('button'),img=document.createElement('img');
    b.className='material-item';b.type='button';b.draggable=true;b.title='添加 '+asset.name;b.style.width='100%';
    img.src=asset.src;img.alt=asset.name;img.draggable=false;b.append(img);
    b.onclick=()=>place(asset);
    b.ondragstart=e=>{drag=asset;e.dataTransfer.setData(type,asset.id);e.dataTransfer.effectAllowed='copy'};
    b.ondragend=()=>{drag=null;visible?.()};
    const replace=document.createElement('button');
    replace.type='button';replace.textContent='替换选中';replace.className='button outline';
    replace.style.cssText='font-size:11px;width:100%;padding:2px;min-height:28px';
    replace.onclick=()=>place(asset,null,true);
    cell.append(b,replace);grid.append(cell);
   }
   section.replaceChildren(title,grid);
  };
  visible();
 };
}
