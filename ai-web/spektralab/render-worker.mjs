import {createFilmEngine} from './engine.mjs';
import {planAutomaticGrade} from '../colorboard/automatic-grade.mjs';
import {normalizeFilmPrint, renderFilmPrint} from '../colorboard/film-print.mjs';
import {fromBase64, packLut, unpackLut} from '../colorboard/framelab-project.mjs';
import {renderGrade} from '../colorboard/grade-engine.mjs';
import {applyGlow} from '../colorboard/glow-engine.mjs';
import {browserPhotoType, geometryCanvas} from './frame-tools.mjs';
import {keepChosenColor} from './color-keep.mjs';

const pixelLimit = 24_000_000;
const stableBases = new Map();
let engine, loaded, cpuOnly = false;

function sourceKey({id, revision, blob}) {
  return [id, revision, blob.size, blob.type];
}

function scaleToBudget(width, height, edge) {
  return Math.min(1, edge/Math.max(width,height), Math.sqrt(pixelLimit/(width*height)));
}

async function browserBase(source, edge) {
  if (!browserPhotoType({type:source.blob.type,name:source.name})) return null;
  const bitmap = await createImageBitmap(source.blob);
  try {
    const sourceSize = [bitmap.width,bitmap.height];
    const ratio = scaleToBudget(bitmap.width,bitmap.height,edge);
    const width = Math.max(1,Math.floor(bitmap.width*ratio));
    const height = Math.max(1,Math.floor(bitmap.height*ratio));
    const canvas = new OffscreenCanvas(width,height);
    const ctx = canvas.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap,0,0,width,height);
    return {width,height,rgba:ctx.getImageData(0,0,width,height).data,sourceSize,backend:'Canvas 2D'};
  } finally {
    bitmap.close();
  }
}

async function negsBase(job, useFilm, whiteBalance) {
  const {source, film, paper, params, originalParams, edge, kind} = job;
  engine ??= await createFilmEngine({gpu:!cpuOnly});
  const key = JSON.stringify([sourceKey(source), edge, whiteBalance]);
  if (key !== loaded?.key) {
    const bytes = new Uint8Array(await source.blob.arrayBuffer());
    loaded = null;
    const dimensions = engine.load(bytes, edge, whiteBalance);
    loaded = {key, sourceSize:dimensions.slice(2)};
  }
  const result = useFilm ? await engine.render(film, paper, params, edge) : engine.original(
    originalParams ?? (kind === 'original' ? params : {
      ...params, camera:{...params?.camera, auto_exposure:true, exposure_compensation_ev:0}
    }), edge);
  return {...result, sourceSize:loaded.sourceSize, backend:result.backend ?? engine.backend()};
}

async function decodeWithNegs(job, useFilm, whiteBalance) {
  try {
    return await negsBase(job,useFilm,whiteBalance);
  } catch (error) {
    if (cpuOnly || !engine || !/gpu/i.test(engine.backend())) throw error;
    engine.dispose();
    engine = loaded = null;
    for (const [key, frame] of stableBases) {
      if (/gpu/i.test(frame.backend)) stableBases.delete(key);
    }
    cpuOnly = true;
    return negsBase(job,useFilm,whiteBalance);
  }
}

async function getStableBase(job, useFilm, legacyFilm) {
  const {source, film, paper, params, edge, appearance, kind} = job;
  const start = performance.now();
  const useOriginal = kind === 'original';
  const whiteBalance = !useOriginal && appearance?.rawTemperature ?
    JSON.stringify({mode:'custom',temperature:appearance.rawTemperature,tint:appearance.rawTint}) : undefined;
  const cacheKey = JSON.stringify([sourceKey(source),edge,whiteBalance,useFilm ?
    [film,paper,params] : legacyFilm ?? null]);
  if (!useOriginal && stableBases.has(cacheKey)) return stableBases.get(cacheKey);

  let base = !useFilm ? await browserBase(source,edge) : null;
  base ??= await decodeWithNegs(job,useFilm,whiteBalance);
  if (legacyFilm) {
    const converted = renderFilmPrint({data:base.rgba,width:base.width,height:base.height},legacyFilm);
    base = {...base,rgba:converted.data};
  }
  base.elapsedMs ??= performance.now() - start;
  // Keep interactive bases small. Full-size output can be released after export.
  if ((kind === 'preview' || kind === 'analyze') && edge <= 1440) {
    if (stableBases.size >= 2) stableBases.delete(stableBases.keys().next().value);
    stableBases.set(cacheKey,base);
  }
  return base;
}

function maskPixels(layer, width, height) {
  const count = layer.width * layer.height;
  if (![layer.width, layer.height].every(value => Number.isInteger(value) && value > 0)
    || count > pixelLimit) throw new Error('调色蒙版尺寸无效。');
  const alpha = typeof layer.alpha === 'string' ? fromBase64(layer.alpha,count) : layer.alpha;
  if (!(alpha instanceof Uint8Array || alpha instanceof Uint8ClampedArray) || alpha.length !== count) {
    throw new Error('调色蒙版像素数不符。');
  }
  if (layer.width === width && layer.height === height) return alpha;
  const original = new OffscreenCanvas(layer.width,layer.height);
  const originalCtx = original.getContext('2d');
  const rgba = originalCtx.createImageData(layer.width,layer.height);
  for (let i = 0; i < count; i++) rgba.data[i*4+3] = alpha[i];
  originalCtx.putImageData(rgba,0,0);
  const canvas = new OffscreenCanvas(width,height);
  const ctx = canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(original,0,0,width,height);
  const resized = ctx.getImageData(0,0,width,height).data;
  return Uint8Array.from({length:width*height},(_,i) => resized[i*4+3]);
}

function finishColor({width,height,rgba}, grade, finishing = {}) {
  const {baseLut,baseLutStrength,lut,lutStrength,layers,glow,colorMask} = finishing;
  let image = {width,height,data:rgba};
  const local = (layers ?? []).filter(layer => layer.visible !== false && (layer.opacity ?? 100)>0)
    .map(layer => ({...layer,mask:maskPixels(layer,width,height)}));
  if (baseLut || lut || local.length || (grade && Object.values(grade).some(Boolean))) {
    image = renderGrade(image, grade, {
      baseLut:unpackLut(baseLut),baseLutStrength,lut:unpackLut(lut),lutStrength,layers:local
    });
  }
  if (glow) image = applyGlow(image, glow);
  if (colorMask && colorMask.visible !== false) {
    const keep = maskPixels(colorMask,width,height);
    const pixels = new Uint8ClampedArray(image.data);
    for (let i = 0; i < keep.length; i++) {
      const offset = i*4;
      if (!pixels[offset+3]) continue;
      const share = (colorMask.invert ? 255 - keep[i] : keep[i])/255;
      const gray = pixels[offset]*.2126 + pixels[offset+1]*.7152 + pixels[offset+2]*.0722;
      for (let channel = offset; channel < offset+3; channel++) {
        pixels[channel] = gray + (pixels[channel] - gray)*share;
      }
    }
    image = {...image,data:pixels};
  }
  return image.data;
}

function maskOutput(frame, rgba, layer, outputMode) {
  if (!layer) throw new Error('请先选择一个蒙版。');
  const mask = maskPixels(layer,frame.width,frame.height);
  const pixels = outputMode === 'cutout' ? new Uint8ClampedArray(rgba) :
    new Uint8ClampedArray(frame.rgba.length);
  for (let i = 0; i < mask.length; i++) {
    const value = layer.invert ? 255 - mask[i] : mask[i];
    const offset = i*4;
    if (outputMode === 'cutout') {
      pixels[offset+3] = pixels[offset+3]*value/255;
    } else {
      pixels[offset] = pixels[offset+1] = pixels[offset+2] = value;
      pixels[offset+3] = 255;
    }
  }
  return pixels;
}

async function render(job) {
  const {grade, appearance, edge, kind, filmEnabled, finishing, outputMode} = job;
  const useFilm = kind !== 'original' && filmEnabled !== false;
  const legacyFilm = !useFilm && kind !== 'original' && finishing?.legacyFilmPrint?.enabled ?
    normalizeFilmPrint(finishing.legacyFilmPrint) : null;
  const base = await getStableBase(job,useFilm,legacyFilm);
  if (kind === 'original') {
    const canvas = geometryCanvas(base);
    return {original:await canvas.convertToBlob({type:'image/png'}),sourceSize:base.sourceSize};
  }
  if (kind === 'analyze') {
    const plan = planAutomaticGrade({data:base.rgba,width:base.width,height:base.height},
      {color:!useFilm && !legacyFilm});
    return {analysis:{...plan,lut:packLut(plan.lut)},sourceSize:base.sourceSize};
  }
  const maskExport = outputMode === 'mask' || outputMode === 'cutout';
  let rgba = outputMode === 'mask' ? null : finishColor(base, grade, finishing ?? {});
  const pickSource = kind === 'preview' && finishing?.colorKeep
    ? geometryCanvas({...base,rgba},appearance,{preserveAlpha:!useFilm}).getContext('2d') : null;
  if (rgba && finishing?.colorKeep) rgba = keepChosenColor(rgba,finishing.colorKeep);
  if (maskExport) rgba = maskOutput(base,rgba,finishing?.exportMask,outputMode);
  const geometry = maskExport && appearance ? {...appearance,border:'none',imprint:''} : appearance;
  let canvas = geometryCanvas({...base,rgba},geometry,{preserveAlpha:!useFilm || maskExport});
  if (kind === 'download' || kind === 'publish' || kind === 'save') {
    const ratio = scaleToBudget(canvas.width,canvas.height,edge);
    if (ratio < 1) {
      const resized = new OffscreenCanvas(Math.max(1,Math.floor(canvas.width*ratio)),Math.max(1,Math.floor(canvas.height*ratio)));
      const ctx = resized.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(canvas,0,0,resized.width,resized.height);
      canvas = resized;
    }
  }
  const out = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height);
  const pickPixels = pickSource?.getImageData(0,0,canvas.width,canvas.height).data;
  return {...base,rgba:out.data,width:out.width,height:out.height,pickPixels};
}

self.onmessage = async ({data}) => {
  try {
    const frame = await render(data);
    self.postMessage({id:data.id, frame}, [frame.rgba,frame.pickPixels].filter(Boolean).map(pixels=>pixels.buffer));
  } catch (error) {
    self.postMessage({id:data.id, error:error.message || String(error)});
  }
};
