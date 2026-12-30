import {Collage} from './artwork.mjs';
import {CollageTemplates} from './templates.mjs';

export const editions = ['city-canopy','profile-grid','orbital-ridges','weathered-village'];
export const autoLevel = n => Math.min(100,12+Math.max(0,n-1)*20);
const page = '#f3f2ef';
const ink = '#1f3037';
const box = ([x,y,w,h])=>[(x+w/2)*12,(y+h/2)*8,w*12,h*16];
const paper = (name,color,rect,props)=>Collage.paper(name,color,...box(rect),'rect',0,props);
const caption = (text,rect,props)=>Collage.label(text,ink,...box(rect),0,{mono:true,...props});

// All coordinates are percentages of one sheet. The first two cuts
// keep the centre intact. Later windows overlap their edges.
const layouts = [
  [[27,27,36,55],[18,19,39,33],[36,11,27,28],[52,61,28,24],[62.8,24,10,30],[22,70,12,10]],
  [[31,29,36,47],[37,39,45,43],[22,18,41,36],[17,56,37,23]],
  [[24,26,49,51],[52,15,21,36],[73,53,11,32],[62,21,27,20],[9,52,49,36],[16,20,16,12]],
  [[20,22,52,59],[37,10,39,41],[10,37,25,46],[57,44,30,43],[29,62,28,27],[67,19,17,29]],
  [[22,31,59,39],[30,19,28,60],[15,18,32,24],[50,50,37,32],[20,66,21,20],[66,22,12,21]],
  [[26,23,49,53],[50,13,14,70],[8,38,39,28],[61,17,25,24],[43,64,27,22],[20,61,14,17]]
];
export const shapeCount=layouts.length;
const extra = [[67,35,20,22],[10,40,19,15],[44,71,26,18],[54,9,21,17],
  [8,58,14,21],[71,62,20,13],[28,13,13,21],[34,29,16,10],
  [56,54,16,17],[22,75,19,13],[79,24,10,14],[9,29,12,12],[55,84,21,8],[22,7,19,8],[75,77,11,13]];

export function cropFor(rect,aspect,extent,sheet=.75){
  const [x,y,w,h]=rect;
  const [a,b,c,d]=extent;
  // Project the original only once. Sampling relative to each cut's
  // own centre instead would repeat the subject in every rectangle.
  const width=Math.max(c,d*aspect/sheet),height=width*sheet/aspect;
  return [(.5+(x-a-c/2)/width),(.5+(y-b-d/2)/height),w/width,h/height];
}

function editorial(count){
  const gold='#ffcf19';
  const bars=[[14,10,54,6],[62,15,25,14],[10,32,39,6],[27,36,15,36],[60,77,29,7],[21,76,7,15]];
  return [
    {...paper('制图方格','#534f46',[0,0,100,100],{opacity:97}),kind:'mark',markGroup:'fill',pattern:'grid',seed:729},
    ...bars.map(r=>paper('柠黄色纸',gold,r,{grain:true})),
    caption('PHOTO\nARCHIVE',[65,30,31,11],{mono:false,align:'left',name:'档案标题'}),
    caption('NO.  '+String(count).padStart(2,'0'),[65,84,24,5],{align:'left'}),
    caption('CONTACT\nSHEET\n—\nSTUDY\nIN\nMOTION',[28,40,12,25],{align:'right'})
  ];
}

function classic(photos,plan,rng){
  const {edition,level,seed,poster}=plan;
  const layers=CollageTemplates.layout(edition,photos);
  const originals=new Set(photos.map(p=>p.id));
  let n=0;
  const output=[];
  for(const layer of layers){
    if(layer.montageRole==='detail')layer.opacity*=ramp(level,68,100);
    if(layer.montageRole==='accent')layer.opacity*=ramp(level,50,90);
    if(layer.montageRole==='paper' && poster)continue;
    if(layer.montageRole==='subject')layer.scale*=.90+.001*level;
    if(seed && layer.w<1150){
      layer.x+=(rng()-.5)*69;
      layer.y+=(rng()-.5)*42;
    }
    if(layer.kind==='photo' && originals.has(layer.asset)){
      // Keep a recognisable hero, sample neighbouring details elsewhere.
      const slot=n++;
      const photo=photos[slot%photos.length];
      layer.asset=photo.id;
      layer.name=(layer.slot||'裁片')+' · '+photo.name;
      if(photo.kind!=='cutout'){
        layer.fit='cover';
        layer.focusX=slot===0 ? .5 : rng();
        layer.focusY=slot===0 ? .5 : rng();
        if(slot>=photos.length){
          const frame=cropFor([0,0,layer.w/12,layer.h/16],photo.image.width/photo.image.height,[0,0,100,100]);
          const a=Math.min(.9,frame[2]*1.5),b=Math.min(.9,frame[3]*1.5);
          layer.artUV=[rng()*(1-a),rng()*(1-b),a,b];
        }
      }
      layer.tone='mono';
      layer.artColor=slot%3!==1;
    }
    output.push(layer);
  }
  for(let k=n;k<photos.length;k++){
    output.push(Collage.photo(photos[k],...box(extra[(k-n)%extra.length]),{
      name:'旁片 · '+photos[k].name,tone:'mono',artColor:true
    }));
  }
  if(poster){
    output.unshift(...editorial(photos.length));
    const windows=output.filter(l=>l.artColor!==undefined).sort((a,b)=>a.w*a.h-b.w*b.h);
    preparePrint(output,windows);
  }
  applyArtEffects(output,plan);
  applyArtFade(output,plan.fade);
  return {layers:output,bg:poster?page:'#080808'};
}

// Only a pair of small exposures receive the single-subject print treatment.
export function preparePrint(layers,windows,{k=1,mirror=false,geometric=false}={}){
  const [first,second]=windows;
  if(first)first.artPrint={
    split:Math.round((geometric?33:46)*k),trail:Math.round(30*k),echo:Math.round(18*k),
    reverseTrail:!mirror,paperEdge:2,rimPattern:'plain',rimTransparency:Math.round(100-65*k)
  };
  if(second)second.artPrint={...second.artPrint,asciiEdge:true,asciiMode:mirror?'left':'right',
    asciiAmount:Math.round((geometric?41:29)*k),asciiRough:58,asciiFeather:24,asciiDensity:26,asciiOpacity:90};
  if(geometric){
    // Position a single, light proof screen against the outer edge.
    if(!second)return;
    const x=(second.x+(mirror?-1:1)*second.w*.32)/12;
    layers.push(paper('印刷网点',ink,[Math.max(2,Math.min(87,x-5)),second.y/8-7,11,9],
      {screenDots:true,opacity:45*k,artSignalMark:true}));
    return;
  }
  layers.push(paper('印刷网点',ink,[67,16,18,10],{screenDots:true,opacity:58,artSignalMark:true}),
    paper('套印线框',ink,[19,10,20,14],{registration:true,opacity:48,artSignalMark:true}));
}

// Keep the source tone independent of the reversible colour proof.
export function applyArtEffects(layers,{color,lines,signal=true,colorAreas=[],lineAreas=[]}){
  for(const layer of layers){
    if(layer.artSignalMark && layer.artPrintOn!==signal)layer.hidden=!signal;
    if(layer.artPrint && layer.artPrintOn!==signal){
      layer.signalVersion=1;
      for(const key of Object.keys(layer.artPrint)){
        if(signal)layer[key]=layer.artPrint[key];
        else if(layer.artPrintOn){
          layer.artPrint[key]=layer[key];
          delete layer[key];
        }
      }
    }
    if(layer.artSignalMark||layer.artPrint)layer.artPrintOn=signal;
    if(layer.artColor===undefined)continue;
    if(color){
      layer.artTone??=layer.tone;
      layer.tone=!colorAreas.length&&layer.artColor?'original':'mono';
    }else if(layer.artTone!==undefined){
      layer.tone=layer.artTone;
      delete layer.artTone;
    }
    layer.artColorAreas=color&&colorAreas.length?colorAreas:null;
    layer.artLineAreas=lines&&lineAreas.length?lineAreas:null;
    layer.artInk=lines?(color?'#fff9ed':'#ffab27'):null;
  }
}

const ramp=(level,start,end)=>Math.max(0,Math.min(1,(level-start)/(end-start)));

// Only re-weight the current layers. In particular, a slider drag cannot
// regenerate crops, reset a manual move or change the random seed.
export function applyArtFade(layers,strength=0){
  for(const l of layers){
    if(!['photo','paper'].includes(l.kind)||l.registration||l.screenDots||l.artLabel)continue;
    const x=l.x/1200-.5,y=l.y/800-.5;
    const horizontal=l.kind==='paper'&&l.w>3*l.h;
    const vertical=l.kind==='paper'&&l.h>3*l.w;
    l.fadeDirection??=horizontal||(!vertical&&Math.abs(x)>Math.abs(y))?
      (x<0?'left':'right'):(y<0?'up':'down');
    l.fadeStrength=Math.round(strength*(l.artCore ? .32 : 1));
  }
}

// A single exposure continues through every cut. Increasing density changes
// the outline, never the magnification or the number of copies of the hero.
function geometry(photos,{shape,seed,level},rng){
  const t=level/100,mirror=seed!==0&&rng()<.5;
  const flip=([x,y,w,h])=>[mirror?100-x-w:x,y,w,h];
  const [sx,sy,shift,tilt]=!seed?[1,1,0,0]:[
    [1,.91,0,.12],[.78,1,4,0],[1,.85,0,-.13],
    [.86,.96,-4,.12],[1,.74,0,0],[.83,1,1,-.18]
  ][shape];
  const hero=photos[0],layers=[];
  const cuts=layouts[shape].map(([x,y,w,h],i)=>{
    // Grow at the outer edge only, leaving a continuous centre.
    const dx=i?(t-.12)*Math.sign(x+w/2-50)*4:0;
    const dy=i?(t-.12)*Math.sign(y+h/2-50)*3:0;
    const jitter=seed?(rng()-.5)*5:0;
    w=(w+Math.abs(dx)+jitter)*sx;h=(h+Math.abs(dy)-jitter)*sy;
    x=50+(x-50+Math.min(0,dx))*sx+shift+tilt*(y-50);
    y=50+(y-50+Math.min(0,dy))*sy;
    return flip([Math.max(7,Math.min(93-w,x)),Math.max(9,Math.min(88-h,y)),w,h]);
  });
  if(shape===1)layers.push(paper('深青衬纸','#17323b',flip([31,10,37,78]),{opacity:78}));
  if(shape>=3)layers.push(Collage.paper('圆形衬纸','#b69268',...box(flip([14,15,20,15])),'circle',0,{opacity:40}));
  // Detail photos occupy existing peripheral slots before expanding into
  // the margins. The default single photo never creates extra insets.
  const count=Math.min(photos.length-1,Math.ceil(level/5));
  const slots=cuts.length-3;
  for(const [i,r] of cuts.entries()){
    const n=i-2,asset=n>0&&n<=count?photos[n]:hero;
    const layer=Collage.photo(asset,...box(r),{
      name:'主景切片 '+(i+1),artCore:i===0,artColor:i===0||i===1||i===4,
      artBorder:i===1||i>=3?2.5:0,opacity:shape===0&&i===2?35:100
    });
    if(asset===hero&&hero.kind!=='cutout')layer.artUV=cropFor(r,hero.image.width/hero.image.height,[4,3,92,94]);
    layers.push(layer);
  }
  for(let i=slots;i<count;i++){
    const j=i-slots,asset=photos[i+1];
    const r=flip([j%2?79:8,12+Math.floor(j/2)*10.8,13,10.6]);
    layers.push(Collage.photo(asset,...box(r),{name:'旁片 · '+asset.name,artColor:j%3===1,artBorder:2}));
  }
  // Extend two opposing edges with narrow, registered tabs. Keep the
  // same optical scale as the centre so these never repeat the subject.
  const [cx,cy,cw,ch]=cuts[0];
  const tabs=[];
  for(const [side,start] of [[-1,38],[1,56]]){
    const k=ramp(level,start,100);
    if(!k)continue;
    const left=(side<0)!==mirror;
    const width=9+10*k,height=5+7*k;
    const x=left?cx-width+4:cx+cw-4;
    const y=cy+ch*(side<0 ? .54 : .47);
    const r=[Math.max(5,Math.min(95-width,x)),Math.min(86-height,y),width,height];
    const tab=Collage.photo(hero,...box(r),{
      name:'边缘拼片 '+(tabs.length+1),artColor:side>0,artBorder:2.1,opacity:100*k
    });
    tab.artUV=cropFor(r,hero.image.width/hero.image.height,[4,3,92,94]);
    tabs.push(tab);
  }
  layers.push(...tabs);
  if(level>=70){
    const k=.18+.82*ramp(level,70,100);
    preparePrint(layers,tabs,{k,mirror,geometric:true});
  }
  const [x,y,w,h]=cuts.at(-1);
  layers.push(paper('裁切标记',ink,[x,y+h+.8,w*.54,.28],{opacity:58}));
  if(level>35)layers.push(paper('细长色标',shape===1?'#954f39':ink,
    flip([shape===1?16:76,shape===1?64:32,shape===1?13:.36,shape===1?1.2:11]),{opacity:62*ramp(level,35,95)}));
  const words=['S T R E E T    /    0 1','S T I L L    F R A M E','E V E R Y   D A Y',
    'A F T E R G L O W','O P E N    F I E L D','I N    T R A N S I T'];
  const top=shape===2||shape===4;
  const edge=top?Math.min(...cuts.map(r=>r[1])):Math.max(...cuts.map(r=>r[1]+r[3]));
  const ty=top?Math.min(5,edge-5):Math.max(91,edge+3);
  layers.push(caption(words[shape],[28,ty,44,1.78+.36*t],{opacity:76,align:'center'}));
  return layers;
}

// Fit the photograph first and use the remaining space as paper.
// Match by aspect before placing so a wide scene doesn't end up in a slit.
function contactSheet(photos,column){
  const [hero,...rest]=photos;
  const ratio=p=>p.image.width/p.image.height/.75;
  const fit=(asset,[x,y,w,h],ax=.5,ay=.5)=>{
    const aspect=ratio(asset),fw=Math.min(w,h*aspect),fh=Math.min(h,w/aspect);
    return {asset,r:[x+(w-fw)*ax,y+(h-fh)*ay,fw,fh]};
  };
  const main=fit(hero,[column,37,96-column,38],0,.5);
  const spread=[main];
  const right=column+main.r[2];
  const head=rest.length===1?[12,6,76,24]:[column-21,6,21,24];
  const slots=[
    [head,rest.length===1 ? .5 : 1,1],
    [[column,8,47,22],0,1],
    [[column-19,68,19,24],1,0],
    [[5,36,column-21,13],1,1],
    [[column,75,21,17],0,0],
    [[5,10,column-26,20],1,.8],
    [[right,45,96-right,21],0,.5]
  ];
  // A landscape hero may span the right margin. Use the empty row
  // below its baseline instead of covering it with another photograph.
  if(right>=83){
    const bottom=main.r[1]+main.r[3];
    slots[6]=bottom<=69 ? [[column,bottom,42,75-bottom],1,0] : [[column+21,75,22,6],0,.5];
  }
  const pending=rest.slice(0,slots.length);
  for(const [frame,ax,ay] of slots){
    if(!pending.length)break;
    const cost=a=>Math.abs(Math.log(ratio(a)*frame[3]/frame[2]));
    const chosen=pending.reduce((a,b)=>cost(a)<=cost(b)?a:b);
    pending.splice(pending.indexOf(chosen),1);
    spread.push(fit(chosen,frame,ax,ay));
  }
  return spread;
}

// Separate editorial grid: a large, uninterrupted photograph, two rails
// of type and a few tightly registered details. The yellow stock sits behind.
function posterLayout(photos,{shape,level,seed},rng){
  const t=level/100,mirror=shape%2===1;
  const flip=([x,y,w,h])=>[mirror?100-x-w:x,y,w,h];
  const gold=['#ffce04','#fbc521','#ffd32c'][shape%3];
  const layers=[{...paper('制图方格','#454540',[0,0,100,100],{opacity:72}),
    kind:'mark',markGroup:'fill',pattern:'grid',seed:729}];
  const strip=(r,props={})=>paper('网印黄纸',gold,flip(r),{pressStock:true,...props});
  // A type column moves as one unit, keeping its original reading order.
  const label=(text,r,props)=>{
    const layer=caption(text,flip(r),{align:'left',color:'#121213',...props});
    const [x,y]=r;
    if(shape>=4 && y>=6 && y<94){
      const axis=x===6&&y<70?57.7:x===column-15?53:x===column+21?87.3:layer.y/8;
      layer.y+=8*(100-2*axis);
    }
    return layer;
  };
  const bold=(text,r,props={})=>label(text,r,{mono:false,pressFace:true,...props});
  const index=String(shape+1).padStart(2,'0');
  const dx=shape>=4?4:shape>=2?-3:0;
  const column=41+dx;
  const end=column+41;
  const cuts=[
    [column,37,41,38],
    [23+dx,6,19,24],[48+dx,15,29,15],
    [6,38,column-22,11],[column-18,68,18,24],
    [column,75,21,16],[end,49,96-end,10],[6,17,17+dx,10]
  ];
  // Even at minimum density a batch remains a multi-photo layout.
  const n=Math.min(photos.length,Math.max(2,1+Math.ceil(level/5)));
  const spread=n>1?contactSheet(photos.slice(0,n),column):null;
  const rail=spread?column+spread[0].r[2]:end;
  const bars=[[16-4*t,12,51+4*t,6],[column,15,47+2*t,15],
    [column-30,30,30,8],[column-16,38,16,30],[Math.min(rail,91),52,5+2*t,16],
    [column+21,75,22,6],[column-22,77,spread&&n<4?22:6,14]];
  layers.push(...bars.map(r=>strip(r)));
  const pictures=[];
  const zones=[[.5,.5],[.17,.25],[.76,.17],[.76,.48],[.34,.81],[.77,.79],[.04,.53],[.86,.59]];
  for(const [i,rect] of (spread?spread.map(p=>p.r):cuts).entries()){
    const asset=spread?spread[i].asset:photos[0];
    const opacity=i<n||i<5?100:100*ramp(level,(i-5)*22+5,(i-5)*22+45);
    if(!opacity)continue;
    const r=flip(rect);
    const p=Collage.photo(asset,...box(r),{name:i?'取景细节 '+i:'主景切片 1',tone:'mono',
      artCore:i===0,artColor:i===0||i===3,opacity,artBorder:i?1:0,fit:'cover'});
    if(i&&asset===photos[0]&&asset.kind!=='cutout'){
      const [cx,cy]=zones[i];
      const scale=1.08+t*.35;
      const [,,a,b]=cropFor([0,0,r[2]*scale,r[3]*scale],asset.image.width/asset.image.height,[0,0,100,100]);
      const pos=(v,size)=>Math.max(0,Math.min(1-size,v-size/2+(seed?(rng()-.5)*.3:0)));
      p.artUV=[pos(cx,a),pos(cy,b),a,b];
    }
    pictures.push(p);
  }
  layers.push(...pictures);
  const details=pictures.slice(1).sort((a,b)=>a.w*a.h-b.w*b.h);
  preparePrint(layers,spread?[details[0],details[1]||details[0]]:[pictures[3],pictures[2]],
    {mirror,k:spread ? .6+.25*t : 1});
  for(const l of layers)if(mirror&&l.artSignalMark)l.x=1200-l.x;
  // Keep typography above print textures, and never put a label over the subject.
  const edge=column-16,wide=edge-6;
  const titles=['FIELD\nNOTES','STILL\nLIFE','LIGHT\nSTUDIES','OPEN\nFRAME','PHOTO\nESSAY','CONTACT\nSHEET'];
  layers.push(
    bold(titles[shape],[column+18,30,32,6.95],{name:'海报标题'}),
    label('A R C H I V E',[6,49.4,wide,2.1]),
    label('VOL. '+index+'  /  36',[6,52,wide,2]),
    bold('Camera\nStudies',[6,55,wide,6.4]),
    label('Observations\nin passing light',[6,62,wide,4]),
    label('SERIES  /  '+index,[edge+1,40,14,2],{align:'center'}),
    label('A study of\nlight and\nshadow.\n\nSmall signs\nof a place\nin motion.',[edge+1,44,14,16],{align:'center'}),
    bold('FRAME',[edge+1,63,14,3]),
    bold('Nº '+index,[column+21,81,22,7.6]),
    label('Frame Lab\nVisual Archive',[column+21,89,22,4.6]),
    label('F  /  '+index,[6,84,11,3]),
    label('PHOTOGRAPHIC   STUDIES     •     CONTACT   PRINT',[6,3,69,1.6],{opacity:40+60*t}),
    label('IMAGE  INDEX     /     '+String(n).padStart(2,'0'),[6,94,41,2],{opacity:58+42*t})
  );
  // The bottom contact strip is reserved for genuinely different uploads.
  for(let i=cuts.length;i<n;i++){
    const asset=photos[i];
    layers.push(Collage.photo(asset,...box(flip([48+(i-cuts.length)*6,94,5.7,4.5])),
      {name:'底片 · '+asset.name,fit:'contain',tone:'mono',artColor:false}));
  }
  // Shift the entire register (including the press marks) between
  // masthead, top-led and bottom-led editions. Keep the contact strip
  // and folio fixed and preserve reading order inside each type block.
  if(shape>=2)for(const l of layers){
    const y=l.y/8;
    if(l.pattern==='grid'||y<6||y>=94)continue;
    if(shape<4){
      l.y+=8*(y<37?57:-31);
    }else if(l.kind!=='type')l.y=800-l.y;
  }
  return layers;
}

export function composeArt(photos,plan){
  const rng=Collage.random(plan.seed);
  if(plan.classic)return classic(photos,plan,rng);
  const layers=plan.poster?posterLayout(photos,plan,rng):geometry(photos,plan,rng);
  applyArtEffects(layers,plan);
  applyArtFade(layers,plan.fade);
  return {aspect:'journal',bg:plan.poster?'#fbfaf7':page,layers};
}
