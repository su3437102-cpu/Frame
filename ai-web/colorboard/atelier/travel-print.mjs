// Meter the visible 4:5 crop once. Preview, undo and export use ordinary
// editable layers with explicit colours and positions, never a live filter.
const readings=new WeakMap();
export function measureCover(photo,p){
  const image=photo.image;
  if(!p.lit || !image?.naturalWidth || !image.naturalHeight)return null;
  const focus=p.focusX+':'+p.focusY;
  if(readings.get(image)?.focus===focus)return readings.get(image).read;
  const c=document.createElement('canvas');
  c.width=72;c.height=90;
  const g=c.getContext('2d',{willReadFrequently:true});
  const ratio=Math.max(c.width/image.naturalWidth,c.height/image.naturalHeight);
  const w=image.naturalWidth*ratio,h=image.naturalHeight*ratio;
  g.drawImage(image,(72-w)*p.focusX/100,(90-h)*p.focusY/100,w,h);
  const data=g.getImageData(0,0,72,90).data;
  const lum=new Float32Array(72*90);
  for(let i=0;i<lum.length;i++)lum[i]=(data[i*4]*.2126+data[i*4+1]*.7152+data[i*4+2]*.0722)/255;
  function read(cx,cy,width,height){
    let total=0,detail=0,n=0;
    const x1=Math.min(72,Math.ceil((cx+width/2)*.06)),y1=Math.min(90,Math.ceil((cy+height/2)*.06));
    for(let y=Math.max(1,Math.floor((cy-height/2)*.06));y<y1;y++){
      for(let x=Math.max(1,Math.floor((cx-width/2)*.06));x<x1;x++){
        const i=y*72+x,v=lum[i];
        total+=v;
        detail+=Math.abs(v-lum[i-1])+Math.abs(v-lum[i-72]);
        n++;
      }
    }
    return {light:total/(n||1),detail:detail/(n||1)};
  }
  readings.set(image,{focus,read});
  return read;
}

export function composeCover(p,read,{text,title,shape}){
  if(p.edition===3)return composeLettering(p,read,{text,title,shape});
  const ivory='#fffcf2',black='#141b21',red=p.accent;
  const s=p.size/100,y=p.position*15,upper=p.latin.toUpperCase();
  const dotted=str=>str&&!/[.。!]$/.test(str)?str+'.':str;
  const [year,month,day]=p.date.split('-');
  const tone=(x,v,w,h)=>{
    const meter=read?.(x,v,w,h);
    return meter && meter.light*(1-p.shade/100)>.54+meter.detail*.24?black:ivory;
  };
  const line=(role,x,v,w,h,ink)=>shape(role,ink,x,v,w,h,'rect');
  const label=(role,str,font,x,v,w,h,ink,tracking=0,align='center')=>
    text(role,str,font,x,v,w,h,ink,{tracking,align,tripPrint:true});
  const smallDate=year?[year,month,day].join(' . '):'';
  const width=w=>Math.min(1092,w*s);
  const caption=p.caption;
  const local=p.local;
  const vertical=(role,value,x,cy,maxH,step,ink)=>{
    const chars=Array.from(value),h=Math.min(maxH,chars.length*step);
    if(chars.length)label(role,chars.join('\n'),'travel-mincho',x,cy,step*1.12,h,ink);
  };
  const titleMeter=read?.(600,y,920,178);
  const titleInk=titleMeter && titleMeter.light*(1-p.shade/100)>.685+titleMeter.detail*.2?black:ivory;
  // The Roman name forms the field for a smaller knockout in Japanese.
  if(p.style==='sun'){
    const w=width(948),h=Math.min(294,294*5.6/Math.max(1,upper.length));
    const mark=y-(h*.39+168)*s;
    const sign=read?.(600,y,w,h*s);
    const vermilion=red==='#da151c'&&sign?.light<.37?'#ff4931':red;
    const ring=Math.max(141,mark);
    shape('日轮',vermilion,600,ring,92*s,92*s,'circle');
    const dateY=Math.max(42,ring-115*s);
    label('date',smallDate,'frame-geist',600,dateY,730,35,tone(600,dateY,390,42),.16);
    if(caption){
      const span=Math.min(490,Math.max(95,Array.from(caption).length*37));
      const note=y-(h*.35+56)*s;
      const color=tone(600,note,640,40);
      label('caption',caption,'travel-mincho',600,note,span*s,42*s,color,.08);
      for(const sign of [-1,1]){
        const length=(718-span)/2;
        line(sign<0?'左引线':'右引线',600+sign*(span+length+30)*.5*s,note,length*s,1.8*s,color);
      }
    }
    title(upper,'travel-anton',w/s,h,vermilion,{tracking:.022,tripPrint:true});
    label('local',local,'travel-black',600,y,Math.min(475*s,w*.56),Math.min(141,h*.5)*s,ivory,.025);
    const base=Math.min(1350,Math.max(1260,y+h*.4*s+98));
    for(const [role,x] of [['left',100],['right',1100]]){
      const length=Math.min(305,Array.from(p[role]).length*36);
      const cy=base+65-length*.5;
      vertical(role,p[role],x,cy,305,36,tone(x,cy,55,length));
    }
    shape('行进方向',tone(600,y+157*s,90,48),600,y+(h*.35+58)*s,75*s,34*s,'rect',{travelArrow:true});
  }else if(p.style==='street'){
    // A single large word with a flush-left eyebrow.
    const w=width(973),h=Math.min(337,337*5.7/Math.max(1,p.latin.length));
    const left=600-w*.48;
    title(dotted(p.latin),'travel-sans',w/s,h,titleInk,{tracking:.003,tripPrint:true});
    const note=y-(h*.35+33)*s;
    label('caption',caption,'travel-sans',left+w*.32,note,w*.64,45*s,titleInk,-.01,'left');
  }else if(p.style==='serif'){
    // High-contrast capitals with the hand on its own baseline.
    const w=width(1010),h=Math.min(348,348*5.2/Math.max(1,upper.length));
    title(dotted(upper),'travel-bodoni',w/s,h,titleInk,{tracking:.001,tripPrint:true});
    const note=y-(h*.32+45)*s;
    label('caption',caption,'caveat',600,note,w*.84,70*s,titleInk,.01);
  }else if(p.style==='quiet'){
    // Choose the emptier margin for the vertical place name, leaving the
    // landscape between the two blocks of type.
    const right=(read?.(1042,280,128,355).detail??0)<=(read?.(158,280,128,355).detail??0);
    const x=right?1042:158;
    const candidates=right?[390,480,578,674]:[810,720,622,526];
    const cost=x=>{
      const patch=read?.(x,y,520,190);
      return patch?patch.detail+.06*Math.abs(x-candidates[0])/340:0;
    };
    const titleX=candidates.reduce((best,x)=>cost(x)<cost(best)?x:best);
    const w=Math.min(655,Math.max(442,upper.length*83)*s);
    const height=Math.min(188,188*6/Math.max(1,upper.length));
    const color=read?.(titleX,y,w,height*s).light*(1-p.shade/100)>.695?black:ivory;
    title(upper,'travel-bodoni',w/s,height,color,{tripPrint:true,tracking:.014,x:titleX});
    label('caption',caption,'en-serif',titleX,y+(height*.32+38)*s,w,49*s,color,.012);
    const length=Math.min(415,Array.from(local).length*86*s);
    vertical('local',local,x,113+length/2,415,86*s,tone(x,113+length/2,108,length));
    if(local)shape('朱印',red,x,158+length,28,28,'circle');
    if(year){
      const name=new Date(2000,Number(month)-1,1).toLocaleString('en-US',{month:'long'}).toLowerCase();
      const edge=right?74:1126,align=right?'left':'right',side=right?1:-1;
      const stamp=tone(edge+side*175,1360,350,138);
      label('month',name+'.','frame-hedvig',edge+side*227,1350,472,85,stamp,-.032,align);
      label('year',year,'en-serif',edge+side*90,1406,188,49,stamp,.01,align);
    }
  }else{
    // Airport codes on one fine flight path, destination and date below.
    const w=width(936),h=Math.min(334,334*5.5/Math.max(1,upper.length));
    const top=111,routeInk=tone(600,top,690,64);
    for(const [role,x] of [['from',287],['route',913]]){
      label(role,p[role].toUpperCase(),'travel-sans',x,top,208,45,routeInk,.115);
    }
    line('起飞',455,top,181,2,routeInk);
    line('着陆',745,top,181,2,routeInk);
    shape('航线',routeInk,600,top,66,61,'rect',{tripPlane:true});
    title(upper,'travel-anton',w/s,h,titleInk,{tracking:.039,tripPrint:true});
    const header=y-(h*.36+66)*s;
    label('caption',caption,'en-serif',600,header,w,54*s,titleInk,.01);
    const footer=y+(h*.36+68)*s,stamp=titleInk;
    line('日期分隔线',600,footer-44*s,w*.96,2*s,stamp);
    label('local',local,'travel-song',600-w*.2,footer,w*.57,56*s,stamp,.12,'left');
    label('date',smallDate,'frame-geist',600+w*.27,footer,w*.42,43*s,stamp,.055,'right');
  }
}

// Third edition. Widths refer to the visible ink. The companion lines are
// anchored to the same cap line and edges at every title scale.
function composeLettering(p,read,{text,title,shape}){
  const paper='#fffcf2',night='#16191a',s=p.size/100,y=p.position*15;
  const upper=p.latin.toUpperCase(),count=Math.max(1,Array.from(upper).length);
  const [year,month,day]=p.date.split('-');
  const light=(x,v,w,h)=>(read?.(x,v,w,h)?.light??0)*(1-p.shade/100);
  const ink=(x,v,w,h,limit=.68)=>light(x,v,w,h)>limit?night:paper;
  const note=(role,str,font,x,v,w,h,color,align='center',tracking=0)=>
    text(role,str,font,x,v,w,h,color,{align,tracking,tripPrint:true});
  const vertical=(role,value,x,cy,step,maxH)=>{
    const letters=Array.from(value),h=Math.min(maxH,letters.length*step);
    if(h)note(role,letters.join('\n'),'travel-mincho',x,cy,step*1.16,h,ink(x,cy,step,h,.59));
  };
  const rule=(id,color,x,v,w,h)=>shape(id,color,x,v,w,h,'rect');
  const width=(base,perLetter)=>Math.min(1044,Math.min(base,perLetter*count)*s);
  const height=(base,n)=>base*Math.min(1,n/count)*s;
  const word=(value,font,w,capH,color,tracking,options={},props={})=>{
    title(value,font,w/s,capH/(.6*s),color,{tripPrint:true,tracking,tripHeading:{cap:.6,...options},...props});
  };
  const dotted=str=>str&&!/[.。!]$/.test(str)?str+'.':str;
  const leftNote=(role,str,font,left,v,w,h,color,tracking=0)=>
    note(role,str,font,left+w*.48,v,w,h,color,'left',tracking);
  const rightNote=(role,str,font,right,v,w,h,color,tracking=0)=>
    note(role,str,font,right-w*.48,v,w,h,color,'right',tracking);
  if(p.style==='sun'){
    const w=width(840,172),h=height(242,5.4);
    const red=p.accent==='#da151c' && light(600,y,w,h)<.31?'#ff4931':p.accent;
    const baseline=y+h/2;
    const guide=y-h/2-28*s;
    const disc=Math.max(150,guide-134*s);
    const stamp=Math.max(34,disc-116*s);
    note('date',year?[year,month,day].join(' . '):'','travel-mincho',600,stamp,660,38,ink(600,stamp,350,40), 'center',.12);
    shape('日轮',p.accent==='#da151c'?'#ff385c':p.accent,600,disc,108*s,108*s,'circle',{opacity:92});
    if(p.caption){
      const span=Math.min(470,Math.max(96,Array.from(p.caption).length*44))*s;
      const len=(660*s-span)/2;
      note('caption',p.caption,'travel-mincho',600,guide,span,51*s,red,'center',.068);
      for(const dir of [-1,1])rule(dir<0?'左引线':'右引线',red,600+dir*(span+len)*.5,guide,len,3*s);
    }
    word(upper,'travel-anton',w,h,red,-.008,{}, {opacity:84});
    note('local',p.local,'travel-black',600,y+5*s,Math.min(w*.63,460*s),Math.min(h*.68,153*s),paper,'center',-.015);
    shape('行进方向',red,600,baseline+36*s,81*s,40*s,'rect',{travelArrow:true});
    for(const [role,x] of [['left',253],['right',947]]){
      const len=Math.min(302,Array.from(p[role]).length*31);
      vertical(role,p[role],x,Math.min(1454,Math.max(1210,baseline+65*s+len))-len/2,31,302);
    }
    return;
  }
  if(p.style==='quiet'){
    const w=width(562,62),h=height(103,6.5);
    const candidates=[600,553,647,506,694];
    const cost=x=>(read?.(x,y,w,h+67*s)?.detail??0)+Math.abs(x-600)*.00053;
    const x=candidates.reduce((a,b)=>cost(b)<cost(a)?b:a);
    const color=ink(x,y,w,h,.72);
    word(upper,'travel-bodoni',w,h,color,-.012,{stroke:.003},{x});
    if(p.caption){
      const edge=x+w*.48+60*s,span=Math.min(370*s,Math.max(198*s,Array.from(p.caption).length*14.2*s));
      const v=y+h/2+23*s;
      rightNote('caption',p.caption,'en-serif',edge,v,span,50*s,color,-.02);
      rule('题记短线',color,edge-span-27*s,v+3*s,47*s,2.5*s);
    }
    if(year){
      const monthName=new Date(2000,Number(month)-1,1).toLocaleString('en-US',{month:'long'}).toLowerCase();
      const stamp=ink(200,1396,320,126,.61);
      leftNote('month',monthName+'.','frame-hedvig',40,1378,473,80,stamp,-.043);
      leftNote('year',year,'en-serif',42,1430,175,45,stamp,.01);
    }
    if(p.local){
      const x=(read?.(1098,228,94,312)?.detail??0)<=(read?.(102,228,94,312)?.detail??0)?1098:102;
      const h=Math.min(294,Array.from(p.local).length*54);
      vertical('local',p.local,x,91+h/2,54,294);
      shape('朱印',p.accent,x,124+h,17,17,'circle');
    }
    return;
  }
  const street=p.style==='street',serif=p.style==='serif';
  const w=street?width(844,182):serif?width(977,201):width(960,196);
  const h=street?height(191,5.25):serif?height(212,5.2):height(190,5.4);
  const left=600-w*.48,right=600+w*.48;
  const color=ink(600,y,w,h,.71);
  if(street){
    word(dotted(p.latin),'travel-sans',w,h,color,.004,{roundStop:true,weight:720});
    leftNote('caption',p.caption,'travel-sans',left,y-h/2-30*s,w*.86,47*s,color,-.008);
  }else if(serif){
    word(dotted(upper),'travel-bodoni',w,h,color,-.007,{stroke:.012,roundStop:true});
    leftNote('caption',p.caption,'caveat',left+.026*w,y-h/2-26*s,w*.91,66*s,color,.02);
  }else{
    const route=169,routeInk=ink(600,route,295,90,.6);
    rightNote('from',p.from.toUpperCase(),'travel-sans',532,route,181,42,routeInk);
    leftNote('route',p.route.toUpperCase(),'travel-sans',668,route,181,42,routeInk);
    shape('航线',routeInk,600,route+14,132,91,'rect',{travelFlight:true});
    word(p.latin,'travel-sans',w,h,color,-.002,{weight:740});
    leftNote('caption',p.caption,'caveat',left,y-h/2-35*s,w*.83,49*s,color,-.008);
    if(year){
      const v=y+h/2+37*s+(/[gjpqy]/.test(p.latin.slice(-1)+p.latin.slice(0,2))?h*.22:0);
      leftNote('day',day+'/'+month,'travel-sans',left,v,w*.38,49*s,color,-.01);
      rightNote('year',year,'travel-sans',right,v,w*.38,49*s,color,-.01);
    }
    note('local',p.local,'travel-black',600,1342,760,43,ink(600,1342,310,60,.61),'center',.08);
  }
}
