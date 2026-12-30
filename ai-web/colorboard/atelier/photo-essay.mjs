import {Collage} from './artwork.mjs';

export const essayDefaults={mode:'essay',density:100,count:12,seed:0,notes:true};
export const essayLimit=16;

// Coordinates are on one continuous 1200-unit print. A photograph that
// straddles two panels is cropped once, then sliced only during export.
export function essayLayers(photos,plan,example=false){
  const t=Math.min(1,Math.max(0,plan.density/100));
  const random=Collage.random(3281+plan.seed);
  const order=example?[0,9,4,7,3,11,1,5,2,8,10,6].map(i=>photos[i]):photos.slice();
  if(plan.seed)for(let i=order.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1));
    [order[i],order[k]]=[order[k],order[i]];
  }
  order.length=Math.min(order.length,essayLimit,Math.max(1,plan.count));
  if(!order.length)return [];
  const layers=[];
  const edition=(plan.layout||0)%6;
  const offset=()=>plan.seed?(random()-.5)*(edition?14:46):0;
  const shifts=Array.from({length:essayLimit},()=>[offset(),offset()]);
  const mix=(a,b)=>a+(b-a)*t;
  const box=(a,b)=>a.map((v,i)=>mix(v,b[i]));
  const move=(slot,[x,y,w,h])=>[Math.max(0,Math.min(1200-w,x+shifts[slot][0])),
    Math.max(0,Math.min(1200-h,y+shifts[slot][1])),w,h];
  const coords=([x,y,w,h])=>[((edition>=3?1200-x-w:x)+w/2)*3,(y+h/2)*2,w*3,h*3];
  const photo=(slot,frame,props={},shared=false)=>{
    const [dx,dy]=shifts[slot];
    const x=.5+dx/100,y=.5+dy/100;
    const crop=slot>=order.length;
    // Keep a lone frame continuous. With a small pool use a detail crop
    // for secondary occurrences instead of repeating the same whole view.
    const detail=order.length<6&&crop;
    const zoom=.49+(slot%3)*.12;
    const u=(1-zoom)*((slot*7)%11)/10,v=(1-zoom)*((slot*5)%9)/8;
    layers.push(Collage.photo(order[slot%order.length],...coords(frame),{
      gridPart:true,essaySlot:slot,fit:'cover',mask:'rect',
      focusX:crop?(.12+((slot*37)%77)/100):.3+.4*x,
      focusY:crop?(.12+((slot*23)%77)/100):.3+.4*y,
      ...(detail?{gridFrame:[u,v,zoom,zoom]}:{}),
      ...(shared&&order.length===1?{gridFrame:[(edition>=3?1200-frame[0]-frame[2]:frame[0])/1200,...frame.slice(1).map(v=>v/1200)],focusX:.5+shifts[0][0]/100,focusY:.5+shifts[0][1]/100}:{}),
      ...props
    }));
  };
  const paper=(color,frame,opacity=100,angle=0,tag)=>{
    layers.push(Collage.paper('色纸',color,...coords(frame),'rect',angle,{gridPart:true,opacity,...(tag?{essayNote:tag,hidden:!plan.notes}:{})}));
  };
  const text=(key,value,frame,props={})=>{
    layers.push(Collage.label(plan.copy?.[key]??value,'#262522',...coords(frame),0,
      {gridPart:true,essayNote:key,hidden:!plan.notes,align:'left',font:'travel-song',tripPrint:true,...props}));
  };
  const pale='#f1eee5',blue='#253e70',gold='#dfa92e';
  const f=(slot,a,b)=>move(slot,box(a,b));
  if(edition%3){
    spread({vertical:edition%3===1,reverse:edition>=3,t,photo,paper,text,f,count:order.length});
    return layers;
  }
  // Underprints grow from the edges. Leave a white lane in the middle
  // even at maximum density, where the small prints cross the fold.
  if(t>0){
    paper('#471516',[32,0,368*t,400]);
    photo(10,[400,0,400,400*t],{travelShade:28});
    paper('#13312e',[800,0,400,400*t]);
    paper('#b99c71',[0,400,242*t,400]);
    photo(5,[400,400,400,74*t]);
    photo(9,[800,400,400*t,400],{travelShade:18});
    paper('#27394d',[1200-153*t,400,153*t,400]);
    photo(11,[0,1200-400*t,400,400*t],{travelShade:18});
    paper(gold,[400-50*t,800,50*t,400]);
    photo(8,[400,1200-400*t,400,400*t],{tone:'mono'});
    paper('#14211e',[1200-400*t,800,400*t,400]);
    paper(blue,[1200-183*t,800,183*t,400]);
  }
  // The two principal spreads stay in the same reading order.
  photo(0,f(0,[0,0,519,400],[0,0,129,400]),{tone:t>.71?'mono':'original'},true);
  photo(1,f(1,[464,25,267,182],[485,39,276,361]),{},true);
  photo(2,f(2,[838,20,276,278],[800,204,400,196]),{},true);
  photo(3,f(3,[68,536,285,186],[0,400,263,400]),{},true);
  photo(4,f(4,[338,452,229,211],[400,510,407,290]),{},true);
  photo(5,f(5,[502,605,239,154],[488,435,275,365]),{tone:t>.62?'mono':'original'},true);
  photo(6,f(6,[865,446,293,232],[1016,400,184,400]),{},true);
  photo(7,f(7,[1121,602,79,158],[954,494,169,190]),{},true);
  photo(8,f(8,[94,850,145,143],[76,901,298,194]),{tone:t>.65?'mono':'original'},true);
  photo(9,f(9,[280,850,258,313],[460,823,321,350]),{},true);
  photo(10,f(10,[577,1002,202,160],[800,824,235,153]),{},true);
  photo(11,f(11,[824,837,209,143],[1031,871,169,329]),{travelShade:Math.round(t*16)},true);
  // Small exposures become independent photos when the pool grows.
  photo(order.length>12?12:2,f(12,[0,1011,156,148],[322,1021,78,79]));
  const extra=(slot,source,simple,dense,start,props)=>{
    const amount=slot<order.length?1:Math.min(1,Math.max(0,(t-start)/.24));
    if(!amount)return;
    const [x,y,w,h]=f(slot,simple,dense);
    photo(slot<order.length?slot:source,[x,y+(1-amount)*h,w,h*amount],props);
  };
  extra(13,4,[166,161,223,149],[36,82,249,169],.24);
  extra(14,1,[445,485,122,91],[141,520,229,133],.37);
  extra(15,4,[1024,955,136,91],[915,940,152,135],.53);
  if(t>.54){
    const a=Math.min(1,(t-.54)*3);
    paper('#eddfcb',[470,62,80*a,59*a]);
    photo(11,[483,63,57*a,53*a],{tone:'mono'});
    photo(9,[517,166,172*a,104*a]);
    paper(pale,[676,237,30*a,75*a]);
    photo(7,[877,112,323*a,84*a],{travelShade:25});
    paper('#ef773e',[944,498,183*a,181*a]);
    photo(10,[957,510,157*a,132*a]);
    paper('#f6be1d',[460,823,321*a,123*a]);
    photo(6,[460,946,321*a,138*a]);
    photo(2,[837,1041,87*a,81*a]);
    paper(blue,[258,204,45*a,53*a],78);
  }
  if(t<.55){
    paper('#d2c7ad',box([812,287,65,18],[831,306,65,18]),33,33);
    paper('#d2c7ad',[120,1146,50,20],38,-6);
    for(const [i,[label,x,y,w]] of [['旅行',11,456,97],['的',41,508,52],['片段',27,560,88]].entries()){
      layers.push(Collage.paper('标题纸片',pale,...coords([x,y,w,48]),'rect',0,
        {gridPart:true,essayNote:'tag'+i,hidden:!plan.notes,opacity:96}));
      text('title'+i,label,[x+6,y+7,w-12,33],{align:'center'});
    }
  }
  // Notes recede before the growing photos meet them.
  const note=(key,value,frame,end=0.55)=>{
    const opacity=Math.round(100*Math.min(1,(end-t)/.18));
    if(opacity>40)text(key,value,frame,{opacity});
  };
  note('line1','出发的时候，街上还很安静。\n沿着反光的路面，慢慢往前走。',[585,272,183,33],.43);
  note('line2','在街角停了几分钟。\n光穿过云层，落在屋顶。',[1006,326,175,35],.24);
  note('line3','路过的风景　　03',[207,745,142,17],.34);
  note('line4','有些路绕远一点，\n才看得见另一面的风景。',[609,499,175,41],.38);
  note('line5','没赶上那班车。\n刚好，能多看一会儿街上的人。',[834,706,244,43],.24);
  note('line6','隔着车窗，\n熟悉的街道也有了\n陌生的样子。',[583,900,169,57],.23);
  note('line7','天色渐暗，\n灯一盏一盏亮了。',[1046,879,146,32],.24);
  note('line8','站在路口，等一盏绿灯。\n风把围巾吹到肩后，\n又有车从身边开过。',[861,1045,224,63],.25);
  note('line9','FIELD NOTES   /   09',[1032,1166,141,13],.25);
  if(t>=.55){
    text('heading','In passing',[680,13,100,21],{color:'#fcf9eb',font:'travel-bodoni'});
    text('index','No. 01',[291,417,84,21],{font:'travel-bodoni'});
    if(t>=.78)text('season','光の記憶',[516,865,123,22],{color:'#322517'});
  }
  return layers;
}

// Each pair describes the airy and full-bleed endpoints of the same
// exposure. The spine is vertical in one edition, horizontal in the other.
const column=[
  [[434,0,307,642],[400,0,400,800]], [[32,40,331,224],[0,0,400,400]],
  [[682,94,254,180],[693,56,260,255]], [[977,97,190,190],[957,0,243,400]],
  [[0,451,219,310],[0,400,283,400]], [[160,582,220,161],[118,557,260,188]],
  [[850,455,350,256],[800,400,400,400]], [[716,665,205,128],[674,588,230,177]],
  [[50,910,227,208],[0,800,400,400]], [[280,853,338,226],[220,834,451,288]],
  [[660,989,221,158],[716,800,203,400]], [[904,824,246,267],[882,855,272,278]],
  [[25,266,123,100],[37,45,120,132]], [[551,297,222,134],[489,288,276,185]],
  [[1001,661,143,100],[960,460,190,147]], [[542,1006,95,123],[456,1047,213,123]]
];
const horizon=[
  [[0,469,842,294],[0,400,919,400]], [[25,67,229,295],[0,0,400,400]],
  [[201,47,269,170],[176,67,344,225]], [[519,75,188,231],[480,0,251,400]],
  [[749,0,376,305],[800,0,400,400]], [[1011,226,165,137],[900,170,214,177]],
  [[734,333,175,211],[707,252,170,283]], [[922,579,233,179],[875,470,279,251]],
  [[20,847,252,170],[0,800,320,400]], [[244,950,226,206],[212,948,268,202]],
  [[535,823,211,293],[400,800,307,400]], [[803,908,397,274],[800,800,400,400]],
  [[83,1044,130,98],[522,836,142,111]], [[57,554,208,135],[62,508,241,158]],
  [[866,47,117,90],[872,38,183,122]], [[722,930,142,109],[756,886,204,182]]
];
function spread({vertical,reverse,t,photo,paper,text,f,count}){
  const frames=vertical?column:horizon;
  const [dark,warm,bright]=vertical?['#162e35','#b54f34','#e7b847']:['#292236','#924333','#94baca'];
  if(t){
    paper(dark,[0,0,1200,1200],t*100);
    paper(warm,vertical?[800,0,400,400]:[400,0,400,400],t*100);
    paper(bright,[400,800,400,400],t*100);
    paper(bright,vertical?[0,400,400,400]:[800,400,400,400],t*100);
    photo(6,vertical?[800,800,400,400*t]:[0,800,400,400*t],{tone:'mono',opacity:t*83});
  }
  frames.forEach(([a,b],i)=>{
    const strength=i<13||i<count?1:Math.min(1,Math.max(0,(t-[.23,.39,.57][i-13])*4));
    if(!strength)return;
    const [x,y,w,h]=f(i,a,b);
    const frame=[x,y,w,h*strength];
    if(i===5||i===12)paper(i===5?'#e6d7b7':warm,[x-6,y-6,w+12,h*strength+12],strength*97);
    const detail=i>=count&&i>=12?{gridFrame:[.15,.23,.48,.48]}:{};
    photo(i,frame,{...detail,tone:t>.53&&[2,7,9,13].includes(i)?'mono':'original'},i<12);
  });
  if(t>.65){
    const alpha=(t-.65)/.35*100;
    paper(bright,vertical?[50,503,46,72]:[610,685,98,30],alpha);
    paper(warm,vertical?[833,847,124,78]:[608,1114,136,56],alpha);
    photo(3,vertical?[1044,318,115,112]:[1068,691,132,193],{opacity:alpha});
  }
  if(t<.6){
    // Cut-paper title follows the fold. Notes live on the unprinted stock.
    const x=vertical?337:27,y=vertical?328:391;
    ['旅行','的','片段'].forEach((v,i)=>{
      const w=i===1?52:94;
      const u=x+(vertical?[0,25,8]:reverse?[154,98,0]:[0,98,154])[i],b=y+(vertical?i*49:[0,-7,3][i]);
      paper('#f1eee5',[u,b,w,45],96,0,'tag'+i);
      text('title'+i,v,[u+6,b+6,w-12,33],{align:'center'});
    });
    if(t<.24){
      const notes=vertical?[[164,293],[960,324],[461,697],[52,830],[916,1150]]:
        [[286,285],[510,360],[950,475],[292,855],[924,831]];
      const lines=['出发的时候，街上还很安静。\n沿着反光的路面，慢慢往前走。','在街角停了几分钟。\n光穿过云层，落在屋顶。','路过的风景　　03','有些路绕远一点，\n才看得见另一面的风景。','FIELD NOTES   /   09'];
      notes.forEach(([u,b],i)=>text('line'+(i===4?9:i+1),lines[i],[u,b,195,i===4||i===2?17:36],{opacity:Math.min(100,600*(.24-t))}));
    }
  }else{
    const [x,y]=vertical?[68,422]:[977,422];
    text('heading','In passing',[x,y,132,26],{font:'travel-bodoni'});
    text('index','No. 01',vertical?[492,1145,96,22]:[724,42,70,20],{font:'travel-bodoni',color:vertical?'#272321':'#fff9ef'});
  }
}
