import { Collage } from './artwork.mjs';
import { lilyEditorial } from './lily-editorial.mjs';
import { lilyGraphic } from './lily-graphic.mjs';
import { lilyMediaById } from './lily-photo-pack.mjs';

export const lilyTemplates = [...lilyEditorial, ...lilyGraphic].map(recipe => ({
  ...recipe, group:'journal', aspect:'journal', background:'#20251c', title:recipe.name, action:recipe.rule
}));

function box(x, y, width, height) {
  return [(x + width / 2) / .75, (y + height / 2) / 1.5, width / .75, height / .75];
}

export function buildLilyTemplate(recipe, photos, {sample = false} = {}) {
  function photo(index, name, x, y, width, height, props = {}) {
    const asset = photos[index] || {id:'', name};
    return Collage.photo(asset, ...box(x,y,width,height), {
      fit:'cover', slot:name, name, placeholder:true, ...props
    });
  }

  function prop(id, name, x, y, width, height, props = {}) {
    const asset = lilyMediaById.get(id);
    return Collage.photo(asset, ...box(x,y,width,height), {fit:'cover', name, ...props});
  }

  function paper(name, color, x, y, width, height, props = {}) {
    return Collage.paper(name, color, ...box(x,y,width,height), props.mask || 'rect', props.rotation || 0, props);
  }

  function text(value, color, x, y, width, height, props = {}) {
    return Collage.label(value, color, ...box(x,y,width,height), props.rotation || 0, props);
  }

  function line(name, color, x1, y1, x2, y2, width) {
    const length = Math.hypot(x2-x1,y2-y1);
    const rotation = Math.atan2(y2-y1,x2-x1)*180/Math.PI;
    return paper(name,color,(x1+x2-length)/2,(y1+y2-width)/2,length,width,{rotation});
  }

  return recipe.build({photo,prop,paper,text,line,sample});
}

// Pivots and destinations are in the recipe's 900 x 1200 paper space.
// Keep the paper, pictures and type of each object on one rigid mount.
// [pivot x,y, [target x,y,scale,rotation], ...] in reading order.
const mounts={
  disc:[286,318,[667,360,1.16,9],[228,738,1.22,-10],[225,254,.92,8]],
  prints:[695,385,[236,310,1.12,-14],[667,841,1.12,-4],[662,258,1,6]],
  caption:[634,181,[267,111,.91,-11],[342,1085,1.08,-12],[438,464,1.2,-8]],
  phones:[727,833,[138,827,.86,-20],[742,317,.88,-24],[777,848,.83,-10]],
  book:[362,841,[512,805,.95,-24],[369,361,.92,-17],[400,843,1,-13]],
  tag:[189,311,[224,117,1.12,-6],[699,125,1.25,4],[233,182,1.24,4]],
  leaf:[216,651,[677,562,.92,21],[256,426,1.03,8],[642,683,1.02,4]],
  calendar:[650,593,[292,489,1,-15],[649,560,.91,-8],[269,556,.96,-8]],
  note:[448,552,[635,299,1.06,4],[323,728,.88,-11],[470,355,.92,-8]],
  pair:[474,820,[443,773,1,-7],[477,960,.9,7],[429,891,1.11,4]],
  envelope:[452,1000,[447,952,1.1],[438,995,1],[459,990,1.04]],
  score:[266,150,[641,194,.93,-18],[389,226,1.28,-6],[259,236,.97,9]],
  poem:[685,251,[243,348,1,-16],[629,525,.95,-3],[664,174,.84,-7]],
  player:[298,699,[626,645,1.08,17],[270,661,.98,7],[463,622,1.04,9]],
  foreground:[473,979,[427,1041,1.07],[449,1054,1.06],[450,1066,1.07]],
  rays:[270,201,[618,329,1.15,-90],[425,366,1.02,-53],[299,831,.91,-26]],
  flower:[332,388,[605,335,1.08,27],[280,805,1.08,10],[436,314,1.2,23]],
  dial:[459,598,[330,877,1.11],[562,319,1.04],[450,908,1.34]],
  float:[453,330,[270,335,1.23,-10],[628,836,1.08,9],[454,536,.96,3]],
  verse:[453,647,[583,632,.98],[365,521,1.11],[450,167,1.07]],
  banner:[450,973,[354,925,1.17],[536,259,1.09],[450,937,1.31]],
  title:[444,137,[522,609,1.14],[450,1059,1.2],[452,206,1.33]],
  upper:[439,402,[363,313,1.26],[571,282,1.13],[255,694,.87]],
  lower:[439,864,[583,865,.99],[350,742,1.22],[647,552,.86]]
};
mounts.hands=mounts.dial;

function mapPoint(layer,mount,edition,reverse){
  if(!edition)return;
  const [a,b]=mount;
  const [u,v,scale,angle=0]=mount[edition+1];
  const rotation=reverse?-angle:angle,rad=rotation*Math.PI/180;
  const k=reverse?1/scale:scale;
  const dx=(layer.x*.75-(reverse?u:a))*k,dy=(layer.y*1.5-(reverse?v:b))*k;
  layer.x=((reverse?a:u)+dx*Math.cos(rad)-dy*Math.sin(rad))/.75;
  layer.y=((reverse?b:v)+dx*Math.sin(rad)+dy*Math.cos(rad))/1.5;
  layer.rotation+=rotation;
  layer.w*=k;layer.h*=k;
}

export function identifyJournalParts(recipe,layers){
  // Recover part identities in saved projects predating named mounts.
  if(!layers.some(l=>l.journalPart)){
    const old=buildLilyTemplate(recipe,[],{sample:true});
    for(const l of layers){
      const i=old.findIndex(p=>p.kind===l.kind && (p.slot?p.slot===l.slot:p.name===l.name));
      if(i>=0)l.journalPart=old.splice(i,1)[0].journalPart;
    }
  }
}

export function rearrangeJournal(recipe,layers){
  identifyJournalParts(recipe,layers);
  const prev=layers.find(l=>l.journalPart)?.journalEdition||0;
  const next=(prev+1)%4;
  for(const layer of layers){
    if(!layer.journalPart)continue;
    const mount=mounts[layer.journalPart];
    if(mount){
      mapPoint(layer,mount,prev,true);
      mapPoint(layer,mount,next,false);
    }
    layer.journalEdition=next;
  }
}
