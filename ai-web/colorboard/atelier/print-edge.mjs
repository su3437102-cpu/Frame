const cache=new WeakMap();
const discs=new Set(['lily-media-disc-photo','lily-media-vinyl-photo','journal-stock-cd-source.png']);

// A padded proof of the alpha silhouette. Keep the original asset untouched.
export function printEdge(image,layer){
  const width=Math.max(0,Math.min(12,Number(layer.paperEdge)||0));
  const key=[width,layer.asciiEdge,layer.asset,layer.alphaEdge].join('/');
  if(cache.get(image)?.key===key)return cache.get(image);
  const scale=Math.min(1,840/Math.max(image.width,image.height));
  const w=Math.round(image.width*scale),h=Math.round(image.height*scale);
  const size=Math.min(w,h),pad=Math.ceil(Math.max(w,h)*.15);
  const surface=()=>{
    const c=document.createElement('canvas');
    c.width=w+pad*2;c.height=h+pad*2;
    return c.getContext('2d');
  };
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
  if(layer.asciiEdge){
    // Sample the actual contour and luminance. Break only one oblique band into type.
    const step=Math.max(5,Math.round(size/29));
    ink.font='bold '+Math.round(step*1.5)+'px monospace';
    ink.textBaseline='middle';
    const ramp='@%#*+=:..';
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
        if(j<0){
          ink.clearRect(x,y-step/2,step,step);
          ink.fillStyle=lum<.52?'#383327':'#fffae6';
          ink.fillRect(x,y-step/2,step,step);
        }
        ink.fillStyle=j>=0||lum>=.52?'#211e19':'#fff9e4';
        if(j>=0){
          ink.strokeStyle='#fffae6';ink.lineWidth=1.7;
          ink.strokeText('+=:. '[j],x,y);
        }
        ink.fillText(j>=0?'+=:. '[j]:ramp[Math.min(8,Math.floor(lum*5)+(row+j+99)%4)],x,y);
      }
    }
  }
  const result={key,canvas:ink.canvas,px:pad/w,py:pad/h};
  cache.set(image,result);
  return result;
}

export function finishStock(layer,asset){
  if(asset?.kind!=='cutout'||layer.kind!=='photo'||layer.mask!=='rect')return layer;
  const disc=discs.has(layer.asset);
  const fine=/ear|fern/.test(layer.asset);
  return Object.assign(layer,{journalMatte:true,alphaEdge:disc?72:20,
    paperEdge:disc?7:fine?0:3,asciiEdge:layer.asciiEdge??disc,fit:'contain'});
}
