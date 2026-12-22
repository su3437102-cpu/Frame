import {Collage} from './artwork.mjs';
import {CollageTemplates} from './templates.mjs';

export const editions = ['city-canopy','profile-grid','orbital-ridges','weathered-village'];
export const panels = ['错落街景','纵向叠片','斜向开窗'];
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
  [[24,26,49,51],[52,15,21,36],[73,53,11,32],[62,21,27,20],[9,52,49,36],[16,20,16,12]]
];
const extra = [[67,35,20,22],[10,40,19,15],[44,71,26,18],[54,9,21,17],
  [8,58,14,21],[71,62,20,13],[28,13,13,21],[36,36,16,10],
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
  const {edition,level,seed,color,lines,poster}=plan;
  const layers=CollageTemplates.layout(edition,photos);
  const originals=new Set(photos.map(p=>p.id));
  let n=0;
  const output=[];
  for(const layer of layers){
    if(layer.montageRole==='detail' && level<90)continue;
    if(layer.montageRole==='accent' && level<85)continue;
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
      layer.tone=color&&slot%3!==1?'original':'mono';
      if(lines)layer.artInk=color?'#fff9ed':'#ffab27';
    }
    output.push(layer);
  }
  for(let k=n;k<photos.length;k++){
    output.push(Collage.photo(photos[k],...box(extra[(k-n)%extra.length]),{
      name:'旁片 · '+photos[k].name,tone:color?'original':'mono',artInk:lines?'#ffab27':null
    }));
  }
  if(poster)output.unshift(...editorial(photos.length));
  return {layers:output,bg:poster?page:'#080808'};
}

export function composeArt(photos,plan){
  const {shape,seed,level,poster,lines,color}=plan;
  const rng=Collage.random(seed);
  if(level>=80)return classic(photos,plan,rng);
  const background=shape===1?'#e7e7e5':shape===2?'#eeedeb':page;
  const layers=[],front=[];
  const mirror=seed&&rng()<.5;
  const flip=([x,y,w,h])=>[mirror?100-x-w:x,y,w,h];
  const cut=([x,y,w,h])=>{
    const j=seed?1:0;
    const dx=(rng()-.5)*6*j,dy=(rng()-.5)*7*j;
    return flip([x+dx,y+dy,w-dx+(rng()-.5)*5*j,h-dy+(rng()-.5)*5*j]);
  };
  const lightbox=color||lines;
  const hero=photos[0],ratio=hero.image.width/hero.image.height;
  const aspect=!lightbox||poster?'journal':ratio>1.23?'landscape':ratio>.87?'square':'journal';
  const sheet={journal:.75,landscape:1.5,square:1}[aspect];
  const backdrop=lightbox?[0,0,100,100]:[4,3,92,94];
  const uv=(asset,r)=>cropFor(r,asset.image.width/asset.image.height,backdrop,sheet);
  function windowLayer(asset,r,name,props={}){
    const photo=Collage.photo(asset,...box(r),{name,tone:poster||lines&&!color?'mono':'original',...props});
    if(asset===hero && asset.kind!=='cutout')photo.artUV=uv(asset,r);
    return photo;
  }
  if(lightbox&&!poster){
    layers.push(windowLayer(hero,[0,0,100,100],'黑白底片',{tone:'mono',artInk:lines&&!color?'#ffab27':null}));
  }
  if(poster){
    const pieces=editorial(photos.length);
    layers.push(...pieces.slice(0,-3));front.push(...pieces.slice(-3));
  }else if(!lightbox){
    if(shape===1){
      layers.push(paper('深青衬纸','#17323b',flip([31,8,37,80])));
      front.push(paper('赤陶横标','#653128',flip([4,47,26,2.8])),paper('黄铜横标','#c99a63',flip([51,84,34,2])));
    }else if(shape===0){
      layers.push(windowLayer(hero,flip([36,11,27,37]),'上沿薄片',{opacity:44}));
    }
    front.push(caption(['S T R E E T    /    0 1','S T I L L    F R A M E','E V E R Y   D A Y'][shape],
      [32,shape===2?5:91,36,1.6],{opacity:69}));
  }
  const aligned=layouts[shape].map(cut);
  const density=level/80;
  const posterCuts=[[40,40,41,36],[24,6,20,26],[46,15,22,16],[7,20,17,11],
    [6,39,21,16],[12,59,14,14],[26,71,21,24],[47,77,17,15],[81,49,15,10]];
  // Colour windows reveal the same scene as the black and white base.
  const windows=poster?posterCuts:color?[
    [[12,15,17,69],[31,23,18,53],[51,17,17,64],[70,24,17,50]],
    [[11,20,78,60]],
    [[13,21,35,48],[50,13,34,64],[30,71,18,14]]
  ][shape].map(cut):aligned;
  const keylines=shape===2?3:2;
  for(const [i,r] of windows.entries()){
    const framed=!poster&&!lightbox && i>=keylines;
    const delta=(level-12)*.03;
    if(poster&&i){
      r[0]+=(rng()-.5)*(seed?3:0);
      r[1]+=(rng()-.5)*(seed?4:0);
      r[2]+=delta;r[3]+=delta;
    }
    if(!poster){
      r[0]-=delta;r[1]-=delta;r[2]+=delta*2;r[3]+=delta*2;
    }
    if(!lightbox){
      r[0]=Math.max(4,Math.min(96-r[2],r[0]));
      r[1]=Math.max(3,Math.min(97-r[3],r[1]));
    }
    const subject=poster?photos[i%photos.length]:hero;
    const p=windowLayer(subject,r,'主景切片 '+(i+1),{
      tone:color&&(!poster||i%3===0)?'original':poster||lines?'mono':'original',
      artInk:lines?(color?'#fff9ed':'#ffab27'):null,
      artBorder:framed?3:0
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
    if(!lightbox&&!poster&&(i===windows.length-1||shape===0&&i===3)&&shape!==1){
      const [x,y,w,h]=r;
      layers.push(paper('裁切标记',ink,[x,y+h+1,w*.68,.45]));
    }
  }
  const firstExtra=poster?posterCuts.length:1;
  const count=Math.min(15,Math.max(Math.min(photos.length-firstExtra,Math.floor(level/5)),Math.floor(level/10)-1,0));
  for(let i=0;i<count;i++){
    const asset=photos[i+firstExtra]||hero;
    const r=cut(extra[i]);
    const scale=poster ? .64 : .66+density*.37;
    r[2]*=scale;r[3]*=scale;
    r[0]=Math.max(4,Math.min(96-r[2],r[0]));
    r[1]=Math.max(3,Math.min(97-r[3],r[1]));
    const p=windowLayer(asset,r,'局部 '+(i+1)+' · '+asset.name,{
      artBorder:2,artInk:lines?(color?'#fff9ed':'#ffab27'):null
    });
    if(asset===hero && p.artUV){
      const [x,y,w,h]=p.artUV;
      p.artUV=[x+w*.1,y+h*.1,w*.8,h*.8];
    }
    layers.push(p);
  }
  if(lines&&!color&&!poster){
    // Keep different groups of contours on either side of the cut.
    // A complete monochrome base keeps the unmarked areas continuous.
    for(const [i,p] of layers.entries())if(p.artInk)p.artPass=i===0?1:2+shape;
  }
  if(!lightbox && !poster && level>36)layers.push(paper('细长色标','#99503c',flip([74,45,1,level*.34])));
  const result=layers.concat(front);
  if(sheet!==.75)for(const l of result)l.h*=.75/sheet;
  return {aspect,bg:poster?page:background,layers:result};
}
