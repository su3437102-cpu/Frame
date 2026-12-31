import {gridStencil} from './type-grid.mjs';
import {drawInk} from './art-ink.mjs';
import {paintDish} from './dish-drawing.mjs';
import {sketchRim} from './rim-sketch.mjs';
import {rimStyle} from './table-art.mjs';
import {clipSupper} from './supper.mjs';
import {signal} from './signal.mjs';
import {printEdge,printVectors} from './print-edge.mjs';
import { Collage } from './artwork.mjs';
import { JournalArt } from './journal.mjs';
import { JournalMarks } from './journal-marks.mjs';
import { BrushArt } from './brush.mjs';
export const Renderer = (() => {
  const sizes = {landscape: [1200, 800], square: [1200, 1200], portrait: [960, 1200], journal: [900, 1200], wide: [1200, 675]};
  const tones = {
    negative: 'grayscale(1) invert(1)',
    original: 'none',
    mono: 'grayscale(1) contrast(1.09)',
    warm: 'grayscale(.76) sepia(.34) saturate(.78) contrast(1.04)'
  };
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const grainContext = tile.getContext('2d');
  const noise = grainContext.createImageData(256, 256);
  const grainRng = Collage.random(59012);
  for (let i = 0; i < noise.data.length; i += 4) {
    const brightness = grainRng() > .5 ? 250 : 24;
    noise.data[i] = brightness;
    noise.data[i + 1] = brightness;
    noise.data[i + 2] = brightness;
    noise.data[i + 3] = Math.floor(grainRng() ** 2 * 67);
  }
  grainContext.putImageData(noise, 0, 0);

  function grid(scene) {
    const count = Number.isInteger(scene.regionCount) && scene.regionCount >= 1 && scene.regionCount <= 9
      ? scene.regionCount : scene.split === true ? 2 : 1;
    const columns = Math.min(3, count);
    return {count, columns, rows:Math.ceil(count / columns)};
  }

  function dimensions(scene) {
    const [width, height] = sizes[scene.aspect];
    const {columns, rows} = grid(scene);
    return [width * columns, height * rows];
  }

  function regionBounds(scene, region) {
    const {count, columns} = grid(scene);
    if (!Number.isInteger(region) || region < 1 || region > count) throw new Error('找不到导出选区。');
    const [width, height] = sizes[scene.aspect];
    const i = region - 1;
    return {x:(i % columns) * width, y:Math.floor(i / columns) * height, width, height};
  }

  // Layer coordinates always use one panel as their reference, even across the seam.
  function placement(layer, width, height) {
    const scale = Math.min(width / 1200, height / 800) * (layer.scale / 100) * (layer.detailScale ?? 1);
    const sx = layer.scaleX ?? 1;
    const sy = layer.scaleY ?? 1;
    const contentW = layer.w * scale;
    const contentH = layer.h * scale;
    return {
      x: layer.x * (width / 1200), y: layer.y * (height / 800),
      w: contentW * sx, h: contentH * sy,
      contentW, contentH, sx, sy, angle: (layer.rotation % 360) * Math.PI / 180
    };
  }

  function validBox(box) {
    return Number.isFinite(box.x) && Number.isFinite(box.y) &&
      Number.isFinite(box.w) && Number.isFinite(box.h) && box.w > 0 && box.h > 0;
  }

  function cutPath(mask, w, h, outline) {
    const path = new Path2D();
    if (mask === 'circle') {
      path.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    } else if (mask === 'rect') {
      path.rect(-w / 2, -h / 2, w, h);
    } else {
      const points = mask === 'polygon' && outline?.length >= 3 ? outline : mask === 'cut'
        ? [[.05,.02],[.98,.08],[.87,.99],[0,.84]]
        : [[.015,.04],[.094,.062],[.163,.015],[.23,.045],[.32,.014],[.41,.048],[.479,.023],
           [.55,.05],[.62,0],[.677,.051],[.738,.026],[.81,.075],[.866,.037],[.95,.067],
           [.982,.034],[.972,.195],[1,.315],[.974,.44],[.998,.555],[.972,.733],[.985,.853],
           [.962,.943],[.875,.961],[.817,.926],[.752,.975],[.678,.944],[.602,.983],[.52,.954],
           [.47,.991],[.385,.96],[.327,.987],[.244,.958],[.172,.978],[.108,.942],[.02,.952],
           [.028,.838],[0,.711],[.019,.609],[.005,.477],[.026,.347],[0,.248],[.026,.149]];
      points.forEach(([x,y], i) => {
        const px = (x - .5) * w;
        const py = (y - .5) * h;
        if (i === 0) path.moveTo(px, py);
        else path.lineTo(px, py);
      });
      path.closePath();
    }
    return path;
  }

  function grain(ctx, x, y, w, h, alpha = .65) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = ctx.createPattern(tile, 'repeat');
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  function photoDimensions(image, layer, w, h) {
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    if (!iw || !ih) return [0, 0];
    const fit = layer.fit === 'contain' ? Math.min : Math.max;
    // Fit the parent exposure once, at the same scale for every slice.
    if(layer.gridFrame){
      w/=layer.gridFrame[2];
      h/=layer.gridFrame[3];
    }
    const ratio = fit(w / iw, h / ih);
    return [iw * ratio, ih * ratio];
  }

  function photoOffset(layer, dw, dh, w, h) {
    if(layer.gridFrame){
      const [u,v,a,b]=layer.gridFrame;
      const fw=w/a,fh=h/b;
      return [
        (dw-fw)*(.5-layer.focusX)+fw*(.5-u-a/2),
        (dh-fh)*(.5-layer.focusY)+fh*(.5-v-b/2)
      ];
    }
    return [
      Math.max(0, dw - w) * (.5 - (layer.focusX ?? .5)),
      Math.max(0, dh - h) * (.5 - (layer.focusY ?? .5))
    ];
  }

  const edgeCache = new WeakMap();
  function alphaEdge(layer) {
    return layer.journalMatte ? Math.round(Math.max(0,Math.min(125,Number(layer.alphaEdge)||0))) : 0;
  }

  function matteImage(image, edge) {
    if (!edge) return image;
    const cached = edgeCache.get(image);
    if (cached?.edge===edge) return cached.canvas;
    const canvas = document.createElement('canvas');
    canvas.width=image.naturalWidth || image.width;
    canvas.height=image.naturalHeight || image.height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0);
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height);
    for (let i=3;i<rgba.data.length;i+=4) {
      rgba.data[i]=(rgba.data[i]-edge)*255/(255-edge);
    }
    ctx.putImageData(rgba,0,0);
    edgeCache.set(image,{edge,canvas});
    return canvas;
  }

  const windows=new WeakMap();
  function photoWindow(image,l){
    const uv=l.windowUV;
    if(!uv||!image)return image;
    if(!Array.isArray(uv)||uv.length!==4||!uv.every(x=>Number.isFinite(x)&&x>=0&&x<=1))return image;
    const [x,y,w,h]=uv;
    if(!w||!h||x+w>1||y+h>1||(w===1&&h===1&&!l.cutPath))return image;
    let crops=windows.get(image);
    if(!crops)windows.set(image,crops=new Map());
    const id=uv.join()+(l.supperCut||"")+JSON.stringify(l.cutPath||[]);
    if(!crops.has(id)){
      const c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(w*image.width));c.height=Math.max(1,Math.round(h*image.height));
      const pen=c.getContext('2d');
      if(Array.isArray(l.cutPath)&&l.cutPath.length>=3){
        pen.beginPath();
        for(const [u,v] of l.cutPath)pen.lineTo(u*c.width,v*c.height);
        pen.closePath();pen.clip();
      }
      if(l.supperCut)clipSupper(pen,l.supperCut,c.width,c.height);
      pen.drawImage(image,x*image.width,y*image.height,w*image.width,h*image.height,0,0,c.width,c.height);
      crops.set(id,c);
    }
    return crops.get(id);
  }

  // Sample just the visible print window. Separating RGB after monochrome
  // conversion keeps the offset inks coloured and the photograph neutral.
  const printCrops=new WeakMap();
  function printCrop(image,layer,w,h,dw,dh,dx,dy){
    const u=.5-(dx+w/2)/dw,v=.5-(dy+h/2)/dh;
    const a=w/dw,b=h/dh;
    const key=[u,v,a,b,layer.tone].join('/');
    // Mask passes clone the layer, but share the same print settings.
    // Keep a proof for each tone so overlapping scopes can reuse it.
    const cacheKey=layer.artPrint;
    let variants=printCrops.get(cacheKey);
    if(!variants)printCrops.set(cacheKey,variants=new Map());
    const prev=variants.get(layer.tone);
    if(prev?.image===image&&prev.key===key)return prev.canvas;
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,2048/Math.max(a*image.width,b*image.height));
    canvas.width=Math.max(1,Math.round(image.width*a*scale));
    canvas.height=Math.max(1,Math.round(image.height*b*scale));
    const ctx=canvas.getContext('2d');
    ctx.filter=tones[layer.tone]||'none';
    ctx.drawImage(image,u*image.width,v*image.height,a*image.width,b*image.height,0,0,canvas.width,canvas.height);
    variants.set(layer.tone,{image,key,canvas});
    return canvas;
  }

  // Isolate the mask so destination-in can never erase neighbouring layers.
  function fadedLayer(ctx,layer,w,h,paint){
    const tr=ctx.getTransform();
    const pw=Math.max(1,Math.ceil(w*Math.hypot(tr.a,tr.b)));
    const ph=Math.max(1,Math.ceil(h*Math.hypot(tr.c,tr.d)));
    const limit=Math.min(1,8192/Math.max(pw,ph),Math.sqrt(16000000/(pw*ph)));
    const tile=document.createElement('canvas');
    tile.width=Math.max(1,Math.round(pw*limit));
    tile.height=Math.max(1,Math.round(ph*limit));
    const pen=tile.getContext('2d');
    pen.setTransform(tile.width/w,0,0,tile.height/h,tile.width/2,tile.height/2);
    pen.imageSmoothingQuality=ctx.imageSmoothingQuality;
    paint(pen);
    const dir=layer.fadeDirection;
    const x=dir==='left'?-w/2:dir==='right'?w/2:0;
    const y=x?0:dir==='up'?-h/2:h/2;
    const fade=pen.createLinearGradient(-x,-y,x,y);
    fade.addColorStop(.16,'black');
    fade.addColorStop(1,'rgba(0,0,0,'+(1-Math.min(100,layer.fadeStrength)/100)+')');
    pen.globalCompositeOperation='destination-in';
    pen.fillStyle=fade;
    pen.fillRect(-w/2,-h/2,w,h);
    ctx.drawImage(tile,-w/2,-h/2,w,h);
  }

  function gridWindows(w,h){
    const holes=new Path2D();
    holes.rect(-w/2,-h/2,w,h);
    for(const y of [-.215,.10])holes.rect(-w*.32,y*h,w*.64,h*.115);
    return holes;
  }

  function drawPhoto(ctx, image, layer, w, h, inkFilter) {
    if(layer.gridCounters)ctx.clip(gridWindows(w,h),'evenodd');
    if(layer.dishInk&&image){
      const ink=layer.dishInk;
      return paintDish(ctx,image,layer.detailInk<1?{...ink,detail:Math.max(1,Math.round(ink.detail*layer.detailInk))}:ink,w,h);
    }
    image=photoWindow(image,layer);
    if (!image) return;
    let [dw, dh] = photoDimensions(image, layer, w, h);
    if (!dw || !dh) return;
    const print=layer.artPrintOn&&layer.artPrint&&(layer.asciiEdge||layer.echo||layer.trail||layer.split);
    const tone = [layer.travelShade?'brightness('+(1-layer.travelShade/100)+')':null,inkFilter,!print&&tones[layer.tone]].filter(f=>f&&f!=='none').join(' ')||'none';
    const blur = Number.isFinite(layer.blur) ? Math.min(12, Math.max(0,layer.blur)) : 0;
    if (blur) {
      const transform = ctx.getTransform();
      const radius = blur * Math.hypot(transform.a, transform.b);
      ctx.filter = (tone === 'none' ? '' : tone + ' ') + 'blur(' + radius + 'px)';
    } else ctx.filter = tone;
    let [dx, dy] = photoOffset(layer, dw, dh, w, h);
    if(layer.artUV){
      const [u,v,a,b]=layer.artUV;
      dw=w/a;dh=h/b;
      dx=dw*(.5-u)-w/2;dy=dh*(.5-v)-h/2;
    }
    const matte=matteImage(image,alphaEdge(layer));
    if(layer.signalVersion && (layer.asciiEdge||layer.echo||layer.trail||layer.split)){
      ctx.save();
      if(print){
        ctx.translate(-w/2,-h/2);
        signal(ctx,printCrop(matte,layer,w,h,dw,dh,dx,dy),layer,w,h);
      }else{
        ctx.translate(dx-dw/2,dy-dh/2);
        signal(ctx,matte,layer,dw,dh);
      }
      ctx.restore();
    }else if(layer.paperEdge || layer.asciiEdge){
      const proof=printEdge(matte,layer),{canvas,px,py}=proof;
      ctx.drawImage(canvas,dx-dw*(.5+px),dy-dh*(.5+py),dw*(1+px*2),dh*(1+py*2));
      ctx.save();
      ctx.translate(dx-dw/2,dy-dh/2);
      if(layer.scan){
        // Reuse two slivers of the same exposure across the registration axis.
        const u=canvas.width/(1+px*2),v=canvas.height/(1+py*2);
        for(const [a,b,t] of [[.18,.08,.14],[.105,.045,.085]]){
          ctx.drawImage(canvas,(px+a)*u,(py+.24)*v,b*u,.63*v,(a-.043)*dw,(.24+t)*dh,b*dw,.63*dh);
        }
      }
      printVectors(ctx,proof,dw,dh,layer.scan);
      ctx.restore();
    }else ctx.drawImage(matte,dx-dw/2,dy-dh/2,dw,dh);
    ctx.filter = 'none';
    if(layer.artInk)drawInk(ctx,image,layer.artInk,dx-dw/2,dy-dh/2,dw,dh,layer.artPass);
    if(layer.artBorder){
      ctx.lineWidth=layer.artBorder*2;
      ctx.strokeStyle='#fffefa';
      ctx.strokeRect(-w/2,-h/2,w,h);
    }
  }

  function textFont(ctx, layer, lineHeight) {
    if(layer.dishFace&&!layer.font){
      ctx.font=layer.dishFace==='script'?'italic '+lineHeight*1.17+'px "Times New Roman", serif':'400 '+lineHeight*1.08+'px Arial, sans-serif';
      return false;
    }
    if(layer.pressFace){
      ctx.font='italic 900 '+lineHeight*1.16+'px Arial, sans-serif';
      return true;
    }
    const artistic = layer.font && JournalArt.fonts.find(font => font.id === layer.font);
    const brush = layer.style === 'brush';
    const family = layer.fineTitle ? "Georgia, serif" : artistic?.family || (brush ? '"Template Brush", KaiTi, STKaiti, "Noto Serif CJK SC", serif'
      : layer.mono ? 'monospace' : 'Arial Black, Arial, sans-serif');
    const bend = Math.abs(layer.curve || 0) / 100;
    const pathHeight = layer.curvePath ? Math.max(...layer.curvePath.map(point => Math.abs(point.y))) : 0;
    const shrink = Math.min(.43, Math.max(.37 * bend, .65 * pathHeight));
    const size = Math.max(1, lineHeight * (1 - shrink) * (artistic?.size ?? (brush ? .90 : layer.mono ? .77 : 1.25)));
    const headingWeight=layer.font==='travel-sans'?layer.tripHeading?.weight:undefined;
    const weight = layer.fineTitle ? 400 : headingWeight ?? artistic?.weight ?? (brush ? 400 : layer.mono ? 700 : 950);
    ctx.font = (artistic?.italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + family;
    return layer.travelFit || !(artistic || brush || layer.mono);
  }

  function defaultPath(ctx, layer, line, width, stretch) {
    const measured = ctx.measureText(line).width;
    const span = stretch ? .90 : Math.min(.90, Math.max(.07, measured * 1.09 / width));
    const left = layer.align === 'left' ? -.45 : layer.align === 'right' ? .45 - span : -span/2;
    const bump = (layer.curve || 0) * .0032;
    return [{x:left,y:bump/2}, {x:left+span/2,y:-1.5*bump}, {x:left+span,y:bump/2}];
  }

  function smoothPath(points) {
    const samples = [points[0]];
    let start = points[0];
    for (let i = 1; i < points.length - 1; i++) {
      const [cx, cy] = points[i];
      const [nx, ny] = points[i+1];
      const end = [(cx+nx)/2, (cy+ny)/2];
      for (let step = 1; step <= 5; step++) {
        const t = step/5, u = 1-t;
        samples.push([u*u*start[0]+2*u*t*cx+t*t*end[0], u*u*start[1]+2*u*t*cy+t*t*end[1]]);
      }
      start = end;
    }
    samples.push(points.at(-1));
    return samples;
  }

  function drawPathText(ctx, layer, w, h) {
    const points = smoothPath(layer.textPath.map(([x,y]) => [x*w, y*h]));
    const samples = [{x:points[0][0], y:points[0][1], length:0}];
    for (const [x,y] of points.slice(1)) {
      const previous = samples.at(-1);
      const step = Math.hypot(x-previous.x,y-previous.y);
      if (step > .0001) samples.push({x,y,length:previous.length+step});
    }
    if (samples.length < 2) return;
    const line = layer.text.replace(/\s*\n\s*/g, ' ');
    const glyphs = segmenter ? Array.from(segmenter.segment(line), item => item.segment) : Array.from(line);
    const length = samples.at(-1).length;
    const lineHeight = h*layer.pathTextHeight;
    textFont(ctx, layer, lineHeight);
    const natural = ctx.measureText(line).width;
    if (natural > length) textFont(ctx, layer, lineHeight*length/natural);
    const advances = glyphs.map(glyph => ctx.measureText(glyph).width);
    const total = advances.reduce((sum,value) => sum+value, 0);
    const scale = total ? Math.min(1,length/total) : 1;
    let offset = layer.align === 'left' ? 0 : layer.align === 'right' ? length-total*scale : (length-total*scale)/2;
    let index = 1;
    ctx.textAlign = 'center';
    for (const [i,glyph] of glyphs.entries()) {
      const width = advances[i]*scale;
      const at = offset+width/2;
      while (index+1 < samples.length && samples[index].length < at) index++;
      const before = samples[index-1], after = samples[index];
      const step = (at-before.length)/(after.length-before.length);
      ctx.save();
      ctx.translate(before.x+(after.x-before.x)*step,before.y+(after.y-before.y)*step);
      ctx.rotate(Math.atan2(after.y-before.y,after.x-before.x));
      ctx.scale(scale,1);
      ctx.fillText(glyph,0,0);
      ctx.restore();
      offset += width;
    }
  }

  const segmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;

  function drawCurvedLine(ctx, line, points, stretch) {
    const glyphs = segmenter ? Array.from(segmenter.segment(line), item => item.segment) : Array.from(line);
    const advances = glyphs.map(glyph=>ctx.measureText(glyph).width);
    const total = advances.reduce((sum,value)=>sum+value,0);
    if (!total) return;
    const [start, control, end] = points;
    const samples = [{x:start[0],y:start[1],length:0}];
    for (let i=1;i<=64;i++) {
      const t=i/64, u=1-t;
      const x=u*u*start[0]+2*u*t*control[0]+t*t*end[0];
      const y=u*u*start[1]+2*u*t*control[1]+t*t*end[1];
      const previous=samples.at(-1);
      samples.push({x,y,length:previous.length+Math.hypot(x-previous.x,y-previous.y)});
    }
    const length=samples.at(-1).length;
    if (!length || !Number.isFinite(length)) return;
    const scale=stretch ? length/total : Math.min(1,length/total);
    let offset=ctx.textAlign==='left'?0:ctx.textAlign==='right'?length-total*scale:(length-total*scale)/2;
    let index=1;
    ctx.textAlign='center';
    glyphs.forEach((glyph,i)=>{
      const step=advances[i]*scale;
      const at=offset+step/2;
      while (index<64 && samples[index].length<at) index++;
      const previous=samples[index-1], next=samples[index];
      const fraction=(at-previous.length)/(next.length-previous.length || 1);
      const t=Math.max(0,Math.min(1,(index-1+fraction)/64));
      const u=1-t;
      const x=u*u*start[0]+2*u*t*control[0]+t*t*end[0];
      const y=u*u*start[1]+2*u*t*control[1]+t*t*end[1];
      const dx=u*(control[0]-start[0])+t*(end[0]-control[0]);
      const dy=u*(control[1]-start[1])+t*(end[1]-control[1]);
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(Math.atan2(dy,dx));
      ctx.scale(scale,1);
      ctx.fillText(glyph,0,0);
      ctx.restore();
      offset+=step;
    });
  }

  // Position visible ink, including the overhang on italic captions. Keep
  // horizontal and vertical scales close even for long place names.
  function drawCoverType(ctx,layer,lines,w,h){
    const lh=h/lines.length;
    textFont(ctx,layer,lh);
    ctx.textAlign='left';
    ctx.textBaseline='alphabetic';
    ctx.fillStyle=layer.color;
    if('letterSpacing' in ctx)ctx.letterSpacing=(layer.tracking||0)*lh+'px';
    ctx.fontKerning='normal';
    if(layer.color==='#fffcf2'){
      ctx.shadowBlur=Math.min(9,lh*.095)*Math.abs(ctx.getTransform().a);
      ctx.shadowColor='rgba(0,0,0,.40)';
    }
    lines.forEach((line,i)=>{
      if(!line.trim())return;
      const m=ctx.measureText(line);
      const inkW=Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight);
      const inkH=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent);
      if(layer.tripHeading){
        // Align the visible capitals with the notes. Descenders (Tokyo, Kyoto)
        // hang below the baseline instead of pushing the entire word up.
        const {cap,roundStop,stroke}=layer.tripHeading;
        const latin=/^[a-zA-Z]/.test(line);
        const body=roundStop && line.endsWith('.') && line.length>1 ? line.slice(0,-1) : line;
        const b=body===line?m:ctx.measureText(body);
        const top=latin?Math.max(b.actualBoundingBoxAscent,ctx.measureText('H').actualBoundingBoxAscent):b.actualBoundingBoxAscent;
        const full=Math.max(1,top+(latin?0:b.actualBoundingBoxDescent));
        const dot=body===line?0:full*.18;
        const extent=latin?top/2+Math.max(0,b.actualBoundingBoxDescent):full/2;
        const sy=Math.min(lh*cap/full,lh*.49/extent);
        const sx=Math.min(w*.96/Math.max(1,b.actualBoundingBoxLeft+b.actualBoundingBoxRight+dot*1.65),sy*1.45);
        const run=(b.actualBoundingBoxLeft+b.actualBoundingBoxRight+dot*1.65)*sx;
        const start=layer.align==='left'?-w*.48:layer.align==='right'?w*.48-run:-run/2;
        const k=Math.min(sy,sx*(latin?1.68:1.08));
        const baseline=(i+.5)*lh-h/2+(top-full*.5)*k;
        ctx.save();
        ctx.translate(start,baseline);
        ctx.scale(sx,k);
        if(stroke && layer.font==='travel-bodoni'){
          ctx.lineJoin='round';
          ctx.lineWidth=lh*stroke;
          ctx.strokeStyle=layer.color;
          ctx.strokeText(body,b.actualBoundingBoxLeft,0);
          ctx.shadowColor='transparent';
        }
        ctx.fillText(body,b.actualBoundingBoxLeft,0);
        ctx.restore();
        if(dot){
          const r=dot*Math.min(sx,k)/2;
          ctx.beginPath();ctx.arc(start+run-r,baseline-r,r,0,Math.PI*2);ctx.fill();
        }
        return;
      }
      const fit=layer.font==='travel-anton'?1.44:1.18;
      const sx=Math.min(layer.travelFit?fit:1,w*.96/inkW);
      const sy=Math.min(1,lh*.95/inkH,sx*(layer.travelFit?1.34:1.16));
      const x=layer.align==='left'?-w*.48:layer.align==='right'?w*.48-inkW*sx:-inkW*sx/2;
      ctx.save();
      ctx.translate(x,(i+.5)*lh-h*.5);
      ctx.scale(sx,sy);
      ctx.fillText(line,m.actualBoundingBoxLeft,(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5);
      ctx.restore();
    });
  }

  function drawType(ctx, layer, w, h) {
    const lines = layer.text.split('\n');
    if (layer.tripPrint && !layer.curve && !layer.curvePath && !layer.textPath?.length){
      drawCoverType(ctx,layer,lines,w,h);
      return;
    }
    if (layer.travelRole && layer.color === '#fffdf8') {
      ctx.shadowBlur = Math.max(1, h / lines.length * .065 * Math.abs(ctx.getTransform().a));
      ctx.shadowColor = 'rgba(0,0,0,.48)';
    }
    const lineHeight = h / lines.length;
    const stretch=textFont(ctx,layer,lineHeight);
    ctx.fillStyle = layer.color;
    ctx.textAlign = layer.align || 'center';
    ctx.textBaseline = 'middle';
    if (layer.textPath?.length >= 2) {
      drawPathText(ctx,layer,w,h);
      return;
    }
    lines.forEach((line, i) => {
      const baseline = -h/2+(i+.55)*lineHeight;
      ctx.save();
      if (layer.curve || layer.curvePath) {
        const path=layer.curvePath || defaultPath(ctx,layer,line,w,stretch);
        drawCurvedLine(ctx,line,path.map(point=>[point.x*w,baseline+point.y*lineHeight]),stretch);
        ctx.restore();
        return;
      }
      const available = w * .96;
      const natural = Math.max(1, ctx.measureText(line).width);
      const scale = stretch ? available / natural : Math.min(available / natural, 1);
      const x = ctx.textAlign === 'left' ? -available / (2 * scale)
        : ctx.textAlign === 'right' ? available / (2 * scale) : 0;
      ctx.scale(scale, 1);
      ctx.fillText(line, x, baseline);
      ctx.restore();
    });
  }

  function visiblePatternBounds(box,width,height) {
    const sin=Math.sin(box.angle), cos=Math.cos(box.angle);
    const corners=[[0,0],[width,0],[0,height],[width,height]].map(([x,y])=>[
      (x-box.x)*cos+(y-box.y)*sin+box.w/2,
      -(x-box.x)*sin+(y-box.y)*cos+box.h/2
    ]);
    const xs=corners.map(point=>point[0]), ys=corners.map(point=>point[1]);
    return [Math.max(0,Math.min(...xs)-16),Math.max(0,Math.min(...ys)-20),
      Math.min(box.w,Math.max(...xs)+16),Math.min(box.h,Math.max(...ys)+20)];
  }

  function filmPerforations(ctx, layer, w, h) {
    const count = layer.filmHoles;
    if (!Number.isInteger(count) || count < 1 || count > 24) return;
    const pitch = w*.93/count;
    const holeWidth = pitch*.49;
    const holeHeight = Math.min(h*.044,holeWidth*.72);
    ctx.beginPath();
    for (const row of [layer.filmHoleTop,layer.filmHoleBottom]) {
      for (let i=0;i<count;i++) {
        const x = -w*.465 + (i+.5)*pitch-holeWidth/2;
        const y = (row-.5)*h-holeHeight/2;
        ctx.roundRect(x,y,holeWidth,holeHeight,holeHeight*.18);
      }
    }
    ctx.fill();
  }

  // Trace exterior transparency after UV crop, subject alpha and frame mask.
  // Enclosed holes and gaps between ASCII glyphs are not sticker edges.
  // Stable in mask coordinates, including at different export scales.
  function tooth(x,y){
    const h=Math.imul(x,0x51e57ac3)^Math.imul(y,0x68bc21eb);
    const n=Math.imul(h^(h>>>13),0x85ebca6b);
    return (Math.imul(n^(n>>>16),0xc2b2ae35)>>>0)/2147483648-1;
  }
  function wobble(x,y,span){
    x/=span;y/=span;
    const u=Math.floor(x),v=Math.floor(y);
    let a=x-u,b=y-v;
    a*=a*(3-2*a);b*=b*(3-2*b);
    const top=tooth(u,v)*(1-a)+tooth(u+1,v)*a;
    const bottom=tooth(u,v+1)*(1-a)+tooth(u+1,v+1)*a;
    return top*(1-b)+bottom*b;
  }
  // Two passes around the same silhouette. Phase drives hand pressure and
  // sideways travel only. Actual coverage uses distance to the cutout.
  function loopInk(dist,x,y,t,span,wave,rough){
    const drift=.35+.65*wave;
    const grain=rough*tooth(x,y);
    const lean=.16*Math.sin(2*t+.7)+.065*Math.cos(3*t-1);
    const flick=Math.max(0,Math.cos(t+1.1));
    const sweep=.33*Math.sin(t-1.2)+.18*Math.cos(3*t+.45)+.52*flick**9;
    const a=span*(.23+drift*lean)+.58*grain;
    const b=span*(.55+drift*sweep)+.55*rough*tooth(y,x);
    // The loaded stroke fans out on the left. Each pass lifts at a
    // different point, leaving tapered ends and short separated fibres.
    const load=.5-.5*Math.cos(t-.18);
    const liftA=Math.min(1,14*(1-Math.cos(t+.43)));
    const liftB=Math.min(1,5*(1-Math.cos(t-1.08)));
    const wide=(.095+.175*load+.055*Math.sin(t*3+.6))*span*liftA;
    const fine=(.092+.024*Math.sin(2*t+.24))*span*liftB;
    const inkA=Math.min(1,Math.max(0,wide+.5+.72*grain-Math.abs(dist-a)))*liftA;
    const inkB=Math.min(1,Math.max(0,fine+.5+.4*grain-Math.abs(dist-b)))*liftB;
    const strand=Math.max(0,Math.min(1,span*.023+.5-Math.abs(dist-a-wide-span*.085)));
    const dry=rough*strand*liftA*Math.max(0,Math.sin(4*t-.6))*(.7+.3*grain);
    return Math.max(inkA,inkB,dry)*(.965+.035*Math.cos(5*t));
  }
  const outlines=new WeakMap();
  function drawOutline(ctx,original,l,path,w,h){
    const image=photoWindow(original,l);
    const key=JSON.stringify([w,h,l.fit,l.mask,l.points,l.focusX,l.focusY,l.paperEdge,l.supperGold,l.rimColor,l.rimPattern,l.rimSeed,l.rimWave,l.rimStrength,alphaEdge(l)]);
    let rim=outlines.get(image);
    if(rim?.key!==key){
      const k=900/Math.max(w,h),pad=140;
      const width=Math.ceil(w*k)+2*pad,height=Math.ceil(h*k)+2*pad;
      const mask=document.createElement('canvas');mask.width=width;mask.height=height;
      const m=mask.getContext('2d');
      const [dw,dh]=photoDimensions(image,l,w,h),[dx,dy]=photoOffset(l,dw,dh,w,h);
      m.translate(pad+w*k/2,pad+h*k/2);m.scale(k,k);m.clip(path);
      m.drawImage(matteImage(image,alphaEdge(l)),dx-dw/2,dy-dh/2,dw,dh);
      const pixels=m.getImageData(0,0,width,height),data=pixels.data;
      const outside=new Uint8Array(width*height),queue=new Int32Array(outside.length);
      let end=0;
      function visit(p){
        if(!outside[p]&&data[p*4+3]<96){outside[p]=1;queue[end++]=p}
      }
      visit(0);
      for(let i=0;i<end;i++){
        const p=queue[i];
        if(p%width)visit(p-1);
        if(p%width<width-1)visit(p+1);
        if(p>=width)visit(p-width);
        if(p+width<outside.length)visit(p+width);
      }

      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      const sketch=rimStyle(l.rimPattern)==='double'&&Number.isInteger(l.rimSeed);
      const g=canvas.getContext('2d',{willReadFrequently:sketch});
      const radius=Math.max(1,Math.min(w,h,dw,dh)*k*Math.min(24,l.paperEdge)/300);
      if(sketch){
        g.fillStyle=l.rimColor||'#fffcf2';
        sketchRim(g,outside,l.rimSeed,radius,(l.rimWave??55)/65,(l.rimStrength??45)/100);
        outlines.set(image,{canvas,key,k,pad});
        ctx.drawImage(canvas,-w/2-pad/k,-h/2-pad/k,width/k,height/k);
        return;
      }
      // Unseeded double strokes keep the appearance of saved projects.
      // Distance to the exterior silhouette. Inner holes stay transparent.
      const d=new Float32Array(outside.length),diag=Math.SQRT2;
      for(let i=0;i<d.length;i++)d[i]=outside[i]?1e4:0;
      for(let i=width+1;i<d.length-width-1;i++)if(d[i])
        d[i]=Math.min(d[i-1]+1,d[i-width]+1,d[i-width-1]+diag,d[i-width+1]+diag);
      for(let i=d.length-width-2;i>width;i--)if(d[i])
        d[i]=Math.min(d[i],d[i+1]+1,d[i+width]+1,d[i+width+1]+diag,d[i+width-1]+diag);
      const double=rimStyle(l.rimPattern)==='double';
      const hand=l.rimPattern==='hand'||double;
      const rough=hand?Math.min(100,Math.max(0,l.rimStrength??70))/100:0;
      // Old projects used a single strength for both effects.
      const legacy=hand&&l.rimWave==null;
      const wave=legacy?rough:hand?Math.min(100,Math.max(0,l.rimWave))/50:0;
      const lift=Math.min(16,Math.min(10,radius*.88,Math.min(w,h,dw,dh)*k*.016)*wave);
      const fibre=Math.min(2.6,radius*.35)*rough;
      const span=Math.max(6,1.06*radius+2);
      const reach=double?span*1.5+4:radius*(1+.30*wave)+lift+1.5*fibre+2;
      for(let i=width+1;i<d.length-width-1;i++){
        const boundary=!outside[i]&&(outside[i-1]||outside[i+1]||outside[i-width]||outside[i+width]);
        const dist=d[i];
        let a=0;
        if((outside[i]||boundary)&&dist<reach){
          let gap=0,pen=radius,ink=1;
          if(double){
            const x=i%width,y=Math.floor(i/width);
            const t=Math.atan2(y/height-.5,x/width-.5);
            data[i*4+3]=255*loopInk(dist,x,y,t,span,wave,rough);
            continue;
          }
          if(hand){
            // Anchor the old noise field to the silhouette, independent of padding.
            const x=i%width-pad+116,y=Math.floor(i/width)-pad+116;
            const drift=.47+.81*wobble(x+36,y,118)+.23*wobble(x,y,42);
            const pressure=.24*wobble(x,y+29,64)+.06*wobble(x+12,y,16);
            const grain=tooth(x,y);
            gap=lift*Math.max(0,Math.min(1,drift))+.46*fibre*grain;
            pen=Math.max(1,radius*(1+wave*pressure)+fibre*(tooth(y,x)-.3*grain));
            // Slow pressure variation, at most 10% lighter, stable through redraws.
            if(!legacy)ink=.95+.05*wobble(x+31,y-47,75);
          }
          const inner=Math.min(1,Math.max(0,dist+1-gap));
          const outer=Math.min(1,Math.max(0,pen+gap+.5-dist));
          a=inner*outer*ink;
        }
        data[i*4+3]=255*a;
      }
      g.putImageData(pixels,0,0);
      g.globalCompositeOperation='source-in';g.fillStyle=l.rimColor||(l.supperGold?'#ffba29':'#fffcf2');g.fillRect(0,0,width,height);
      rim={canvas,key,k,pad};outlines.set(image,rim);
    }
    const {canvas,k,pad}=rim;
    ctx.drawImage(canvas,-w/2-pad/k,-h/2-pad/k,canvas.width/k,canvas.height/k);
  }

  // A repeatable ink transfer mask, independent of preview/export resolution.
  let stock;
  function stipple(ctx,w,h){
    if(!stock){
      stock=document.createElement('canvas');
      stock.width=stock.height=216;
      const p=stock.getContext('2d'),rand=Collage.random(248);
      for(let i=0;i<1950;i++){
        const x=rand()*216,y=rand()*216,r=rand()**5;
        p.fillStyle=rand()<.15?'#78563424':'rgba(255,255,244,'+(.22+rand()*.65)+')';
        p.fillRect(x,y,.7+r*2.3,.7+r*1.6);
        if(r>.85)for(let j=0;j<8;j++)p.fillRect(x+rand()*10,y+rand()*6,rand()*2,rand()*2);
      }
    }
    ctx.fillStyle=ctx.createPattern(stock,'repeat');
    ctx.fillRect(-w/2,-h/2,w,h);
  }

  function drawPaper(ctx,layer,w,h){
    ctx.fillStyle = layer.color;
    if(layer.tripPlane){
      ctx.scale(w/100,h/100);
      ctx.fill(new Path2D('M47 -1 Q46 -6 32 -6 L12 -6 L-14 -45 L-23 -45 L-12 -6 L-34 -4 L-44 -17 L-48 -17 L-44 0 L-48 17 L-44 17 L-34 4 L-12 6 L-23 45 L-14 45 L12 6 L32 6 Q46 6 47 -1Z'));
    }else if(layer.travelArrow || layer.travelFlight){
      ctx.lineWidth=w*.035;
      ctx.strokeStyle=layer.color;
      ctx.lineJoin='round';
      ctx.beginPath();
      if(layer.travelArrow){
        ctx.roundRect(-w*.46,-h*.44,w*.92,h*.88,h*.43);
        ctx.moveTo(-w*.25,0);ctx.lineTo(w*.26,0);
        ctx.moveTo(w*.11,-h*.21);ctx.lineTo(w*.26,0);ctx.lineTo(w*.11,h*.21);
      }else{
        ctx.lineWidth=w*.018;
        ctx.moveTo(-w*.44,h*.11);ctx.quadraticCurveTo(0,h*.73,w*.44,h*.11);
        ctx.lineTo(w*.42,h*.28);ctx.moveTo(w*.44,h*.11);ctx.lineTo(w*.33,h*.10);
        ctx.font='bold '+h*.58+'px "Segoe UI Symbol",sans-serif';
        ctx.textAlign='center';ctx.fillText('✈︎',0,0);
      }
      ctx.stroke();
    }else if(layer.registration){
      ctx.strokeStyle=layer.color;
      ctx.lineWidth=1.4;
      ctx.strokeRect(-w/2+3,-h/2+3,w-6,h-6);
      for(const x of [-w/2+3,w/2-3])for(const y of [-h/2+3,h/2-3])ctx.fillRect(x-3,y-3,6,6);
    }else if(layer.screenDots){
      for(let x=0;x<w;x+=14)for(let y=0;y<h;y+=14){
        const r=1.1+2.9*Math.max(0,Math.cos(x*.024+y*.012));
        if(Math.sin(x*72+y*17)<.62)ctx.fillRect(x-w/2,y-h/2,r,r);
      }
    }else if (layer.filmHoles) filmPerforations(ctx,layer,w,h);
    else ctx.fillRect(-w / 2, -h / 2, w, h);
    if(layer.pressStock)stipple(ctx,w,h);
    if (layer.grain) grain(ctx, -w / 2, -h / 2, w, h, .82);
  }

  function drawLayer(ctx, layer, panelWidth, panelHeight, width, height, images) {
    if (layer.hidden || layer.detailAlpha===0 || layer.opacity === 0) return;
    // Clip before any local transform. The rectangles belong to the sheet,
    // including when the underlying photos have been rotated or moved.
    const areas=layer.artColorAreas||layer.artLineAreas;
    if(areas?.length){
      const color=!!layer.artColorAreas;
      const base=color?{...layer,artColorAreas:null}:{...layer,artLineAreas:null};
      const rects=areas.map(([x,y,w,h])=>[Math.round(x*width),Math.round(y*height),
        Math.round((x+w)*width)-Math.round(x*width),Math.round((y+h)*height)-Math.round(y*height)]);
      ctx.save();
      ctx.beginPath();
      for(const r of rects)ctx.rect(...r);
      ctx.clip();
      drawLayer(ctx,color?{...base,tone:'original'}:base,panelWidth,panelHeight,width,height,images);
      ctx.restore();
      ctx.save();
      for(const r of rects){
        ctx.beginPath();ctx.rect(0,0,width,height);ctx.rect(...r);ctx.clip('evenodd');
      }
      drawLayer(ctx,color?base:{...base,artInk:null},panelWidth,panelHeight,width,height,images);
      ctx.restore();
      return;
    }
    const box = placement(layer, panelWidth, panelHeight);
    if (!validBox(box)) return;
    const {x, y, contentW: w, contentH: h, sx, sy, angle} = box;
    const path = cutPath(layer.mask, w, h, layer.points);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(sx, sy);
    ctx.globalAlpha = layer.opacity / 100 * (layer.detailAlpha ?? 1);
    ctx.globalCompositeOperation = layer.blend;
    if (layer.ring) {
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = 1.35;
      ctx.stroke(path);
      ctx.stroke(cutPath(layer.mask, w * 1.024, h * 1.024));
    } else {
      if(layer.kind==='photo'&&layer.paperEdge>0&&images.get(layer.asset)?.image){
        ctx.save();ctx.globalAlpha*=1-(layer.rimTransparency??0)/100;drawOutline(ctx,images.get(layer.asset).image,layer,path,w,h);ctx.restore();
        layer={...layer,paperEdge:0};
      }
      if(!(layer.kind==='photo' && layer.mask==='rect' && layer.fit==='contain' && (layer.paperEdge||layer.asciiEdge||layer.trail||layer.echo||layer.split)))ctx.clip(path);
      if (layer.kind === 'photo') {
        const image = images.get(layer.asset)?.image;
        if(image && layer.fadeStrength>0)fadedLayer(ctx,layer,w,h,pen=>drawPhoto(pen,image,layer,w,h,images.get(layer.asset)?.inkFilter));
        else if (image || !layer.placeholder) drawPhoto(ctx, image, layer, w, h, images.get(layer.asset)?.inkFilter);
        else {
          ctx.fillStyle = '#444b41';
          ctx.fillRect(-w/2,-h/2,w,h);
          ctx.fillStyle = '#f4f1e7';
          ctx.font = '600 ' + Math.min(20,h*.14) + 'px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(layer.slot,0,0,w*.82);
        }
      }
      if (layer.kind === 'type') drawType(ctx, layer, w, h);
      if (layer.kind === 'mark') {
        if (layer.markGroup === 'fill' && ['halftone','contours','code','coordinates','grid'].includes(layer.pattern)) {
          ctx.scale(1/sx,1/sy);
          JournalMarks.draw(ctx,layer,box.w,box.h,visiblePatternBounds(box,width,height));
        } else JournalMarks.draw(ctx, layer, w, h);
      }
      if (layer.kind === 'stroke') BrushArt.draw(ctx, layer, w, h, images.get(layer.asset));
      if (layer.kind === 'paper') {
        if(layer.fadeStrength>0)fadedLayer(ctx,layer,w,h,pen=>drawPaper(pen,layer,w,h));
        else drawPaper(ctx,layer,w,h);
      }
    }
    ctx.restore();
  }

  function paint(canvas, scene, images, {ratio = 1, region, selected, showTextBoxes = false, draft, drawSelection = true, pathDraft} = {}) {
    const [width, height] = dimensions(scene);
    const panelWidth = sizes[scene.aspect][0];
    const panelHeight = sizes[scene.aspect][1];
    const visible = region === undefined ? {x:0, y:0, width, height} : regionBounds(scene, region);
    const rasterWidth = Math.max(1, Math.round(visible.width * ratio));
    const rasterHeight = Math.max(1, Math.round(visible.height * ratio));
    if (canvas.width !== rasterWidth) canvas.width = rasterWidth;
    if (canvas.height !== rasterHeight) canvas.height = rasterHeight;
    const ctx = canvas.getContext('2d');
    const sx = rasterWidth / visible.width, sy = rasterHeight / visible.height;
    ctx.setTransform(sx, 0, 0, sy, -visible.x * sx, -visible.y * sy);
    ctx.fillStyle = scene.bg;
    ctx.fillRect(0, 0, width, height);
    if (!scene.flat) {
      const light = ctx.createLinearGradient(0, 0, width, height);
      light.addColorStop(0, '#fffaf24d');
      light.addColorStop(.55, '#c69d5c00');
      light.addColorStop(1, '#99733b22');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height);
      grain(ctx, 0, 0, width, height, .8);
    }
    for (const layer of scene.layers) {
      const cut=layer.gridCut && scene.style==='glyph' && scene.gridPlan;
      if(cut){
        ctx.save();
        ctx.scale(panelWidth/1200,panelHeight/1200);
        ctx.clip(gridStencil(scene.gridPlan,typeof layer.gridCut==='string'?layer.gridCut:!!layer.gridFrame),'evenodd');
        ctx.scale(1200/panelWidth,1200/panelHeight);
      }
      drawLayer(ctx, layer, panelWidth, panelHeight, width, height, images);
      if(cut)ctx.restore();
    }
    if (!scene.flat) grain(ctx, 0, 0, width, height, .36);
    if (draft) drawLayer(ctx, draft, panelWidth, panelHeight, width, height, images);
    if (showTextBoxes) {
      for (const layer of scene.layers) {
        if (layer.kind !== 'type' || layer.hidden || layer.detailAlpha===0 || !layer.opacity || layer === selected) continue;
        const box = placement(layer, panelWidth, panelHeight);
        if (!validBox(box)) continue;
        ctx.save();
        ctx.translate(box.x, box.y);
        ctx.rotate(box.angle);
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#76735880';
        ctx.lineWidth = 1.25;
        ctx.strokeRect(-box.w / 2, -box.h / 2, box.w, box.h);
        ctx.restore();
      }
    }
    if (pathDraft?.length >= 2) {
      const points = smoothPath(pathDraft);
      ctx.save();
      ctx.strokeStyle = '#1673bc';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash([6,4]);
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.stroke();
      ctx.restore();
    }
    if (drawSelection && selected && !selected.hidden && selected.detailAlpha!==0) {
      const box = placement(selected, panelWidth, panelHeight);
      if (!validBox(box)) return;
      const {x, y, w, h, angle} = box;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.strokeStyle = '#fffdf3';
      ctx.lineWidth = 4;
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.strokeStyle = '#bb3319';
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.strokeRect(-w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }

  function hitTest(ctx, scene, x, y, images) {
    const [panelWidth, height] = sizes[scene.aspect];
    return scene.layers.findLast(layer => {
      if (layer.hidden || layer.detailAlpha===0 || !layer.opacity) return false;
      if(layer.gridCut && scene.style==='glyph' && scene.gridPlan &&
          !ctx.isPointInPath(gridStencil(scene.gridPlan,typeof layer.gridCut==='string'?layer.gridCut:!!layer.gridFrame),x*1200/panelWidth,y*1200/height,'evenodd'))return false;
      const box = placement(layer, panelWidth, height);
      if (!validBox(box)) return false;
      const dx = x - box.x;
      const dy = y - box.y;
      const sin = Math.sin(box.angle);
      const cos = Math.cos(box.angle);
      const localX = (dx * cos + dy * sin) / box.sx;
      const localY = (-dx * sin + dy * cos) / box.sy;
      const path = cutPath(layer.mask, box.contentW, box.contentH, layer.points);
      if (!ctx.isPointInPath(path, localX, localY)) return false;
      if(layer.gridCounters&&!ctx.isPointInPath(gridWindows(box.contentW,box.contentH),localX,localY,'evenodd'))return false;
      if(layer.registration)return Math.min(box.contentW/2-Math.abs(localX),box.contentH/2-Math.abs(localY))<7;
      if (layer.kind === 'stroke') return BrushArt.hit(layer, box.contentW, box.contentH, localX, localY);
      const asset = images?.get(layer.asset);
      if (layer.dishInk || !asset?.alpha) return true;
      const [dw, dh] = photoDimensions(photoWindow(asset.image,layer), layer, box.contentW, box.contentH);
      if (!dw || !dh) return false;
      const {width: aw, height: ah, pixels} = asset.alpha;
      const [offsetX, offsetY] = photoOffset(layer, dw, dh, box.contentW, box.contentH);
      const [u,v,sw,sh]=layer.windowUV||[0,0,1,1];
      const ax = Math.floor((u+sw*((localX - offsetX) / dw + .5)) * aw);
      const ay = Math.floor((v+sh*((localY - offsetY) / dh + .5)) * ah);
      const edge = alphaEdge(layer);
      return ax >= 0 && ax < aw && ay >= 0 && ay < ah &&
        pixels[(ay * aw + ax) * 4 + 3] >= edge + 28*(255-edge)/255;
    });
  }

  return {sizes, grid, dimensions, regionBounds, placement, photoDimensions, paint, hitTest};
})();
