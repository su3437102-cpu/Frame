import {composeCover,measureCover} from './travel-print.mjs';
import {Collage} from './artwork.mjs';

export const travelDesign = {id:'travel', group:'travel', title:'日本旅行', name:'日本旅行',
  action:'换一版切换旅行构图，也可在画布上移动文字。', palette:['#cb171b','#fffcf5']};
export const places = [['Japan','日本'],['Tokyo','東京'],['Osaka','大阪'],['Kyoto','京都'],
  ['Kamakura','鎌倉'],['Fujisan','富士山'],['Sapporo','札幌'],['Nara','奈良'],['Fukuoka','福岡'],['Okinawa','沖縄']];
export const styles = [
  ['sun','日之丸','旅の記憶',42],
  ['street','街头','Daytime spots to see',60],
  ['serif','随笔','Things I noticed in',52],
  ['quiet','月记','stills in motion',42],
  ['flight','航程','A world to discover',59]
];
// Remember the current round in the project so undo and reopen keep the sequence.
export function nextTrip(p,random=Math.random) {
  const seen=new Set([...(p.tripSeen||[]),p.style]);
  let choices=styles.filter(([id])=>!seen.has(id));
  if(!choices.length){
    seen.clear();
    choices=styles.filter(([id])=>id!==p.style);
  }
  const [style,,suggestion,position]=choices[Math.floor(random()*choices.length)];
  const oldCaption={sun:'いらっしゃいませ',street:'Daytime spots to see'};
  const autoCaption=p.customCaption===undefined
    ? styles.some(row=>row[0]===p.style&&row[2]===p.caption)||(!p.edition&&oldCaption[p.style]===p.caption)||(p.edition===2&&p.style==='street'&&p.caption==='A day on foot')
    : !p.customCaption;
  return {...p,edition:3,style,tripSeen:[...seen,style],caption:autoCaption?suggestion:p.caption,
    position:p.manual?p.position:position};
}

export function travelDefaults() {
  const now=new Date();
  return {edition:3,style:'sun', latin:'Japan',local:'日本',caption:styles[0][2],position:styles[0][3],size:100,depth:true,
    date:now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0'),
    left:'旅の途中で',right:'光を集める',route:'HND',from:'SHA',accent:'#da151c',shade:12,focusX:50,focusY:50};
}

// Score the visible part of the cropped picture, not the original photo.
// A small overlap gives depth, a fully hidden letter breaks the word.
export function tripPosition(p,alpha,title,photo){
  const {width:w,height:h,pixels}=alpha;
  const scale=Math.max(1200/w,1500/h);
  const ox=(w*scale-1200)*p.focusX/100,oy=(h*scale-1500)*p.focusY/100;
  const span=title.w*.95,band=title.h*(title.tripHeading?.cap||.66);
  const n=Math.max(3,Math.min(12,p.latin.length));
  const read=p.edition>=2&&photo?measureCover(photo,p):null;
  const [lo,hi]=p.edition>=2?({sun:[32,56],street:[34,63],serif:[33,59],flight:[36,69],quiet:[32,54]})[p.style]:[31,69];
  const limit=p.edition===3 ? (p.style==='quiet' ? .13 : .25) : .35;
  let best=Infinity,chosen=p.position;
  for(let y=Math.max(lo,p.position-30);y<=Math.min(hi,p.position+12);y++){
    let sum=0,peak=0;
    for(let i=0;i<n;i++){
      let ink=0;
      for(let a=0;a<8;a++)for(let b=0;b<12;b++){
        const x=(ox+title.x+span*((i+(a+.5)/8)/n-.5))/scale;
        const v=(oy+y*15+band*((b+.5)/12-.5))/scale;
        ink+=pixels[(Math.floor(v)*w+Math.floor(x))*4+3]/(255*96);
      }
      sum+=ink/n;peak=Math.max(peak,ink);
    }
    const contrast=read?.(title.x,y*15,span,band);
    const noise=contrast?contrast.detail*.46+Math.max(0,.22-Math.abs(contrast.light-.53))*.22:0;
    const cost=p.edition>=2
      ? Math.abs(y-p.position)*.01+Math.abs(sum-.085)*1.3+Math.max(0,peak-limit)*3+noise
      : Math.abs(y-p.position)*.009+Math.max(0,y-62)*.037+Math.abs(sum-.09)*1.2+Math.max(0,peak-.39)*2.4;
    if(cost<best){chosen=y;best=cost}
  }
  return chosen;
}

export function travelLayers(photo,p,front){
  // 4:5 sheet. Positions use the editor's 1200 × 800 axes, sizes use a single scale.
  const ink='#fffdf8',red=p.accent, layers=[], s=p.size/100, y=p.position*15;
  const picture=(asset,name,role)=>({...Collage.photo(asset,600,400,1200,1500),
    name,travelRole:role,travelShade:p.shade,fit:'cover',focusX:p.focusX/100,focusY:p.focusY/100});
  layers.push(picture(photo,photo.name,'photo'));
  const text=(role,str,font,x,cy,w,h,color=ink,extra={})=>{
    if(str)layers.push(Collage.label(str,color,x,cy*8/15,w,h,0,{font,travelRole:role,...extra}));
  };
  const shape=(name,color,x,cy,w,h,mask='rect',extra={})=>
    layers.push(Collage.paper(name,color,x,cy*8/15,w,h,mask,0,{travelRole:name,...extra}));
  const title=(str,font,w,h,color=ink,extra={})=>{
    text('title',str,font,600,y,w*s,h*s,color,{travelFit:true,...extra});
    if(front&&p.depth&&str)layers.push(picture(front,'前景 · 遮挡标题','front'));
  };
  if(p.edition>=2){
    composeCover(p,measureCover(photo,p),{text,title,shape});
    return layers;
  }
  const [year,month,day]=p.date.split('-');
  const upper=p.latin.toUpperCase();
  const dotted=str=>str && !/[.。!]$/.test(str)?str+'.':str;
  if(p.style==='sun'){
    const note=y-155*s;
    shape('日轮',red==='#da151c'?'#ff405d':red,600,Math.max(135,y-281*s),106*s,106*s,'circle',{opacity:93});
    text('date',year?'日本の旅　'+[year,month,day].join(' . '):'', 'travel-mincho',600,Math.max(32,y-416*s),770,32);
    if(p.caption){
      const span=Math.min(405,Math.max(160,Array.from(p.caption).length*39));
      text('caption',p.caption,'travel-mincho',600,note,span*s,51*s,red);
      for(const sign of [-1,1])shape(sign<0?'左引线':'右引线',red,600+sign*(338+span/2)*.5*s,note,(338-span/2)*s,3*s);
    }
    title(upper,'travel-anton',832,282,red,{opacity:92});
    text('local',p.local,'travel-black',600,y,370*s,157*s);
    shape('行进方向',red,600,y+154*s,73*s,36*s,'rect',{travelArrow:true});
    for(const [role,x] of [['left',275],['right',925]]){
      const letters=Array.from(p[role]);
      const h=Math.min(300,letters.length*29);
      text(role,letters.join('\n'),'travel-mincho',x,1210-h/2,44,h,ink,{opacity:90});
    }
  }else if(p.style==='quiet'){
    title(upper,'frame-hedvig',Math.min(710,Math.max(300,upper.length*63)),196);
    if(p.caption){
      shape('题记短线',ink,535,y+78*s,48*s,2.4*s);
      text('caption',p.caption,'en-serif',762,y+76*s,382,48*s,ink,{align:'left'});
    }
    if(year){
      const name=new Date(2000,Number(month)-1,1).toLocaleString('en-US',{month:'long'}).toLowerCase();
      text('month',name+'.','frame-hedvig',297,1370,548,92,ink,{align:'left'});
      text('year',year,'en-serif',143,1428,226,48,ink,{align:'left'});
    }
  }else{
    const flight=p.style==='flight',serif=p.style==='serif';
    const w=(serif?994:flight?970:840)*s;
    const h=serif?366:285;
    title(serif?dotted(upper):flight?p.latin:dotted(p.latin),serif?'frame-hedvig':'travel-sans',w/s,h);
    text('caption',p.caption,serif||flight?'caveat':'travel-sans',600-w*.155,y-(serif?143:125)*s,
      w*.66,(serif?60:flight?43:41)*s,ink,{align:'left'});
    if(flight){
      const opts={align:'left'};
      if(year){
        text('day',day+'/'+month,'travel-sans',600-w*.38,y+128*s,w*.22,47*s,ink,opts);
        text('year',year,'travel-sans',600+w*.38,y+128*s,w*.22,47*s,ink,{align:'right'});
      }
      shape('航线',ink,600,188,140,90,'rect',{travelFlight:true});
      text('from',p.from,'travel-sans',494,163,97,34);
      text('route',p.route,'travel-sans',706,163,97,34);
      text('local',p.local,'travel-song',600,1344,960,46);
    }
  }
  return layers;
}
