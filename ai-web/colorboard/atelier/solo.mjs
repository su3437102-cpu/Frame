import {Collage} from './artwork.mjs';

const stock=id=>'journal-stock-solo-'+id+'.webp';
const specimen=id=>'journal-stock-specimen-'+id+'.webp';
export const cityTheme={key:'city',name:'建筑',title:'CITY',note:'Street signs\npassing light\ncity fragments',tilt:0,sample:'city-street',accent:'city-church'};
export const subjects=[
  {key:'flower',name:'花朵',title:'BLOOM',sample:specimen('B'),accent:specimen('D'),note:'Petal folds\nsoft light\nlate spring',tilt:-19},
  {key:'cloud',name:'云彩',title:'CLOUD',sample:stock('cloud'),accent:stock('moon'),note:'Water vapour\nwind field\nblue hour',tilt:0},
  {key:'coffee',name:'咖啡',title:'CAFÉ',sample:stock('cup'),accent:stock('bean'),note:'Dark roast\nmilk foam\nslow pour',tilt:-27},
  {key:'food',name:'食物',title:'TASTE',sample:stock('berry'),accent:specimen('T'),note:'Garden fruit\nfine seeds\nsummer light',tilt:20}
];

// Every window refers to the same exposure. Project its local crop onto an editable layer.
export function soloPlan(theme,source,aspect,seed=0){
  const art=[],ink='#e6e7e6',wide=aspect>1.52;
  const box=(x,y,w,h)=>[x/.75,y/1.5,w/.75,h/.75];
  const paper=(name,b,props={},color=ink)=>art.push(Collage.paper(name,color,...box(...b),'rect',0,props));
  const frame=b=>paper('取景线',b,{registration:true,opacity:54});
  const text=(str,b,opacity=60,extra={})=>art.push(Collage.label(str,ink,...box(...b),0,{mono:true,opacity,...extra}));
  const pic=(id,name,b,props)=>art.push(Collage.photo({id,name},...box(...b),props));
  const h=Math.min(845,815/aspect),w=h*aspect;
  const slice=(name,x,y,u,v,a,b,scale=1,opacity=100)=>{
    const rect=[x,y,w*a*scale,h*b*scale];
    pic(source,name,rect,{fit:'contain',windowUV:[u,v,a,b],journalMatte:true,alphaEdge:0,signalVersion:1,opacity});
    return rect;
  };
  paper('墨黑底纸',[450,600,900,1200],{},'#050608');
  frame([148,219,174,254]);frame([742,153,135,193]);
  frame([538,1102,446,105]);
  text('STUDY   /   0'+(theme.key==='city'?5:subjects.indexOf(theme)+1),[143,42,121,15]);
  text(theme.note,[129,402,147,48],55);
  text('One subject\nseen through\nseveral panes.\n\nLight gathers\nat the edges.',[135,861,135,110],52);
  text('FRAME   LAB\nFIELD  NOTES',[128,1124,132,34],65);
  // A broken diagonal with a pocket of negative space between the two exposures.
  const fruit=theme.key==='food';
  const top=slice('上部切片',578,wide?290:208,.12,fruit ? .32 : .04,.68,.39,.91);
  frame(top);
  slice('右缘切片',753,408,.71,.24,.27,.35,.98,88);
  slice('下部切片',439,wide?852:869,.28,.61,.44,.38,.92,78);
  const centreY=wide?616:623;
  slice('主体 · 全貌',397,centreY,0,0,1,1,wide ? .9 : .79);
  frame([224,645,238,316]);
  const notch=[562,wide?426:432,241,wide?104:175];
  paper('留黑切口',notch,{},'#050608');
  paper('网点 · 负空间',[561,wide?453:416,259,268],{screenDots:true,opacity:94});
  paper('网点 · 尾迹',[655,841,154,216],{screenDots:true,opacity:64});
  const detail=slice('主体 · 近景',520,674,.34,.33,.292,.38,1.08);
  frame(detail);
  const strip=slice('错位窄片',361,775,.31,.41,.118,.39,1.04,92);
  frame(strip);
  const moon=theme.key==='cloud';
  pic(theme.accent,'辅助 · '+theme.name,[247,251,moon?154:161,moon?154:182],
    {fit:moon?'cover':'contain',mask:moon?'circle':'rect',rotation:theme.tilt,
     tone:theme.key==='flower'?'negative':theme.key==='food'?'original':'mono',opacity:92,signalVersion:1});
  frame([318,326,163,271]);
  text(theme.title,[752,989,258,69],100,{fineTitle:true,mono:false});
  text('F R A G M E N T    /    01',[518,1101,238,15],70);
  const variant=seed%3;
  const aux=art.find(l=>l.asset===theme.accent);
  aux.soloAux=true;
  const narrow=art.find(l=>l.name==='上部切片');
  Object.assign(narrow,{asciiEdge:true,asciiMode:['right','left','top','bottom'][seed%4],asciiDensity:93,asciiAmount:31,asciiFeather:48,asciiRough:65,split:68});
  Object.assign(art.find(l=>l.name==='主体 · 全貌'),{split:42});
  Object.assign(art.find(l=>l.name==='右缘切片'),{split:52,echo:26});
  Object.assign(art.find(l=>l.name==='主体 · 近景'),{asciiEdge:true,asciiMode:['right','bottom','left','top'][seed%4],asciiDensity:90,asciiAmount:24,asciiFeather:64,asciiRough:74,split:24});
  Object.assign(aux,{split:34,echo:43});
  if(variant===1){
    for(const l of art)if(l.kind!=='type')l.x=1200-l.x;
    aux.rotation*=-1;
  }
  if(variant===2){
    for(const l of art){
      if(l.name==='主体 · 全貌'){l.x=600;l.scale=85}
      if(l.name==='上部切片'||(l.registration&&Math.abs(l.x-578/.75)<1)){l.x=420;l.scale=79}
      if(l.name==='主体 · 近景'||(l.registration&&Math.abs(l.x-520/.75)<1)){l.x=857;l.y=481}
      if(l===aux){l.x=928;l.y=128}
    }
  }
  const drift=(Math.floor(seed/3)%9-4)*4;
  if(seed)for(const l of art)if(l.kind!=='type'&&l.name!=='墨黑底纸')l.x+=drift;
  return {schema:2,rule:'single-subject',version:2,theme:theme.key,source,seed,art};
}
