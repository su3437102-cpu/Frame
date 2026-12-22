import {soloPlan,cityTheme,layoutRandom} from './solo.mjs';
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
  const plan=soloPlan(cityTheme,source.id,1,seed,Boolean(kit));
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
  Object.assign(detail,{asciiEdge:true,asciiMode:['right','bottom','left','top'][(seed+2)%4],asciiDensity:89,asciiFeather:54,asciiAmount:12,split:0});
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
    Object.assign(foot,{opacity:100,split:0});
    plan.art.splice(plan.art.indexOf(foot),1);plan.art.splice(plan.art.indexOf(detail),0,foot);
    plan.art.find(l=>l.fineTitle).text='FUJI';
    plan.kit=kit.map(a=>a.id);
  }
  return {...plan,details:view.details,extras:view.extras};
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
      signalVersion:1,opacity:100,split:0,echo:0});
    // Keep the fragments in front of the exposure, beneath captions.
    if(slots[i])art.splice(art.indexOf(layer),1);
    art.splice(art.findIndex(l=>l.fineTitle),0,layer);
  });
}

// Multi-photo studies: compare small patches in image space before placing them.
// No classifier is assumed. Avoid the high-attention axis and visually similar crops.
const fields=new WeakMap();
function field(image){
  if(fields.has(image))return fields.get(image);
  const c=document.createElement('canvas'),n=96;
  c.width=c.height=n;
  const ctx=c.getContext('2d');ctx.drawImage(image,0,0,n,n);
  const p=ctx.getImageData(0,0,n,n).data;
  const energy=new Float32Array(n*n),columns=new Float32Array(n);
  for(let i=n+1;i<n*n;i++){
    if(i%n===0)continue;
    const j=i*4;
    let edge=0;
    for(let k=j;k<j+3;k++)edge+=Math.abs(p[k]-p[k-4])+Math.abs(p[k]-p[k-4*n]);
    energy[i]=Math.min(220,edge)*p[j+3]/255;
    columns[i%n]+=Math.sqrt(energy[i]);
  }
  let axis=.5,peak=0;
  for(let x=12;x<n-12;x++){
    const sum=columns.slice(x-7,x+8).reduce((a,b)=>a+b,0)*(1-.55*Math.abs(x/n-.5));
    if(sum>peak){peak=sum;axis=x/n}
  }
  const measure=([x,y,w,h])=>{
    const tone=[],hist=new Float32Array(12);
    let edges=0,visible=0,light=0,core=0;
    for(let i=0;i<144;i++){
      const off=Math.floor((y+(Math.floor(i/12)+.5)*h/12)*n)*n+Math.floor((x+(i%12+.5)*w/12)*n);
      const j=4*off;
      const l=(p[j]*.3+p[j+1]*.6+p[j+2]*.1)/256;
      light+=l;visible+=p[j+3]/255;edges+=energy[off];
      if(i%12>=3&&i%12<9&&i>=36&&i<108)core+=energy[off];
      tone.push(l);
      for(let k=0;k<3;k++)hist[k*4+(p[j+k]>>6)]+=1/432;
    }
    const mean=light/144;
    const deviation=Math.sqrt(tone.reduce((sum,l)=>sum+(l-mean)**2,0)/144);
    return {uv:[x,y,w,h],tone:tone.map(l=>(l-mean)/(.06+deviation)),hist,
      quality:(Math.min(1,core/1800)*.65+Math.min(1,edges/8000)+Math.min(1,deviation*5))*visible/144};
  };
  const result={axis,measure};fields.set(image,result);return result;
}

function similarity(a,b){
  const color=a.hist.reduce((sum,v,i)=>sum+Math.min(v,b.hist[i]),0);
  const structure=a.tone.reduce((sum,v,i)=>sum+Math.abs(v-b.tone[i]),0)/144;
  return color*.55+.45*Math.max(0,1-structure);
}

function choosePatch(asset,ratio,analysis,used,seed){
  const {axis,measure}=field(asset.image);
  const shape=ratio*asset.image.height/asset.image.width;
  let best=-Infinity,choice;
  for(const span of [.24,.36,.47]){
    const w=Math.min(span,span*shape),h=w/shape;
    for(let u=0;u<=8;u++)for(let v=0;v<=10;v++){
      const x=(1-w)*u/8,y=(1-h)*v/10;
      if(analysis.seams&&analysis.bands.slice(1,-1).some(b=>b>y&&b<y+h))continue;
      const uv=[x,y,w,h],sample=measure(uv);
      const repeat=Math.max(...used.map(old=>similarity(old,sample)));
      const axisCost=Math.max(0,1-Math.abs(x+w/2-axis)/(.12+w*.5));
      const centre=Math.abs(x+w/2-.5)<w*.5;
      const overlap=Math.max(0,...used.slice(1).map(({uv:[a,b,c,d]})=>{
        const area=Math.max(0,Math.min(a+c,x+w)-Math.max(a,x))*Math.max(0,Math.min(b+d,y+h)-Math.max(b,y));
        return area/Math.min(w*h,c*d);
      }));
      const score=sample.quality*1.3-1.8*repeat-.82*axisCost-(centre?.55:0)
        -3.5*overlap-(y+h>.94?1.4:0)+.13*Math.sin(seed+u*3+v*5)+span*.58;
      if(score>best){choice={uv,sample};best=score}
    }
  }
  used.push(choice.sample);
  return choice.uv;
}

// Keep all six study slices and their edge treatments. Each other photo
// supplies one crop crossing the subject edge, separate from the stock accent.
export function addStudyDetails(plan,lead,photos,inspect){
  const {art,seed}=plan,rand=layoutRandom(seed);
  const main=art.find(l=>l.name==='主体 · 全貌');
  const accent=art.find(l=>l.soloAux);
  const x=main.x*.75,y=main.y*1.5,w=main.w*.75,h=main.h*.75;
  const side=accent.x<main.x?-1:1;
  const sign=accent.y<main.y?1:-1;
  const used=[field(lead.image).measure([0,0,1,1])];
  const slots=[
    [x-side*w*.47,y-sign*h*rand(.24,.39),rand(150,192),rand(144,207)],
    [x+side*w*.47,y+sign*h*rand(.14,.28),rand(130,173),rand(125,195)],
    [x-side*w*.29,y+sign*h*.48,139,121],
    [x+side*w*.23,y-sign*h*.47,132,105]
  ];
  plan.supportIds=photos.map(a=>a.id);
  photos.forEach((asset,i)=>{
    const j=i-slots.length;
    const [cx,cy,bw,bh]=slots[i]||[148+j%6*119,j<6?94:977,101,82];
    const uv=choosePatch(asset,bw/bh,inspect(asset),used,seed+i);
    const layer=Collage.photo(asset,clamp(cx,bw/2+16,884-bw/2)/.75,
      clamp(cy,bh/2+50,1025-bh/2)/1.5,bw/.75,bh/.75,
      {name:'辅助 · '+asset.name,soloAux:true,fit:'contain',windowUV:uv,opacity:96,signalVersion:1});
    art.splice(art.indexOf(i===0?main:accent),0,layer);
  });
}

export function composeDetails(plan,lead,photos,inspect){
  const art=plan.art,urban=plan.theme==='city',analysis=inspect(lead);
  const main=art.find(l=>l.name==='主体 · 全貌');
  const variant=plan.seed%3,rand=layoutRandom(plan.seed);
  const low=variant===1,flank=variant===2,reverse=plan.seed%6>=3;
  // Reflect placements about the print axes, never the pixels or lettering.
  const place=(l,x,y,w,h)=>Object.assign(l,{x:(reverse?900-x:x)/.75,y:(low?1025-y:y)/1.5,w:w/.75,h:h/.75});
  const sequence=urban&&analysis.seams;
  const heroUV=sequence
    ?[clamp(analysis.points[1][0]-.29,0,.42),analysis.bands[1],.58,analysis.bands[2]-analysis.bands[1]]
    :[0,0,1,1];
  const ratio=lead.image.width/lead.image.height;
  // All positions are in the 900 x 1200 print, before reflecting the composition.
  // Fit the intact subject first. Its long dimension fills the central print
  // even on the side layout. Only the inserts travel out to the margins.
  const w=Math.min(rand(612,655),rand(715,756)*ratio),h=w/ratio;
  const cx=rand(412,448);
  const middle=low?rand(503,522):rand(544,569);
  const bottom=(low?1025-middle:middle)+h/2;
  const top=bottom-h,left=cx-w/2,right=cx+w/2;
  const shoulder=flank?rand(.64,.71):rand(.54,.65);
  const junction=left+w*shoulder;
  const hinge=top+h*(flank?rand(.31,.36):rand(.24,.307));
  const notchW=clamp(right-junction+rand(-42,35),130,232),notchH=clamp(h*rand(.15,.25),87,155);
  const seam=sequence?(low?1-analysis.bands[1]:analysis.bands[2]):rand(.71,.86);
  const lensStart=Math.max(urban ? .475 : .59,shoulder-rand(.085,.155));
  const lensEnd=rand(.92,.991);
  const paper=(name,x,y,width,height,props,color='#e6e7e6')=>{
    const layer=Collage.paper(name,color,0,0,1,1,'rect',0,props);
    place(layer,x,y,width,height);
    return layer;
  };
  const line=(x,y,width,height,opacity=48)=>paper('取景线',x,y,width,height,{registration:true,opacity});
  const photo=(name,asset,uv,box,props={})=>{
    const layer=Collage.photo(asset,0,0,1,1,{fit:'contain',windowUV:uv,signalVersion:1,...props});
    layer.name=name;
    place(layer,...box);
    return layer;
  };
  const base=art.filter(l=>l.name==='墨黑底纸');
  const captions=art.filter(l=>l.kind==='type');
  // Keep marginal type just inside the leading edge, clear of both inserts.
  const notes=captions.filter(l=>l.text.includes('\n'));
  const margin=Math.max(86,left);
  if(notes[0])place(notes[0],margin*.54,top+h*.122,Math.min(121,margin*.86),46);
  if(notes[1])place(notes[1],margin*.54,bottom-94,Math.min(130,margin*.93),111);
  const footer=art.find(l=>l.registration&&l.y>680);
  footer.x=538/.75;
  const used=[field(lead.image).measure(heroUV)];

  // Excise the leading shoulder. The enlargement below actually supplies this area.
  Object.assign(main,{windowUV:[0,0,1,1],split:0,echo:0,trail:0,paperEdge:8,scale:100});
  place(main,cx,top+h/2,w,h);
  if(urban){
    const ridge=horizon(lead.image,false).slice(0,-2);
    const crown=ridge.filter(([x])=>(reverse?1-x:x)<shoulder)
      .map(([x,y])=>[reverse?1-x:x,Math.min(.32,y*(sequence?1:.78))]);
    if(reverse)crown.reverse();
    const lip=(hinge-top)/h;
    // Keep the skyline above the upright photograph when the opening moves down.
    const back=low?ridge.map(([x,y])=>[reverse?1-x:x,1-Math.min(.19,y*.65)]):[[1,1],[0,1]];
    if(low&&!reverse)back.reverse();
    const boundary=[...(low?[[0,0],[shoulder,0]]:[...crown,[shoulder,crown.at(-1)[1]]]),[shoulder,lip+.04],
      [shoulder+.035,lip+.04],[shoulder+.035,seam-.035],[Math.min(.97,lensEnd-.02),seam-.035],
      [Math.min(.97,lensEnd-.02),lip],[1,lip],...back];
    main.cutPath=boundary.map(([x,y])=>[reverse?1-x:x,low?1-y:y]);
  }

  // Top exposure sits across the right insert and dissolves into it.
  const upper=[0,0,1,1];
  const roofW=flank?rand(169,213):rand(202,264);
  const roofEnd=hinge-notchH+(flank?notchH*.87:rand(notchH*.35,notchH*.70));
  const roofY=Math.max(75,roofEnd-(flank?rand(238,307):rand(177,258)));
  const roofH=roofEnd-roofY;
  // Even the widest side layout has to cross the screened opening.
  const roofX=Math.min(868-roofW/2,junction+notchW+roofW*.28,
    flank?right+rand(30,74):junction+roofW*rand(.10,.52));
  const remote=photo('主体 · 远景',lead,upper,[roofX,roofY+roofH/2,roofW,roofH],{
    fit:'cover',cutPath:urban?horizon(lead.image,false,upper).map(([x,y])=>[x,y===1?1:y*.52]):undefined,
    asciiEdge:true,asciiMode:reverse?'left':'right',asciiAmount:27,asciiDensity:96,asciiFeather:51,
    split:19,opacity:89
  });

  // Auxiliary images tuck under distinct edges of the print. No frame per image.
  const pieces=[],overlays=[],manual=[];
  const add=(asset,uv,box,index)=>{
    const piece=photo('辅助 · '+asset.name,asset,uv,box,{mask:'rect',soloAux:true,opacity:index<=3?95:87});
    if(index>=6||index===3)piece.cutPath=partialEdge(asset.image,index,uv);
    // A manual sampling point must always remain visible after recomposition.
    const adjusted=index<=3&&analysis.adjusted?.[index-1];
    const target=adjusted?manual:index>=6?overlays:pieces;
    target.push(piece);
  };
  // The three numbered handles address three separate supporting details.
  if(urban){
    const upperDetail=[roofX-roofW*.37,roofY+roofH*.58,118,99];
    const side=photos.length>=2?[right+12,hinge-85,115,119]:[right+24,hinge-56,222,277];
    for(const [i,box] of [upperDetail,side,[cx+11,bottom-5,163,139]].entries()){
      const [u,v]=analysis.points[i],ratio=box[2]/box[3]*lead.image.height/lead.image.width;
      const lo=analysis.adjusted?.[i]?0:analysis.bands[i],hi=analysis.adjusted?.[i]?1:analysis.bands[i+1];
      const h=Math.min((hi-lo)*.84,(analysis.seams ? .67 : .24)/ratio,.32),w=h*ratio;
      if(!analysis.adjusted?.[i]&&(i===0||sequence||i===1&&photos.length>=2))continue;
      const uv=analysis.adjusted?.[i]
        ?[clamp(u-w/2,0,1-w),clamp(v-h/2,lo,hi-h),w,h]
        :choosePatch(lead,box[2]/box[3],analysis,used,plan.seed+i);
      if(analysis.adjusted?.[i])used.push(field(lead.image).measure(uv));
      add(lead,uv,box,i+1);
    }
  }

  const insetW=clamp(w*rand(.24,.44),140,223);
  const sideW=rand(145,219),sideH=rand(181,293);
  const sideY=flank?hinge+rand(51,161):hinge-rand(12,84);
  const stagger=rand(0,1)<.5;
  const slots=[
    flank?[cx+rand(-152,-30),Math.max(141,top+rand(-60,8)),rand(202,284),rand(164,202)]:
      [Math.max(insetW/2+24,left+w*rand(.01,.28)),Math.max(158,top+rand(-24,44)),insetW,rand(183,245)],
    [Math.min(877-sideW/2,right+sideW*rand(.19,.36)),sideY,sideW,sideH],
    [Math.max(99,left+rand(-8,49)),top+h*rand(.45,.75),rand(111,157),rand(115,175)],
    [cx+w*rand(-.14,.22),bottom-rand(65,88),rand(136,189),rand(97,134)]
  ];
  // The full bottom edge would hide an inset behind it. Bring a small
  // photograph across that edge and keep it above the title instead.
  if(low)slots[0]=[Math.max(111,left+rand(-18,37)),top+rand(58,96),rand(137,181),rand(126,171)];
  // Protect the middle 30% by 24% of the hero, including on wide images
  // where a bottom insert could otherwise reach halfway up the photograph.
  const midY=(top+bottom)/2;
  for(const box of slots){
    const [x,y,bw,bh]=box;
    const dx=w*.15+bw/2-Math.abs(x-cx),dy=h*.12+bh/2-Math.abs(y-midY);
    if(dx>0&&dy>0){
      if(dx<dy)box[0]+=Math.sign(x-cx||1)*(dx+2);
      else box[1]+=Math.sign(y-midY||1)*(dy+2);
    }
  }
  if(stagger&&photos.length>1)[slots[0],slots[1]]=[slots[1],slots[0]];
  const front=low?(stagger&&photos.length>1?1:0):-1;
  photos.forEach((asset,i)=>{
    const j=i-slots.length;
    const box=slots[i]||[169+(j%6)*112,j<6?93:1006,101,82];
    const uv=choosePatch(asset,box[2]/box[3],inspect(asset),used,plan.seed+i);
    if(urban){
      const scale=Math.min(1.85,.88/uv[2],.84/uv[3]);
      for(let d=0;d<2;d++){
        const size=uv[d+2]*scale;
        uv[d]=clamp(uv[d]+(uv[d+2]-size)/2,0,1-size);
        uv[d+2]=size;
      }
    }
    add(asset,uv,box,i===front?6:i+4);
  });

  // Bridge the seam with an offset panoramic cut, a narrow splice and a close view.
  const crop=(u,v,a,b)=>[reverse?Math.max(0,1-u-a):u,low?Math.max(0,1-v-b):v,a,b];
  const footH=h*(1-seam);
  const footUV=crop(.064,seam,.90,1-seam);
  const foot=photo('主体 · 横向重组',lead,footUV,
    [cx-w*.019,bottom-footH*.53,w*.96,footH*1.06],{fit:'cover'});
  if(low&&urban)foot.cutPath=horizon(lead.image,false,footUV);
  const stripX=clamp(lensStart-rand(.08,.19),.24,urban ? .36 : .28);
  const strip=photo('错位窄片',lead,crop(stripX-.09,.46,.132,.464),
    [left+w*stripX,top+h*rand(.56,.69),w*rand(.112,.20),h*rand(.40,.58)],{fit:'cover'});
  const focal=field(lead.image).axis;
  const mag=clamp(292/lead.image.width,.345,.53);
  const lensUV=!urban?crop(.58,.31,.29,.43):
    sequence?[clamp(analysis.points[1][0]-.159,0,.682),heroUV[1]+.011,.318,heroUV[3]-.022]:
    crop(clamp((reverse?1-focal:focal)-mag*.43,0,1-mag),.51-mag*.5,mag,mag);
  const lensLeft=left+w*lensStart;
  const lensRight=left+w*lensEnd;
  const lensTop=hinge-13,lensBottom=top+h*seam+9;
  const close=photo('主体 · 局部放大',lead,lensUV,
    [(lensLeft+lensRight)/2,(lensTop+lensBottom)/2,lensRight-lensLeft,lensBottom-lensTop],{
      fit:'cover',asciiEdge:true,asciiMode:reverse?'right':'left',asciiAmount:24,asciiDensity:94,asciiFeather:49
    });

  const mask=paper('留黑切口',junction+notchW/2,hinge-notchH/2,notchW,notchH,{},'#050608');
  const screen=paper('网点 · 负空间',junction+notchW*.45,hinge-notchH*.62,notchW+46,notchH+76,{screenDots:true,opacity:94});
  const under=paper('网点 · 接缝',right-4,lensBottom-25,144,226,{screenDots:true,opacity:57});
  const guides=[
      line(Math.max(110,left+38),top-70,178,218),
      line(Math.min(788,roofX+roofW*.42),roofY+76,151,195),
      line((left+roofX)/2+64,(roofY+hinge)/2,roofX-left+73,hinge-roofY+54)
  ];
  const bridges=[
      line(junction-w*.16,top+46,w*.31,271),
      line(left+w*.17,top+h*.504,w*.45,h*.495),
    line((cx+right)/2,top+h*seam,w*.56,footH*1.92,36)
  ];
  plan.art=[...base,...guides,...pieces,under,...captions.filter(l=>!l.fineTitle),main,
    foot,strip,close,...overlays,mask,screen,remote,...manual,...bridges,footer,...captions.filter(l=>l.fineTitle)];
  plan.supportIds=photos.map(a=>a.id);
  plan.version=9;
}
