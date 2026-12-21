import {plateBounds} from './plates.mjs';
import {content} from './food-shelf.mjs';

// Reduce each broad light/dark mass to a handful of landmarks.
function simplify(points,tolerance){
  const a=points[0],b=points.at(-1),dx=b[0]-a[0],dy=b[1]-a[1];
  let far=tolerance,split=0;
  for(let i=1;i<points.length-1;i++){
    const x=points[i][0]-a[0],y=points[i][1]-a[1];
    const t=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy||1)));
    const dist=Math.hypot(x-dx*t,y-dy*t);
    if(dist>far){split=i;far=dist}
  }
  if(!split)return [a,b];
  return simplify(points.slice(0,split+1),tolerance).slice(0,-1).concat(simplify(points.slice(split),tolerance));
}

function gestures(image,uv,round){
  const sample=document.createElement('canvas');
  const [sx,sy,sw,sh]=uv.map((v,i)=>v*(i%2?image.height:image.width));
  const scale=186/Math.max(sw,sh);
  const w=sample.width=Math.max(4,Math.round(sw*scale)),h=sample.height=Math.max(4,Math.round(sh*scale));
  const ctx=sample.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);
  ctx.drawImage(image,sx,sy,sw,sh,0,0,w,h);
  const p=ctx.getImageData(0,0,w,h).data;
  const tone=Float32Array.from({length:w*h},(_,i)=>.31*p[4*i]+.57*p[4*i+1]+.12*p[4*i+2]);
  for(let pass=0;pass<2;pass++)for(const step of [1,w]){
    const src=tone.slice();
    for(let i=0;i<src.length;i++){
      const k=step===1?i%w:Math.floor(i/w),end=step===1?w:h;
      const at=n=>src[i+step*Math.max(-k,Math.min(end-k-1,n))];
      tone[i]=(at(-2)+2*at(-1)+3*at(0)+2*at(1)+at(2))/9;
    }
  }
  const sorted=tone.slice().sort(),quantile=q=>sorted[Math.floor(q*sorted.length)];
  const strokes=[],used=new Set();
  // Ignore the table outside the fitted rim. Keep distinct ingredients,
  // including those partly hidden by the photographic window.
  const radius=(x,y)=>Math.hypot(2*x/w-1,2*y/h-1);
  if(round)for(let i=0;i<tone.length;i++){
    if(radius(i%w,Math.floor(i/w))>.91)tone[i]=quantile(.88);
  }
  for(const q of [.48,.19,.68,.33]){
    const level=quantile(q);
    if(quantile(.96)-quantile(.04)<12)break;
    // Only retain long, connected divisions between masses. Never draw a
    // box along a crop boundary. Secondary marks must introduce new shapes.
    const edges=new Map(),stride=w+1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,k=y*stride+x;
      if(tone[i]>level)continue;
      if(y&&tone[i-w]>level)edges.set(k,k+1);
      if(x<w-1&&tone[i+1]>level)edges.set(k+1,k+1+stride);
      if(y<h-1&&tone[i+w]>level)edges.set(k+stride+1,k+stride);
      if(x&&tone[i-1]>level)edges.set(k+stride,k);
    }
    const ends=new Set(edges.values()),paths=[];
    const keys=[...edges.keys()];
    for(let k of [...keys.filter(v=>!ends.has(v)),...keys]){
      if(!edges.has(k))continue;
      const line=[];
      while(edges.has(k)){
        line.push([k%stride,Math.floor(k/stride)]);
        const next=edges.get(k);edges.delete(k);k=next;
      }
      line.push([k%stride,Math.floor(k/stride)]);
      if(line.length>=16)paths.push(line);
    }
    for(const line of paths.sort((a,b)=>b.length-a.length)){
      if(round&&line.filter(([x,y])=>radius(x,y)<.79).length<line.length*.45)continue;
      const footprint=line.map(([x,y])=>Math.round(x/4)+50*Math.round(y/4));
      if(footprint.filter(k=>used.has(k)).length>line.length*.55)continue;
      const knots=simplify(line,Math.min(2.6,line.length*.065));
      if(knots.length<=2&&line.length<23)continue;
      strokes.push(knots);
      footprint.forEach(k=>used.add(k));
      if(strokes.length>=16)break;
    }
    if(strokes.length>=16)break;
  }
  return strokes.map(line=>line.map(([x,y])=>[Math.round(x/w*1000),Math.round(y/h*1000)]));
}

// Verify contrast across the rim AND that it runs along the ellipse.
// Dark rectangular objects can otherwise look like dishes at small scale.
function verifyRims(image,found){
  if(!found.length)return [];
  const c=document.createElement('canvas');
  c.width=200;c.height=Math.max(1,Math.round(200*image.height/image.width));
  const g=c.getContext('2d');
  g.drawImage(image,0,0,c.width,c.height);
  const pixels=g.getImageData(0,0,c.width,c.height).data;
  function at(x,y){
    const i=4*(Math.round(x)+Math.round(y)*c.width);
    return .3*pixels[i]+.6*pixels[i+1]+.1*pixels[i+2];
  }
  return found.filter(rect=>{
    const [a,b,w,h]=rect.map((v,i)=>v*(i%2?c.height:c.width));
    let score=0,dark=0;
    for(let i=0;i<80;i++){
      const t=i*Math.PI/40,u=Math.cos(t),v=Math.sin(t);
      const x=a+w*(1+u)/2,y=b+h*(1+v)/2;
      const inside=at(x-u*1.5,y-v*1.5),outside=at(x+u*1.5,y+v*1.5);
      const tangent=Math.abs(at(x+v*2,y-u*2)-at(x-v*2,y+u*2));
      if(inside<120)dark++;
      score+=Math.min(1,Math.abs(inside-outside)/(tangent*1.8+12))||0;
    }
    return score>80*.66||dark<80*.33;
  });
}

const cache=new WeakMap();
export function studyDish(image){
  if(cache.has(image))return structuredClone(cache.get(image));
  const range=content(image,true);
  const bounds=Array.isArray(range)?range:[0,0,1,1];
  const found=[];
  if(image.height/image.width<3.01)plateBounds(image,null,found,true);
  const rims=verifyRims(image,found).filter(([,y,,h])=>y>=bounds[1]-.01&&y+h<=bounds[1]+bounds[3]+.01);
  const result={bounds,parts:rims.map(rect=>dishPart(image,rect))};
  if(!rims.length)result.parts.push(dishPart(image,bounds,false));
  cache.set(image,result);
  return structuredClone(result);
}
export function dishPart(image,rect,round=true){
  return {rect,round,lines:gestures(image,rect,round)};
}
