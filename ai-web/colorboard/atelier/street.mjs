import {Collage} from './artwork.mjs';

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const arrangements=['侧栏印样','横幅分镜','错位叠片'];
export function inspectStreet(image){
  const c=document.createElement('canvas'),w=c.width=144,h=c.height=224;
  const ctx=c.getContext('2d');
  ctx.drawImage(image,0,0,w,h);
  const p=ctx.getImageData(0,0,w,h).data;
  const diff=(a,b)=>[0,1,2].reduce((s,k)=>s+Math.abs(p[a+k]-p[b+k]),0)/3;
  const edges=Array.from({length:h},(_,y)=>{
    let n=0;
    for(let x=1;y&&x<w;x++)n+=Math.min(65,diff((y*w+x)*4,((y-1)*w+x)*4));
    return n/w;
  });
  const seam=t=>{
    const r=edges.slice(Math.floor((t-.095)*h),Math.floor((t+.095)*h));
    const peak=Math.max(...r);
    return peak>19&&peak>3*r.reduce((a,b)=>a+b,0)/r.length ?
      (Math.floor((t-.095)*h)+r.indexOf(peak))/h:null;
  };
  const a=seam(1/3),b=seam(2/3);
  const bands=a&&b?[0,a,b,1]:[0,.37,.68,1];
  const points=bands.slice(1).map((end,i)=>{
    let best=-1,point;
    for(let y=Math.ceil(bands[i]*h)+13;y<end*h-12;y+=4)for(let x=13;x<w-12;x+=4){
      let score=0;
      for(let j=-11;j<=11;j+=2)for(let k=-11;k<=11;k+=2){
        const q=((y+j)*w+x+k)*4;
        score+=Math.min(85,diff(q,q+4)*1.4+diff(q,q+w*4))+.14*(Math.max(p[q],p[q+1],p[q+2])-Math.min(p[q],p[q+1],p[q+2]));
      }
      if(!(a&&b)&&i===2)score*=.7+.6*x/w;
      if(score>best){best=score;point=[x/w,y/h]}
    }
    return point;
  });
  return {points,bands,seams:Boolean(a&&b)};
}

export function streetPlan(source,aspect,analysis,seed){
  const art=[],variant=seed%3,mirror=Boolean(seed%2);
  const {points,bands,seams}=analysis;
  const box=([x,y,w,h])=>[(x+w/2)/.75,(y+h/2)/1.5,w/.75,h/.75];
  const paper=(name,r,color,props={})=>art.push(Collage.paper(name,color,...box(r),'rect',0,props));
  const frame=r=>paper('取景线',r,'#d4dadb',{registration:true,opacity:66});
  const type=(s,r,props={})=>art.push(Collage.label(s,'#edf0eb',...box(r),0,{mono:true,...props}));
  const photo=(name,r,uv,props={})=>art.push(Collage.photo({id:source,name},...box(r),{fit:'cover',windowUV:uv,signalVersion:1,...props}));
  const slots=[
    [[48,131,554,917],[627,131,225,252],[627,400,225,264],[627,681,225,367]],
    [[48,130,804,584],[48,749,248,299],[311,749,244,299],[570,749,282,299]],
    [[135,131,630,882],[48,188,211,219],[611,447,241,246],[80,786,273,264]]
  ][variant].map(([x,y,w,h])=>[mirror?900-x-w:x,y,w,h]);
  if(aspect>1.24){
    // A panorama keeps its entire skyline. Spread the close-ups along the lower margin.
    const height=Math.min(594,804/aspect);
    slots[0]=[48,130,804,height];
    const widths=[[190,378,206],[258,258,258],[335,173,266]][variant];
    let x=48;
    widths.forEach((width,i)=>{
      const y=130+height+25+(variant===2&&i===1?-82:0);
      slots[i+1]=[mirror?900-x-width:x,y,width,Math.min(480,1048-y)];
      x+=width+15;
    });
  }
  paper('夜幕',[0,0,900,1200],'#0a0d11');
  type('CITY   /   '+String(variant+1).padStart(2,'0'),[49,51,163,23]);
  type('ARCHITECTURAL     STUDIES',[546,53,305,18],{opacity:72});
  paper('索引线',[48,102,804,1],'#90979c');
  const [main,...panes]=slots;
  const fit=Math.min(main[2]/aspect,main[3]);
  const view=[main[0]+(main[2]-fit*aspect)/2,main[1]+(main[3]-fit)/2,fit*aspect,fit];
  if(variant===1&&aspect<1){
    const side=(804-fit*aspect)/2-10;
    for(let i=0;i<2;i++)photo('街景余像',[i?852-side:48,130,side,584],[i ? .70 : 0,.1,.30,.8],{tone:'mono',opacity:45});
  }
  photo('主体 · 全貌',view,[0,0,1,1],{fit:'contain'});
  frame(view);
  const details=panes.map((r,i)=>{
    const [cx,cy]=points[i],top=bands[i],end=bands[i+1];
    const ratio=r[2]/r[3]/aspect;
    const h=Math.min((end-top)*(.79+.07*((seed+i)%3)),.88/ratio),w=h*ratio;
    const uv=[clamp(cx-w/2,0,1-w),clamp(cy-h/2,0,1-h),w,h];
    if(variant===2)paper('相纸',[r[0]-6,r[1]-6,r[2]+12,r[3]+12],'#e4e4df');
    photo('街景取样 0'+(i+1),r,uv,{soloAux:true,...(i===1?{split:11,asciiEdge:true,asciiMode:'right',asciiDensity:58,asciiAmount:15}:{})});
    frame(r);
    return uv;
  });
  const extras=points.map(([x,y],i)=>{
    const [,,w,h]=details[i];
    return [clamp(x-w*.26,0,1-w*.52),clamp(y-h*.26,0,1-h*.52),w*.52,h*.52];
  });
  type('Passage',[43,1082,296,79],{mono:false,fineTitle:true});
  type('01    /    02    /    03',[564,1110,281,20],{opacity:73});
  return {schema:2,rule:'single-subject',version:2,theme:'city',source,seed,points:structuredClone(points),details,extras,seams,art};
}
