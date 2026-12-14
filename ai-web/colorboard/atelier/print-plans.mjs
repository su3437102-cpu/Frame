import {Collage} from './artwork.mjs';
import {printStudies,studies} from './studies.mjs';
import {JournalArt} from './journal.mjs';
import {JournalMarks} from './journal-marks.mjs';

function sampledSide(photo,seed){
  const s=photo.signature;
  if(!s?.length)return seed%2;
  const activity=i=>Math.abs(s[i]-s[i+4])+Math.abs(s[i]-s[i+1])+Math.abs(s[i+4]-s[i+5]);
  const difference=activity(0)-activity(2);
  return Math.abs(difference)<12?seed%2:Number(difference>0);
}

export function printPlans(photos,seed){
  if(!photos.length||photos.length>5)return [];
  const [hero,...support]=photos;
  const side=sampledSide(hero,seed);
  const visibleSide=side?1:-1;
  const tone=(hero.signature?.[side?3:0]??hero.light)>145?'#1c211d':'#fff9e4';
  return printStudies.map((rule,index)=>{
    const art=[];
    const box=(x,y,w,h)=>[x/.75,y/1.5,w/.75,h/.75];
    const image=(id,name,x,y,w,h,rotation=0,props={})=>{
      const l=Collage.photo({id,name},...box(x,y,w,h),{fit:'contain',rotation,...props});
      art.push(l);
      return l;
    };
    const mark=(group,pattern,x,y,w,h,rotation,color,opacity)=>{
      const list=group==='edge'?JournalMarks.edge:JournalMarks.fill;
      const l=JournalArt.manual(group,list.findIndex(p=>p.id===pattern));
      art.push({...l,x:x/.75,y:y/1.5,w:w/.75,h:h/.75,rotation,color,opacity,seed:seed%999983});
    };
    const text=(value,x,y,w,h,rotation,color,props={})=>{
      art.push(Collage.label(value,color,...box(x,y,w,h),rotation,{font:'courier-prime',...props}));
    };
    const vertical=rule.flow==='column';
    const fan=rule.flow==='fan';
    const x=side?674:226,y=vertical?270:248;
    const size=vertical?340:316;
    image(hero.id,'主照片',450,600,900,1200,0,{fit:'cover'});
    mark('fill',rule.pattern,x-visibleSide*93,y+74,248,184,0,tone,60);
    image(rule.object,rule.name,x,y,size,size,-visibleSide*9,{asciiEdge:true});
    const accentX=x-visibleSide*(fan?166:120);
    image(rule.accent,fan?'耳机':'花瓣',accentX,y+98,fan?144:148,fan?326:155,visibleSide*16);
    text(rule.caption,x,98,390,146,0,tone,{
      textPath:[[-.45,.34],[-.36,-.02],[-.19,-.25],[0,-.32],[.19,-.25],[.36,-.02],[.45,.34]],pathTextHeight:.166
    });
    // Use one overlapping paper fragment on short series; skip it on crowded sheets.
    if(support.length<=1){
      const ax=side?365:535,ay=vertical?875:910;
      const angle=side?9:-9;
      image('lily-media-paper-torn','纸笺',ax,ay,360,314,angle,{fit:'cover'});
      const small=side?447:453;
      image(fan?'journal-stock-cd-source.jpg':'journal-stock-night-fern.jpg','索引小样',small,ay-44,131,115,angle,{fit:'cover'});
      text('01 /  SIDE B',small,ay+39,138,24,angle,'#26261c');
      mark('fill','halftone',small+visibleSide*62,ay+74,89,46,angle,'#7f462d',72);
      mark('edge','slash-seam',small,ay+99,165,17,angle,'#453428',85);
    }
    const photosToMount=support.length?support:[{id:'journal-stock-forest-trail-960.jpg',aspect:1.45}];
    const n=photosToMount.length;
    const gap=15,available=vertical?740:748;
    const span=Math.min(vertical?265:364,(available-gap*(n-1))/n);
    const cx=vertical?(side?159:741):450-visibleSide*(n===1?246:0);
    const cy=vertical?(n===1?853:724):916;
    for(const [i,p] of photosToMount.entries()){
      const offset=(i-(n-1)/2)*(span+gap);
      const tilt=fan?(i-(n-1)/2)*5-3:(i%2?3:-3);
      const w=vertical?Math.min(237,(span-24)*p.aspect):Math.min(span-16,302*p.aspect);
      const h=w/p.aspect;
      const px=vertical?cx+(i%2?11:-11):cx+offset;
      const py=vertical?cy+offset:cy+(i%2?22:-22)+(fan?Math.abs(offset)*.13:0);
      image(rule.paper,'印相纸',px,py,w+18,h+26,tilt,{fit:'cover'});
      image(p.id,'附片 '+(i+1),px,py-4,w,h,tilt,{fit:'contain'});
      if(i===0||i===n-1)mark('edge','tape',px,py-h/2-5,Math.min(118,w*.65),29,tilt+6,'#f2e1b6',82);
    }
    if(n===1){
      const mx=side?113:787;
      image('journal-stock-specimen-T.webp','花押',mx,1004,119,117,side?-18:18);
      mark('edge','thread',side?205:695,1056,281,54,side?8:-8,'#fff4cd',91);
    }
    const tx=vertical?(side?680:220):450;
    text('[ '+String(n).padStart(2,'0')+' ]    +   : : :   +    '+rule.caption.split('  ')[0],tx,1146,390,25,0,tone);
    mark('edge','seam',tx,1118,310,9,0,tone,75);
    const score=(vertical?Number(support.filter(p=>p.aspect>=1).length>=2):0)+Math.sin(seed+index*2);
    return {schema:2,analyzer:1,rules:studies.version,seed,rule:rule.id,name:rule.name,art,score};
  }).sort((a,b)=>b.score-a.score);
}
