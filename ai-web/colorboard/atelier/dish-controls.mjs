import {composeDish,spreads} from './dish-drawing.mjs';
import {dishPart,studyDish} from './dish-analysis.mjs';

export function dishControls({$,read,edit,checkpoint,paint,asset}){
  const group=$('dish-controls'),area=$('dish-area'),canvas=$('dish-source');
  const photo=()=>read().layers.find(l=>l.dishInk);
  const model=()=>photo()?.dishInk;
  const sliders=[
    ['width','照片宽度',22,100],['height','照片高度',25,100],
    ['left','横向取景',-45,45],['top','纵向取景',-45,45],
    ['zoom','画面缩放',65,160],['weight','线条粗细',30,220],['detail','简笔细节',1,16]
  ];
  let moving=null,start=null;
  const fields=sliders.map(([key,name,min,max])=>{
    const row=document.createElement('label'),input=document.createElement('input'),value=document.createElement('output');
    input.type='range';input.min=min;input.max=max;input.dataset.dish=key;
    input.oninput=()=>{
      const art=model();
      if(!art)return;
      if(moving!==input){checkpoint();moving=input}
      art[key]=+input.value;
      value.textContent=input.value;
      paint();
      $('undo').disabled=false;$('redo').disabled=true;
    };
    input.onchange=input.onblur=()=>moving=null;
    row.append(name,input,value);
    $(key==='weight'||key==='detail'?'dish-lines':'dish-adjust').append(row);
    return {key,input,value};
  });
  spreads.forEach((s,i)=>$('dish-layout').add(new Option(s.label,i)));
  function layout(i){
    const art=model();
    if(!art)return;
    edit(()=>{
      const before=spreads[art.layout],after=spreads[i];
      const scene=read();
      if(scene.bg===before.paper)scene.bg=after.paper;
      for(const label of scene.layers.filter(l=>l.dishText)){
        const oldNumber='0'+(art.layout+1);
        if(label.text===oldNumber||label.text==='TABLE  NOTES     /     '+oldNumber)
          label.text=label.name=label.text.slice(0,-2)+'0'+(i+1);
        if(label.color===before.tint)label.color=after.tint;
        if(label.text===before.title)label.text=label.name=after.title;
        if(label.text===before.word)label.text=label.name=after.word;
      }
      Object.assign(art,composeDish(art,asset(photo().asset).image,i),{detail:art.detail,weight:art.weight});
    });
  }
  $('dish-layout').onchange=e=>layout(+e.target.value);
  $('dish-bg').onchange=e=>edit(()=>read().bg=e.target.value);
  $('dish-caption').onchange=e=>edit(()=>{
    for(const l of read().layers)if(l.dishText)l.hidden=!e.target.checked;
  });
  function sync(){
    const art=model();
    group.hidden=!art;
    if(!art)return;
    $('dish-layout').value=art.layout;
    $('dish-bg').value=read().bg;
    $('dish-caption').checked=read().layers.some(l=>l.dishText&&!l.hidden);
    for(const {key,input,value} of fields){
      input.value=art[key];value.textContent=art[key];
    }
    const count=art.parts.filter(p=>p.round).length;
    $('dish-hint').textContent=count?'已取 '+count+' 个盘沿 · 可在下方补框或移除':'按明暗简画 · 可在下方框出餐盘';
    $('dish-clear').disabled=!count;
    if(area.open)draw();
  }
  function draw(box){
    const art=model(),img=asset(photo()?.asset)?.image;
    if(!art||!img)return;
    const ctx=canvas.getContext('2d');
    canvas.width=520;canvas.height=Math.max(1,Math.min(1500,Math.round(canvas.width*img.height/img.width)));
    const w=canvas.width,h=canvas.height;
    ctx.drawImage(img,0,0,w,h);
    for(const item of [...art.parts,...(box?[{rect:box,round:true}]:[])]){
      if(!item.round)continue;
      const [x,y,a,b]=item.rect;
      ctx.beginPath();ctx.ellipse((x+a/2)*w,(y+b/2)*h,a*w/2,b*h/2,0,0,Math.PI*2);
      ctx.strokeStyle='#251608';ctx.lineWidth=5;ctx.stroke();
      ctx.strokeStyle=item.rect===box?'white':'#ffbf67';ctx.lineWidth=3;ctx.stroke();
    }
  }
  area.ontoggle=()=>{if(area.open)draw()};
  const point=e=>{
    const r=canvas.getBoundingClientRect();
    return [(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height].map(v=>Math.min(1,Math.max(0,v)));
  };
  function rect(e){
    const [x,y]=start,[a,b]=point(e);
    return [Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];
  }
  canvas.onpointerdown=e=>{if(!e.isPrimary)return;canvas.setPointerCapture(e.pointerId);start=point(e)};
  canvas.onpointermove=e=>{if(start&&e.isPrimary)draw(rect(e))};
  canvas.onpointercancel=()=>{start=null;draw()};
  canvas.onpointerup=e=>{
    if(!start||!e.isPrimary||!model())return;
    const box=rect(e),[x,y,w,h]=box,[u,v]=start;
    start=null;
    const art=model(),img=asset(photo().asset).image;
    let parts=art.parts.filter(p=>p.round);
    if(w<.02&&h<.02){
      const hit=parts.findLastIndex(({rect:[a,b,c,d]})=>Math.hypot((u-a)/c-.5,(v-b)/d-.5)<=.5);
      if(hit<0)return draw();
      parts.splice(hit,1);
    }else{
      if(Math.min(w,h)<.04)return draw();
      parts=parts.filter(({rect:[a,b,c,d]})=>Math.hypot((a+c/2-x-w/2)/w,(b+d/2-y-h/2)/h)>.36);
      parts=[dishPart(img,box),...parts.slice(0,5)];
    }
    edit(()=>{art.parts=parts.length?parts:[dishPart(img,art.bounds,false)]});
  };
  $('dish-clear').onclick=()=>edit(()=>{
    const art=model();
    art.parts=[dishPart(asset(photo().asset).image,art.bounds,false)];
  });
  $('dish-reset').onclick=()=>edit(()=>{
    const img=asset(photo().asset).image,study=studyDish(img);
    Object.assign(model(),study,composeDish(study,img,model().layout));
  });
  return {sync,next:()=>layout((model().layout+1)%spreads.length)};
}
