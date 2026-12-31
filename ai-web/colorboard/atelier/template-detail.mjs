// The original edition is the 100% endpoint. The same rule travels with
// an object through restacking, so grouped prints never shed their mounts.
const journalBands={
  caption:12,disc:27,prints:53,phones:78,
  tag:72,leaf:15,note:47,pair:32,score:61,poem:18,foreground:74,
  verse:27,banner:53,flower:58,title:19
};
const travelBands={
  caption:18,题记短线:18,左引线:18,右引线:18,日轮:40,行进方向:65,
  left:78,right:78,local:3,朱印:3,month:52,year:52,day:52,date:50,
  from:74,route:74,航线:74
};

export function detailFamily(scene){
  if(scene.style==='glyph')return scene.gridPlan?.mode==='essay'?null:'type';
  if(scene.style==='travel')return 'travel';
  if(scene.style?.startsWith('lily-'))return 'journal';
  if(scene.style==='journal-smart'){
    const p=scene.journalPlan;
    return p?.theme||p?.rule==='dish-sketch'?'solo':'smart';
  }
  return null;
}

export function applyDetail(scene,key,value){
  const t=value/100;
  for(const layer of scene.layers){
    const rule=layer.detailRule;
    if(!rule||rule.family!==key)continue;
    if(rule.at!=null){
      const u=Math.max(0,Math.min(1,(value-rule.at)/(rule.span||22)));
      layer.detailAlpha=u*u*(3-2*u);
    }
    if(rule.inset)layer.detailScale=1-rule.inset*(1-t);
    if(rule.ink)layer.detailInk=.2+.8*t;
  }
}

// Bind once on generation. Later manual layers stay outside the control.
export function bindDetail(scene){
  const family=detailFamily(scene);
  if(!family)return;
  const layers=scene.layers;
  const tag=(l,at,inset,span,ink)=>{l.detailRule={family,at,inset,span,ink}};
  const count=layers.filter(l=>l.tableAccent).length;
  const auxiliaries=layers.filter(l=>l.soloAux).length;
  let ray=0,stamp=0,frame=0,clock=0,aux=0;
  for(const l of layers){
    if(family==='travel'){
      const role=l.travelRole;
      if(role==='title')tag(l,null,.14);
      else if(role && !['photo','front'].includes(role)){
        const simple=['street','serif'].includes(scene.travelPlan.style);
        tag(l,simple?8:travelBands[role]??48,0,simple?75:22);
      }
    }else if(family==='type'){
      if(!l.gridPart||l.gridBackdrop)continue;
      if(l.gridCaption)tag(l,null,.14);
      else if(l.kind!=='photo')tag(l,l.kind==='type'?15:55);
      else if(l.artBorder)tag(l,Math.min(78,18+frame++*12));
      else if(!l.gridCut)tag(l,null,.08);
    }else if(l.journalPart){
      const part=l.journalPart;
      if(part==='rays'){
        tag(l,[null,47,14,75,null,32,62,null][ray++]);
      }else if(part==='dial'){
        const i=clock++;
        tag(l,i%3===0?null:i%3===1?12:72);
      }else if(part==='book'&&l.kind==='paper')tag(l,66);
      else if(part==='book'&&l.kind==='type')tag(l,38);
      else if(part==='upper'||part==='lower')tag(l,null,.25);
      else if(part in journalBands)tag(l,journalBands[part]);
      else if(part==='float')tag(l,null,.13);
    }else if(family==='smart'){
      if(!scene.journalPlan?.art){
        // Scale a print and its mount together around their common centre.
        tag(l,l.kind==='paper'?14:null,.23);
      }else if(l.name==='纸笺'||l.name==='索引小样'||l.text==='01 /  SIDE B')tag(l,33);
      else if(l.name==='印相纸'||l.name?.startsWith('附片 '))tag(l,null,.16);
      else if(l.kind==='type'&&!l.fineTitle)tag(l,34);
      else if(l.registration||l.screenDots||l.markGroup)tag(l,60);
      else if(l.kind==='photo'&&l.asset?.startsWith('journal-stock-'))tag(l,14+frame++%4*19);
    }else if(family==='solo'){
      if(l.tableAccent)tag(l,Math.round(77*stamp++/Math.max(1,count-1)));
      else if(l.dishInk)tag(l,null,0,0,true);
      else if(l.dishText&&l.dishFace!=='title')tag(l,l.dishFace==='script'?19:62);
      else if(scene.journalPlan?.rule==='single-subject'){
        // The enlargement bridges a cut-out section of the skyline.
        if(l.name==='主体 · 局部放大'&&scene.journalPlan.version===9)continue;
        if(l.soloAux)tag(l,auxiliaries===1?31:Math.round(8+70*aux++/(auxiliaries-1)));
        else if(l.registration)tag(l,18+frame++%4*17);
        else if(l.screenDots||l.name==='留黑切口')tag(l,55);
        else if(l.kind==='type'&&!l.fineTitle)tag(l,l.h>45?71:9);
        else if(l.windowUV&&l.name!=='主体 · 全貌'){
          const at={'上部切片':0,'山脊 · 错版':0,'右缘切片':42,'下部切片':21,
            '主体 · 近景':47,'错位窄片':78,'车窗 · 移位':71,'街角 · 竖牌':32};
          if(l.name!=='列车 · 车身')tag(l,at[l.name]??22);
        }
      }
    }
  }
  applyDetail(scene,family,scene.detailLevels?.[family]??100);
}
