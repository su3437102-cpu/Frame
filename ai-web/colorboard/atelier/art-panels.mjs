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
  [[27,27,39,51],[36,48,32,40],[18,19,39,33],[64,24,11,29],[52,61,29,24],[22,70,12,10]],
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
export function preparePrint(layers,windows){
  const [first,second]=windows;
  if(first)first.artPrint={split:48,trail:19};
  if(second)second.artPrint={asciiEdge:true,asciiMode:'right',asciiAmount:30,asciiRough:58,asciiFeather:24,asciiDensity:26,asciiOpacity:90};
  layers.push(paper('印刷网点',ink,[67,36,21,17],{screenDots:true,opacity:80,artSignalMark:true}),
    paper('套印线框',ink,[18,12,34,20],{registration:true,opacity:76,artSignalMark:true}));
}

// Keep the source tone independent of the reversible colour proof.
export function applyArtEffects(layers,{color,lines,signal=true}){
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
      layer.tone=layer.artColor?'original':'mono';
    }else if(layer.artTone!==undefined){
      layer.tone=layer.artTone;
      delete layer.artTone;
    }
    layer.artInk=lines?(color?'#fff9ed':'#ffab27'):null;
  }
}

const ramp=(level,start,end)=>Math.max(0,Math.min(1,(level-start)/(end-start)));

// Borrow isolated silhouettes and paper from the original series. Keep
// this independent of the cut RNG so new details never resample a window.
function accents(layers,front,flip,{shape,accent=shape,level}){
  const opacity=100*ramp(level,62,94);
  if(!opacity)return;
  const [asset,rect]=[
    ['montage-flock',[6,9,30,15]],['montage-wind-tree',[66,50,24,37]],
    ['montage-branch',[8,24,24,48]],['montage-flight',[69,16,17,15]]
  ][accent%4];
  const disc=flip([12,12,16,12]);
  if(level>73&&shape<3)layers.push(Collage.paper('朱红圆片','#b84a30',...box(disc),'circle',0,{opacity:86*ramp(level,73,100)}));
  front.push(Collage.photo(CollageTemplates.library.find(a=>a.id===asset),...box(flip(rect)),{opacity,tone:'mono'}));
  if(level>84)front.push(paper('套印线框',ink,flip([56,64,32,21]),{registration:true,opacity:67*ramp(level,84,100)}));
}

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

// Reserve the type area before cutting. A new detail entering the page
// should never move existing windows or distort the original projection.
function folio(shape,level,mirror){
  const top=shape===2||shape===4;
  const t=level/100;
  const height=1.8+2.7*t;
  const margin=shape===4?6.4-3.3*t:5-2.6*t;
  const y=top?margin:100-margin-height;
  const width=38+t*28;
  const x=(100-width)/2+((shape%2===1)!==mirror?1:-1)*t*(100-width-14)/2;
  const words=['S T R E E T    /    0 1','S T I L L    F R A M E','E V E R Y   D A Y',
    'A F T E R G L O W','O P E N    F I E L D','I N    T R A N S I T'];
  return {
    title:caption(words[shape],[x,y,width,height],{opacity:74+26*t}),
    min:top?y+height+1.2:3,
    max:top?97:y-2.7
  };
}

function posterLabels(layers,labels,level,mirror){
  const t=level/100;
  const positions=[[64-5*t,30-4*t,32+5*t,11+3*t],[65,85+t,25+6*t,4+2*t],[27,40-t*2,13+2*t,25+5*t]];
  for(const [i,l] of labels.entries()){
    const r=positions[i];
    if(mirror)r[0]=100-r[0]-r[2];
    [l.x,l.y,l.w,l.h]=box(r);
    const [x,y,w,h]=r;
    const fill=i===2?'#ffcf19':page;
    layers.push(paper('文字衬纸',fill,[x-.5,y-.4,w+1,h+.8],{artLabel:true}),l);
  }
}

export function composeArt(photos,plan){
  const {shape,seed,level,poster}=plan;
  const rng=Collage.random(seed);
  if(plan.classic)return classic(photos,plan,rng);
  const background=shape===1?'#e7e7e5':shape===2?'#eeedeb':page;
  const layers=[],front=[];
  const mirror=seed!==0&&rng()<.5;
  const flip=([x,y,w,h])=>[mirror?100-x-w:x,y,w,h];
  // Keep the column, wide band and diagonal distinct even at full density.
  const [sx,sy,shift,tilt]=poster||!seed?[1,1,0,0]:[
    [1,.91,0,.12],[.72,1,5,0],[1,.85,0,-.18],
    [.83,.96,-5,.14],[1,.69,0,0],[.8,1,1,-.23]
  ][shape];
  const cut=([x,y,w,h])=>{
    const j=seed?1:0;
    const dx=(rng()-.5)*9*j,dy=(rng()-.5)*9*j;
    return flip([50+(x+dx-50)*sx+shift+tilt*(y+h/2-50),50+(y+dy-50)*sy,
      (w-dx+(rng()-.5)*5*j)*sx,(h-dy+(rng()-.5)*5*j)*sy]);
  };
  const hero=photos[0],ratio=hero.image.width/hero.image.height;
  function windowLayer(asset,r,name,props={}){
    const photo=Collage.photo(asset,...box(r),{name,tone:poster?'mono':'original',artColor:false,...props});
    if(asset===hero && asset.kind!=='cutout')photo.artUV=cropFor(r,ratio,[4,3,92,94]);
    return photo;
  }
  if(poster){
    const pieces=editorial(photos.length);
    layers.push(...pieces.slice(0,-3));front.push(...pieces.slice(-3));
    if(mirror)for(const l of layers)l.x=1200-l.x;
  }else{
    accents(layers,front,flip,plan);
    if(shape===1){
      layers.push(paper('深青衬纸','#17323b',flip([31,8,37,80])));
      front.push(paper('赤陶横标','#653128',flip([4,68,23,2.2])),paper('黄铜横标','#c99a63',flip([51,84,34,2])));
    }else if(shape===0){
      layers.push(windowLayer(hero,flip([36,11,27,37]),'上沿薄片',{opacity:44}));
    }
    if(shape>=3){
      const color=['#aa583c','#ca994e','#334b4d'][shape-3];
      layers.push(Collage.paper('圆形衬纸',color,...box(flip([12,14,29,21.75])),'circle',0));
      front.push(paper('横向色标',color,flip([62,71,29,1.7])));
    }
  }
  const area=poster?{min:3,max:97}:folio(shape,level,mirror);
  const contain=r=>{
    r[0]=Math.max(4,Math.min(96-r[2],r[0]));
    r[1]=Math.max(area.min,Math.min(area.max-r[3],r[1]));
  };
  const aligned=layouts[shape].map(cut);
  const density=level/80;
  const posterCuts=[[40,40,41,36],[24,6,20,26],[46,15,22,16],[7,20,17,11],
    [6,39,21,16],[12,59,14,14],[26,71,21,24],[47,77,17,15],[81,49,15,10]];
  if(poster && seed){
    // Exchange groups of exposures while maintaining the title gutter.
    if(shape%3===1){
      posterCuts[0]=[38,41,43,32];
      posterCuts[1]=[9,11,24,23];
      posterCuts[2]=[35,7,26,28];
      posterCuts[3]=[65,12,22,11];
      posterCuts[6]=[17,71,33,18];
    }else if(shape%3===2){
      posterCuts[0]=[39,36,40,43];
      posterCuts[1]=[22,6,32,20];
      posterCuts[2]=[49,12,15,22];
      posterCuts[4]=[7,35,17,26];
      posterCuts[6]=[16,75,22,20];
      posterCuts[7]=[38,76,24,13];
    }
  }
  const windows=poster?posterCuts.map(flip):aligned;
  const keylines=shape===2?3:2;
  for(const [i,r] of windows.entries()){
    const framed=!poster && i>=keylines;
    const delta=(level-12)*.03;
    if(poster&&i){
      r[0]+=(rng()-.5)*(seed?3:0);
      r[1]+=(rng()-.5)*(seed?4:0);
      r[2]+=delta;r[3]+=delta;
    }
    if(!poster){
      r[0]-=delta;r[1]-=delta;r[2]+=delta*2;r[3]+=delta*2;
    }
    contain(r);
    const subject=poster?photos[i%photos.length]:hero;
    const p=windowLayer(subject,r,'主景切片 '+(i+1),{
      artColor:poster?i%3===0:i===0||i===keylines,
      artBorder:framed?3:0,artCore:i===0
    });
    if(poster){
      // Alternate details and establishing frames on a contact sheet.
      if(i && p.artUV){
        const frame=cropFor(r,ratio,[0,0,100,100]);
        const size=i%3===0?1.35:1;
        p.artUV=[Math.max(0,Math.min(1-frame[2]*size,frame[0]+(rng()-.5)*.13)),
          Math.max(0,Math.min(1-frame[3]*size,frame[1]+(rng()-.5)*.13)),frame[2]*size,frame[3]*size];
      }else delete p.artUV;
      p.artBorder=1.6;
    }
    layers.push(p);
    if(!poster&&(i===windows.length-1||shape===0&&i===3)&&shape!==1){
      const [x,y,w,h]=r;
      layers.push(paper('裁切标记',ink,[x,y+h+1,w*.68,.45]));
    }
  }
  const firstExtra=poster?posterCuts.length:1;
  const detail=Math.max(0,(level-12)*9/88);
  const distinct=Math.min(Math.max(0,photos.length-firstExtra),level/5);
  const count=Math.min(extra.length,Math.ceil(Math.max(detail,distinct)));
  for(let i=0;i<count;i++){
    const asset=photos[i+firstExtra]||hero;
    const r=cut(extra[(i+seed)%extra.length]);
    const scale=poster ? .64 : .66+density*.37;
    r[2]*=scale;r[3]*=scale;
    contain(r);
    const p=windowLayer(asset,r,'局部 '+(i+1)+' · '+asset.name,{
      artBorder:2,artColor:i%3===1,
      opacity:100*ramp(Math.max(detail,distinct),i,i+1)
    });
    if(asset===hero && p.artUV){
      const [x,y,w,h]=p.artUV;
      p.artUV=[x+w*.1,y+h*.1,w*.8,h*.8];
    }
    layers.push(p);
  }
  if(!poster && level>36)layers.push(paper('细长色标','#99503c',flip([74,45,1,level*.34]),{opacity:100*ramp(level,36,48)}));
  const result=poster?layers:layers.concat(front);
  if(poster){
    const exposures=layers.filter(l=>l.artColor!==undefined);
    preparePrint(result,[exposures[3],exposures[8]]);
    if(mirror)for(const l of result)if(l.artSignalMark)l.x=1200-l.x;
    posterLabels(result,front,level,mirror);
  }else result.push(area.title);
  applyArtEffects(result,plan);
  applyArtFade(result,plan.fade);
  return {aspect:'journal',bg:poster?page:background,layers:result};
}
