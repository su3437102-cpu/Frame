import {Collage} from './artwork.mjs';

// Original crayon and pen sprites. Bounds keep the tray, drag and render ratios identical.
// Keep the original IDs loadable for placed layers and saved brush strokes.
const archived=new Set(['tomato','olive','martini','skewer','opener','violet','candles','poppy','cutlery']);
const cafe = [
  ['espresso','咖啡杯碟',312,268],
  ['croissant','牛角包',341,262],
  ['moka','摩卡壶',301,345],
  ['cake','樱桃蛋糕',333,350],
  ['machine','意式咖啡机',326,333],
  ['fork-spoon','交叉叉勺',286,328],
  ['flan','焦糖布丁',349,266],
  ['fish','柠檬鱼盘',389,257],
  ['donut','甜甜圈',345,275]
];
const cafeKeys=new Set(cafe.map(([key])=>key));
export const tableArt = [
  ...cafe,
  ['wine','红酒杯',167,218],
  ['tomato','番茄',189,206],
  ['opener','开瓶器',195,214],
  ['candle','红蜡烛',130,221],
  ['olive','橄榄',185,165],
  ['grape','紫葡萄',182,220],
  ['vine','枝头樱桃番茄',196,215],
  ['berry','草莓',168,207],
  ['bread','法棍',202,208],
  ['orange','橙角',210,176],
  ['martini','鸡尾酒杯',185,211],
  ['skewer','橄榄串',179,214],
  ['cheese','奶酪',199,176],
  ['toast','碰杯',185,204],
  ['herb','迷迭香',202,217],
  ['cutlery','刀叉',133,211],
  ['lemon','柠檬',200,194],
  ['daisy','黄花',204,201],
  ['poppy','红花',205,203],
  ['blue','蓝花火',204,198],
  ['cheers','Cheers!',233,178],
  ['salud','Salud',217,148],
  ['sun','橙色花火',212,207],
  ['violet','紫色花火',208,211],
  ['candles','双烛',136,216],
  ['burst','芒星底衬',283,283],
  ['bigstar','奶油星底衬',275,276],
  ['ivory','白色双圈',259,259],
  ['gold','金色双圈',263,255],
  ['comet','流星尾迹',286,206],
  ['trio','空心星群',259,235],
  ['heart','笑脸爱心',264,223],
  ['spring','粉色卷线',239,223],
  ['rays','柠黄光芒',225,234],
  ['drops','橙色水滴',236,155],
  ['pink','粉色短线',245,144],
  ['pop','漫画惊叹线',163,239],
  ['star','橙色小星',140,131],
  ['twinkle','菱形闪光',184,205],
  ['chain','串星',258,190],
  ['loop','跳跃卷线',263,130]
].map(([key,name,w,h])=>({
  inkFilter:['ivory','trio','pop'].includes(key)?'':'saturate(80%)',
  id:'table-'+key, name, kind:'cutout', file:'table-art/'+key+'.png', ratio:w/h,
  group:['burst','bigstar','ivory','gold','comet','trio','heart','spring','rays','drops','pink','pop','star','twinkle','chain','loop'].includes(key)?'doodles':'crayons'
}));

export const trayArt=tableArt.filter(item=>!archived.has(item.id.slice(6)));
const byKey=new Map(trayArt.map(item=>[item.id.slice(6),item]));
const box=(x,y,w,h)=>[x/.75,y/1.5,w/.75,h/.75];
const pen='#fffae9';
export const tableNotes=[
  {name:'弧形菜名',text:'On the menu',width:270,height:56,curve:48,rotation:-19},
  {name:'沿盘短句',text:'One more bite!',width:270,height:52,curve:-48,rotation:17},
  {name:'侧边标注',text:'Freshly made',width:240,height:46,curve:0,rotation:54},
  {name:'店铺短笺',text:'TABLE NOTES\nDINNER WITH FRIENDS\nAFTER SUNSET',width:416,height:89,curve:0,rotation:0,mono:true}
];

export function tableNote(note,x=450,y=600){
  return Collage.label(note.text,pen,...box(x,y,note.width,note.height),note.rotation,
    {curve:note.curve,font:note.mono?'courier-prime':'caveat',tableAccent:true});
}

export function tableSticker(asset,x=450,y=600,size=150,rotation=0){
  const w=size*Math.min(1,asset.ratio);
  return Collage.photo(asset,...box(x,y,w,w/asset.ratio),{rotation,tableAccent:true});
}

// A large mark goes under the dish. Smaller marks touch the rim or
// occupy the nearest clear space. Never put the large motif on top of food.
const sets=[
  ['burst','comet','espresso','pink','chain','star'],
  ['bigstar','cheers','wine','twinkle','grape','sun'],
  ['gold','trio','spring','rays','loop','star'],
  ['bigstar','daisy','lemon','drops','herb','twinkle'],
  ['ivory','salud','toast','pink','orange','blue'],
  ['burst','trio','fork-spoon','pop','vine','star']
];
export const rimInks={ivory:'#fffcf2',gold:'#efc34e'};
export function rimStyle(pattern){
  // Both previously saved colour-specific patterns use the unified control.
  if(['double','double-white','double-gold'].includes(pattern))return 'double';
  return pattern==='hand'?'hand':'plain';
}

export function redrawRim(layer){
  const old=layer.rimSeed;
  layer.rimSeed=Math.floor(Math.random()*4294967296);
  if(layer.rimSeed===old)layer.rimSeed=(old+1)>>>0;
}

export function applyDoubleRim(layer, color, seed){
  if(seed!==undefined)layer.rimSeed=seed>>>0;
  else if(layer.rimSeed==null)redrawRim(layer);
  layer.rimPattern='double';
  layer.rimColor=color||layer.rimColor||(layer.supperGold?rimInks.gold:rimInks.ivory);
  if(!layer.paperEdge)layer.paperEdge=12;
  layer.rimWave??=55;
  layer.rimStrength??=45;
}

export function dressTable(art,seed){
  const variant=seed%sets.length;
  const [back,top,right,left,foot,spark]=sets[variant];
  // Vary small accents within a palette, keeping the same plate hierarchy.
  const details={
    espresso:['espresso','heart','moka'],chain:['chain','chain','croissant'],
    grape:['grape','cheese','orange'],
    trio:['trio','espresso','machine'],
    spring:['spring','flan','donut'],
    daisy:['cake','daisy','candle'],lemon:['lemon','berry','cheese'],
    herb:['herb','vine','bread'],orange:['orange','lemon','grape'],
    vine:['fish','vine','bread'],blue:['blue','twinkle','sun']
  };
  const detail=key=>key==='trio'&&variant!==2?key:details[key]?.[Math.floor(seed/6)%3]||key;
  const dishes=art.slice(2).map(l=>({x:l.x*.75,y:l.y*1.5,w:l.w*.75,h:l.h*.75,deg:l.rotation}));
  const main=dishes.at(-1);
  const {x,y,w,h,deg}=main;
  const rear=[],front=[];
  function stamp(key,cx,cy,size,angle=0){
    const layer=tableSticker(byKey.get(key),cx,cy,size,angle);
    // Keep fine ink visible over the journal's darkened dining room.
    if(cafeKeys.has(key))layer.blend='screen';
    return layer;
  }
  const rim=rimInks[back];
  if(rim){
    const strokeSeed=Math.imul(seed+1,0x9e3779b1);
    applyDoubleRim(art.at(-1),rim,strokeSeed);
    if(dishes.length>1){
      const side=art.at(-2);
      applyDoubleRim(side,back==='gold'?rimInks.ivory:rimInks.gold,strokeSeed^0x68bc21eb);
      side.paperEdge=7;
    }
    art.at(-1).paperEdge=12;
  }else{
    const sign=back==='burst'?-1:1;
    rear.push(stamp(back,x+sign*w*.36,y-h*.32,Math.min(400,Math.max(198,w*.62)),sign*12));
  }

  // Elliptical exclusion areas follow rotated plates, with extra space for rectangular props.
  const busy=[];
  const free=(u,v,r)=>u>=r+15&&u<=885-r&&v>=r+26&&v<=970-r&&
    busy.every(p=>Math.hypot(u-p.x,v-p.y)>r+p.r+12)&&dishes.every(p=>{
      const a=p.deg*Math.PI/180,dx=u-p.x,dy=v-p.y;
      const tx=dx*Math.cos(a)+dy*Math.sin(a),ty=dy*Math.cos(a)-dx*Math.sin(a);
      return (tx/(p.w*.5+r))**2+(ty/(p.h*.5+r))**2>1;
    });
  function accent(key,size,angle,targets){
    for(const [u,v] of targets){
      const r=size*.47;
      if(!free(u,v,r))continue;
      front.push(stamp(detail(key),u,v,size,angle));
      busy.push({x:u,y:v,r});
      break;
    }
  }
  const upper=y-h/2,base=y+h/2;
  const brief=variant===2||variant===5;
  if(brief&&dishes.every(p=>p.y-p.h/2>158)){
    front.push(tableNote(tableNotes[3],411,91));
    busy.push({x:411,y:91,r:176});
  }
  accent(top,top==='comet'?218:154,-8,[[686,upper-92],[702,160],[190,183],[450,224]]);
  accent(right,128,11,[[x+w*.48,base-12],[796,y+144],[742,861],[766,329]]);
  accent(left,91,-14,[[x-w*.48,upper+16],[98,y-88],[110,base+4],[166,765]]);
  accent(foot,119,-9,[[x-w*.34,base+58],[198,870],[685,820],[130,311]]);
  // A small star over the seam ties the two planes together.
  front.push(stamp(detail(spark),x-w*.407,y+h*.286,56,-8));
  if(brief&&dishes.length>1){
    for(const p of dishes.slice(0,-1)){
      const cy=p.y-p.h*.5-39;
      if(![-82,0,82].every(dx=>free(p.x+dx,cy,25)))continue;
      const label=tableNote(tableNotes[0],p.x,cy);
      label.rotation=p.deg*.45;
      label.scale=78;
      front.push(label);
      break;
    }
  }
  if(brief||variant===0){
    const note=tableNotes[1];
    const px=x+36,py=base+52;
    if(py<936&&free(px,py,34)&&busy.every(p=>Math.abs(px-p.x)>142+p.r||Math.abs(py-p.y)>48+p.r)){
      const caption=tableNote(note,px,py);
      caption.rotation=deg-7;
      front.push(caption);
    }
  }
  art.splice(2,0,...rear);
  art.push(...front);
}
