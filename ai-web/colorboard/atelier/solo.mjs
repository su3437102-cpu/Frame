import {Collage} from './artwork.mjs';

const stock=id=>'journal-stock-solo-'+id+'.webp';
const specimen=id=>'journal-stock-specimen-'+id+'.webp';
export const cityTheme={key:'city',name:'建筑',title:'CITY',note:'Street signs\npassing light\ncity fragments',tilt:0,sample:'ridge-rail',accent:'city-church'};
export const subjects=[
  {key:'flower',name:'花朵',title:'BLOOM',sample:specimen('B'),accent:specimen('D'),note:'Petal folds\nsoft light\nlate spring',tilt:-19},
  {key:'cloud',name:'云彩',title:'CLOUD',sample:stock('cloud'),accent:stock('moon'),note:'Water vapour\nwind field\nblue hour',tilt:0},
  {key:'coffee',name:'咖啡',title:'CAFÉ',sample:stock('cup'),accent:stock('bean'),note:'Dark roast\nmilk foam\nslow pour',tilt:-27},
  {key:'food',name:'食物',title:'TASTE',sample:stock('berry'),accent:specimen('T'),note:'Garden fruit\nfine seeds\nsummer light',tilt:20}
];

// The original studies are photo choices within one template.
export const general={key:'general',name:'通用模板',title:'FORM',sample:subjects[0].sample,
  note:'Found forms\nlight study\nclose up'};
export const generalExtras=['specimen-D.webp','specimen-T.webp','night-fern.png','petals.png',
  'solo-moon.webp','solo-cloud.webp','solo-bean.webp','notepad-source.png'].map(file=>'journal-stock-'+file);

export function pickExtra(seed,source,previous=[]){
  const available=generalExtras.filter(id=>id!==source);
  const fresh=available.filter(id=>!previous.includes(id));
  const pool=fresh.length?fresh:available.filter(id=>id!==previous.at(-1));
  return pool[Math.floor(layoutRandom(seed)(0,pool.length))];
}

// One repeatable stream per composition. Repainting and moving a focus point
// must never reshuffle the other photographs.
export function layoutRandom(seed){
  let state=seed>>>0;
  return (lo,hi)=>{
    state=(state+0x6d2b79f5)>>>0;
    let x=Math.imul(state^(state>>>15),state|1);
    x^=x+Math.imul(x^(x>>>7),x|61);
    return lo+(hi-lo)*((x^(x>>>14))>>>0)/4294967296;
  };
}

// Six directions share continuous dimensions. Exclude the last four and
// never make a mirror image the very next proposal.
export function nextLayoutSeed(current,recent,entropy){
  const choices=[0,1,2,3,4,5].filter(n=>n%3!==current%3&&!recent.slice(-3).includes(n));
  return (1+(entropy>>>3))*6+choices[entropy%choices.length];
}

// Keep the source upright. The upper exposure, its aperture and the dot field
// travel together, while the detail windows slide along the main print.
function rearrangeStudy(plan){
  const {seed,art}=plan;
  if(!seed||plan.kit)return;
  const rand=layoutRandom(seed),low=seed%3===1,side=seed%3===2;
  const flip=seed%6>=3;
  const dx=rand(14,49),dy=low?rand(-95,-66):rand(-62,-32);
  const offset=rand(-56,72),scale=rand(.81,.95);
  const accentY=side?rand(242,396):rand(150,262);
  const accentX=rand(103,232),detailX=rand(-21,92);
  for(const l of art){
    if(l.kind==='type'||l.name==='墨黑底纸'||(l.registration&&l.y>680))continue;
    let x=l.x*.75,y=l.y*1.5;
    if(l.name==='主体 · 全貌'){
      // A centered shuffle reads larger against the overlapping insets.
      // Keep the first exposure as the size reference with a small inset.
      const limit=Math.min(661/(l.w*.75),742/(l.h*.75));
      const factor=plan.theme==='general'?Math.min(1,limit)*.975:limit;
      l.w*=factor;l.h*=factor;
      l.x=(flip?900-x-dx:x+dx)/.75;
      l.y=(low?1066-y-dy:y+dy)/1.5;
      continue;
    }
    if(l.soloAux){
      x=accentX;y=accentY;
    }else if(l.name==='右缘切片'){
      x=rand(668,748);y=side?rand(490,605):rand(316,458);
    }else if(l.name==='下部切片'){
      x+=rand(-85,115);y+=rand(-51,32);
    }else if(y<460||l.name==='留黑切口'){
      x+=offset;y+=side?-8:dy;
    }else if(l.name==='主体 · 近景'||(l.registration&&Math.abs(y-674)<1)){
      x+=detailX;y+=dy;
    }else if(l.name==='错位窄片'||(l.registration&&Math.abs(y-775)<1)){
      x+=detailX*.68;y+=dy;
    }else y+=dy;
    l.w*=scale;l.h*=scale;
    const halfW=Math.min(443,l.w*.375),halfH=Math.min(503,l.h*.375);
    x=Math.max(halfW+7,Math.min(893-halfW,450+(x-450)*scale+dx));
    y=Math.max(halfH+30,Math.min(1036-halfH,535+(y-535)*scale));
    l.x=(flip?900-x:x)/.75;
    const limit=l.x*.75+halfW>610?936:1016;
    l.y=Math.min(limit-halfH,low?1066-y:y)/1.5;
  }
  plan.version=5;
}

// Every window refers to the same exposure. Project its local crop onto an editable layer.
export function soloPlan(theme,source,aspect,seed=0,fixedKit=false){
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
  text('STUDY   /   0'+(theme.key==='city'?5:subjects.indexOf(theme.study||theme)+1||1),[143,42,121,15]);
  text(theme.note,[129,402,147,48],55);
  text('One subject\nseen through\nseveral panes.\n\nLight gathers\nat the edges.',[135,861,135,110],52);
  text('FRAME   LAB\nFIELD  NOTES',[128,1124,132,34],65);
  // A broken diagonal with a pocket of negative space between the two exposures.
  const fruit=(theme.study||theme).key==='food';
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
  const moon=theme.accent===stock('moon');
  const bean=theme.accent===stock('bean');
  pic(theme.accent,'辅助 · '+(theme.accentName||theme.name),[247,251,moon?154:161,moon?154:182],
    {fit:moon?'cover':'contain',mask:moon?'circle':'rect',rotation:theme.tilt,
     tone:theme.accent===specimen('D')?'negative':moon||bean||theme.key==='city'?'mono':'original',opacity:92,signalVersion:1});
  frame([318,326,163,271]);
  text(theme.title,[752,989,258,69],100,{fineTitle:true,mono:false});
  text('F R A G M E N T    /    01',[518,1101,238,15],70);
  const variant=seed%3;
  const aux=art.findLast(l=>l.asset===theme.accent);
  aux.soloAux=true;
  const narrow=art.find(l=>l.name==='上部切片');
  Object.assign(narrow,{asciiEdge:true,asciiMode:['right','left','top','bottom'][seed%4],asciiDensity:93,asciiAmount:19,asciiFeather:56,asciiRough:58,split:20});
  Object.assign(art.find(l=>l.name==='主体 · 全貌'),{split:0,paperEdge:8});
  Object.assign(art.find(l=>l.name==='右缘切片'),{split:0,echo:0});
  Object.assign(art.find(l=>l.name==='主体 · 近景'),{asciiEdge:true,asciiMode:['right','bottom','left','top'][seed%4],asciiDensity:90,asciiAmount:12,asciiFeather:64,asciiRough:58,split:0});

  const plan={schema:2,rule:'single-subject',version:3,theme:theme.key,source,seed,art};
  if(theme.key==='general'){
    const side=art.find(l=>l.name==='右缘切片');
    const close=art.find(l=>l.name==='主体 · 近景');
    Object.assign(narrow,{asciiAmount:30,asciiFeather:48,asciiRough:65,split:48});
    Object.assign(close,{asciiAmount:23,asciiRough:74});
    Object.assign(side,{split:24,echo:16});
    if(bean||theme.accent===specimen('T'))aux.paperEdge=7;
    if(!seed&&theme.study?.key==='cloud'){
      for(const l of art)if(l.kind!=='type')l.x=1200-l.x;
      Object.assign(art.find(l=>l.name==='主体 · 全貌'),{asciiEdge:true,asciiMode:'right',asciiDensity:93,asciiAmount:17,asciiFeather:55,asciiRough:67});
    }
  }
  if(!fixedKit){
    rearrangeStudy(plan);
    return plan;
  }
  // The three-source Fuji example has hand-registered cutouts.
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
  return plan;
}
