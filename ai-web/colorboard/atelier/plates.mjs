// Sample both sides of the rim. Reward a continuous boundary in all quadrants,
// rather than selecting the highest contrast garnish in the centre.
export function plateBounds(image,box){
 const w=200,h=Math.round(w*image.height/image.width);
 if(h>600||h<60)return box;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');g.drawImage(image,0,0,w,h);
 const data=g.getImageData(0,0,w,h).data;
 if(!box && data[3]<16 && data[data.length-1]<16)return "transparent";
 const angles=Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]);
 let best=box?0:35,match=box;
 function score(x,y,a,b){
  if(x-a<1||x+a>w-2||y-b<1||y+b>h-2)return;
  let sum=0,min=Infinity,group=0;
  for(let i=0;i<48;i++){
   const [u,v]=angles[i];
   const p=4*(Math.round(x+u*(a-1.4))+w*Math.round(y+v*(b-1.4)));
   const q=4*(Math.round(x+u*(a+1.4))+w*Math.round(y+v*(b+1.4)));
   const diff=(data[p]-data[q]+data[p+1]-data[q+1]+data[p+2]-data[q+2])/3;
   group+=Math.min(86,Math.abs(diff))*(diff<0?.62:1);
   if(i%12===11){sum+=group;min=Math.min(min,group);group=0}
  }
  const value=(sum+min*2)/72;
  if(value>best){best=value;match=[(x-a)/w,(y-b)/h,2*a/w,2*b/h]}
 }
 function refine(rect,d){
  const [l,t,r,s]=rect;
  for(let i=-d;i<=d;i++)for(let j=-d;j<=d;j++)
   for(let k=-d;k<=d;k++)for(let m=-d;m<=d;m++)
    score((l+r/2)*w+i,(t+s/2)*h+j,r*w/2+k,s*h/2+m);
 }
 if(box)refine(box,2);
 else{
  for(let a=29;a<97;a+=4)for(let b=13;b<=Math.min(a,h*.46);b+=3)
   for(let x=a+2;x<w-a;x+=4)for(let y=Math.max(b+2,Math.round(h*.25));y<h-b;y+=3)score(x,y,a,b);
  if(match)refine(match,2);
 }
 return match;
}
export function platePicker(root,refresh){
 let rect,start;
 const boxes=new WeakMap();
 const strip=document.createElement('div'),panel=document.createElement('div');
 strip.style.cssText='display:flex;gap:6px;overflow:auto;margin:8px 0';
 root.prepend(strip,panel);
 const button=(text,fn)=>{
  const b=document.createElement('button');b.type='button';b.className='button outline';b.textContent=text;b.onclick=fn;
  b.style.cssText='min-height:32px;width:100%;padding:4px;font-size:12px;white-space:normal';return b;
 };
 function edit(a,key){
  rect=boxes.get(a)?.[key]?.uv;start=null;
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=600;c.height=Math.round(600*a.image.height/a.image.width);
  c.style.cssText='display:block;width:auto;max-width:100%;max-height:48vh;margin:auto;cursor:crosshair;touch-action:none';
  const point=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(n=>Math.min(1,Math.max(0,n)))};
  function draw(){
   g.drawImage(a.image,0,0,c.width,c.height);
   if(rect){
    const [x,y,w,h]=rect.map((n,i)=>n*(i%2?c.height:c.width));
    g.strokeStyle='#ffcd78';g.lineWidth=4;g.strokeRect(x,y,w,h);
   }
   use.disabled=!rect||rect[2]<.05||rect[3]<.035;
  }
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=point(e)};
  c.onpointermove=e=>{if(!start)return;const [x,y]=point(e);rect=[Math.min(x,start[0]),Math.min(y,start[1]),Math.abs(x-start[0]),Math.abs(y-start[1])];draw()};
  c.onpointerup=c.onpointercancel=()=>{start=null};
  const use=button('自动抠主体',()=>{boxes.set(a,{...boxes.get(a),[key]:{uv:rect}});refresh()});
  use.className='button primary';
  const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;margin:6px 0';
  row.append(use,button('恢复自动',()=>{delete (boxes.get(a)||{})[key];refresh()}),button('取消',()=>{panel.replaceChildren()}));
  panel.replaceChildren('粗框主体，四周留一点空隙',c,row);draw();
 }
 return {boxes,render(entries){
  strip.replaceChildren();panel.replaceChildren();
  for(const {a,key,item} of entries){
   const b=button('',()=>edit(a,key));
   b.title=a.name;b.setAttribute('aria-label','框选替换 · '+a.name+' '+key);
   b.style.cssText='display:flex;align-items:center;gap:3px;padding:3px;flex:none;height:54px';
   const im=document.createElement('img');im.src=a.src;im.alt='';im.style.cssText='width:42px;height:44px;object-fit:cover';b.append(im,'→');
   const c=document.createElement('canvas');c.width=104;c.height=88;
   c.style.cssText='width:52px;height:44px';
   const g=c.getContext('2d'),image=item.image,[x,y,w,h]=item.plateUV||[0,0,1,1];
   const k=Math.min(104/(image.width*w),88/(image.height*h)),dw=image.width*w*k,dh=image.height*h*k;
   if(item.plateUV){g.beginPath();g.ellipse(52,44,dw/2,dh/2,0,0,Math.PI*2);g.clip()}
   g.drawImage(image,x*image.width,y*image.height,w*image.width,h*image.height,52-dw/2,44-dh/2,dw,dh);
   b.append(c);strip.append(b);
  }
 }};
}

export function localRegion(image,[x,y,w,h]){
 const left=Math.max(0,x-w*.06),top=Math.max(0,y-h*.06);
 const width=(Math.min(1,x+w*1.06)-left)*image.width;
 const height=(Math.min(1,y+h*1.06)-top)*image.height;
 const c=document.createElement('canvas'),scale=Math.min(1,1600/Math.max(width,height));
 c.width=Math.max(1,Math.round(width*scale));c.height=Math.max(1,Math.round(height*scale));
 c.getContext('2d').drawImage(image,left*image.width,top*image.height,width,height,0,0,c.width,c.height);
 c.uv=[left,top,width/image.width,height/image.height];return c;
}
