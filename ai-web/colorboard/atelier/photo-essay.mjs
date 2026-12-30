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
  const offset=()=>plan.seed?(random()-.5)*46:0;
  const shifts=Array.from({length:essayLimit},()=>[offset(),offset()]);
  const mix=(a,b)=>a+(b-a)*t;
  const box=(a,b)=>a.map((v,i)=>mix(v,b[i]));
  const move=(slot,[x,y,w,h])=>[Math.max(0,Math.min(1200-w,x+shifts[slot][0])),
    Math.max(0,Math.min(1200-h,y+shifts[slot][1])),w,h];
  const coords=([x,y,w,h])=>[(x+w/2)*3,(y+h/2)*2,w*3,h*3];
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
      ...(shared&&order.length===1?{gridFrame:frame.map(v=>v/1200),focusX:.5+shifts[0][0]/100,focusY:.5+shifts[0][1]/100}:{}),
      ...props
    }));
  };
  const paper=(color,frame,opacity=100,angle=0)=>{
    layers.push(Collage.paper('色纸',color,...coords(frame),'rect',angle,{gridPart:true,opacity}));
  };
  const text=(key,value,frame,props={})=>{
    layers.push(Collage.label(plan.copy?.[key]??value,'#262522',...coords(frame),0,
      {gridPart:true,essayNote:key,hidden:!plan.notes,align:'left',font:'travel-song',tripPrint:true,...props}));
  };
  const pale='#f1eee5',blue='#253e70',gold='#dfa92e';
  const f=(slot,a,b)=>move(slot,box(a,b));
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
