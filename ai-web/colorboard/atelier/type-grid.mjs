import {destinations,hokkaidoLayout,gridCity,kanaBoxes,kanaLayout,kanaOrder} from './hokkaido.mjs';
import {Collage} from './artwork.mjs';

export const gridDesign={id:'glyph',group:'glyph',title:'字形九宫',action:'移动照片，或在九宫格编辑中选择导出区域。',palette:['#b93828','#ffffff']};
export const gridStock=['雪中等车','薄野夜色','雪街出租车','红色电车','夜班巴士','雪屋','风雪','冬日斜阳','车窗','店前','暮色','站台'].map((name,i)=>({
  id:'sapporo-'+i,file:'sapporo/'+i+'.webp',name,kind:'source'
}));
export const gridDefaults={word:'札幌',mode:'photo',background:'white',caption:'SAPPORO',seed:0,count:11};
export function cleanWord(value){
  const compact=value.replace(/\s/g,'');
  if(kanaBoxes(compact))return compact;
  const word=Array.from(compact).slice(0,4).join('')||'札幌';
  return /^(新千)?[岁歲]$/.test(word)?word.replace(/[岁歲]/,'歳'):/^(登)?别$/.test(word)?word.replace('别','別'):word;
}

// The first number assigns a print to a shared exposure. Broad windows
// cross the nine-panel seams; smaller offsets only interrupt their edges.
// [exposure, x, y, width, height, opacity, keyline]
const positive=[
  [0,148,49,211,503,88],
  [0,62,133,359,260],
  [0,42,352,142,108,100,3],
  [0,218,229,210,207,100,3],
  [4,451,88,228,367],
  [5,489,393,279,168,100,3],
  [6,342,481,173,91],
  [2,813,67,322,303],
  [3,72,671,242,353],
  [7,226,630,147,123],
];
// As in 札, let a few same-scene crops overlap with fine keylines.
// Keep open gaps on the opposite ends of the staggered strips.
function horo(seed){
  if(seed%2)return [
    [9,487,622,106,523,88],
    [9,408,699,254,152],
    [9,395,792,75,185,100,3],
    [9,606,805,70,210,100,3],
    [1,771,604,344,58,92],
    [1,706,678,368,70],
    [1,747,763,357,50],
    [1,733,627,148,154,100,3],
    [1,836,827,119,108],
    [1,684,915,469,117],
    [1,648,1016,185,110],
    [1,893,980,259,170,100,3],
    [8,636,802,175,97,100,3],
    [10,983,840,148,96,100,3]
  ];
  return [
    [9,488,620,105,513,88],
    [9,414,704,247,163],
    [9,398,811,81,211,100,3],
    [9,605,765,76,187,100,3],
    [1,709,597,353,71,91],
    [1,760,684,345,53],
    [1,709,753,358,58],
    [1,921,634,164,146,100,3],
    [1,852,824,110,92],
    [1,676,901,477,144],
    [1,626,1014,211,130,100,3],
    [1,912,1031,214,95],
    [10,638,843,185,80,100,3],
    [8,985,788,141,98,100,3]
  ];
}

// Each gap is the exposed background between editable photographs.
// Move the small framed prints on remix while keeping shared crop registration.
function negative(seed){
  const alternate=seed%2;
  const print=(slot,x,y,w,h,border=0,extra)=>({slot,points:rect(x,y,w,h),border,extra,linked:true});
  const piece=(slot,points)=>({slot,points,polygon:true,linked:true});
  return [
    // 札 · a connected cross and two diagonal channels cut through one street.
    print(0,66,68,163,125),
    print(0,258,61,174,132),
    piece(0,[[34,221],[229,221],[229,236],[76,411],[34,411]]),
    piece(0,[[79,444],[229,272],[229,525],[79,525]]),
    piece(0,[[258,221],[432,221],[432,390],[399,390],[258,258]]),
    piece(0,[[258,290],[389,417],[432,417],[432,533],[258,533]]),
    print(0,464,54,219,378),
    print(0,476,195,173,182,3),
    // The overlapping building frames turn the vertical gap into a hook.
    print(5,395,462,358,91),
    print(5,711,357,69,158,3),
    print(4,alternate?66:42,43,159,122,3),
    print(6,alternate?258:299,87,133,106,3),
    print(2,822,64,305,316),
    print(2,alternate?787:952,alternate?197:172,198,165,3,13),
    print(0,34,257,104,75,3),
    print(0,alternate?464:556,31,127,131,3,11),
    print(5,332,493,148,60,3,15),
    // 巾 · extend the central channel below the two shorter side gaps.
    print(3,64,651,323,362),
    print(3,alternate?48:180,860,207,189,3,12),
    print(3,336,615,185,94),
    print(1,553,615,213,94),
    print(1,416,739,105,402),
    print(1,553,740,99,382),
    print(1,682,633,84,415),
    print(1,640,1010,104,106),
    // 晃 · the tram spans both openings and the splayed lower channels.
    print(9,756,592,337,32),
    print(10,793,646,275,66),
    print(10,793,737,275,87),
    print(7,1093,603,64,221),
    piece(10,[[742,851],[801,851],[858,949],[742,949]]),
    piece(10,[[839,851],[906,851],[906,950],[890,950]]),
    piece(10,[[932,851],[1045,851],[979,950],[932,950]]),
    piece(10,[[1080,851],[1154,851],[1154,950],[1014,950]]),
    piece(10,[[693,977],[875,977],[752,1149],[693,1149]]),
    piece(10,[[914,977],[957,977],[957,1160],[790,1160]]),
    print(10,988,977,127,117),
    piece(10,[[1142,1043],[1168,1043],[1168,1160],[913,1160],[913,1123],[1142,1123]]),
    print(8,alternate?565:601,alternate?1036:995,166,113,3),
    print(9,alternate?777:997,579,146,45,3),
    print(1,416,alternate?904:821,105,193,3,14)
  ];
}

const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const corners=[rect(844,86,280,277),rect(71,638,265,385)];

function bounds(points){
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x=Math.min(...xs),y=Math.min(...ys);
  return [x,y,Math.max(...xs)-x,Math.max(...ys)-y];
}

const pairs=[[34,37,711,542],[427,610,738,552]];
const quarters=[[36,42,536,527],[615,42,543,527],[37,617,535,536],[613,617,545,536]];
function fields(n){
  if(n===1)return [[64,73,1072,1048]];
  if(n===2)return pairs;
  return quarters.slice(0,n);
}

// Stagger the edges of adjacent frames. Only the inner photographs take
// part in the stencil. Surrounding photographs keep their original shapes.
function printCuts(n){
  const cuts=[
    [[0,.08,.56,.46],[.58,0,.37,.51],[.04,.56,.32,.44],[.38,.54,.59,.36],[.45,.77,.24,.19]],
    [[.355,.47,.605,.46],[.38,.055,.54,.39],[0,.06,.33,.73],[.09,.81,.23,.19]],
    [[0,.03,.54,.97],[.555,0,.43,.68],[.555,.695,.37,.305]],
    [[.06,0,.94,.44],[0,.46,.49,.5],[.51,.46,.46,.54]]
  ];
  if(n===1)cuts[0]=[
    [.23,.24,.46,.46],[.04,.1,.17,.39],[.23,.04,.31,.18],[.56,.085,.26,.135],
    [.71,.24,.26,.29],[0,.51,.21,.24],[.71,.55,.2,.14],[.08,.77,.13,.14],
    [.23,.72,.29,.28],[.54,.72,.27,.2],[.83,.71,.17,.18]
  ];
  return cuts;
}

function layout(word,space,seed=0){
  if(word==='札幌'){
    if(space)return negative(seed);
    const windows=positive.concat(horo(seed));
    return windows.map(([slot,x,y,w,h,opacity=100,border=0],i)=>({
      slot,points:rect(x,y,w,h),opacity,border,linked:i>=positive.length
    }));
  }
  const local=kanaLayout(word,space,seed)||hokkaidoLayout(word,space,seed);
  if(local)return local;
  const n=Array.from(word).length;
  const extras=n===2?corners:n===3?[rect(668,660,435,315)]:[];
  const cuts=printCuts(n);
  const groups=fields(n).map(([x,y,w,h],index)=>cuts[index].map(([u,v,a,b])=>rect(x+w*u,y+h*v,w*a,h*b)));
  const frames=[...groups,...extras.map(points=>[points])];
  let slot=frames.length;
  return frames.flatMap((pieces,k)=>pieces.map((points,j)=>({
    points,slot:j===0?k:slot++,cut:k<groups.length&&j!==0&&j!==3&&j!==4?'edge':false,border:j===4?3:0
  })));
}

export function gridCapacity(word,available){
  const key=cleanWord(word);
  // Use the shared window count so switching polarity keeps all sources.
  const windows=kanaBoxes(key)?layout(key,true):layout(key,false);
  return Math.min(available,windows.length);
}

// Reducing the count joins adjacent frames. Once every scene has a
// photograph, extra sources can replace individual secondary slices.
function assignPhotos(prints,count){
  const total=Math.max(...prints.map(p=>p.slot))+1;
  // Treat each exposure as one unit even when it spans several panels.
  const centers=Array.from({length:total},(_,i)=>{
    const [x,y,w,h]=bounds(prints.filter(p=>p.slot===i).flatMap(p=>p.points));
    return [x+w/2,y+h/2];
  });
  const slots=prints.map(({slot})=>{
    if(slot<count)return slot;
    const [x,y]=centers[slot];
    const distances=centers.slice(0,count).map(([cx,cy])=>Math.hypot(cx-x,cy-y));
    return distances.indexOf(Math.min(...distances));
  });
  for(let next=total;next<count;next++){
    // Reuse inset frames for extra uploads before splitting the central scenery.
    const inset=prints.findIndex(p=>p.extra===next);
    if(inset>=0){
      slots[inset]=next;
      continue;
    }
    const counts=Array(next).fill(0);
    for(const i of slots)counts[i]++;
    const split=counts.indexOf(Math.max(...counts));
    slots[slots.lastIndexOf(split)]=next;
  }
  return slots;
}


// Apply the same change of register to prints, captions and their
// clipping paths. Move complete letter groups, never reverse the type.
function register(word,layout,x,y,w,h,photo=true){
  const n=Array.from(word).length;
  const cx=x+w/2,cy=y+h/2;
  const kana=kanaBoxes(word);
  const turn=(layout||0)%4;
  if(!turn)return [x,y,w,h];
  if(n===2){
    if(cy<580 && turn!==2)x+=cx<790?382:-772;
    if(cy>=580 && turn!==3)x+=cx<400?770:-374;
  }else if(kana && n===3){
    if(cy<280 && turn!==2)x+=cx<800?350:-780;
    if(cy>900 && turn!==3)x+=cx<600?764:-602;
  }else if(kana){
    // Bring the colophon to the top or tighten just one row.
    if(turn!==2)y+=photo?146:-1010;
    if(photo && (cy<510)===(turn===1)){
      x=x*.81+(turn===1?210:18);
      w*=.81;
    }
  }else if(n===3){
    if(cy>580&&turn!==2)x+=cx<600?573:-570;
    if(cy<580&&turn!==1){
      x=x*.78+(turn===2?230:22);
      y=y*.8+106;
      w*=.78;h*=.8;
    }
  }else if(!photo){
    if(turn!==2)y+=1138;
  }else{
    const scale=turn===1?.86:.78;
    x=x*scale+(turn===1?86:turn===2?238:18);
    y=y*scale+(turn===1?34:turn===2?185:150);
    w*=scale;h*=scale;
  }
  return [x,y,w,h];
}

export function gridLayers(sources,plan){
  const {seed,mode,background,caption}=plan;
  const word=cleanWord(plan.word),n=Array.from(word).length;
  const photos=sources.length?sources:gridStock;
  const random=Collage.random(1293+seed);
  const layers=[];
  const image=(source,x,y,w,h,extra)=>Collage.photo(source,(x+w/2)*3,(y+h/2)*2,w*3,h*3,
    {fit:'cover',mask:'rect',gridPart:true,...extra});
  if(background==='blur'){
    layers.push(image(photos[0],-60,-60,1320,1320,{gridBackdrop:true,name:'背景 · '+photos[0].name,opacity:41,blur:12}));
  }
  const space=mode==='space',handmade=word==='札幌';
  const builtIn=!sources.length&&!seed;
  const picks=kanaOrder(word)||destinations[word]?.order || (space?[7,4,6,3,2,5,9,10,8,11,1]:[0,1,6,3,9,5,7,2,10,4,handmade?8:11]);
  const order=builtIn?[...picks.map(i=>photos[i]),...photos.filter((_,i)=>!picks.includes(i))]:photos.slice();
  if(seed)for(let i=order.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  const prints=layout(word,space,seed);
  order.length=Math.min(!space&&kanaBoxes(word)?gridCapacity(word,order.length):order.length,Math.max(1,Math.round(plan.count||gridDefaults.count)),prints.length);
  const slots=assignPhotos(prints,order.length);
  const variation=seed?random()-.5:0;
  const focus=()=>seed ? .28+random()*.44 : .5;
  const crops=order.map((source,i)=>{
    const points=prints.flatMap((p,j)=>slots[j]===i?p.points:[]);
    const [left,top,width,height]=bounds(points);
    const focusX=builtIn&&handmade&&i===0 ? (space ? .055 : .55) : focus();
    return {source,left,top,width,height,focusX,focusY:focus()};
  });
  prints.forEach(({points,cut=false,opacity=100,border=0,linked,polygon},j)=>{
    const {source,left,top,width,height,focusX,focusY}=crops[slots[j]];
    const [x,y,w,h]=bounds(points);
    // Keep seams aligned when changing photographs.
    const drift=variation*(linked?12:Math.min(18,w*.12,h*.12));
    const phase=linked?1:j;
    layers.push(image(source,x+drift*Math.sin(phase*3),y+drift*Math.cos(phase*5),w,h,{
      opacity,artBorder:border,
      ...(polygon?{mask:'polygon',points:points.map(([px,py])=>[(px-x)/w,(py-y)/h])}:{}),
      gridCut:cut,gridFrame:[(x-left)/width,(y-top)/height,w/width,h/height],
      focusX,focusY
    }));
  });


  const ink='#1c2124',red='#c5432e';
  const text=(value,font,x,y,w,h,color=ink,align='left',gridCaption=false)=>{
    if(value)layers.push(Collage.label(value,color,(x+w/2)*3,(y+h/2)*2,w*3,h*3,0,
      {font,align,gridPart:true,gridCaption,tripPrint:true}));
  };
  const mark=(x,y,w,h,color=ink,mask='rect')=>layers.push(Collage.paper('版记',color,(x+w/2)*3,(y+h/2)*2,w*3,h*3,mask,0,{gridPart:true}));
  if(kanaBoxes(word)){
    const city=gridCity(word);
    if(n===3){
      text(caption,'travel-bodoni',825,103,323,82,ink,'left',true);
      mark(829,201,309,2);
      text(city+'　／　北海道','travel-mincho',829,219,246,29);
      mark(1116,224,18,18,red,'circle');
      text(word,'travel-mincho',68,990,275,62);
      text('01   —   09','frame-geist',72,1075,180,25);
    }else{
      mark(60,1061,1080,2);
      mark(60,1101,23,23,red,'circle');
      text(city+'　／　'+word,'travel-mincho',107,1090,443,43);
      text(caption,'travel-bodoni',594,1078,548,72,ink,'right',true);
    }
  }else if(n===2){
    text(caption,'travel-bodoni',818,425,342,68,ink,'left',true);
    mark(824,506,324,1.6);
    text(destinations[word]?destinations[word].kana+'　／　北海道':word,'travel-mincho',821,521,240,28);
    mark(1128,522,18,18,red,'circle');
    text('01  —  09','frame-geist',44,1094,142,24);
    text(word,'travel-mincho',210,1085,162,39,ink,'right');
    mark(50,1080,38,3,red);
  }else if(n===3){
    text(caption,'travel-bodoni',661,992,448,84,ink,'left',true);
    text(destinations[word]?destinations[word].kana+'　／　北海道':word,'travel-mincho',665,1084,400,31);
    if(destinations[word])mark(1094,1091,19,19,red,'circle');
  }else{
    text(caption,'travel-sans',35,5,760,30,ink,'left',true);
    text(word,'travel-mincho',814,5,345,30,ink,'right');
  }
  if(plan.layout)for(const l of layers){
    if(l.gridBackdrop)continue;
    const [x,y,w,h]=register(word,plan.layout,(l.x-l.w/2)/3,l.y/2-l.h/6,l.w/3,l.h/3,l.kind==='photo');
    l.x=(x+w/2)*3;l.y=(y+h/2)*2;l.w=w*3;l.h=h*3;
  }
  return layers;
}

// Build one shared path in sheet coordinates, so seams do not change
// the letterforms and edits can slide a photo underneath a fixed opening.
const fontTasks=new Map();
const readyFaces=new Set();
export function prepareGridFont(mode){
  const weight=mode==='space'?700:900;
  if(!fontTasks.has(weight)){
    const url=new URL('../../../assets/fonts/ui/NotoSansJP-'+(weight===700?'Bold':'Black')+'.ttf',import.meta.url);
    const font=new FontFace('FrameLab Grid JP','url("'+url.href+'")',{weight:String(weight)});
    fontTasks.set(weight,font.load().then(face=>{
      document.fonts.add(face);
      readyFaces.add(weight);
    }).catch(()=>fontTasks.delete(weight)));
  }
  return fontTasks.get(weight);
}
let cached;
export function gridStencil(plan,flow=false){
  const word=cleanWord(plan.word);
  const weight=plan.mode==='space'?700:900;
  const face=weight+' 360px "FrameLab Grid JP", "HarmonyOS Sans SC", sans-serif';
  const key=word+':'+weight+':'+readyFaces.has(weight)+':'+flow+':'+(plan.layout||0);
  if(cached?.key===key)return cached.path;
  const path=new Path2D(),inverse=plan.mode==='space';
  if(inverse)path.rect(0,0,3600,3600);
  const canvas=document.createElement('canvas');
  const res=960;
  canvas.width=canvas.height=res;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const letters=Array.from(word);
  const open=flow==='edge'?printCuts(letters.length):null;
  const kana=flow==='kana'&&kanaBoxes(word);
  (kana||fields(letters.length)).forEach((frame,i)=>{
    const [x,y,w,h]=register(word,plan.layout,...frame);
    ctx.clearRect(0,0,res,res);
    ctx.font=face;
    const ch=letters[i],m=ctx.measureText(ch);
    const a=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,b=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    if((!a||!b)&&!open)return;
    ctx.save();
    const margin=kana?(inverse?6:53):flow ? (inverse ? -16 : 33) : (inverse ? 89 : 42);
    const small=/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch);
    if(small){ctx.translate(res*.12,res*.24);ctx.scale(.73,.73)}
    ctx.translate(margin,margin);
    ctx.scale((res-margin*2)/(a||1),(res-margin*2)/(b||1));
    ctx.fillText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    if(inverse&&flow&&!kana){
      // Open the ends into the gutters and retain more of the scene.
      ctx.globalCompositeOperation='destination-out';
      ctx.lineWidth=10;ctx.lineJoin='round';
      ctx.strokeText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    }else if(!inverse){
      ctx.strokeStyle='black';ctx.lineWidth=kana&&'しんつとべり'.includes(ch)?21:8;ctx.lineJoin='round';
      ctx.strokeText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    }
    ctx.restore();
    // Keep each photograph legible. Only its outer edges follow the
    // glyph, so even a very sparse character retains every exposure.
    if(open){
      for(const [u,v,a,b] of open[i]){
        const x=(u+a*.13)*res,y=(v+b*.15)*res;
        if(inverse)ctx.clearRect(x,y,a*.74*res,b*.7*res);
        else ctx.fillRect(x,y,a*.74*res,b*.7*res);
      }
    }
    const pixels=ctx.getImageData(0,0,res,res).data;
    // Merge consecutive identical runs to keep flat strokes inexpensive.
    const runs=new Map();
    for(let row=0;row<=res;row++){
      if(row<res)for(let col=0;col<res;){
        if(pixels[4*(row*res+col)+3]<128){col++;continue}
        const start=col++;
        while(col<res&&pixels[4*(row*res+col)+3]>=128)col++;
        const id=start*(res+1)+col;
        if(!runs.has(id))runs.set(id,{start,end:col,top:row});
        runs.get(id).bottom=row+1;
      }
      for(const [id,r] of runs)if(r.bottom===row){
        path.rect(3*(x+w*r.start/res),3*(y+h*r.top/res),3*w*(r.end-r.start)/res,3*h*(row-r.top)/res);
        runs.delete(id);
      }
    }
  });
  cached={key,path};
  return path;
}
