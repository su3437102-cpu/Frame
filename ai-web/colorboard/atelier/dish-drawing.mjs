import {Collage} from './artwork.mjs';

export const spreads=[
  {title:'AFTER HOURS',word:'Dinner',paper:'#f8f3e8',tint:'#f0c9bb',label:'居中竖幅'},
  {title:'TABLE FOR TWO',word:'Lunch',paper:'#f3f3e7',tint:'#c8d6ad',label:'偏左留白'},
  {title:'ONE LAST BITE',word:'Menu',paper:'#f9f3ec',tint:'#f1c6ba',label:'横幅留白'},
  {title:'SECOND HELPING',word:'Encore',paper:'#f8f4ea',tint:'#e2cec1',label:'主盘近景'}
];
export function defaults(layout){
  const [width,height,left,top,zoom]=[
    [56,85,0,0,100],[54,67,-19,8,86],[77,54,3,-8,100],[53,80,11,4,105]
  ][layout];
  return {layout,width,height,left,top,zoom,weight:100,detail:9};
}

export function plateScene(asset,study,layout=0){
  const {title,word,paper,tint}=spreads[layout];
  const number='0'+(layout+1);
  const label=(str,ink,x,y,w,h,options)=>Collage.label(str,ink,x/.75,y/1.5,w/.75,h/.75,0,options);
  const text='#211c18';
  const art=[
    Collage.photo(asset,600,434,1144,1180,{name:'半幅手绘 · '+asset.name,fit:'contain',dishInk:{...study,...composeDish(study,asset.image,layout),version:1}}),
    label('TABLE  NOTES     /     '+number,text,225,51,350,17,{mono:true,align:'left'}),
    label(title,text,396,103,715,64,{dishFace:'title',align:'left'}),
    label(word,tint,617,161,476,121,{dishFace:'script'}),
    label('—    FOOD    /    FIELD NOTES',text,274,1152,457,17,{mono:true,align:'left'}),
    label(number,text,827,1151,61,26,{dishFace:'script'})
  ];
  for(const l of art)if(l.kind==='type')l.dishText=true;
  return {art,theme:'food',rule:'dish-sketch',version:1,source:asset.id,paper};
}

// Work in one continuous photograph coordinate space. Only the paper
// outside the aperture is inked; moving the cut never re-runs recognition.
export function framing(art,iw,ih,w,h){
  const {parts,bounds,layout,zoom,left,top,width,height}=art;
  const targets=layout===3?parts.slice(0,1):parts;
  const min=i=>Math.min(...targets.map(({rect:r})=>r[i]));
  const max=i=>Math.max(...targets.map(({rect:r})=>r[i]+r[i+2]));
  const sw=(max(0)-min(0))*iw,sh=(max(1)-min(1))*ih;
  const scale=Math.min(.94*w/sw,.93*h/sh)*zoom/100;
  const fw=iw*scale,fh=ih*scale;
  const cx=(min(0)+max(0))*.5*fw,cy=(min(1)+max(1))*.5*fh;
  const extra=Math.max(0,Math.min((h-sh*scale)*.40,cy-bounds[1]*fh-sh*scale*.5));
  const dx=w*.5-cx,dy=h*.5-cy+extra;
  const [u,v,a,b]=bounds;
  const free=!parts[0].round;
  const rw=Math.min(width*w/100,fw*a*(free ? .74:.98)),rh=Math.min(height*h/100,fh*b*(free ? .84:.98));
  const clamp=(value,start,end)=>Math.max(start,Math.min(end,value));
  const x=clamp((.5+left/100)*w-rw/2,dx+u*fw,dx+(u+a)*fw-rw);
  const y=clamp((.5+top/100)*h-rh/2,dy+v*fh,dy+(v+b)*fh-rh);
  return {fw,fh,dx,dy,x,y,rw,rh};
}

export function paintDish(ctx,img,art,w,h){
  const {fw,fh,dx,dy,x,y,rw,rh}=framing(art,img.width,img.height,w,h);
  ctx.save();
  ctx.translate(-w/2,-h/2);
  ctx.lineCap=ctx.lineJoin='round';
  ctx.strokeStyle='#241e19';
  const pen=w*art.weight/43000;
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(x,y,rw,rh);ctx.clip('evenodd');
  for(const {rect:[u,v,a,b],round,lines} of art.parts.slice().reverse()){
    const pw=a*fw,ph=b*fh;
    const sx=dx+u*fw,sy=dy+v*fh;
    if(sx+pw<x||sx>x+rw||sy+ph<y||sy>y+rh)continue;
    ctx.save();
    ctx.translate(sx,sy);
    if(round){
      ctx.lineWidth=pen*1.24;
      ctx.beginPath();
      ctx.ellipse(pw/2,ph/2,pw*.5,ph*.5,0,0,2*Math.PI);
      ctx.stroke();
      ctx.clip();
      // A short inner lip suggests the depth of a shallow dish.
      if(ph<pw*.76){
        ctx.lineWidth=pen*.62;
        ctx.beginPath();
        ctx.ellipse(pw/2,ph*.48,pw*.497,ph*.49,0,.22,Math.PI-.22);
        ctx.stroke();
      }
    }
    for(const [j,line] of lines.slice(0,art.detail).entries()){
      ctx.lineWidth=pen*(j===0 ? .95 : .73);
      ctx.beginPath();
      ctx.moveTo(line[0][0]*pw/1000,line[0][1]*ph/1000);
      for(let i=1;i<line.length-1;i++){
        const [s,t]=line[i],[q,r]=line[i+1];
        ctx.quadraticCurveTo(s*pw/1000,t*ph/1000,(s+q)*pw/2000,(t+r)*ph/2000);
      }
      ctx.lineTo(line.at(-1)[0]*pw/1000,line.at(-1)[1]*ph/1000);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
  ctx.beginPath();ctx.rect(x,y,rw,rh);ctx.clip();
  ctx.drawImage(img,dx,dy,fw,fh);
  ctx.restore();
}
// Pick a seam through the ingredients rather than leaving only empty
// outer rims on paper. Score both sides of each cut in image space.
export function composeDish(study,image,layout=0){
  const base=defaults(layout);
  let best=-Infinity,choice=base;
  const parts=layout===3?study.parts.slice(0,1):study.parts;
  for(const offset of [0,-6,6,-12,12,-18,18])for(const trim of [0,7,13]){
    const option={...base,left:base.left+offset,width:base.width-trim};
    const {x,y,rw,rh,fw,fh,dx,dy}=framing({...study,...option},image.width,image.height,858,885);
    let score=-Math.abs(offset)*(layout===1 ? .45 : .19)-trim*.21;
    for(const [idx,{rect:[a,b,w,h],lines}] of parts.entries()){
      const l=a*fw+dx,t=b*fh+dy,sw=w*fw,sh=h*fh;
      const u=(x-l)/sw,v=(y-t)/sh,r=u+rw/sw,s=v+rh/sh;
      const coverage=Math.max(0,Math.min(1,r)-Math.max(0,u))*Math.max(0,Math.min(1,s)-Math.max(0,v));
      const inside=(m,n)=>m>=u&&m<=r&&n>=v&&n<=s;
      const outside=lines.slice(0,7).flat().filter(([m,n])=>!inside(m/1000,n/1000));
      const total=lines.slice(0,7).flat().length;
      const ratio=outside.length/(total||1);
      const weight=idx===0?1.7:1;
      score+=weight*((inside(.5,.5)?3:0)-24*Math.max(0,.45-coverage)
        +Math.min(1,ratio/.21)*4-10*Math.max(0,ratio-.48));
    }
    if(score>best){best=score;choice=option}
  }
  return choice;
}
