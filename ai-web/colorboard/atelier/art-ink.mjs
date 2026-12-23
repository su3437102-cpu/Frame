import {outsideHeads} from './head-geometry.mjs';
import {protectedHeads} from './head-guard.mjs';

// Trace long connected ridges once per source. All windows use the
// same paths in image coordinates, including at export resolution.
const memo=new WeakMap();

function simplify(points,a,b,out){
  const [x,y]=points[a],dx=points[b][0]-x,dy=points[b][1]-y;
  let furthest=1.65,split=0;
  for(let i=a+1;i<b;i++){
    const u=points[i][0]-x,v=points[i][1]-y;
    const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
    const d=Math.hypot(u-t*dx,v-t*dy);
    if(d>furthest){furthest=d;split=i}
  }
  if(split){simplify(points,a,split,out);simplify(points,split,b,out)}
  else out.push(points[b]);
}

export function trace(luma,w,h){
  const mag=new Float32Array(w*h),axis=new Int32Array(w*h);
  const local=new Uint8Array(w*h);
  for(let i=w+1;i<mag.length-w-1;i++){
    const dx=luma[i+1]-luma[i-1],dy=luma[i+w]-luma[i-w];
    mag[i]=Math.hypot(dx,dy);
    axis[i]=Math.abs(dx)>2*Math.abs(dy)?1:Math.abs(dy)>2*Math.abs(dx)?w:dx*dy>0?w+1:w-1;
  }
  const starts=[];
  for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
    const i=y*w+x,d=axis[i];
    if(mag[i]>14&&mag[i]>=mag[i+d]&&mag[i]>mag[i-d]){
      local[i]=1;
      if(mag[i]>31)starts.push(i);
    }
  }
  const paths=[];
  const neighbors=[1,w+1,w,w-1,-1,-w-1,-w,1-w];
  function walk(i){
    const chain=[];
    let vx=0,vy=0;
    while(chain.length<280){
      let score=-1,next;
      for(const d of neighbors){
        const j=i+d;
        if(!local[j])continue;
        const dx=j%w-i%w,dy=Math.round(d/w);
        const weight=(vx*dx+vy*dy)/Math.hypot(dx,dy)+mag[j]/180;
        if(weight>score){next=j;score=weight}
      }
      if(next===undefined)break;
      vx=next%w-i%w;vy=Math.round((next-i)/w);
      i=next;local[i]=0;
      chain.push([i%w,Math.floor(i/w)]);
    }
    return chain;
  }
  for(const i of starts.sort((a,b)=>mag[b]-mag[a])){
    if(!local[i])continue;
    local[i]=0;
    const chain=walk(i).reverse().concat([[i%w,Math.floor(i/w)]],walk(i));
    if(chain.length<9)continue;
    const points=[chain[0]];
    simplify(chain,0,chain.length-1,points);
    paths.push({points,weight:chain.length*Math.sqrt(mag[i])});
  }
  return paths.sort((a,b)=>b.weight-a.weight).slice(0,32).map(p=>p.points);
}

export function drawInk(ctx,image,ink,x,y,width,height,pass){
  const heads=protectedHeads(image);
  if(!heads)return;
  if(!memo.has(image)){
    const c=document.createElement('canvas');
    const s=320/Math.max(image.width,image.height);
    const w=c.width=Math.max(6,Math.round(image.width*s)),h=c.height=Math.max(6,Math.round(image.height*s));
    const pen=c.getContext('2d');
    pen.imageSmoothingQuality='high';
    pen.filter='blur(0.85px)';
    pen.drawImage(image,0,0,w,h);
    const data=pen.getImageData(0,0,w,h).data;
    const grey=Float32Array.from({length:w*h},(_,i)=>.21*data[4*i]+.72*data[4*i+1]+.07*data[4*i+2]);
    const paths=trace(grey,w,h).map(path=>outsideHeads(path,heads,w,h));
    memo.set(image,{paths,w,h});
  }
  const {paths,w,h}=memo.get(image);
  ctx.save();
  ctx.translate(x,y);
  ctx.lineWidth=Math.max(1.8,Math.min(4.3,Math.max(width,height)*.004));
  ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=ink;
  ctx.beginPath();
  for(const [i,pieces] of paths.entries()){
    if(pass===1&&i%4!==0)continue;
    if(pass>1&&i%5===pass)continue;
    for(const path of pieces)path.forEach(([u,v],i)=>ctx[i?'lineTo':'moveTo']((u+.5)*width/w,(v+.5)*height/h));
  }
  ctx.stroke();
  for(const {arc} of heads){
    if(arc.length<2)continue;
    ctx.beginPath();
    arc.forEach(([u,v],i)=>ctx[i?'lineTo':'moveTo'](u*width,v*height));
    ctx.stroke();
  }
  ctx.restore();
}
