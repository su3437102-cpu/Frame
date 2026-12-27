import {Collage} from './artwork.mjs';

export const gridDesign={id:'glyph',group:'glyph',title:'字形九宫',action:'移动照片，或在九宫格编辑中选择导出区域。',palette:['#b93828','#ffffff']};
export const gridStock=['雪中等车','薄野夜色','雪街出租车','红色电车','夜班巴士','雪屋','风雪','冬日斜阳','车窗','店前','暮色','站台'].map((name,i)=>({
  id:'sapporo-'+i,file:'sapporo/'+i+'.webp',name,kind:'source'
}));
export const gridDefaults={word:'札幌',mode:'photo',background:'white',caption:'SAPPORO',seed:0};
export const cleanWord=value=>Array.from(value.replace(/\s/g,'')).slice(0,4).join('')||'札幌';

// A 1200-unit square with seams at 400 and 800. The broad strokes are
// individual prints, with the longest exposures continuing across the seams.
const sapporo=[
  [36,151,348,114,0],[58,279,145,178,7,'fall'],[277,282,111,125,2,'rise'],[169,41,111,520,8],
  [436,67,138,451,9],[438,443,306,124,5],[656,352,88,82,3],
  [445,706,249,77,11],[445,792,68,215,4],[625,792,69,190,7],[531,632,78,518,10],
  [743,618,375,198,1,'sun'],[885,828,80,124,9],[740,842,108,70,5],[1022,834,124,78,0],
  [715,925,446,78,2],[742,1012,157,135,7,'fall'],[946,1011,85,141,4],[1031,1074,118,78,11]
];
// The two spare corners form an index and an establishing shot.
const corners=[[821,45,331,343,6],[49,622,279,161,11],[113,833,263,226,3]];
const steps={
  fall:[[.35,0],[1,0],[1,.57],[.66,.57],[.66,1],[0,1],[0,.39],[.35,.39]],
  rise:[[0,0],[.7,0],[.7,.35],[1,.35],[1,1],[.32,1],[.32,.7],[0,.7]]
};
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
    [[0,.06,.56,.43,0],[.575,0,.425,.49,2],[.04,.51,.32,.49,8],[.375,.51,.59,.44,7]],
    [[.02,0,.36,.95,10],[.395,.055,.60,.41,4],[.395,.485,.31,.515,1],[.72,.485,.28,.46,9]],
    [[0,.03,.54,.97,10],[.555,0,.43,.68,2],[.555,.695,.37,.305,11]],
    [[.06,0,.94,.44,3],[0,.46,.49,.5,0],[.51,.46,.46,.54,9]]
  ];
  if(n===1)cuts[0]=Array.from({length:9},(_,i)=>[(i%3)*.338,Math.floor(i/3)*.338,.324,.324,[3,0,8,9,2,4,5,10,1][i]]);
  return fields(n).flatMap(([x,y,w,h],index)=>cuts[index].map(([u,v,a,b,i])=>[x+w*u,y+h*v,w*a,h*b,i]));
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
  const builtIn=!sources.length&&!seed;
  const order=photos.slice();
  if(seed)for(let i=order.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  const handmade=word==='札幌' && mode==='photo';
  const boxes=handmade?sapporo:mosaic(n);
  const extras=n===2?corners:n===3?[[668,660,435,315,6]]:[];
  // Split a large window only when an additional input needs a place.
  while(!handmade && boxes.length+extras.length<sources.length){
    const k=boxes.reduce((best,b,i)=>b[2]*b[3]>boxes[best][2]*boxes[best][3]?i:best,0);
    const [x,y,w,h]=boxes[k];
    if(w>=h)boxes.splice(k,1,[x,y,w/2-4,h],[x+w/2+4,y,w/2-4,h]);
    else boxes.splice(k,1,[x,y,w,h/2-4],[x,y+h/2+4,w,h/2-4]);
  }
  const prints=[...boxes,...extras];
  // Distribute uploaded frames before repeating photos for smaller strokes.
  let index=0;
  for(const [x,y,w,h,i,shape] of prints){
    const source=builtIn?photos[i]:order[index%order.length];
    const drift=seed?Math.min(w,h)*.055:0;
    const repeat=index>=order.length;
    const offset=()=>drift*(random()-.5);
    layers.push(image(source,x+offset(),y+offset(),w,h,{
      mask:steps[shape]?'polygon':'rect',points:steps[shape],gridCounters:shape==='sun',gridCut:!handmade&&index<boxes.length,
      focusX:!builtIn&&(repeat||seed) ? .19+random()*.62 : .5,
      focusY:!builtIn&&(repeat||seed) ? .22+random()*.56 : .5
    }));
    index++;
  }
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
export function gridStencil(plan){
  const word=cleanWord(plan.word);
  const weight=plan.mode==='space'?700:900;
  const face=weight+' 360px "FrameLab Grid JP", "HarmonyOS Sans SC", sans-serif';
  const key=word+':'+weight+':'+readyFaces.has(weight);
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
    const margin=inverse?89:42;
    const small=/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(ch);
    if(small){ctx.translate(res*.12,res*.24);ctx.scale(.73,.73)}
    ctx.translate(margin,margin);
    ctx.scale((res-margin*2)/a,(res-margin*2)/b);
    ctx.fillText(ch,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);
    if(!inverse){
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
