const cache=new WeakMap();
const discs=new Set(['lily-media-disc-photo','lily-media-vinyl-photo','journal-stock-cd-source.png']);

// A padded proof of the alpha silhouette. Keep the original asset untouched.
export function printEdge(image,layer){
  const width=Math.max(0,Math.min(12,Number(layer.paperEdge)||0));
  const key=[width,layer.signalVersion,layer.asciiEdge,layer.asset,layer.alphaEdge].join('/');
  if(cache.get(image)?.key===key)return cache.get(image);
  const scale=Math.min(1,840/Math.max(image.width,image.height));
  const w=Math.round(image.width*scale),h=Math.round(image.height*scale);
  const size=Math.min(w,h),pad=Math.ceil(Math.max(w,h)*.15);
  const surface=()=>{
    const c=document.createElement('canvas');
    c.width=w+pad*2;c.height=h+pad*2;
    return c.getContext('2d');
  };
  const glyphs=[];
  const source=surface(),ink=surface(),rim=surface();
  source.drawImage(image,pad,pad,w,h);
  const pixels=source.getImageData(0,0,source.canvas.width,source.canvas.height);
  const data=pixels.data;
  const disc=discs.has(layer.asset);
  const trim=width && disc ? Math.max(1,Math.round(size*.018)) : 0;
  const stride=pixels.width;
  if(trim){
    const alpha=data.slice();
    for(let y=pad;y<pad+h;y++)for(let x=pad;x<pad+w;x++){
      const i=(y*stride+x)*4+3;
      data[i]=Math.min(alpha[i],alpha[i-trim*4],alpha[i+trim*4],alpha[i-stride*trim*4],alpha[i+stride*trim*4]);
    }
    source.putImageData(pixels,0,0);
  }
  if(width){
    const radius=trim+Math.max(1,size*width/300);
    for(let n=0;n<32;n++){
      const a=n*Math.PI/16;
      rim.drawImage(source.canvas,radius*Math.cos(a),radius*Math.sin(a));
    }
    rim.globalCompositeOperation='source-in';
    rim.fillStyle='#fffcf2';rim.fillRect(0,0,pixels.width,pixels.height);
    ink.drawImage(rim.canvas,0,0);
  }
  ink.drawImage(source.canvas,0,0);
  if(layer.asciiEdge&&!layer.signalVersion){
    // Sample the actual contour and luminance. Break only one oblique band into type.
    const step=Math.max(5,Math.round(size/25));
    for(let y=pad+step;y<pad+h;y+=step){
      const t=(y-pad)/h;
      if(t<.37||t>.89)continue;
      let end=pad+w-1;
      while(end>=pad && data[4*(y*stride+end)+3]<128)end--;
      if(end<pad)continue;
      const row=Math.round(y/step);
      const length=Math.round((.5+.5*Math.sin(row*5.7))*4);
      for(let j=-Math.round(5+4*Math.sin(row*.8));j<length;j++){
        const x=end+j*step;
        const i=(y*stride+Math.max(pad,Math.min(x,end-step)))*4;
        if(j<0 && data[i+3]<96)continue;
        const lum=(data[i]*.3+data[i+1]*.59+data[i+2]*.11)/256;
        glyphs.push({x:(x-pad)/w,y:(y-pad)/h,s:step/w,
          symbol:j>=0?j%3:Math.floor(lum*3+row+j+99)%5,light:j>=0||lum<.48,out:j>=0});
      }
    }
  }
  const result={key,glyphs,canvas:ink.canvas,px:pad/w,py:pad/h};
  cache.set(image,result);
  return result;
}

export function finishStock(layer,asset){
  if(asset?.kind!=='cutout'||layer.kind!=='photo'||layer.mask!=='rect')return layer;
  const disc=discs.has(layer.asset);
  const fine=/ear|fern/.test(layer.asset);
  return Object.assign(layer,{signalVersion:1,journalMatte:true,alphaEdge:disc?72:20,
    paperEdge:layer.paperEdge??(disc?7:fine?0:3),asciiEdge:layer.asciiEdge??disc,fit:'contain'});
}

// SVG paths in a 10-unit em, painted at the final canvas transform.
const outlines=['M1 5H9M5 1V9','M1 3H9M1 7H9','M4 7H6','M1 3H9M1 7H9M4 1L3 9M7 1L6 9','M2 2L8 8M2 8L8 2M5 1V9'];
let paths;
export function printVectors(ctx,proof,w,h,scan){
  paths??=outlines.map(d=>new Path2D(d));
  if(scan){
    ctx.save();
    const c=proof.canvas;
    for(let i=0;i<64;i++){
      const t=.54+i*.0032;
      const len=w*(.09+.44*(.5+.5*Math.sin(i*38.2))**3);
      ctx.globalAlpha=.23+.55*(1-i/64);
      ctx.drawImage(c,c.width*.67,c.height*(proof.py+t)/(1+proof.py*2),9,2,w*.72,h*t,len,h*.003);
    }
    ctx.restore();
  }
  for(const g of proof.glyphs){
    ctx.save();
    ctx.translate(w*g.x,h*g.y);
    ctx.scale(w*g.s/11,w*g.s/11);
    ctx.translate(0,-5);
    ctx.strokeStyle=g.light?'#fffdf1':'#10131a';
    ctx.lineWidth=1.65;
    if(!g.out){
      ctx.fillStyle=g.light?'#10131a97':'#fffdf1ad';
      ctx.fillRect(0,0,10,10);
    }else{
      ctx.lineWidth=3;ctx.strokeStyle='#14203288';ctx.stroke(paths[g.symbol]);
      ctx.lineWidth=1.55;ctx.strokeStyle='#f6fcff';
    }
    ctx.stroke(paths[g.symbol]);
    ctx.restore();
  }
}
