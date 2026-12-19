import {Collage} from './artwork.mjs';

// Stencils only for the explicitly selected, ordered restaurant set.
const cuts={
 plate:[600,710,544,710,'M650 1292 Q630 1296 620 1268 L615 1244 627 1180 613 1140 626 1110 616 1084 668 1060 681 1035 680 1010 688 994 714 974 734 949 Q864 696 1014 731 C1172 765 1147 1033 1024 1204 Q892 1405 743 1397 Q670 1391 650 1292Z'],
 glass:[450,100,665,640,'M457 473 Q450 454 543 300 Q627 161 649 159 L742 221 Q836 36 978 168 L1087 272 Q1131 312 1047 512 L1081 543 Q1107 644 959 731 L790 684Z M808 258 Q862 156 933 205 L1034 288 Q1064 330 993 450 L948 386Z'],
 tray:[144,441,590,480,'M152 465 Q182 450 254 480 L462 450 Q478 446 487 461 L717 762 Q730 789 699 799 L294 904 Q260 912 248 876 L181 516 Q149 482 152 465Z']
};
export function clipSupper(ctx,key,w,h){
 const [x,y,a,b,d]=cuts[key];
 ctx.scale(w/a,h/b);ctx.translate(-x,-y);ctx.clip(new Path2D(d),'evenodd');ctx.resetTransform();
}
export function supper(bg,items,seed,kit){
 const art=[],gold=seed%3===0,box=(x,y,w,h)=>[x/.75,y/1.5,w/.75,h/.75];
 art.push(Collage.photo(bg,...box(450,600,900,1200),{fit:'cover',name:'店内环境'}),Collage.paper('暗房环境','#100b07',...box(450,600,900,1200),'rect',0,{opacity:48}));
 function sticker(a,key,x,y,width,height,rotation,name){
  const cut=cuts[key],r=cut?cut[2]/cut[3]:a.image.width/a.image.height*(a.plateUV?a.plateUV[2]/a.plateUV[3]:1);
  const w=Math.min(width,height*r);
  const layer=Collage.photo(a,...box(x,y,w,w/r),{name:a.prop?'杯具 / 餐具':name,rotation,fit:'contain',rimPattern:'hand',rimWave:65,rimStrength:75,paperEdge:gold?5:8,supperGold:gold,
   ...(cut?{supperCut:key,windowUV:cut.slice(0,4).map((v,i)=>v/(i%2?a.image.height:a.image.width))}:{} )});
  if(a.plateUV)Object.assign(layer,{mask:"circle",fit:"cover",windowUV:a.plateUV});
  art.push(layer);
 }
 const left=seed%2===0;
 let state=(seed*2654435761)>>>0;
  const jitter=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296-.5)*2;
  if(kit){
  sticker(items[0],'tray',(left?660:240)+32*jitter(),508+18*jitter(),302,270,-11+13*jitter(),'餐具托盘');
  sticker(items[1],'glass',(left?275:625)+46*jitter(),321+65*jitter(),321,312,57+14*jitter(),'冰饮');
  sticker(items[1],'plate',457+26*jitter(),723+15*jitter(),414,539,59+6*jitter(),'主体 · 全貌');
 }else if(items.length===3){
  const ratio=a=>a.image.width/a.image.height*(a.plateUV?a.plateUV[2]/a.plateUV[3]:1);
  const [main,side,accent]=items[2].prop?[items[0],items[2],items[1]]:items;
  const sign=left?1:-1;
  const width=590+32*jitter(),tilt=9*jitter();
  const height=Math.min(510,width/ratio(main));
  const center=715+26*jitter()-Math.max(0,height-350)*.38;
  const rise=Math.min(278,314/ratio(accent));
  const arc=seed%3;
  const sx=[165,64,161][arc]+35*jitter(),sy=[315,280,center-height*.5-42][arc]+36*jitter();
  sticker(side,null,450-sign*sx,sy,296+40*jitter(),270,-sign*(10+12*jitter()),'搭配 · 上方');
  sticker(accent,null,450+sign*(162+42*jitter()),center-height*.48-rise*(.39+.04*jitter())-(arc===2?86:0)+sign*tilt*2,314,278,sign*(12+12*jitter()),'搭配 · 后层');
  sticker(main,null,450+32*jitter(),center,width,510,tilt,'主体 · 全貌');
 }else{
  items.slice(1).forEach((a,i)=>sticker(a,null,(i%2===0)===left?230:670,270+Math.floor(i/2)*196,items.length>3?174:258,items.length>3?192:260,i%2?8:-9,'搭配'));
  sticker(items[0],null,450,items.length>1?666:595,610,525,0,'主体 · 全貌');
 }
 if(seed%3!==2)for(const [x,y,w] of [[133,515,42],[436,388,30],[772,434,38],[196,867,29],[655,944,35]]){
  const points=Array.from({length:10},(_,i)=>{const t=i*Math.PI/5-1.57,r=i%2?.238:.5;return [.5+r*Math.cos(t),.5+r*Math.sin(t)]});
  art.push(Collage.paper('星星','#ffda33',...box(x,y,w,w),'polygon',x%31-15,{points,grain:true}));
 }
 const caption=kit?'Yakiniku night.\nOne more bite.':'At the table.\nA little joy.';
 art.push(Collage.label(caption,'#fffaf0',...box(450,1050,650,94),0,{font:'courier-prime'}));
 if(seed%3===2&&items.length!==3)art.push(Collage.label(kit?'# charcoal grill':'# on the menu','#fffaf0',...box(450,475,476,52),-9,{curve:45,font:'courier-prime'}));
 return {theme:'food',rule:'food-journal',version:1,seed,art};
}
