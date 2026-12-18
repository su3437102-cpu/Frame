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
 let lead,rect,start;
 const props=new Set(),boxes=new Map(),disabled=new Set();
 const strip=document.createElement('div'),panel=document.createElement('div');
 strip.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:6px;margin:8px 0';
 root.prepend(strip,panel);
 const button=(text,fn)=>{
  const b=document.createElement('button');b.type='button';b.className='button outline';b.textContent=text;b.onclick=fn;
  b.style.cssText='min-height:32px;width:100%;padding:4px;font-size:12px;white-space:normal';return b;
 };
 function edit(a){
  rect=boxes.get(a)?.[0];start=null;
  const c=document.createElement('canvas'),g=c.getContext('2d');
  c.width=600;c.height=Math.round(600*a.image.height/a.image.width);
  c.style.cssText='display:block;width:auto;max-width:100%;max-height:48vh;margin:auto;cursor:crosshair;touch-action:none';
  const point=e=>{const b=c.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height].map(n=>Math.min(1,Math.max(0,n)))};
  function draw(){
   g.drawImage(a.image,0,0,c.width,c.height);
   if(rect){
    const [x,y,w,h]=rect.map((n,i)=>n*(i%2?c.height:c.width));
    g.strokeStyle='#ffcd78';g.lineWidth=4;g.strokeRect(x,y,w,h);g.beginPath();g.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,7);g.stroke();
   }
   use.disabled=!rect||rect[2]<.05||rect[3]<.035;add.disabled=use.disabled;
  }
  c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);start=point(e)};
  c.onpointermove=e=>{if(!start)return;const [x,y]=point(e);rect=[Math.min(x,start[0]),Math.min(y,start[1]),Math.abs(x-start[0]),Math.abs(y-start[1])];draw()};
  c.onpointerup=c.onpointercancel=()=>{start=null};
  const finish=()=>{panel.replaceChildren();refresh()};
  const save=more=>{root.getRootNode().querySelector("#food-mode").checked=false;boxes.set(a,[...(more?boxes.get(a)||[]:[]),plateBounds(a.image,rect)]);disabled.delete(a);finish()};
  const use=button('一键抠整盘',()=>save(false)),add=button('追加一盘',()=>save(true));
  use.className='button primary';
  const row=document.createElement('div');row.style.cssText='display:flex;gap:5px;margin:6px 0';
  row.append(use,add,button('恢复自动',()=>{boxes.delete(a);finish()}),button('取消',()=>{panel.replaceChildren()}));
  panel.replaceChildren('沿盘沿外侧拖框，金色椭圆为取景范围',c,row);draw();
 }
 return {boxes,props,render(all,choose,kit){
  strip.replaceChildren();panel.replaceChildren();
  const dishes=all.slice(all.length>1?1:0);
  if(!dishes.includes(lead)||disabled.has(lead))lead=dishes.find(a=>!disabled.has(a));
  props.delete(lead);
  for(const a of all){
   const bg=!dishes.includes(a),off=disabled.has(a),cell=document.createElement('div');cell.style.minWidth='0';
   const b=button(bg?'背景':kit?(a===all[2]?'主图':'副图'):off?'未使用':a===lead?'主图':props.has(a)?'副图 · 杯具':'副图',()=>{if(!kit&&!bg){props.delete(a);lead=a;disabled.delete(a);refresh()}});
   b.disabled=!!kit||bg;b.style.display='block';b.style.height='auto';if(bg||a===lead)b.style.borderColor='#edb86e';
   const im=document.createElement('img');im.src=a.src;im.alt=a.name;im.style.cssText='display:block;width:100%;height:68px;object-fit:cover;margin-bottom:4px';
   b.prepend(im);cell.append(b);
   if(!bg&&!kit){
    if(a!==lead&&!off)cell.append(button(props.has(a)?'改为配菜':'设为杯具 / 餐具',()=>{if(props.has(a))props.delete(a);else props.add(a);refresh()}));
    if(!props.has(a))cell.append(button('框选抠图'+(boxes.has(a)?' · '+boxes.get(a).length:''),()=>edit(a)));
    if(all.length>1)cell.append(button('设为背景',()=>{disabled.delete(all[0]);choose(a)}));
    if(dishes.length>1)cell.append(button(off?'启用':'停用',()=>{if(off)disabled.delete(a);else disabled.add(a);refresh()}));
   }
   strip.append(cell);
  }
  if(kit)return dishes;return lead?[lead,...dishes.filter(a=>a!==lead&&!disabled.has(a))]:[];
 }};
}
