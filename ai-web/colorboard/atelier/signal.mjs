import {printEdge} from './print-edge.mjs';

const grids=new WeakMap(), channels=new WeakMap(), separations=new WeakMap();
const norm=(n,max=100)=>Math.max(0,Math.min(max,Number(n)||0));
const noise=n=>((Math.imul(n ^ (n>>>13),1597334677)>>>0)%997)/997;

// The mask is built in source coordinates. Gaps between glyphs show the layer below.
export function region(y,mode,amount,row,rough=50){
  const t=norm(amount)/100;
  if(mode==='all')return [0,1];
  const ripple=((noise(row*57)-.5)*.13+.048*Math.sin(y*24))*rough/50;
  if(mode==='band')return [0,Math.abs(y-.59+ripple*.35)<t*.5?1:0];
  const depth=Math.min(1,Math.max(0,t*(.86+.27*rough/50*Math.cos(y*9+.7))+ripple));
  return mode==='left'?[0,depth]:[1-depth,1];
}

const alphabet=[
 'M2 6h1','M1 3h3','M2 2h1M2 5h1','M0 3h5M2.5 1v4',
 'M1 0h2v6H1','M4 0H2v6h2','M1 1l1-1v6M0 6h4',
 'M0 2h5M0 5h5','M0 1l5 4M0 5l5-4M2.5 0v6',
 'M0 0h4v6H0zM0 6l4-6','M0 2h5M0 4h5M2 0L1 6M4 0L3 6',
 'M0 6V0l2 3 2-3v6M0 5h4','M4 1H0v5h4V3H2v1h3V0'
];
let paths;
function grid(image,l){
  const key=[l.asciiMode,l.asciiAmount,l.asciiDensity,l.asciiRough,l.asciiFeather].join('/');
  const old=grids.get(image);
  if(old?.key===key)return old;
  const unit=Math.max(image.width,image.height)/(62+norm(l.asciiDensity??68)*1.52);
  const w=Math.max(1,Math.round(image.width/unit)),h=Math.max(1,Math.round(image.height/unit*.79));
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const ctx=c.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(image,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data,cut=new Path2D(),cells=[];
  // Feather by varying replacement coverage, never overlay a second exposure.
  const vertical=['top','bottom'].includes(l.asciiMode);
  const mode=vertical?(l.asciiMode==='top'?'left':'right'):l.asciiMode;
  const rows=vertical?w:h,cols=vertical?h:w;
  const fade=mode==='all'?0:norm(l.asciiFeather)*.003;
  for(let row=0;row<rows;row++){
    const [a,b]=region((row+.5)/rows,mode,l.asciiAmount??42,row,norm(l.asciiRough??50));
    if(a===b && !(mode==='band'&&fade))continue;
    let start=-1;
    const flush=end=>{
      if(start<0)return;
      if(vertical)cut.rect(row,start,1,end-start);
      else cut.rect(start,row,end-start,1);
      start=-1;
    };
    for(let col=0;col<cols;col++){
      const t=(col+.5)/cols;
      const distance=mode==='left'?b-t:mode==='band'?(l.asciiAmount??42)/200-Math.abs((row+.5)/rows-.59+((noise(row*57)-.5)*.13+.048*Math.sin((row+.5)/rows*24))*norm(l.asciiRough??50)/50*.35):t-a;
      if(fade ? distance<fade*(noise(row*173+col*7)-.5) : t<a||t>=b){flush(col);continue;}
      const x=vertical?row:col,y=vertical?col:row;
      if(start<0)start=col;
      const i=(y*w+x)*4,alpha=data[i+3];
      if(alpha<12)continue;
      const r=data[i],g=data[i+1],blue=data[i+2];
      const lum=(.2126*r+.7152*g+.0722*blue)/255;
      const pick=noise(1013*y+x*13);
      const symbol=Math.min(12,Math.floor(lum*8+pick*5));
      const color=(v)=>Math.min(255,Math.round(v*1.23+7));
      cells.push({x,y,symbol,r,g,blue,ink:'rgba('+color(r)+','+color(g)+','+color(blue)+','+alpha/255+')'});
    }
    flush(cols);
  }
  const result={key,w,h,cut,cells};grids.set(image,result);return result;
}

// Transparent red and cyan plates are generated only for the shifted impressions.
function plates(image){
  if(channels.has(image))return channels.get(image);
  const k=Math.min(1,768/Math.max(image.width,image.height));
  const pair=[0,1].map(index=>{
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(image.width*k));c.height=Math.max(1,Math.round(image.height*k));
    const ctx=c.getContext('2d');ctx.drawImage(image,0,0,c.width,c.height);
    const p=ctx.getImageData(0,0,c.width,c.height);
    for(let i=0;i<p.data.length;i+=4){
      if(index)p.data[i]=0;
      else p.data[i+1]=p.data[i+2]=0;
    }
    ctx.putImageData(p,0,0);return c;
  });
  channels.set(image,pair);return pair;
}

// Recombine in isolation so RGB offsets never blend into unrelated layers.
function exposure(image,pair,strength){
  const cached=separations.get(image);
  if(cached?.strength===strength)return cached.canvas;
  const canvas=document.createElement('canvas');
  canvas.width=pair[0].width;canvas.height=pair[0].height;
  const c=canvas.getContext('2d');
  c.globalCompositeOperation='lighter';
  for(let i=0;i<2;i++){
    const k=(i?1:-1)*strength;
    c.drawImage(pair[i],canvas.width*k*.012,canvas.height*k*.008);
  }
  c.globalCompositeOperation='destination-in';
  c.drawImage(image,0,0,canvas.width,canvas.height);
  separations.set(image,{strength,canvas});
  return canvas;
}

export function signal(ctx,image,l,w,h){
  const drag=norm(l.trail)/100,echo=norm(l.echo)/100,rgb=norm(l.split)/100;
  const direction=l.reverseTrail?-1:1;
  const chars=l.asciiEdge?grid(image,l):null;
  const opacity=ctx.globalAlpha;
  ctx.save();
  if(chars&&l.asciiMode!=='all'){
    const keep=new Path2D();
    keep.rect(-2*w,-2*h,5*w,5*h);
    keep.addPath(chars.cut,new DOMMatrix().scale(w/chars.w,h/chars.h));
    ctx.clip(keep,'evenodd');
  }
  if(!chars||l.asciiMode!=='all'){
    const split=rgb?plates(image):null;
    if(echo){
      for(let i=4;i>=1;i--){
        ctx.globalAlpha=opacity*echo*(5-i)*.085;
        ctx.drawImage(image,direction*i*w*.033*echo,-h*i*.018*echo,w,h);
      }
    }
    if(rgb){
      ctx.globalAlpha=opacity*.27;
      for(let i=0;i<2;i++)ctx.drawImage(split[i],(i?1:-1)*rgb*w*.033,(i?1:-1)*rgb*h*.019,w,h);
    }
    ctx.globalAlpha=opacity;
    if(l.paperEdge){
      const p=printEdge(image,l);
      ctx.drawImage(p.canvas,-p.px*w,-p.py*h,w*(1+2*p.px),h*(1+2*p.py));
    }else ctx.drawImage(image,0,0,w,h);
    if(rgb){
      ctx.globalAlpha=opacity*Math.min(.87,rgb*1.35);
      ctx.drawImage(exposure(image,split,rgb),0,0,w,h);
    }
    if(drag){
      ctx.globalAlpha=opacity;
      // Narrow scanlines sampled from the exposure, longest near the middle of the band.
      const rows=190;
      for(let i=0;i<rows;i++){
        const t=i/rows,y=.38+t*.48,falloff=Math.sin(Math.PI*t);
        const x=.27+noise(i*91)*.44;
        const length=w*drag*(.33+noise(i*19)*.96)*falloff;
        if(length<1)continue;
        const start=x*w-(direction<0?length:0);
        ctx.globalAlpha=opacity*falloff*(.2+.58*noise(i*17));
        const src=rgb&&i%4===0?split[i%8===0?0:1]:image;
        ctx.drawImage(src,x*src.width,y*src.height,Math.max(1,src.width*.037),Math.max(1,src.height*.002),start,y*h,length,h*.0024);
      }
    }
  }
  ctx.restore();
  if(!chars||l.asciiOpacity===0)return;
  ctx.save();
  ctx.globalAlpha*=norm(l.asciiOpacity??100)/100;
  // Cache only a target-resolution proof. Larger exports replay the vector paths.
  const tr=ctx.getTransform();
  const pw=Math.ceil(w*Math.hypot(tr.a,tr.b)),ph=Math.ceil(h*Math.hypot(tr.c,tr.d));
  const extended=l.asciiMode==='all'&&(drag||echo||rgb);
  const margin=extended ? .38 : .02;
  const mx=Math.ceil(pw*margin),my=Math.ceil(ph*margin);
  const key=[pw,ph,drag,echo,rgb,direction].join('/');
  if(pw>0&&ph>0&&pw*ph<=1800000){
    if(chars.proof?.key!==key){
      const proof=document.createElement('canvas');
      proof.width=pw+2*mx;proof.height=ph+2*my;
      const ink=proof.getContext('2d');
      ink.translate(mx,my);
      paintType(ink,chars,l,pw,ph,drag,echo,rgb,direction);
      chars.proof={key,canvas:proof};
    }
    const surface=chars.proof.canvas;
    ctx.drawImage(surface,-w*mx/pw,-h*my/ph,w*surface.width/pw,h*surface.height/ph);
  }else paintType(ctx,chars,l,w,h,drag,echo,rgb,direction);
  ctx.restore();
}

function paintType(ctx,chars,l,w,h,drag,echo,rgb,direction){
  const opacity=ctx.globalAlpha;
  paths??=alphabet.map(d=>new Path2D(d));
  ctx.save();
  ctx.scale(w/chars.w/6,h/chars.h/8);
  ctx.lineWidth=1.42;
  ctx.lineCap='square';
  ctx.lineJoin='bevel';
  // In whole-layer mode echoes and scan streaks must also consist solely of type.
  if(l.asciiMode==='all'&&(drag||echo||rgb)){
    for(const cell of chars.cells){
      const t=cell.y/chars.h,jitter=noise(cell.y*37);
      const streak=drag&&t>.38&&t<.86&&jitter>.58;
      ctx.save();
      ctx.translate(cell.x*6,cell.y*8);
      if(rgb){
        ctx.globalAlpha=opacity*.48;
        const offset=rgb*chars.w*.075;
        ctx.strokeStyle='rgb('+cell.r+',0,0)';
        ctx.translate(-offset,0);ctx.stroke(paths[cell.symbol]);
        ctx.translate(2*offset,0);ctx.strokeStyle='rgb(0,'+cell.g+','+cell.blue+')';
        ctx.stroke(paths[cell.symbol]);ctx.translate(-offset,0);
      }
      ctx.strokeStyle=cell.ink;
      for(let j=1;j<=(streak?4:echo?2:0);j++){
        ctx.globalAlpha=opacity*(streak ? .38 : .23)/Math.sqrt(j);
        ctx.translate(direction*(streak?drag*chars.w*.32*jitter:echo*chars.w*.14),streak?0:-echo*chars.h*.08);
        ctx.stroke(paths[cell.symbol]);
      }
      ctx.restore();
    }
    ctx.globalAlpha=opacity;
  }
  let x=0,y=0;
  for(const cell of chars.cells){
    ctx.translate((cell.x-x)*6,(cell.y-y)*8);
    x=cell.x;y=cell.y;
    ctx.strokeStyle=cell.ink;ctx.stroke(paths[cell.symbol]);
  }
  ctx.restore();
}
