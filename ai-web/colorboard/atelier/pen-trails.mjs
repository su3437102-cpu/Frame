import {sketchPasses} from './rim-sketch.mjs';
import {tableArt} from './table-art.mjs';

// These continuous marks are constructed in arc-length space. All other
// drawings keep their original pigment and repeat as individual impressions.
export const trailPens = new Map([
  ['table-spring',['粉色卷线','#e98194']],
  ['table-chain',['串星','#f7ce63']],
  ['table-comet',['流星尾迹','#f7d269']],
  ['table-ivory',['随形速写','#fffcf2']],
  ['table-gold',['金色双线','#e2ba50']],
  ['table-loop',['跳跃卷线','#f3ce66']],
  ['table-pop',['漫画波线','#fff5df']]
]);
export const motifs = new Map(tableArt.map(item=>[item.id,item]));

function sampler(points,length){
  function at(s){
    if(s<=0)return points[0];
    if(s>=length)return points.at(-1);
    let lo=0,hi=points.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(points[mid].distance<s)lo=mid;else hi=mid;
    }
    const a=points[lo],b=points[hi],t=(s-a.distance)/(b.distance-a.distance);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  return (s,span)=>{
    const p=at(s),a=at(s-span),b=at(s+span);
    const angle=Math.atan2(b.y-a.y,b.x-a.x);
    return {x:p.x,y:p.y,angle};
  };
}

export function trailGeometry({points,distance:length,style,size,seed,sketch}){
  const at=sampler(points,length);
  const marks=[],lines=[],path=(thickness)=>{
    const line={thickness,vertices:[]};
    lines.push(line);
    return line.vertices;
  };
  const dotted=style==='table-chain',comet=style==='table-comet';
  const double=style==='table-ivory'||style==='table-gold';
  const arches=style==='table-pop'||style==='table-loop';
  // Fix the pitch at pointer-down so extending a stroke never reflows earlier marks.
  // Bound geometry for tiny nib sizes or very long gestures.
  const step=Math.max(size, .75, length/1300);
  if(!trailPens.has(style)){
    const count=Math.min(220,Math.floor(length/(step*7.8))+1);
    for(let i=0;i<count;i++){
      const p=at(i*step*7.8,step*2);
      // Keep illustrations upright when drawing from right to left.
      marks.push({...p,angle:.32*Math.sin(2*p.angle)+.11*Math.sin(i*2.9),radius:size*2.85});
    }
  }else if(length<size*.75){
    marks.push({...at(0,step),radius:size*(dotted||comet?1.7:.45),kind:dotted||comet?'star':'dot'});
  }else if(double&&sketch){
    // The freehand pen uses the same loaded sweep and short return marks.
    for(const [i,p] of sketchPasses(seed).entries()){
      const len=i?Math.min(.93,p.length):1;
      const start=Math.abs(p.start%1)*(1-len);
      const line=path(size*p.weight);
      const steps=Math.max(2,Math.ceil(len*length/Math.max(step*.2,length/1800)));
      for(let j=0;j<=steps;j++){
        const t=j/steps,{x,y,angle}=at((start+t*len)*length,step);
        const v=size*p.direction*((i?p.offset:0)+p.swing*Math.sin(t*8+p.phase)+p.throwOut*t**6);
        line.push({x:x-v*Math.sin(angle),y:y+v*Math.cos(angle)});
      }
    }
  }else if(dotted){
    const count=Math.floor(length/(step*2));
    for(let i=0;i<=count;i++){
      const star=i%4===0;
      marks.push({...at(i*step*2,step),radius:size*(star?(i%8?1.62:1.25):.29),kind:star?'star':'dot'});
    }
  }else{
    const pitch=step*(comet?19:arches?6:5.3);
    const stride=Math.max(step*.23,length/3400);
    const n=Math.ceil(length/stride);
    const primary=path(size*(double ? .33 : arches ? .32 : .46));
    const echo=double?path(size*.19):null;
    for(let i=0;i<=n;i++){
      const s=Math.min(length,i*stride),phase=2*Math.PI*s/pitch;
      const amplitude=size*Math.min(1,s/(step*1.3),(length-s)/(step*1.3));
      const {x,y,angle}=at(s,step*1.45),c=Math.cos(angle),d=Math.sin(angle);
      const point=(u,v)=>({x:x+c*u-d*v,y:y+d*u+c*v});
      if(double){
        primary.push(point(0,size*(-.22+.29*Math.cos(phase*.27))));
        echo.push(point(0,size*(.23+.57*Math.sin(phase*.32)+.07*Math.sin(phase))));
      }else if(style==='table-pop'){
        primary.push(point(0,amplitude*(1.1-2.25*Math.abs(Math.sin(phase*.5)))));
      }else{
        const bounce=style==='table-loop';
        const u=comet?4:bounce?-1.53:1.87;
        const v=comet?2.4:bounce?-1.65:1.92;
        primary.push(point(amplitude*u*Math.sin(phase),-amplitude*v*Math.cos(phase)));
      }
    }
    if(comet){
      for(let i=0;i*pitch<=length;i++){
        const p=at(i*pitch,step);
        marks.push({...p,kind:i%2?'spark':'star',radius:size*1.35});
      }
    }
  }
  return {marks,lines};
}

export function paintTrail(ctx,trail,asset){
  ctx.lineCap=ctx.lineJoin='round';
  ctx.strokeStyle=ctx.fillStyle;
  for(const {vertices,thickness} of trail.lines){
    ctx.beginPath();ctx.lineWidth=thickness;
    for(const p of vertices)ctx.lineTo(p.x,p.y);
    ctx.stroke();
  }
  if(asset?.inkFilter)ctx.filter=asset.inkFilter;
  for(const {x,y,radius:r,angle,kind} of trail.marks){
    if(!kind){
      if(!asset?.image)continue;
      const w=r*2*Math.min(1,asset.ratio),h=w/asset.ratio;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      ctx.drawImage(asset.image,-w/2,-h/2,w,h);ctx.restore();
      continue;
    }
    ctx.beginPath();
    if(kind==='dot')ctx.arc(x,y,r,0,Math.PI*2);
    else{
      const count=kind==='star'?10:8;
      for(let i=0;i<count;i++){
        const a=i*Math.PI*2/count-Math.PI/2+.28*angle;
        const radius=r*(i%2?(count===8 ? .3 : .54):1);
        ctx.lineTo(x+radius*Math.cos(a),y+radius*Math.sin(a));
      }
    }
    ctx.fill();
  }
}

export function hitTrail(trail,x,y,tolerance){
  for(const mark of trail.marks)
    if(Math.hypot(x-mark.x,y-mark.y)<=mark.radius+tolerance)return true;
  for(const {vertices,thickness} of trail.lines){
    for(let i=1;i<vertices.length;i++){
      const a=vertices[i-1],b=vertices[i],dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.min(1,Math.max(0,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1)));
      if(Math.hypot(x-a.x-t*dx,y-a.y-t*dy)<=tolerance+thickness/2)return true;
    }
  }
  return false;
}
