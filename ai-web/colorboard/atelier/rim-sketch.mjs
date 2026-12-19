// Follow the exterior flood mask clockwise. Only exposed edges participate,
// so a mug handle's hole and transparent pixels inside a plate stay clear.
export function contours(outside,w){
  const edges=new Uint8Array(outside.length),delta=[1,w,-1,-w];
  const add=(p,dir)=>{edges[p]|=1<<dir};
  for(let i=w+1;i<outside.length-w-1;i++){
    if(outside[i])continue;
    if(outside[i-w])add(i,0);
    if(outside[i+1])add(i+1,1);
    if(outside[i+w])add(i+w+1,2);
    if(outside[i-1])add(i+w,3);
  }
  const loops=[];
  for(let first=0;first<edges.length;first++){
    if(!edges[first])continue;
    const path=[];
    let p=first,d=0;
    do{
      const flags=edges[p];
      d=[(d+1)%4,d,(d+3)%4,(d+2)%4].find(v=>flags&(1<<v));
      if(d===undefined)break;
      edges[p]=flags&~(1<<d);
      path.push({x:p%w,y:Math.floor(p/w)});
      p+=delta[d];
    }while(p!==first);
    if(path.length>=32&&p===first)loops.push(path);
    if(edges[first])first--; // Another loop can touch this vertex diagonally.
  }
  return loops;
}

// Take the staircase out of the pixel contour before moving the nib along
// local outward normals. Small components get a proportionally finer pen.
function soften(path,r){
  const n=path.length,count=2*r+1;
  let x=0,y=0;
  function shift(i,sign){
    const p=path[(i+n)%n];
    x+=sign*p.x;y+=sign*p.y;
  }
  for(let i=-r;i<=r;i++)shift(i,1);
  return path.map((_,i)=>{
    const point={x:x/count,y:y/count};
    shift(i-r,-1);shift(i+r+1,1);
    return point;
  });
}

function randomStream(seed){
  let x=seed>>>0;
  return ()=>{
    x=(Math.imul(x,1664525)+1013904223)>>>0;
    return x/4294967296;
  };
}

export function sketchPasses(seed){
  const rand=randomStream(Math.imul(seed^0x326af789,0x9e3779b1));
  const anchor=rand(),direction=rand()<.5?-1:1;
  const passes=[];
  function pass(start,length,weight,offset,swing,throwOut){
    passes.push({start,length,weight,offset,swing,throwOut,
      phase:rand()*Math.PI*2,peak:.25+rand()*.5,direction});
  }
  // An open sweep, a return stroke and a few local flicks. The return
  // crosses the main mark, with neither its endpoints nor its width locked.
  pass(anchor,.78+.30*rand(),.39+rand()*.33,.23,.13+.12*rand(),.25);
  pass(anchor+direction*(.17+rand()*.32),.43+.53*rand(),.14+.10*rand(),.48,.29+.21*rand(),.40);
  const ticks=1+Math.floor(rand()*3);
  for(let i=0;i<ticks;i++){
    pass(anchor+direction*(i/ticks+rand()*.24),.09+.28*rand(),.09+rand()*.13,
      .28+.43*rand(),.18+.20*rand(),.29+.40*rand());
  }
  return passes;
}

export function sketchRim(ctx,outside,seed,radius,wave,rough){
  const loops=contours(outside,ctx.canvas.width);
  const grain=randomStream(seed^0x971b18ad);
  for(const loop of loops){
    const n=loop.length,span=Math.min(n*.034,Math.max(5,radius*1.14+2));
    const r=Math.min(Math.floor(n/25),Math.ceil(4+span*.31));
    const path=soften(soften(loop,r),r);
    const samples=path.map(({x,y},i)=>{
      const a=path[(i+n-r)%n],b=path[(i+r)%n];
      const inv=1/(Math.hypot(b.x-a.x,b.y-a.y)||1);
      return {x,y,nx:(b.y-a.y)*inv,ny:(a.x-b.x)*inv};
    });
    const passes=sketchPasses(seed++);
    for(const [index,stroke] of passes.entries()){
      const {direction,start,length,weight,offset,swing,phase,peak,throwOut}=stroke;
      const count=Math.ceil(n*length),from=Math.floor(n*start);
      const points=[];
      for(let j=0;j<=count;j++){
        const p=samples[(from+j*direction+3*n)%n],t=j/count;
        const ease=Math.min(1,t/.075,(1-t)/.19);
        const load=Math.exp(-(((t-peak)*4)**2));
        const arc=2*Math.PI*t;
        const pressure=.41+.94*load+.18*Math.sin(arc*2+phase);
        const width=span*weight*pressure*ease;
        const drift=swing*Math.sin(arc*(1+length)+phase)+.08*Math.sin(arc*4+phase);
        const fly=throwOut*(t**8+.4*(1-t)**7);
        const lift=span*(offset+wave*(drift+fly));
        points.push({...p,lift:Math.max(.12*width,lift),width});
      }
      // Draw filled, tapered ribbons. A broken filament at the loaded
      // edge is much finer than the return stroke.
      function ribbon(lo,hi,bias,scale,alpha){
        ctx.globalAlpha=alpha;
        ctx.beginPath();
        for(const side of [1,-1]){
          for(let j=lo;j<=hi;j++){
            const p=points[side===1?j:hi+lo-j];
            const tooth=rough*(grain()-.5)*Math.min(3.4,p.width*.52);
            const v=p.lift+p.width*(bias+side*scale*.5)+tooth;
            ctx.lineTo(p.x+p.nx*v,p.y+p.ny*v);
          }
        }
        ctx.closePath();ctx.fill();
      }
      ribbon(0,count,0,1,index===0?1:.95);
      if(index<2&&rough>0){
        ribbon(Math.floor(count*.04),Math.floor(count*.77),.64,.117,.94*rough);
        ribbon(Math.floor(count*.42),count,.82,.070,.78*rough);
      }
    }
  }
  ctx.globalAlpha=1;
}
