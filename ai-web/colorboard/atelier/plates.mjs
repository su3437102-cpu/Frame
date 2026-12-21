// Sample both sides of the rim. Reward a continuous boundary in all quadrants,
// rather than selecting the highest contrast garnish in the centre.
export function plateBounds(image,box,extra,overhead=false){
 const candidates=[];
 const w=200,h=Math.round(w*image.height/image.width);
 if(h>600||h<60)return box;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');g.drawImage(image,0,0,w,h);
 const data=g.getImageData(0,0,w,h).data;
 if(!box && data[3]<16 && data[data.length-1]<16)return "transparent";
 const angles=Array.from({length:48},(_,i)=>[Math.cos(i*Math.PI/24),Math.sin(i*Math.PI/24)]);
 let best=box?0:32,match=box;
 const light=new Uint8Array(w*h);
 for(let i=0;i<light.length;i++)light[i]=(data[i*4]+data[i*4+1]+data[i*4+2])/3;
 const inner=new Int32Array(48),outer=new Int32Array(48);
 let lastA,lastB;
 function score(x,y,a,b){
  if(b<a*.365||b>a*(overhead ? 1.04 : .88)||x-a<1||x+a>w-2||y-b<1||y+b>h-2)return;
  if(a!==lastA||b!==lastB){
   lastA=a;lastB=b;
   for(let i=0;i<48;i++){
    const [u,v]=angles[i];
    inner[i]=Math.round(u*(a-1.4))+w*Math.round(v*(b-1.4));
    outer[i]=Math.round(u*(a+1.4))+w*Math.round(v*(b+1.4));
   }
  }
  const base=Math.round(x)+w*Math.round(y);
  let hits=0;
  for(let i=0;i<48;i+=6)if(light[base+inner[i]]-light[base+outer[i]]>15)hits++;
  if(hits<3)return;
  let continuity=0,arc=0,support=0,positive=0,sum=0,min=Infinity,group=0;
  for(let i=0;i<48;i++){
   const diff=light[base+inner[i]]-light[base+outer[i]];
   if(Math.abs(diff)>22)support++;
   if(diff>22){positive++;arc++}
   if(i%6===5){
    if(arc>=4)continuity++;
    arc=0;
    if(continuity+(47-i)/6<5)return;
   }
   group+=Math.min(86,Math.abs(diff))*(diff<0?.62:1);
   if(i%12===11){sum+=group;min=Math.min(min,group);group=0}
  }
  if(support<26||positive<23||continuity<5)return;
  const value=(sum+min*2)/72 * Math.pow(a*b/1500,.24) * (.65+support/100)*(.46+continuity*.09);
  if(extra&&value>32)candidates.push({value,x,y,a,b});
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
  for(let a=29;a<97;a+=2)for(let b=13;b<=Math.min(a,h*.46);b+=2)
   for(let x=a+2;x<w-a;x+=2)for(let y=Math.max(b+2,Math.round(h*(overhead ? .08 : .25)));y<h-b;y+=2)score(x,y,a,b);
  if(match)refine(match,2);
 }
 if(extra&&match){
  extra.push(match);
  for(const {x,y,a,b} of candidates.sort((a,b)=>b.value-a.value)){
   if(extra.length>=4)break;
   if(extra.every(([l,t,r,s])=>Math.hypot((x-(l+r/2)*w)/(a+r*w/2),(y-(t+s/2)*h)/(b+s*h/2))>.85))
    extra.push([(x-a)/w,(y-b)/h,2*a/w,2*b/h]);
  }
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

// Follow coherent light-to-dark transitions just inside the coarse ellipse.
export function traceRim(image,[x,y,w,h]){
 const c=document.createElement('canvas');
 c.width=640;c.height=Math.max(1,Math.round(640*h*image.height/(w*image.width)));
 const g=c.getContext('2d');
 g.drawImage(image,x*image.width,y*image.height,w*image.width,h*image.height,0,0,c.width,c.height);
 const data=g.getImageData(0,0,c.width,c.height).data;
 const N=180;
 const rays=Array.from({length:N},(_,i)=>[Math.cos(i*2*Math.PI/N),Math.sin(i*2*Math.PI/N)]);
 const radii=rays.map(([u,v])=>{
  function light(r){
   const p=4*(Math.floor(320*(1+u*r))+640*Math.floor(c.height/2*(1+v*r)));
   return (data[p]+data[p+1]+data[p+2])/3;
  }
  let best=22,radius=.985;
  for(let r=.989;r>.893;r-=.004){
   const score=light(r-.009)-light(r+.009)-260*(1-r);
   if(score>best){best=score;radius=r-.012}
  }
  return radius;
 });
 const filtered=rays.map(([u,v],i)=>{
  const a=Array.from({length:9},(_,j)=>radii[(i+j+N-4)%N]).sort((a,b)=>a-b);
  const r=(a[1]+a[2]+a[3]+a[4]+a[5])/10;
  return r;
 });
 // Reject a foreground glass only when a continuous bright lip crosses the lower edge.
 let glass,quality=.78,reflection=false;
 const H=c.height;
 for(let rx=72;rx<=144;rx+=8)for(let ry=rx*.5;ry<=rx;ry+=8)
 for(let cx=rx+30;cx<610-rx;cx+=6)for(let cy=H*.87;cy<H*1.12;cy+=5){
  let score=0,cool=0;
  for(let i=-12;i<=12;i++){
   const dx=i/13,py=Math.round(cy-ry*Math.sqrt(1-dx*dx));
   if(py<8||py>=H-8)continue;
   const k=4*(py*640+Math.round(cx+rx*dx));
   let peak=0;
   for(let j=-3;j<=3;j++)peak=Math.max(peak,data[k+j*2560+2]);
   for(let d=6;d<=40&&py+d<H;d+=4){
    const below=k+d*2560;
    if(data[below+2]>100&&data[below+2]>data[below]+6){cool++;break}
   }
   if(peak>127 && peak-data[k-7*2560+2]>29)score++;
  }
  if(cool>=8&&score>=20)reflection=true;
  if(score/25>quality){quality=score/25;glass={cx,cy,rx,ry}}
 }
 return rays.map(([u,v],i)=>{
  let r=0;
  for(let j=-5;j<=5;j++)r+=filtered[(i+N+j)%N]*(6-Math.abs(j))/36;
  if(reflection&&glass&&v>0){
   const {cx,cy,rx,ry}=glass;
   for(let t=.04;t<r;t+=.002){
    if(Math.hypot((640*(.5+u*t)-cx)/(rx+5),(H*(.5+v*t)-cy)/(ry+6))<1){r=t;break}
   }
  }
  return [.5+u*r,.5+v*r];
 });
}
