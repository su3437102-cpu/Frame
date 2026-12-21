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
export function content(image,rangeOnly=false){
 const c=document.createElement('canvas'),g=c.getContext('2d');
 const height=Math.round(160*image.height/image.width);
 if(height<290||height>500)return image;
 c.width=160;c.height=height;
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
  else if(rangeOnly&&votes>64){
   // A screenshot can have dark bars meeting a dark photo. Require
   // a near-uniform strip on the outside before accepting a weak edge.
   const row=y+(y<c.height/2?-2:2);
   let flat=0;
   for(let x=1;x<160;x++){
    const i=4*(row*160+x);
    if(Math.abs(data[i]-data[i-4])+Math.abs(data[i+1]-data[i-3])+Math.abs(data[i+2]-data[i-2])<12)flat++;
   }
   if(flat>148)edges.push(y);
  }
 }
 const top=edges.filter(y=>y<c.height*.28).pop(),bottom=edges.find(y=>y>c.height*.68);
 if(!top||!bottom)return image;
 const y=(top+1)*image.height/c.height,h=(bottom-top-2)*image.height/c.height;
 if(rangeOnly)return [0,y/image.height,1,h/image.height];
 c.width=image.width;c.height=Math.round(h);g.drawImage(image,0,y,image.width,h,0,0,c.width,c.height);
 return c;
}

export function foodShelf({signal,canvas,prepare,place,detect,bindDrag}){
 const found=new WeakMap();
 let queue=Promise.resolve(),visible;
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
 return (grid,sources)=>{
  visible=null;
  if(!sources.length)return;
  const records=sources.map(a=>found.get(a)||scan(a));
  grid.classList.add('food-extracts');
  const count=grid.previousElementSibling.querySelector('span');
  visible=()=>{
   if(signal.aborted)return;
   const items=records.flatMap(r=>r.items);
   count.textContent=records.some(r=>r.pending)?items.length+' · 识别中…':items.length||'暂无';
   grid.replaceChildren();
   for(const asset of items){
    const cell=document.createElement('div'),b=document.createElement('button'),img=document.createElement('img');
    b.className='material-item';b.type='button';b.draggable=true;b.title='拖到画布添加 '+asset.name;b.style.width='100%';
    img.src=asset.src;img.alt=asset.name;img.draggable=false;b.append(img);
    bindDrag(b,event=>place(asset,event));
    const replace=document.createElement('button');
    replace.type='button';replace.textContent='替换选中';replace.className='button outline';
    replace.style.cssText='font-size:11px;width:100%;padding:2px;min-height:28px';
    replace.onclick=()=>place(asset,null,true);
    cell.append(b,replace);grid.append(cell);
   }
  };
  visible();
 };
}
