import {soloPlan,cityTheme} from './solo.mjs';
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
  // Prefer a clear skyline or an existing multi-exposure sequence for the lead.
  const structure=edges.slice(22,190).reduce((n,e)=>n+Math.min(24,e),0)/168;
  return {points,bands,seams:Boolean(a&&b),score:structure+(a&&b?30:0)};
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


// Track the first sustained transition below the local sky colour.
function horizon(image,raw,[u,v,width,height]=[0,0,1,1]){
  const c=document.createElement('canvas'),w=c.width=192,h=c.height=160;
  const g=c.getContext('2d');g.drawImage(image,u*image.width,v*image.height,width*image.width,height*image.height,0,0,w,h);
  const p=g.getImageData(0,0,w,h).data;
  const points=[];
  let last=0;
  for(let x=0;x<w;x++){
    let y=4;
    for(;y<h*.63;y++){
      const i=4*(y*w+x),j=x*4;
      if(Math.abs(p[i]-p[j])+Math.abs(p[i+1]-p[j+1])+Math.abs(p[i+2]-p[j+2])>126)break;
    }
    last=x?Math.min(last+14,Math.max(last-14,y)):y;
    points.push([x/(w-1),last/h]);
  }
  if(raw)return [...points,[1,1],[0,1]];
  const smooth=points.map(([x],i)=>{
    const near=points.slice(Math.max(0,i-3),i+4);
    return [x,near.reduce((sum,p)=>sum+p[1],0)/near.length];
  });
  return [...smooth,[1,1],[0,1]];
}

export function cityFragments(source,analysis,seed,kit,raw=false){
  const plan=soloPlan(cityTheme,source.id,1,seed);
  const view=streetPlan(source.id,source.image.width/source.image.height,analysis,seed);
  const panes=plan.art.filter(l=>l.windowUV);
  const aux=plan.art.find(l=>l.soloAux);
  const frame=(l,asset,uv,cutPath)=>{
    Object.assign(l,{asset:asset.id,windowUV:uv,cutPath,fit:'contain',tone:'original'});
  };
  const box=(l,x,y,w,h)=>Object.assign(l,{x:x/.75,y:y/1.5,w:w/.75,h:h/.75});
  const [top,right,foot,main,detail,strip]=panes;
  const path=horizon(source.image,raw);
  if(raw)plan.layout="ridge";
  frame(main,source,[0,0,1,1],path);
  frame(top,source,[0,0,1,1],path);
  frame(aux,source,view.details[0]);
  frame(detail,source,view.details[1]);
  frame(strip,source,view.extras[1]);
  frame(foot,source,view.details[2]);
  Object.assign(detail,{asciiEdge:true,asciiMode:['right','bottom','left','top'][(seed+2)%4],asciiDensity:89,asciiFeather:54,asciiAmount:27,split:33});
  if(kit){
    // Explicit three-exposure study. Contours are relative to each original crop.
    const [sea,street,rail]=kit;
    const piece=(l,name,asset,W,H,[x,y,w,h],points)=>{
      frame(l,asset,[x/W,y/H,w/W,h/H],points.map(([u,v])=>[(u-x)/w,(v-y)/h]));
      l.name=name;
    };
    const ridge=[[0,400],[187,319],[366,235],[488,187],[586,155],[647,118],[675,124],[759,173],[834,230],[834,485],[0,485]];
    piece(top,'山脊 · 错版',rail,1200,1500,[0,118,834,367],ridge);
    piece(main,'主体 · 全貌',rail,1200,1500,[0,118,834,367],ridge);
    const train=[[561,1265],[663,1212],[856,1171],[891,1151],[963,1147],[932,1165],[1020,1183],[1026,1206],[1026,1360],[976,1401],[561,1313]];
    piece(foot,'列车 · 车身',rail,1200,1500,[561,1147,465,254],train);
    piece(detail,'车窗 · 移位',rail,1200,1500,[712,1195,178,152],[[712,1208],[840,1195],[890,1195],[890,1347],[712,1323]]);
    piece(strip,'街角 · 竖牌',street,736,1081,[44,190,77,286],[[44,190],[118,191],[121,474],[48,476]]);
    piece(right,'海边 · 绿灯',sea,1187,1984,[895,1096,140,231],[[896,1112],[946,1111],[946,1198],[953,1198],[953,1106],[980,1106],[980,1199],[1005,1200],[1006,1096],[1031,1096],[1030,1327],[1006,1327],[1006,1208],[919,1208],[916,1195],[901,1193]]);
    piece(aux,'辅助 · 站钟',rail,1200,1500,[840,210,125,276],Array.from({length:49},(_,i)=>[903+61*Math.cos(1.48-i*6.1/48),271+60*Math.sin(1.48-i*6.1/48)]).concat([[894,486],[910,486]]));
    Object.assign(aux,{rotation:0,opacity:100});
    plan.art.splice(plan.art.indexOf(right),1);
    plan.art.splice(plan.art.indexOf(strip),0,right);
    const mirror=seed%3===1;
    const set=(l,x,y,w,h)=>box(l,mirror?900-x:x,y,w,h);
    set(top,559,230,595,264);set(main,396,487,736,330);
    set(foot,467,785,604,330);set(right,756,512,136,230);
    set(strip,185,638,89,330);set(aux,202,261,116,257);
    set(detail,seed%3===2?410:530,720,246,210);
    Object.assign(foot,{opacity:100,split:38});
    plan.art.splice(plan.art.indexOf(foot),1);plan.art.splice(plan.art.indexOf(detail),0,foot);
    plan.art.find(l=>l.fineTitle).text='FUJI';
    plan.kit=kit.map(a=>a.id);
  }
  return {...plan,version:3,details:view.details,extras:view.extras};
}


// Alternate which edge follows the source. Preserve a quiet central area.
function partialEdge(image,side,uv){
  return horizon(image,true,uv).map(([x,y])=>{
    const v=y===1?1:.036+y*.41;
    return side%2?[x,1-v]:[x,v];
  });
}

export function supportingPhotos(plan,photos,inspect){
  if(!photos.length)return;
  const art=plan.art;
  const slots=[art.find(l=>l.soloAux),art.find(l=>l.name==='右缘切片'),
    art.find(l=>l.name==='下部切片'),art.find(l=>l.name==='错位窄片')];
  plan.supportIds=photos.map(a=>a.id);
  const mirror=plan.seed%3===1;
  photos.forEach((a,i)=>{
    let layer=slots[i];
    if(!layer){
      const j=i-slots.length, row=Math.floor(j/6), count=Math.min(6,photos.length-slots.length-row*6);
      const x=260+(j%6+.5)*675/count;
      layer=Collage.photo(a,mirror?1200-x:x,row?619:91,Math.min(164,630/count),118,{});
    }
    const {points,bands,seams}=inspect(a);
    const band=seams?i%3:1;
    const [cx,cy]=points[band];
    const ratio=layer.w/layer.h*a.image.height/a.image.width;
    const lo=seams?bands[band]:0,hi=seams?bands[band+1]:1;
    const h=Math.min(hi-lo,.91,.93/ratio),w=h*ratio;
    const uv=[clamp(cx-w/2,0,1-w),clamp(cy-h/2,lo,hi-h),w,h];
    Object.assign(layer,{asset:a.id,name:'辅助 · '+a.name,soloAux:true,windowUV:uv,
      cutPath:partialEdge(a.image,i,uv),fit:'contain',mask:'rect',rotation:0,tone:'original',
      signalVersion:1,opacity:100,split:i===1?42:22,echo:0});
    // Keep the fragments in front of the exposure, beneath captions.
    if(slots[i])art.splice(art.indexOf(layer),1);
    art.splice(art.findIndex(l=>l.fineTitle),0,layer);
  });
}