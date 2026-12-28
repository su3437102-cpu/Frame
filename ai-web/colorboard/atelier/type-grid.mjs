import {Collage} from './artwork.mjs';

export const gridDesign={id:'glyph',group:'glyph',title:'字形九宫',action:'移动照片，或在九宫格编辑中选择导出区域。',palette:['#b93828','#ffffff']};
export const gridStock=['雪中等车','薄野夜色','雪街出租车','红色电车','夜班巴士','雪屋','风雪','冬日斜阳','车窗','店前','暮色','站台'].map((name,i)=>({
  id:'sapporo-'+i,file:'sapporo/'+i+'.webp',name,kind:'source'
}));
export const gridDefaults={word:'札幌',mode:'photo',background:'white',caption:'SAPPORO',seed:0,count:11};
export const cleanWord=value=>Array.from(value.replace(/\s/g,'')).slice(0,4).join('')||'札幌';

// The first number assigns a print to a shared exposure. Broad windows
// cross the nine-panel seams; smaller offsets only interrupt their edges.
// [exposure, x, y, width, height, opacity, keyline, horizontal shear, backing slot]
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
// The train window supplies the long vertical. A single street
// panorama crosses both halves, with two inset views in 日.
function horo(seed){
  // On alternate shuffles, group the upper and lower streets into
  // different exposures and shift the tall print toward the center.
  if(seed%2)return [
    [8,396,726,304,93],
    [8,396,806,76,231],
    [8,632,794,68,193],
    [10,493,600,119,551,100,3],
    [1,750,597,345,251],
    [1,719,677,418,96,100,3],
    [9,805,630,232,55,98,3,0,1],
    [9,805,764,232,49,98,3,0,1],
    [8,878,832,94,149],
    [8,731,859,106,76,100,0,.32],
    [8,1002,844,128,81,100,0,-.3],
    [8,668,1008,203,143,100,0,-.45],
    [8,913,1031,112,99],
    [8,1004,1078,162,52],
    [8,1104,1050,62,46],
    [8,685,944,467,101,100,3]
  ];
  return [
    [1,423,701,282,147],
    [1,398,778,93,279,100,2],
    [1,639,759,105,206,100,3],
    [10,513,609,105,542,100,3],
    [8,793,596,266,222],
    [8,757,661,363,106,100,3],
    [9,818,626,208,64,100,2,0,8],
    [9,818,728,208,69,100,2,0,8],
    [1,885,814,92,133],
    [1,771,844,88,55,100,0,.18],
    [1,1001,835,122,61,100,0,-.22],
    [1,707,991,180,162,100,0,-.35],
    [1,932,990,107,143],
    [1,1020,1073,140,60],
    [1,1107,1058,53,43],
    [1,677,915,468,127,100,3]
  ];
}

const negative=[
  [4,90,44,192,145],
  [6,302,96,139,101],
  [0,34,216,248,237],
  [0,99,358,183,177,100,3],
  [0,302,216,139,306],
  [0,465,67,241,331],
  [0,486,234,273,197,100,3],
  [5,465,452,204,123],
  [2,829,92,294,285],
  [3,64,650,269,377],
  [3,211,857,150,198,100,3],
  [8,392,631,146,491],
  [7,559,593,178,150],
  [7,559,762,138,321],
  [9,763,636,304,138],
  [10,825,795,335,106],
  [1,723,814,83,241],
  [1,716,923,229,241],
  [1,965,923,160,198],
  [1,660,995,189,124,100,3]
];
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
    const windows=space?negative:positive.concat(horo(seed));
    return windows.map(([slot,x,y,w,h,opacity=100,border=0,offset=0,under],i)=>({
      slot,points:rect(x,y,w,h),offset,opacity,border,under,linked:!space&&i>=positive.length
    }));
  }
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
  return Math.min(available,layout(cleanWord(word),false).length);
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
    const counts=Array(next).fill(0);
    for(const i of slots)counts[i]++;
    const split=counts.indexOf(Math.max(...counts));
    slots[slots.lastIndexOf(split)]=next;
  }
  return slots;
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
  const picks=space?[7,4,6,3,2,5,9,10,8,11,1]:[0,1,6,3,9,5,7,2,10,4,handmade?8:11];
  const order=builtIn?[...picks.map(i=>photos[i]),...photos.filter((_,i)=>!picks.includes(i))]:photos.slice();
  if(seed)for(let i=order.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  const prints=layout(word,space,seed);
  order.length=Math.min(order.length,Math.max(1,Math.round(plan.count||gridDefaults.count)),prints.length);
  const slots=assignPhotos(prints,order.length);
  const variation=seed?random()-.5:0;
  const focus=()=>seed ? .28+random()*.44 : .5;
  const crops=order.map((source,i)=>{
    const points=prints.flatMap((p,j)=>slots[j]===i?p.points:[]);
    const [left,top,width,height]=bounds(points);
    const focusX=builtIn&&handmade&&i===0 ? (space ? .28 : .55) : focus();
    return {source,left,top,width,height,focusX,focusY:focus()};
  });
  const backing=new Map(prints.map((p,i)=>[p.slot,slots[i]]));
  prints.forEach(({points,cut=false,opacity=100,border=0,linked,offset,under},j)=>{
    const {source,left,top,width,height,focusX,focusY}=crops[slots[j]];
    const [x,y,w,h]=bounds(points);
    // Keep seams aligned when changing photographs.
    const drift=variation*(linked?12:Math.min(18,w*.12,h*.12));
    const phase=linked?1:j;
    layers.push(image(source,x+drift*Math.sin(phase*3),y+drift*Math.cos(phase*5),w,h,{
      opacity,artBorder:border,
      // When the two scenes share one upload, separate the insets by
      // tone without changing their registration or drawing white bars.
      ...(under!==undefined&&backing.get(under)===slots[j]?{travelShade:28,tone:'warm'}:{}),
      ...(offset?{mask:'polygon',points:offset>0
        ? [[0,0],[1-offset,0],[1,1],[offset,1]]
        : [[-offset,0],[1,0],[1+offset,1],[0,1]]}:{}),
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
  if(n===2){
    text(caption,'travel-bodoni',818,425,342,68,ink,'left',true);
    mark(824,506,324,1.6);
    text(word==='札幌'?'さっぽろ　／　北海道':word,'travel-mincho',821,521,240,28);
    mark(1128,522,18,18,red,'circle');
    text('01  —  09','frame-geist',44,1094,142,24);
    text(word,'travel-mincho',210,1085,162,39,ink,'right');
    mark(50,1080,38,3,red);
  }else if(n===3){
    text(caption,'travel-bodoni',661,992,448,84,ink,'left',true);
    text(word,'travel-mincho',665,1084,400,31);
  }else{
    text(caption,'travel-sans',35,5,760,30,ink,'left',true);
    text(word,'travel-mincho',814,5,345,30,ink,'right');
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
  const key=word+':'+weight+':'+readyFaces.has(weight)+':'+flow;
  if(cached?.key===key)return cached.path;
  const path=new Path2D(),inverse=plan.mode==='space';
  if(inverse)path.rect(0,0,3600,3600);
  const canvas=document.createElement('canvas');
  const res=960;
  canvas.width=canvas.height=res;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const letters=Array.from(word);
  const open=flow==='edge'?printCuts(letters.length):null;
  fields(letters.length).forEach(([x,y,w,h],i)=>{
    ctx.clearRect(0,0,res,res);
    ctx.font=face;
    const ch=letters[i],m=ctx.measureText(ch);
    const a=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,b=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    if((!a||!b)&&!open)return;
    ctx.save();
    const margin=flow ? (inverse ? -16 : 33) : (inverse ? 89 : 42);
    const small=/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch);
    if(small){ctx.translate(res*.12,res*.24);ctx.scale(.73,.73)}
    ctx.translate(margin,margin);
    ctx.scale((res-margin*2)/(a||1),(res-margin*2)/(b||1));
    ctx.fillText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    if(inverse&&flow){
      // Open the ends into the gutters and retain more of the scene.
      ctx.globalCompositeOperation='destination-out';
      ctx.lineWidth=10;ctx.lineJoin='round';
      ctx.strokeText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    }else if(!inverse){
      ctx.strokeStyle='black';ctx.lineWidth=8;ctx.lineJoin='round';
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
