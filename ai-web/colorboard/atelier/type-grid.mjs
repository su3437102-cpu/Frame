import {Collage} from './artwork.mjs';

export const gridDesign={id:'glyph',group:'glyph',title:'字形九宫',action:'移动照片，或在九宫格编辑中选择导出区域。',palette:['#b93828','#ffffff']};
export const gridStock=['雪中等车','薄野夜色','雪街出租车','红色电车','夜班巴士','雪屋','风雪','冬日斜阳','车窗','店前','暮色','站台'].map((name,i)=>({
  id:'sapporo-'+i,file:'sapporo/'+i+'.webp',name,kind:'source'
}));
export const gridDefaults={word:'札幌',mode:'photo',background:'white',caption:'SAPPORO',seed:0};
export const cleanWord=value=>Array.from(value.replace(/\s/g,'')).slice(0,4).join('')||'札幌';

// Sheet units are 1/1200 of the board. Each group is cut from one
// exposure, even when the resulting prints land on different tiles.
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const strokes=[
  [
    [[40,141],[370,141],[370,213],[329,213],[329,254],[40,254]],
    rect(166,39,119,513),
    [[28,357],[126,251],[201,253],[201,291],[81,448],[28,448]],
    [[295,262],[369,317],[369,394],[295,330]],
    [[431,87],[588,61],[554,515],[408,515]],
    [[407,426],[644,426],[670,354],[747,354],[747,525],[667,525],[667,563],[407,563]]
  ],[
    [[436,704],[681,704],[681,960],[623,960],[623,780],[501,780],[501,1029],[436,1029]],
    rect(517,621,91,522),
    rect(717,597,352,72),
    rect(771,687,347,52),
    rect(717,754,357,60),
    rect(884,823,89,103),
    [[717,836],[803,836],[865,916],[783,916]],
    [[1041,829],[1132,829],[1061,910],[988,910]],
    rect(689,925,471,77),
    [[784,998],[906,998],[772,1147],[635,1147]],
    [[919,1003],[1036,1003],[1036,1072],[1083,1072],[1083,1048],[1147,1048],[1147,1129],[919,1129]]
  ]
];
// The open channels between adjacent edges suggest 木 / 乚 and 巾 / 晃.
// No overlaid lettering or inverted type mask is used for these windows.
const spaces=[
  [
    [[53,64],[232,64],[232,189],[103,189],[103,148],[53,148]],
    rect(263,33,156,156),
    [[38,219],[198,219],[101,394],[38,394]],
    [[80,463],[229,256],[229,553],[80,553]],
    [[263,255],[317,303],[317,272],[278,219],[426,219],[426,504],[263,504]],
    [[464,99],[762,99],[762,347],[708,347],[708,442],[464,442]],
    rect(388,478,312,86)
  ],[
    [[391,671],[551,671],[551,737],[457,737],[457,1059],[391,1059]],
    [[582,597],[729,597],[729,978],[671,978],[671,737],[582,737]],
    rect(487,766,64,380),
    [[582,766],[640,766],[640,1012],[791,1012],[704,1120],[582,1120]],
    rect(762,635,334,64),
    rect(799,727,346,70),
    [[762,825],[847,825],[891,922],[762,922]],
    [[879,825],[1010,825],[965,922],[926,922]],
    [[1053,815],[1134,815],[1134,922],[1002,922]],
    [[749,953],[835,953],[810,986],[749,986]],
    [[876,953],[964,953],[964,1162],[725,1162]],
    [[1000,952],[1177,952],[1177,998],[1127,998],[1127,1084],[1000,1084]]
  ]
];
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
function mosaic(n){
  const cuts=[
    [[0,.08,.56,.41],[.575,0,.425,.49],[.04,.51,.32,.49],[.375,.51,.55,.39]],
    [[.02,0,.36,.9],[.395,.09,.54,.37],[.395,.485,.31,.515],[.72,.485,.28,.43]],
    [[0,.03,.54,.97],[.555,0,.43,.68],[.555,.695,.37,.305]],
    [[.06,0,.94,.44],[0,.46,.49,.5],[.51,.46,.46,.54]]
  ];
  if(n===1)cuts[0]=[[0,.12,.31,.53],[.32,.02,.64,.29],[.32,.32,.4,.48],[.73,.32,.27,.32],[.07,.66,.24,.29],[.32,.81,.4,.18],[.73,.65,.21,.24]];
  return fields(n).map(([x,y,w,h],index)=>cuts[index].map(([u,v,a,b])=>rect(x+w*u,y+h*v,w*a,h*b)));
}

function layout(word,space){
  const n=Array.from(word).length;
  const groups=word==='札幌'?(space?spaces:strokes):mosaic(n);
  const extras=n===2?corners:n===3?[rect(668,660,435,315)]:[];
  return {groups,frames:[...groups,...extras.map(points=>[points])]};
}

export function gridCapacity(word,available){
  const {frames}=layout(cleanWord(word),false);
  return Math.min(available,frames.flat().length);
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
  const picks=space?[7,4,6,3,2,10,5,1]:[0,1,6,3,9,4,5,11];
  const order=builtIn?[...picks.map(i=>photos[i]),...photos.filter((_,i)=>!picks.includes(i))]:photos.slice();
  if(seed)for(let i=order.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  const {groups,frames}=layout(word,space);
  order.length=Math.min(order.length,Math.max(1,Math.round(plan.count||8)),frames.flat().length);
  // Reserve the large connected runs for the first exposures. Extra
  // photos can take over an entire turn, never every individual stroke.
  const turns=handmade
    ? (space?[[0,0,1],[1,0,1,2,3],[0,6],[1,4,5]]:[[0,4,5],[1,0,1],[0,5],[1,6,7]])
    : groups.map((pieces,k)=>[k,pieces.length-1]);
  const slots=frames.map((pieces,k)=>pieces.map(()=>k%order.length));
  turns.slice(0,Math.max(0,order.length-frames.length)).forEach(([k,...indices],i)=>{
    for(const index of indices)slots[k][index]=frames.length+i;
  });
  // Beyond the editorial default, release one slice from the most
  // populated exposure at a time, keeping the existing cuts in place.
  for(let i=frames.length+turns.length;i<order.length;i++){
    const counts=Array(i).fill(0);
    slots.flat().forEach(slot=>counts[slot]++);
    const split=counts.indexOf(Math.max(...counts));
    const row=slots.find(indices=>indices.includes(split));
    row[row.lastIndexOf(split)]=i;
  }
  const focus=()=>seed ? .28+random()*.44 : .5;
  const variation=seed?random()-.5:0;
  const crops=order.map((source,i)=>{
    const points=frames.flatMap((pieces,k)=>pieces.filter((_,j)=>slots[k][j]===i)).flat();
    if(!points.length)return;
    const [left,top,width,height]=bounds(points);
    const focusX=builtIn&&handmade&&i===0 ? (space ? .28 : .59) : focus();
    return {source,left,top,width,height,focusX,focusY:focus()};
  });
  frames.forEach((pieces,k)=>{
    for(const [j,points] of pieces.entries()){
      const {source,left,top,width,height,focusX,focusY}=crops[slots[k][j]];
      const [x,y,w,h]=bounds(points);
      const cut=k<groups.length;
      const drift=cut?variation*Math.min(16,w*.12,h*.12):0;
      layers.push(image(source,x+drift*Math.sin(j*3),y+drift*Math.cos(j*5),w,h,{
        mask:'polygon',points:points.map(([px,py])=>[(px-x)/w,(py-y)/h]),
        gridCut:!handmade&&cut,gridFrame:[(x-left)/width,(y-top)/height,w/width,h/height],
        focusX,focusY
      }));
    }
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
  fields(letters.length).forEach(([x,y,w,h],i)=>{
    ctx.clearRect(0,0,res,res);
    ctx.font=face;
    const ch=letters[i],m=ctx.measureText(ch);
    const a=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,b=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
    if(!a||!b)return;
    ctx.save();
    const margin=flow ? (inverse ? -16 : 33) : (inverse ? 89 : 42);
    const small=/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch);
    if(small){ctx.translate(res*.12,res*.24);ctx.scale(.73,.73)}
    ctx.translate(margin,margin);
    ctx.scale((res-margin*2)/a,(res-margin*2)/b);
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
