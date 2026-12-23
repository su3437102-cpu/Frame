// YuNet reports the face, not the hair. Expand towards the back of the
// head using the nose offset, leaving room on both sides for profiles.
export function headRegion({x,y,w,h,nose}){
  const size=Math.max(h,w*1.08);
  const shift=Math.max(-.46,Math.min(.46,(x-nose)*1.75/w));
  const cx=x+size*shift;
  return {cx,cy:y,size,left:cx-size*1.12,top:y-size*1.24,right:cx+size*1.12,bottom:y+size*.81};
}

// Only accept a short, continuous edge against a lighter background.
// Probe down from the sky, never search from the eyebrows or hairline.
export function crown({cx,cy,size},pixels,stride,width,height){
  const x0=Math.max(1,Math.round(cx-size*.47));
  const x1=Math.min(width-2,Math.round(cx+size*.47));
  const y0=Math.round(cy-size*1.13),y1=Math.round(cy-size*.64);
  if(y0<2||y1>=height-2||size<14)return [];
  const light=(x,y)=>{
    const i=(y*stride+x)*4;
    return pixels[i+3]<80 ? 255 : .21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2];
  };
  const step=Math.max(1,Math.round(size*.045));
  let best=[],run=[];
  for(let x=x0;x<=x1;x++){
    let hit;
    for(let y=Math.max(y0,step);y<=y1;y++){
      const outer=light(x,y-step),inner=light(x,y+step);
      if(outer-inner<48||inner>116||light(x,y+2*step)>135)continue;
      // Refine the first transition instead of outlining dark details
      // beneath it. A dark background or a weak boundary gets no line.
      let edge=y-step;
      while(edge<y+step && light(x,edge)>(inner+outer)/2)edge++;
      hit=edge;break;
    }
    if(hit===undefined||run.length&&Math.abs(run.at(-1)[1]-hit)>Math.max(2,size*.055))run=[];
    if(hit!==undefined){
      run.push([x,hit]);
      if(run.length>best.length)best=run;
    }
  }
  if(best.length<size*.4)return [];
  const points=[];
  for(let i=0;i<best.length;i+=step){
    const [x,y]=best[i];
    const avg=((best[i-1]?.[1]??y)+2*y+(best[i+1]?.[1]??y))/4;
    points.push([x,avg]);
  }
  return points;
}

export function decodeHeads(output,stride,width,height){
  const candidates=[];
  for(const s of [8,16,32]){
    const cls=output['cls_'+s].data,obj=output['obj_'+s].data;
    const box=output['bbox_'+s].data,kp=output['kps_'+s].data;
    for(let i=0;i<cls.length;i++){
      const score=Math.sqrt(Math.max(0,cls[i])*Math.max(0,obj[i]));
      if(score<.48)continue;
      const col=i%(stride/s),row=Math.floor(i/(stride/s));
      const x=(col+box[i*4])*s,y=(row+box[i*4+1])*s;
      const w=Math.exp(box[i*4+2])*s,h=Math.exp(box[i*4+3])*s;
      if(x<0||y<0||x>=width||y>=height||w<4||h<5)continue;
      candidates.push({score,x,y,w,h,nose:(col+kp[i*10+4])*s});
    }
  }
  const heads=[];
  for(const face of candidates.sort((a,b)=>b.score-a.score)){
    if(heads.some(f=>Math.hypot(face.x-f.x,face.y-f.y)<.48*Math.max(f.h,face.h)))continue;
    heads.push(face);
  }
  return heads.map(headRegion);
}

// Cut after simplification: even a segment with both endpoints outside
// a face can cross it. Work on the trace grid and keep the pass indices.
export function outsideHeads(path,heads,w,h){
  let pieces=[path];
  for(const r of heads){
    const rect=[[r.left*w-1,r.right*w+1],[r.top*h-1,r.bottom*h+1]];
    const split=[];
    for(const points of pieces){
      let part=[],length=0,cut=false;
      function finish(){
        if(length>=10)split.push(part);
        part=[];length=0;
      }
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        const delta=[b[0]-a[0],b[1]-a[1]];
        const distance=Math.hypot(...delta);
        let enter=0,leave=1;
        for(let k=0;k<2;k++){
          const [lo,hi]=rect[k];
          if(delta[k]===0){
            if(a[k]<lo||a[k]>hi)enter=2;
            continue;
          }
          const u=(lo-a[k])/delta[k],v=(hi-a[k])/delta[k];
          enter=Math.max(enter,Math.min(u,v));
          leave=Math.min(leave,Math.max(u,v));
        }
        if(!part.length)part.push(a);
        if(enter>=leave){
          part.push(b);
          length+=distance;
          continue;
        }
        cut=true;
        const at=t=>[a[0]+delta[0]*t,a[1]+delta[1]*t];
        if(enter>0){part.push(at(enter));length+=enter*distance}
        finish();
        if(leave<1){part=[at(leave),b];length=(1-leave)*distance}
      }
      if(cut)finish();else split.push(points);
    }
    pieces=split;
  }
  return pieces;
}
