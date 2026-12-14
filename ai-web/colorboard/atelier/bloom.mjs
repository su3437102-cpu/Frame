import {Collage} from './artwork.mjs';
import {studies} from './studies.mjs';

// One spine joins the exposure, notations and proof strip. Coordinates in print units.
export function bloomPlan(photos,seed){
  if(!photos.length||photos.length>5)return [];
  const art=[], [hero,...rest]=photos;
  const box=(x,y,w,h)=>[x/.75,y/1.5,w/.75,h/.75];
  const paper=(title,color,b,props={})=>art.push(Collage.paper(title,color,...box(...b),'rect',0,props));
  const frame=(b)=>paper('取景线','#c9dce9',b,{registration:true,opacity:60});
  const pic=(id,name,b,props={})=>art.push(Collage.photo({id,name},...box(...b),{fit:'contain',...props}));
  const type=(str,b,opacity=94)=>art.push(Collage.label(str,'#dfebf1',...box(...b),0,{font:'courier-prime',opacity}));
  const plant=k=>'journal-stock-specimen-'+k+'.webp';
  const wide=hero.aspect>1.12;
  const main=wide?[412,478,662,464]:[399,484,481,712];
  paper('夜幕','#0b0e14',[450,600,900,1200]);
  frame([608,297,403,394]);
  frame([180,711,254,232]);
  paper('疏密点阵','#e3eaff',[686,594,263,678],{screenDots:true,opacity:67});
  // Let the flower emerge from behind the photograph.
  pic(plant('T'),'白三叶',wide?[665,216,205,278]:[716,249,190,260],{rotation:22,tone:'mono',paperEdge:0,opacity:82});
  pic(hero.id,'主照片',main,{fit:'cover'});
  frame(main);
  pic(plant('B'),'蓝花 · 扫描',[621,704,358,371],{asciiEdge:true,paperEdge:0,scan:true,signalVersion:1,asciiAmount:32,asciiDensity:54,trail:42,echo:44,split:42,reverseTrail:true});
  frame([610,742,174,284]);
  pic(plant('D'),'蝶影',[162,main[1]-main[3]/2,135,105],{rotation:-24,paperEdge:4,opacity:88,tone:"mono"});
  type('F  I  E  L  D    /    0  1',[222,62,289,22]);
  type('BOTANICAL  STUDY    +    03',[684,62,270,18],64);
  art.push(Collage.label('Afterimage','#dfebf1',...box(288,901,421,79),0,{font:'courier-prime',fineTitle:true}));
  type('L I G H T    /    F R A G M E N T S',[633,954,369,16],76);
  const step=738/Math.max(1,rest.length);
  rest.forEach((p,i)=>{
    const b=[rest.length===1?190:81+step*(i+.5),1065,Math.min(step-16,146*p.aspect,300),146];
    pic(p.id,'附片 '+(i+1),b);
    frame(b);
  });
  if(rest.length<2){
    const x=rest.length?581:450;
    frame([x,1065,rest.length?466:738,122]);
    type('01    /    OPTICAL  TRACE',[x,1050,275,20],76);
    type('+    .    .    .    +    .    .    .    +',[x,1090,326,16],54);
  }
  type('EXPOSURE     +     '+String(photos.length).padStart(2,'0'),[190,1170,220,17],70);
  return [{schema:2,analyzer:1,rules:studies.version,seed,rule:'afterimage',name:'花影残像',art}];
}
