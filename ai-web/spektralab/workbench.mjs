import {loadCatalog} from './engine.mjs';
import {listPhotos,savePhoto} from './workspace-store.mjs';
import {browserPhotoType,decodeProject,encodeProject,maxPhotoBytes,photoType,rgbaTiff} from './frame-tools.mjs';
import {installCurveEditor} from '../colorboard/color-controls.mjs';
import {mountAdvancedEdit} from './advanced-edit.mjs';
import {mountColorKeepControls,mountTemplateShelf} from './template-shelf.mjs';
import {normalizeColorKeep} from './color-keep.mjs';

const $ = id => document.getElementById(id);
const photos = [];
const preview = $('preview'), original = $('original'), files = $('files'), stage = $('stage');
const nativeDefault = 'kodak_supra_endura';
const stockOrder = new Intl.Collator('zh-CN', {numeric:true});
let catalog, film, paper, photo, worker, current, pending, sequence = 0, timer;
let comparison = null, scale = 'fit', viewTurn = 0, busy = false, channel = null;
let referenceUrl, developmentStarted = false, previewFresh = false, previewTimerPending = false;
let digitalStarted = false, automatic = {}, template = null;
let colorKeep = null, keepTrial = null, picking = false, pickMessage = '', pickPixels = null;
let mode = 'develop', descending = true, copiedSettings, libraryUnavailable = false;
let modeBeforeGallery = 'develop', templatesVisible = false, canvasSession = false, boundPhoto, savingCanvas = false;
const values = {};
const updater = [];
const appearanceDefaults = {
  aspect:'original',turn:0,flip:false,straighten:0,zoom:1,border:'none',
  imprint:'',imprintEnabled:false,corner:'right',stripLayer:false,
  rawTemperature:0,rawTint:1,outputSize:2048
};
let appearance = {...appearanceDefaults};
const channels = ['rgb','red','green','blue'];
const hues = ['red','orange','yellow','green','blue','purple'];
let curves = {};
const hsl = Object.fromEntries(hues.map(key => [key,{hue:0,saturation:0,luminance:0}]));
const controls = [
  ['develop','胶片曝光',[
    ['exposure','胶片曝光',-3,3,.05,0],
    ['gamma','显影反差',.5,1.5,.01,1], ['couplers','层间扩散',0,2,.05,1]
  ]],
  ['develop','颗粒与光晕',[
    ['grain','颗粒',0,2,.05,1], ['halation','光晕',0,3,.05,1],
    ['scatter','片基散射',0,3,.05,1], ['haloSize','光晕范围',.25,3,.05,1]
  ]],
  ['develop','印放与扫描',[
    ['printExposure','相纸曝光',-2,2,.05,0], ['magenta','品红滤镜',-40,40,1,0],
    ['yellow','黄色滤镜',-40,40,1,0], ['preflash','预曝光',0,.1,.005,0],
    ['glare','相纸眩光',0,.15,.005,.03]
  ]],
  ['edit','白平衡与色调',[
    ['digitalExposure','曝光 EV',-3,3,.05,0],
    ['temperature','色温',-100,100,1,0], ['tint','色调',-100,100,1,0],
    ['contrast','反差',-100,100,1,0], ['highlights','高光',-100,100,1,0],
    ['shadows','阴影',-100,100,1,0], ['whites','白色色阶',-100,100,1,0],
    ['blacks','黑色色阶',-100,100,1,0], ['saturation','饱和度',-100,100,1,0],
    ['vibrance','自然饱和度',-100,100,1,0]
  ]],
  ['edit','细节',[
    ['clarity','清晰度',-100,100,1,0], ['sharpen','锐化',0,100,1,0],
    ['dehaze','去雾',-100,100,1,0], ['vignette','暗角',0,100,1,0]
  ]],
  ['edit','RAW 解码',[
    ['rawTemperature','色温 K（0 为拍摄值）',0,12000,100,0],
    ['rawTint','RAW 色偏',.25,4,.01,1]
  ]]
];

function node(tag, text, props = {}) {
  return Object.assign(document.createElement(tag), {textContent:text}, props);
}
function pressed(element, value) { element.setAttribute('aria-pressed', String(value)); }
function status(text) { $('status').textContent = text; }

for (const [mode, title, entries] of controls) {
  const group = node('details','',{open:true});
  group.append(node('summary',title));
  for (const [key,label,min,max,step,initial] of entries) {
    values[key] = initial;
    const labelNode = node('label','',{className:'control'});
    const input = node('input','',{type:'range',min,max,step,value:initial,id:'value-'+key});
    const output = node('output',String(initial));
    updater.push(() => {input.value=values[key];output.value=input.value;});
    input.setAttribute('aria-label',label);
    input.addEventListener('input', () => {
      values[key] = input.valueAsNumber;
      output.value = input.value;
      schedule({edit:mode === 'edit'});
    });
    labelNode.append(node('span',label),input,output);
    group.append(labelNode);
  }
  const reset = node('button','重置'+title,{type:'button'});
  reset.addEventListener('click', () => {
    for (const [key,,,,,initial] of entries) {
      const input = $('value-'+key);
      input.value = initial;
      input.dispatchEvent(new Event('input'));
    }
  });
  group.append(reset);
  $(mode).append(group);
}

function channelControls(title, options, sliders) {
  const group = node('details','');
  group.append(node('summary',title));
  const menu = node('select','',{ariaLabel:title+'通道'});
  for (const [id,name] of options) menu.add(new Option(name,id));
  group.append(menu);
  const fields = sliders.map(({label,min,max,read,write}) => {
    const row = node('label','',{className:'control'});
    const input = node('input','',{type:'range',min,max,step:1,ariaLabel:label});
    const output = node('output','0');
    const refresh = () => {input.value = read(menu.value); output.value = input.value;};
    input.oninput = () => {write(menu.value,input.valueAsNumber); output.value=input.value; schedule({edit:true});};
    row.append(node('span',label),input,output);
    group.append(row);
    return refresh;
  });
  menu.onchange = () => fields.forEach(refresh => refresh());
  updater.push(menu.onchange);
  menu.onchange();
  $('edit').append(group);
}
const curvePanel = node('details','');
curvePanel.append(node('summary','RGB 曲线'));
const curveTools = node('div','',{className:'curve-tools'});
const curveChannels = node('div','',{ariaLabel:'曲线通道'});
for (const [index,key] of channels.entries()) {
  const button = node('button',['RGB','红','绿','蓝'][index],{type:'button'});
  button.dataset.channel = key;
  curveChannels.append(button);
}
const resetCurve = node('button','重置曲线',{type:'button'});
curveTools.append(curveChannels,resetCurve);
const curveCanvas = node('canvas','',{className:'grade-curve',width:460,height:220,ariaLabel:'RGB 曲线'});
curvePanel.append(curveTools,curveCanvas);
$('edit').append(curvePanel);
const curveEditor = installCurveEditor({
  canvas:curveCanvas, channels:curveChannels, reset:resetCurve, getCurve:()=>curves,
  setCurve:curve=>{curves=curve ?? {};schedule({edit:true});}
});
channelControls('HSL 颜色混合',hues.map((id,i) => [id,['红','橙','黄','绿','蓝','紫'][i]]),
  [['hue','色相'],['saturation','饱和度'],['luminance','明度']].map(([key,label]) =>
    ({label,min:-100,max:100,read:id=>hsl[id][key],write:(id,value)=>{hsl[id][key]=value;}})));

function stockCategory(item) {
  if (item.bw) return '黑白';
  if (item.positive) return '反转片';
  if (/(vision|cinestill|eterna|exr)/i.test(item.id)) return '电影胶片';
  return '彩色负片';
}
function renderStocks() {
  if (!catalog) return;
  const category = $('category').value;
  const matches = catalog.profiles.filter(item => !item.paper && (!category || stockCategory(item) === category));
  const buttons = matches.sort((a,b) => stockOrder.compare(a.name,b.name)).map(item => {
    const button = node('button',item.name,{type:'button',title:item.name});
    button.dataset.stock = stockCategory(item);
    pressed(button, item.id === film.id);
    button.addEventListener('click', () => {
      if (film.positive && !item.positive) $('direct').checked = false;
      film = item;
      renderStocks();
      renderPapers();
      schedule();
    });
    return button;
  });
  $('film').replaceChildren(...buttons);
}
function renderPapers() {
  $('direct').checked ||= film.positive;
  $('direct').disabled = film.positive;
  const choices = catalog.profiles.filter(item => item.paper && item.bw === film.bw);
  paper = choices.find(item => item.id === paper?.id)
    || choices.find(item => item.id === nativeDefault) || choices[0];
  const options = [{name:'不印放',id:''},...choices];
  $('paper-cards').replaceChildren(...options.map(item => {
    const button=node('button',item.name,{type:'button',title:item.name,disabled:film.positive && !!item.id});
    button.dataset.stock = item.id ? '相纸' : '不印放';
    pressed(button,item.id ? !$('direct').checked && paper?.id === item.id : $('direct').checked);
    button.onclick = () => {
      $('direct').checked = !item.id;
      if (item.id) paper = item;
      renderPapers();
      schedule();
    };
    return button;
  }));
  $('stock-info').textContent = film.name + ($('direct').checked ? ' · 直接扫描' : ' · '+(paper?.name || ''));
}
$('category').append(...['','彩色负片','电影胶片','反转片','黑白'].map(name => node('option',name || '全部',{value:name})));
$('category').onchange = renderStocks;
function showMode(next) {
  if (next === 'gallery' && mode !== 'gallery') modeBeforeGallery = mode;
  mode = next;
  for (const item of ['develop','edit','glow','mask']) {
    $(item).hidden = item !== mode;
    pressed($(item+'-tab'), item === mode);
  }
  pressed($('gallery-tab'),mode === 'gallery');
  pressed($('toggle-grid'),mode === 'gallery');
  $('viewer-tools').hidden = mode === 'gallery';
  if (mode === 'gallery') setCropPanel(false);
  advanced.setMode(mode);
  syncPreview();
}
for (const next of ['develop','edit','glow','mask']) $(next+'-tab').onclick = () => showMode(next);
$('gallery-tab').onclick = () => {
  setTemplatesVisible(false);
  showMode(mode === 'gallery' ? modeBeforeGallery : 'gallery');
};

const formats = [['110','13 × 17',17],['APS','16.7 × 30',30],['135','24 × 36',35],['120','56 × 56',56]];
// Material pairings based on https://spektralab.app/#films, mapped to the browser catalog.
// The two finishing controls were tuned against actual renders using photo-quality-grade v1.3.
const presetDefinitions = [
  ['日光人像','kodak_portra_160','kodak_portra_endura',56,{shadows:2,blacks:2}],
  ['街头纪实','kodak_portra_400','kodak_supra_endura',35,{shadows:0,blacks:3}],
  ['城市暮色','fujifilm_pro_400h','fujifilm_crystal_archive_typeii',35,{shadows:2,blacks:0}],
  ['夜景电影','kodak_vision3_500t','kodak_2383',35,{shadows:2,blacks:3}],
  ['黑白建筑','fujifilm_acros_100_ii','ilford_mgrc_deluxe_grade2',35,{shadows:0,blacks:3}],
  ['反转片风景','fujifilm_velvia_100',null,35,{shadows:0,blacks:4}]
];
const developPresets = new Map();
const presetMenu = $('develop-preset');
const applyPreset = $('apply-preset');
const presetMaterials = $('preset-materials');

function loadPresets() {
  const profiles = new Map(catalog.profiles.map(item => [item.id,item]));
  for (const [label,filmId,paperId,format,tone] of presetDefinitions) {
    const negative = profiles.get(filmId);
    const print = profiles.get(paperId);
    if (!negative || (paperId && !print)) continue;
    developPresets.set(filmId,{negative,print,format,tone});
    presetMenu.add(new Option(label,filmId));
  }
}

function refreshPreset() {
  const choice = developPresets.get(presetMenu.value);
  applyPreset.disabled = presetMenu.disabled || !choice;
  presetMaterials.hidden = !choice;
  if (choice) {
    const [formatName] = formats.find(([, , value]) => value === choice.format);
    presetMaterials.textContent = [choice.negative.name,choice.print?.name || '直接扫描',formatName].join(' · ');
  }
}

presetMenu.onchange = refreshPreset;
applyPreset.onclick = () => {
  const choice = developPresets.get(presetMenu.value);
  film = choice.negative;
  paper = choice.print;
  Object.assign(values,choice.tone,{format:choice.format});
  $('direct').checked = !choice.print;
  const category = $('category');
  if (category.value && category.value !== stockCategory(film)) category.value = stockCategory(film);
  renderStocks();
  renderPapers();
  updater.forEach(refresh => refresh());
  updateAppearance();
  schedule();
};

values.format = 35;
for (const [name,size,value] of formats) {
  const button = node('button','',{type:'button'});
  button.dataset.format = value;
  button.append(node('strong',name),node('small',size));
  button.onclick = () => {values.format=value;updateAppearance();schedule();};
  $('formats').append(button);
}

const appearanceInputs = {
  aspect:['aspect','value'],zoom:['crop-zoom','valueAsNumber'],straighten:['straighten','valueAsNumber'],
  border:['border','value'],imprint:['imprint','value'],imprintEnabled:['imprint-on','checked'],
  corner:['corner','value'],stripLayer:['strip-layer','checked']
};
const outputSizes = [...$('output-size').options].map(option => Number(option.value));
$('export-size').append(...[...$('output-size').options].map(option => option.cloneNode(true)));
function updateAppearance() {
  for (const [key,[id,prop]] of Object.entries(appearanceInputs)) $(id)[prop] = appearance[key];
  pressed($('flip'),appearance.flip);
  $('turn-value').value = appearance.turn*90+'°';
  $('output-size').value = $('export-size').value = appearance.outputSize;
  for (const button of $('formats').children) pressed(button,Number(button.dataset.format) === values.format);
}
for (const [key,[id,prop]] of Object.entries(appearanceInputs)) $(id).oninput = () => {
  appearance[key] = $(id)[prop];schedule();
};
for (const [id,delta] of [['turn-left',-1],['turn',1]]) $(id).onclick = () => {
  appearance.turn=(appearance.turn+delta+4)%4;
  updateAppearance();
  schedule();
};
for (const id of ['output-size','export-size']) $(id).onchange = event => {
  appearance.outputSize = Number(event.target.value);
  updateAppearance();
  if (photo && catalog) {
    photo.recipe = snapshotRecipe();
    persist(photo);
  }
};
$('flip').onclick = () => {appearance.flip=!appearance.flip;updateAppearance();schedule();};
updateAppearance();

const advanced = mountAdvancedEdit({
  glowPanel:$('glow'),maskPanel:$('mask'),stage,getSource:()=>original,
  getView:()=>({visual:preview.hidden ? original : preview,appearance,processed:!preview.hidden,
    viewTurn,comparing:Boolean(comparison),ready:Boolean(photo && original.naturalWidth)}),
  onChange:({preview:needed}={})=>{
    if (needed!==false) schedule({edit:true});
    else if (photo && catalog) {photo.recipe=snapshotRecipe();persist(photo);}
  }
});
const colorKeepTools=$('color-keep-tools');
const refreshColorKeep = mountColorKeepControls({
  root:colorKeepTools,hasPhoto:()=>Boolean(photo),
  colorPick:{
    read:()=>({active:colorKeep,trial:keepTrial,picking,message:pickMessage}),
    start:event=>setPicking(!picking,event.detail===0),
    apply:()=>{if (!keepTrial) return; colorKeep=keepTrial;keepTrial=null;setPicking(false);schedule({edit:true});},
    cancel:cancelColorPick,
    remove:()=>{colorKeep=null;setPicking(false);schedule({edit:true});},
    range:range=>{
      const current=keepTrial ?? colorKeep;
      if (!current) return;
      keepTrial={...current,range};
      refreshColorKeep();
      schedule();
    }
  }
});
const pickColorButton=colorKeepTools.querySelector('[data-template-pick]');
const templateShelf = mountTemplateShelf({
  root:$('templates'),hasPhoto:()=>Boolean(photo),getTemplate:()=>template,
  applyTemplate:result=>{if (photo) {template=result;schedule({edit:true});}},
  applyGlow:settings=>{
    if (!photo) return;
    advanced.load({...advanced.snapshot(),glow:{...settings,enabled:true}});
    showMode('glow');
    schedule({edit:true});
  },
  showColorKeep:()=>revealEditingAction('edit',pickColorButton),
  showMask:()=>revealEditingAction('mask',$('create-box-mask')),setStatus:status
});
function revealEditingAction(next,button) {
  if (picking && next==='mask') setPicking(false);
  if (workspace.classList.contains('hide-rail')) $('toggle-left').click();
  if (mode!==next) showMode(next);
  revealAction(button);
}
function revealAction(button) {
  button.focus({preventScroll:true});
  button.scrollIntoView({block:'nearest',inline:'nearest'});
}
const pickMarker=node('span','',{className:'color-pick-marker',hidden:true,ariaHidden:'true'});
stage.append(pickMarker);
let keyboardPoint={x:.5,y:.5};
function setPicking(enabled,keyboard=false) {
  picking=enabled;
  pickMessage=enabled ? '点击照片取色，或用方向键移动取样点、回车确认。' : '';
  stage.classList.toggle('picking-color',enabled);
  pickMarker.hidden=true;
  refreshColorKeep();
  if (enabled) {
    if (mode==='mask' || mode==='gallery') showMode('edit');
    if (matchMedia('(max-width:720px)').matches) stage.scrollIntoView({block:'start'});
    if (keyboard) {
      keyboardPoint={x:.5,y:.5};
      stage.tabIndex=-1;
      stage.focus({preventScroll:true});
      positionPickMarker();
    }
  }
}
function cancelColorPick() {
  const hadTrial=Boolean(keepTrial);
  keepTrial=null;
  setPicking(false);
  if (!hadTrial || !photo) return;
  if (developmentStarted || digitalStarted) schedule();
  else {
    clearTimeout(timer);
    pending=null;
    sequence++;
    previewTimerPending=previewFresh=false;
    preview.dataset.ready='';
    comparison=null;
    syncPreview();
    original.onload();
    describeOriginal();
  }
}
stage.addEventListener('click',event=>{
  if (!picking || !photo) return;
  const visual=event.target.closest('#preview,#original');
  if (visual) pickAt(visual,event.clientX,event.clientY);
});
function positionPickMarker() {
  const visual=preview.hidden ? original : preview;
  const rect=visual.getBoundingClientRect();
  const x=rect.left+rect.width*keyboardPoint.x,y=rect.top+rect.height*keyboardPoint.y;
  Object.assign(pickMarker.style,{left:x+'px',top:y+'px'});
  pickMarker.hidden=!rect.width;
  return {visual,x,y};
}
stage.addEventListener('keydown',event=>{
  if (!picking || event.target!==stage) return;
  const direction={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[event.key];
  if (!direction && event.key!=='Enter') return;
  event.preventDefault();
  event.stopPropagation();
  if (direction) {
    keyboardPoint.x=Math.max(.005,Math.min(.995,keyboardPoint.x+direction[0]));
    keyboardPoint.y=Math.max(.005,Math.min(.995,keyboardPoint.y+direction[1]));
  }
  const {visual,x,y}=positionPickMarker();
  if (event.key==='Enter') {
    pickAt(visual,x,y);
    if (!picking) revealAction(pickColorButton);
  }
});
function pickAt(visual,clientX,clientY) {
  const [width,height]=dimensions(visual);
  if (!width || !height) return;
  const rect=visual.getBoundingClientRect();
  const matrix=new DOMMatrixReadOnly(getComputedStyle(visual).transform);
  const dx=clientX-rect.left-rect.width/2,dy=clientY-rect.top-rect.height/2;
  const px=(matrix.a*dx+matrix.b*dy)/visual.offsetWidth+.5;
  const py=(matrix.c*dx+matrix.d*dy)/visual.offsetHeight+.5;
  if (px<0 || px>=1 || py<0 || py>=1) return;
  const x=Math.floor(px*width),y=Math.floor(py*height);
  let sample;
  if (visual===preview && pickPixels) sample=pickPixels.subarray((y*width+x)*4,(y*width+x)*4+4);
  else if (visual===preview) sample=preview.getContext('2d').getImageData(x,y,1,1).data;
  else {
    const pixel=document.createElement('canvas');
    pixel.width=pixel.height=1;
    const ctx=pixel.getContext('2d');
    ctx.drawImage(visual,x,y,1,1,0,0,1,1);
    sample=ctx.getImageData(0,0,1,1).data;
  }
  const next=sample[3] && normalizeColorKeep({rgb:Array.from(sample.slice(0,3)),range:(keepTrial ?? colorKeep)?.range ?? 45});
  if (!next) {
    pickMessage='这里接近灰阶或透明，请再选一个有颜色的位置。';
    refreshColorKeep();
    return;
  }
  keepTrial=next;
  setPicking(false);
  schedule();
}
function setTemplatesVisible(visible) {
  templatesVisible = visible;
  if (!visible) templateShelf.clearPreview();
  pressed($('templates-tab'),visible);
  $('photo-summary').hidden = visible;
  $('templates').hidden = !visible;
  $('photos').hidden = visible;
  $('photos-empty').hidden = visible || photos.length>0;
  if (visible) templateShelf.refresh();
}
$('templates-tab').onclick = () => {
  if (mode === 'gallery' && !templatesVisible) showMode(modeBeforeGallery);
  setTemplatesVisible(!templatesVisible);
};

const defaults = {...values};
function snapshotRecipe() {
  return {version:2,film:film.id,paper:paper?.id,scan:$('direct').checked,filmEnabled:developmentStarted,digitalStarted,
    values:{...values},curves:structuredClone(curves),hsl:structuredClone(hsl),appearance:{...appearance},
    advanced:advanced.snapshot(),automatic,template,colorKeep};
}
function restoreRecipe(recipe = {}) {
  const findStock = id => catalog.profiles.find(item => item.id === id);
  film = catalog.profiles.find(item => !item.paper && item.id === recipe.film) || findStock('kodak_portra_400');
  paper = catalog.profiles.find(item => item.paper && item.id === recipe.paper) || findStock(nativeDefault);
  $('direct').checked = recipe.scan === true;
  Object.assign(values,defaults);
  for (const [,,entries] of controls) for (const [key,,min,max] of entries) {
    const requested = recipe.values?.[key];
    if (Number.isFinite(requested)) values[key]=Math.min(max,Math.max(min,requested));
  }
  if (formats.some(([, , value]) => value === recipe.values?.format)) values.format=recipe.values.format;
  curves = {};
  for (const key of channels) {
    const saved = recipe.curves?.[key];
    if (Array.isArray(saved)) {
      const points = saved.slice(0,32).filter(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite))
        .map(([x,y])=>[bounded(x,0,1,0),bounded(y,0,1,0)]).sort((a,b)=>a[0]-b[0]);
      if (points.length > 1) curves[key] = points;
    } else if (Number.isFinite(saved) && saved !== 0) {
      curves[key] = [[0,0],[.5,.5+bounded(saved,-45,45,0)/100],[1,1]];
    }
  }
  for (const hue of hues) for (const key of Object.keys(hsl[hue])) hsl[hue][key]=bounded(recipe.hsl?.[hue]?.[key],-100,100,0);
  const input = recipe.appearance || {};
  appearance = {...appearanceDefaults,
    aspect:['original','1:1','4:5','3:2','16:9'].includes(input.aspect) ? input.aspect : 'original',
    border:['none','135','120','paper'].includes(input.border) ? input.border : 'none',
    turn:Math.round(bounded(input.turn,0,3,0)),straighten:bounded(input.straighten,-20,20,0),
    zoom:bounded(input.zoom,.3,1,1),flip:input.flip===true,imprintEnabled:input.imprintEnabled===true,
    imprint:typeof input.imprint==='string' ? input.imprint.slice(0,32) : '',
    corner:input.corner==='left' ? 'left' : 'right',stripLayer:input.stripLayer===true,
    outputSize:outputSizes.includes(input.outputSize) ? input.outputSize : appearanceDefaults.outputSize
  };
  automatic = recipe.automatic && typeof recipe.automatic === 'object' ? recipe.automatic : {};
  template = recipe.template?.lut && typeof recipe.template.name === 'string' ? recipe.template : null;
  colorKeep = normalizeColorKeep(recipe.colorKeep);
  refreshColorKeep();
  advanced.load(recipe.advanced);
  updater.forEach(refresh => refresh());
  curveEditor.draw();
  updateAppearance();
  renderStocks();
  renderPapers();
  templateShelf.refresh();
  syncAutoGrade();
}
function bounded(value,min,max,fallback) {
  return Number.isFinite(value) ? Math.min(max,Math.max(min,value)) : fallback;
}

function settings(kind) {
  const params = structuredClone(catalog.defaults);
  Object.assign(params.camera,{auto_exposure:false, exposure_compensation_ev:values.exposure, film_format_mm:values.format});
  const neg = params.film_render;
  neg.density_curves_morph.active = values.gamma !== 1;
  neg.density_curves_morph.gamma_factor = values.gamma;
  neg.dir_couplers.active = values.couplers > 0;
  neg.dir_couplers.amount = values.couplers;
  neg.grain.active = values.grain > 0;
  const stockNoise = film.grain?.rms_granularity;
  if (stockNoise?.length) neg.grain.rms_granularity = stockNoise.map(amount => amount * values.grain);
  neg.halation.active = values.halation > 0 || values.scatter > 0;
  neg.halation.halation_amount = values.halation*(appearance.stripLayer ? 2 : 1);
  neg.halation.scatter_amount = values.scatter;
  neg.halation.halation_spatial_scale = values.haloSize;
  params.enlarger.print_exposure = 2 ** values.printExposure;
  params.enlarger.m_filter_shift = values.magenta;
  params.enlarger.y_filter_shift = values.yellow;
  params.enlarger.preflash_exposure = values.preflash;
  params.print_render.glare.active = values.glare > 0;
  params.print_render.glare.percent = values.glare;
  params.io.scan_film = $('direct').checked;
  const grade = Object.fromEntries(controls.filter(group => group[0] === 'edit' && group[1] !== 'RAW 解码')
    .flatMap(group => group[2].map(([key]) => [key,values[key]])));
  grade.exposure = grade.digitalExposure;
  delete grade.digitalExposure;
  if (Object.keys(curves).length) grade.curve = structuredClone(curves);
  if (Object.values(hsl).some(values => Object.values(values).some(Boolean))) grade.hsl = structuredClone(hsl);
  const finish = advanced.snapshot();
  const analyzed = currentAutomatic();
  const activeTemplate = template;
  const finishing = {baseLut:analyzed?.lut,baseLutStrength:analyzed?.strength,
    lut:activeTemplate?.lut,lutStrength:activeTemplate?.strength,layers:finish.layers,
    colorKeep:kind === 'preview' ? keepTrial ?? colorKeep : colorKeep,
    glow:finish.glow.enabled ? finish.glow : null,
    colorMask:finish.layers.find(layer=>layer.id===finish.colorLayerId && layer.visible),
    exportMask:finish.layers.find(layer=>layer.id===finish.selectedId)};
  return {params,grade,finishing,filmEnabled:developmentStarted,originalParams:catalog.defaults,film:film.id,paper:paper?.id || nativeDefault,appearance:{
    ...appearance,imprint:appearance.imprintEnabled ? appearance.imprint : '',
    rawTemperature:values.rawTemperature ? Math.max(2000,values.rawTemperature) : 0,rawTint:values.rawTint
  }};
}

function automaticStage() {
  return developmentStarted ? 'film' : 'digital';
}
function automaticSource() {
  const keys = ['rawTemperature','rawTint'];
  if (developmentStarted) keys.push('format','exposure','gamma','couplers','grain','halation','scatter','haloSize',
    'printExposure','magenta','yellow','preflash','glare');
  return JSON.stringify([keys.map(key=>values[key]),
    developmentStarted ? [film?.id,paper?.id,$('direct').checked,appearance.stripLayer] : null]);
}
function currentAutomatic() {
  const candidate = automatic[automaticStage()];
  return catalog && candidate?.source === automaticSource() ? candidate : null;
}
function syncAutoGrade() {
  const result = currentAutomatic();
  const measuring = current?.kind === 'analyze' && current.id === sequence
    || pending?.kind === 'analyze' && pending.id === sequence;
  const button = $('run-ai');
  button.disabled = !photo || !catalog || !original.naturalWidth || Boolean(measuring) || savingCanvas;
  button.textContent = measuring ? '正在分析…' : result?.lut ? '重新自动调色' : '自动调色';
  $('ai-strength').disabled = !result?.lut || savingCanvas;
  $('ai-strength').value = result?.strength ?? 100;
  $('ai-strength-value').value = $('ai-strength').value+'%';
  const levels = stats => [stats.p01,stats.p50,stats.p99].map(value=>Math.round(value*100)).join(' / ');
  let caption = developmentStarted ? '胶片模式 · 校正影调，保留胶片配色' : '分析影调与基础偏色';
  if (measuring) caption = '正在测量亮度和 RGB 通道分布…';
  else if (result) {
    const readings = [];
    if (result.before && result.after && (!result.color || result.toneAdjusted)) readings.push(
      '黑点 / 中间调 / 白点 '+levels(result.before)+' → '+levels(result.after));
    if (result.color && Number.isFinite(result.color.beforeEv) && Number.isFinite(result.color.afterEv)) {
      readings.push('中性区通道差 '+result.color.beforeEv.toFixed(2)+' → '+result.color.afterEv.toFixed(2)+' EV');
    }
    if (readings.length) caption = readings.join(' · ') + (result.strength===100 ? '' : '（100% 试算）');
    else caption = result.reason === 'in-range' ? '影调已接近目标区间，原色保留' : '当前样本未通过校正复测，保留原图设置';
  }
  $('ai-caption').textContent = caption;
}
$('run-ai').onclick = () => {
  if (!photo || !catalog || savingCanvas) return;
  if (mode === 'gallery') showMode('edit');
  clearTimeout(timer);
  previewTimerPending = false;
  submit('analyze');
};
$('ai-strength').oninput = event => {
  const result=currentAutomatic();
  if (!result?.lut) return;
  automatic={...automatic,[automaticStage()]:{...result,strength:event.target.valueAsNumber}};
  schedule({edit:true});
};

function schedule({edit=false}={}) {
  if (!photo || !catalog) return;
  if (edit) digitalStarted = true;
  photo.recipe=snapshotRecipe();
  persist(photo);
  layoutViewport();
  if (current?.kind === 'original' && current.id === sequence) {refreshActions();return;}
  if (!developmentStarted && !digitalStarted && !keepTrial) {syncAutoGrade();return;}
  clearTimeout(timer);
  pending = null;
  sequence++;
  previewFresh = false;
  previewTimerPending = true;
  refreshActions();
  timer = setTimeout(() => {
    previewTimerPending = false;
    submit('preview');
  },180);
}
function submit(kind) {
  const edge = kind === 'original' ? 1440 : ['preview','analyze'].includes(kind) ? 960
    : kind === 'save' ? 1400 : kind === 'publish' ? 1680 : Number($('export-size').value);
  const recipe = kind === 'original' ? {params:catalog.defaults} : settings(kind);
  const job = {id:++sequence,source:photo,...recipe,kind,edge,format:$('export-format').value,
    outputMode:kind==='download'?$('export-content').value:'photo',
    autoStage:kind==='analyze'?automaticStage():null,autoSource:kind==='analyze'?automaticSource():null,
    canvasRecipe:kind==='save'?snapshotRecipe():null,
    quality:Number($('export-quality').value)/100};
  pending = job;
  refreshActions();
  runNext();
}
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./render-worker.mjs',import.meta.url),{type:'module'});
  worker.addEventListener('message', ({data}) => {
    if (data.id !== current?.id) return;
    const job = current;
    current = null;
    if (job.id === sequence) {
      if (data.error) status((job.kind === 'original' ? '原图解码失败：' : job.kind === 'analyze' ? '自动调色失败：' : '渲染失败：') + data.error);
      else if (job.kind === 'original') paintOriginal(job.source,data.frame);
      else if (job.kind === 'analyze') {
        const result = data.frame.analysis;
        const previous = automatic[job.autoStage];
        const strength = result.lut && previous?.source===job.autoSource && previous.lut ? previous.strength : 100;
        automatic = {...automatic,[job.autoStage]:{...result,source:job.autoSource,strength}};
        if (result.lut || digitalStarted || developmentStarted) schedule({edit:Boolean(result.lut)});
        else {photo.recipe=snapshotRecipe();persist(photo);status('保留当前影调与配色');}
      }
      else if (job.kind === 'preview') paint(data.frame);
      else void finishFrame(data.frame, job);
    }
    runNext();
  });
  worker.addEventListener('error', () => {
    worker.terminate();
    worker = current = pending = null;
    status('渲染引擎未能启动。请刷新页面后重试。');
    refreshActions();
  });
  return worker;
}
function runNext() {
  if (current || !pending) { refreshActions(); return; }
  current = pending;
  pending = null;
  status(current.kind === 'original' ? '正在解码原图…' : current.kind === 'analyze' ? '正在分析影调与颜色…'
    : current.kind === 'preview' ? (developmentStarted ? '正在冲洗预览…' : '正在生成调色预览…') : '正在渲染输出…');
  getWorker().postMessage(current);
  refreshActions();
}
function paint(frame) {
  pickPixels=frame.pickPixels ?? null;
  preview.dataset.ready = 'yes';
  previewFresh = true;
  preview.width = frame.width;
  preview.height = frame.height;
  preview.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame.rgba),frame.width,frame.height),0,0);
  photo.dimensions = frame.sourceSize;
  drawHistogram(frame.rgba);
  $('backend').textContent = frame.backend;
  status(frame.width+' × '+frame.height+' · '+Math.round(frame.elapsedMs)+' ms');
  syncPreview();
}
function paintOriginal(item,frame) {
  item.dimensions=frame.sourceSize;
  if (item.thumbnail) URL.revokeObjectURL(item.thumbnail);
  item.thumbnail=URL.createObjectURL(frame.original);
  original.src=item.thumbnail;
  renderPhotos();
  describeOriginal();
  syncPreview();
  if (developmentStarted || digitalStarted) submit('preview');
}
function describeOriginal() {
  if (!photo || developmentStarted || preview.dataset.ready) return;
  const size=photo.dimensions;
  status(size ? '原图 · '+size.join(' × ')+' · 未冲洗' : '原图 · 未冲洗');
}
function drawExposure(rgba) {
  const canvas=$('exposure-meter'),ctx=canvas.getContext('2d');
  const bins=new Uint32Array(96);
  const linear=value=>value <= 10 ? value/3294.6 : ((value/255+.055)/1.055)**2.4;
  for (let i=0;i<rgba.length;i+=16) {
    const light=.2126*linear(rgba[i])+.7152*linear(rgba[i+1])+.0722*linear(rgba[i+2]);
    const ev=Math.log2(Math.max(light,.0007)/.18);
    bins[Math.min(95,Math.max(0,Math.floor((ev+8)*6)))]++;
  }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const peak=Math.max(1,...bins), step=canvas.width/bins.length;
  ctx.fillStyle='#bf9560';
  for (let i=0;i<bins.length;i++) {
    const height=Math.sqrt(bins[i]/peak)*canvas.height;
    ctx.fillRect(i*step,canvas.height-height,step,height);
  }
}
function drawHistogram(rgba) {
  const cvs = $('histogram'), ctx = cvs.getContext('2d'), {width,height} = cvs;
  const counts = Array.from({length:3},() => new Float32Array(128));
  for (let i=0; i<rgba.length; i+=16) {
    for (let c=0; c<3; c++) counts[c][rgba[i+c]>>1]++;
  }
  const peak = Math.max(1,...counts.flatMap(bins => Array.from(bins)));
  ctx.clearRect(0,0,width,height);
  ctx.globalCompositeOperation = 'screen';
  counts.forEach((bins,c) => {
    ctx.fillStyle = ['#8c4448','#527d52','#425e95'][c];
    for (let i=0; i<bins.length; i++) {
      const h = Math.sqrt(bins[i]/peak)*(height-6);
      ctx.fillRect(i*width/bins.length,height-h,width/bins.length+1,h);
    }
  });
  ctx.globalCompositeOperation = 'source-over';
}
const panes = ['single-pane','left-pane','right-pane'].map($);
const surface = pane => pane.firstElementChild;
const reference = $('reference');
function dimensions(visual) {
  return visual instanceof HTMLImageElement ? [visual.naturalWidth,visual.naturalHeight] : [visual.width,visual.height];
}
function layoutViewport() {
  const active = panes.flatMap(pane => {
    if (!pane.clientWidth || !pane.clientHeight) return [];
    const visual = [...surface(pane).querySelectorAll(':scope > img, :scope > canvas')].find(child => !child.hidden);
    return visual ? [{pane,visual,size:dimensions(visual)}] : [];
  }).filter(item => item.size.every(Boolean));
  if (!active.length) return;
  // Before development the original can show the selected orientation in
  // place. After development the output already includes the recipe rotation.
  const displayedTurn = (viewTurn + (preview.dataset.ready ? 0 : appearance.turn)) % 4;
  const swapped = displayedTurn%2 !== 0;
  const edgeAtFit = Math.min(...active.map(({pane,size:[w,h]}) => {
    const [fitW,fitH] = swapped ? [h,w] : [w,h];
    return Math.min(Math.max(1,pane.clientWidth-12)/fitW,Math.max(1,pane.clientHeight-12)/fitH)*Math.max(w,h);
  }));
  const sourceEdge = Math.max(...(photo?.dimensions ?? dimensions(original)));
  for (const {pane,visual,size:[w,h]} of active) {
    const oldX = (pane.scrollLeft+pane.clientWidth/2)/Math.max(1,pane.scrollWidth);
    const oldY = (pane.scrollTop+pane.clientHeight/2)/Math.max(1,pane.scrollHeight);
    const baseEdge = sourceEdge || Math.max(w,h);
    const factor = (scale === 'fit' ? edgeAtFit : baseEdge*scale)/Math.max(w,h);
    const width = Math.max(1,Math.round(w*factor)), height = Math.max(1,Math.round(h*factor));
    Object.assign(surface(pane).style,{width:(swapped?height:width)+'px',height:(swapped?width:height)+'px'});
    Object.assign(visual.style,{width:width+'px',height:height+'px'});
    visual.style.setProperty('--view-rotation',displayedTurn*90+'deg');
    pane.scrollLeft = oldX*pane.scrollWidth-pane.clientWidth/2;
    pane.scrollTop = oldY*pane.scrollHeight-pane.clientHeight/2;
  }
  advanced.refresh();
}
const viewportObserver = new ResizeObserver(layoutViewport);
for (const pane of panes) viewportObserver.observe(pane);
function setScale(value) {
  scale = value;
  $('zoom-value').value = value === 'fit' ? '适合' : Math.round(value*100)+'%';
  for (const choice of document.querySelectorAll('[data-scale]')) pressed(choice,choice.dataset.scale === String(value));
  layoutViewport();
  refreshActions();
}
function stepZoom(direction) {
  const stops = [.025,.05,.075,.125,.25,.33,.5,.67,1,1.5,2,3,4];
  const visual = !preview.hidden ? preview : original;
  const size = dimensions(visual);
  const sourceEdge = Math.max(...(photo?.dimensions ?? size));
  const displayEdge = Math.max(Number.parseFloat(visual.style.width),Number.parseFloat(visual.style.height));
  const fitted = sourceEdge && Number.isFinite(displayEdge) ? displayEdge/sourceEdge : 1;
  const currentScale = scale === 'fit' ? fitted : scale;
  const next = direction>0 ? stops.find(stop=>stop>currentScale+.015) : stops.findLast(stop=>stop<currentScale-.015);
  if (next) setScale(next);
}
function syncPreview() {
  $('empty').hidden = !!photo;
  const grid=mode === 'gallery' && photos.length>0;
  $('gallery-grid').hidden=!grid;
  const paired = !grid && comparison && !!preview.dataset.ready;
  $('pair').hidden = !paired;
  $('single-pane').hidden = grid || !photo || !!paired;
  const place = (visual,pane) => {
    if (visual.parentElement !== surface(pane)) surface(pane).append(visual);
  };
  place(original,paired && comparison === 'original' ? panes[1] : panes[0]);
  place(preview,paired ? panes[2] : panes[0]);
  original.hidden = grid || !original.getAttribute('src') || (paired ? comparison!=='original' : !!preview.dataset.ready);
  preview.hidden = grid || !photo || !preview.dataset.ready;
  reference.hidden = !paired || comparison!=='windows';
  $('left-caption').textContent = comparison==='windows' ? 'Windows SpektraLab' : '原图';
  $('right-caption').textContent = comparison==='windows' ? 'FrameLab 浏览器版' : developmentStarted ? '冲洗成片' : '调色成片';
  pressed($('compare'),paired && comparison==='original');
  layoutViewport();
}
function refreshActions() {
  const hasOriginal = original.complete && original.naturalWidth>0;
  $('compare').disabled = !preview.dataset.ready || !hasOriginal;
  $('reference-button').disabled = !preview.dataset.ready;
  const waiting = !!current || !!pending || busy || previewTimerPending || savingCanvas;
  $('develop-photo').disabled = !photo || !catalog || waiting;
  $('develop-photo').textContent = developmentStarted ? '重新冲洗' : '开始冲洗';
  $('bypass-film').hidden = !developmentStarted;
  $('bypass-film').disabled = waiting;
  $('value-rawTint').disabled = !values.rawTemperature;
  $('value-rawTint').title = values.rawTemperature ? '' : '色温 K 为 0 时沿用拍摄白平衡';
  for (const id of ['zoom-out','zoom-in','zoom-fit','rotate-left','rotate-right']) {
    $(id).disabled = !hasOriginal && !preview.dataset.ready;
  }
  $('zoom-in').disabled ||= scale === 4;
  $('zoom-out').disabled ||= scale === .025;
  $('download').disabled = !previewFresh || waiting || Boolean(keepTrial);
  $('publish').disabled = $('download').disabled;
  $('save-to-canvas').disabled = !photo || !catalog || waiting || Boolean(keepTrial);
  $('menu-export').disabled = $('download').disabled;
  for (const id of ['save-project','copy-settings','reset-settings','crop-button']) $(id).disabled=!photo || !catalog;
  $('paste-settings').disabled=!photo || !catalog || !copiedSettings;
  $('previous').disabled=$('next').disabled=photos.length<2;
  presetMenu.disabled = !photo || !developPresets.size;
  applyPreset.disabled = presetMenu.disabled || !presetMenu.value;
  syncAutoGrade();
}
function select(item, enter = false, {restore=false}={}) {
  keepTrial=colorKeep=pickPixels=null;
  setPicking(false);
  templateShelf.clearPreview();
  clearTimeout(timer);
  previewTimerPending = false;
  pending = null;
  sequence++;
  photo = item;
  refreshColorKeep();
  const current=$('current-photo');
  current.hidden=false;
  current.textContent=item.name;
  current.title=item.name;
  presetMenu.value = '';
  refreshPreset();
  preview.dataset.ready = '';
  digitalStarted = developmentStarted = previewFresh = false;
  advanced.resetSession();
  comparison = null;
  viewTurn = 0;
  for (const pane of panes) pane.scrollTo(0,0);
  if (item.thumbnail || item.url) original.src=item.thumbnail || item.url;
  else original.removeAttribute('src');
  setScale('fit');
  $('backend').textContent = '';
  drawHistogram([]);
  drawExposure([]);
  status('原图 · 未冲洗');
  if (enter) showMode('develop');
  syncPreview();
  for (const button of document.querySelectorAll('[data-photo-id]')) pressed(button,button.dataset.photoId === item.id);
  if (catalog) {
    developmentStarted = restore && item.recipe?.filmEnabled === true;
    digitalStarted = item.recipe?.digitalStarted === true && (restore || item.recipe.filmEnabled !== true);
    restoreRecipe(item.recipe);
    layoutViewport();
    if (!item.thumbnail && !item.url) submit('original');
    else if (developmentStarted || digitalStarted) submit('preview');
  }
  setCropPanel(false);
  refreshActions();
  if (original.complete && original.naturalWidth) original.onload();
}
function persist(item) {
  if (libraryUnavailable || item.ephemeral) return;
  const {id,name,blob,recipe,rating,added} = item;
  void savePhoto({id,name,blob,recipe,rating,added}).catch(() => {
    libraryUnavailable=true;
    status('浏览器图库空间不足，未保存本次更改。可从「文件」导出冲洗工程。');
  });
}
function makeId() {
  return crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
}
function addPhoto(record) {
  const known=photos.find(item=>item.id === record.id);
  if (known) return known;
  const item={rating:0,added:Date.now(),...record};
  if (browserPhotoType({type:item.blob.type,name:item.name})) item.url=URL.createObjectURL(item.blob);
  photos.push(item);
  return item;
}
function sortedPhotos() {
  const method=$('sort').value, sign=descending ? -1 : 1;
  return [...photos].sort((a,b)=>sign*(method==='name' ? stockOrder.compare(a.name,b.name) :
    method==='rating' ? a.rating-b.rating || a.added-b.added : a.added-b.added));
}
function renderPhotos() {
  const items=sortedPhotos();
  for (const id of ['photos','gallery-grid']) $(id).replaceChildren(...items.map(item => {
    const card=node('button','',{type:'button',title:item.name,ariaLabel:item.name});
    card.dataset.photoId=item.id;
    pressed(card,photo?.id===item.id);
    if (item.thumbnail || item.url) card.append(node('img','',{src:item.thumbnail || item.url,alt:'',loading:'lazy'}));
    else card.append(node('span','RAW / TIFF',{className:'raw-thumb'}));
    card.append(node('span',item.name));
    if (item.rating) card.append(node('small','★'.repeat(item.rating),{className:'rating'}));
    card.onclick=()=>select(item);
    card.ondblclick=()=>select(item,true);
    return card;
  }));
  $('photos-empty').hidden=templatesVisible || items.length>0;
  $('count').textContent = items.length+' 张照片';
}
function addFiles(list) {
  let first;
  for (const blob of list) {
    if (!photoType(blob) || !blob.size || blob.size > maxPhotoBytes) continue;
    const item=addPhoto({blob,name:blob.name || 'FrameLab 照片',id:makeId()});
    persist(item);
    first ??= item;
  }
  renderPhotos();
  if (first) select(first,mode !== 'gallery');
  else status('未找到可解码的照片。单张限制为 128 MB。');
}
function downloadFile(blob,name) {
  const url=URL.createObjectURL(blob);
  node('a','',{href:url,download:name}).click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function finishFrame(frame, job) {
  busy = true;
  refreshActions();
  try {
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(frame.rgba),frame.width,frame.height),0,0);
    const toBlob = quality => new Promise(resolve => canvas.toBlob(resolve,'image/'+format,quality));
    const format=['publish','save'].includes(job.kind) ? 'jpeg' : job.outputMode === 'photo' ? job.format : 'png';
    let blob = format === 'tiff' ? rgbaTiff(frame.width,frame.height,frame.rgba) : await toBlob(job.quality);
    if (job.kind === 'save' && blob?.size > 2*1024*1024) blob = await toBlob(.82);
    if (!blob) throw new Error('无法生成图像文件');
    if (job.id !== sequence) return;
    if (job.kind === 'save') {
      savingCanvas = true;
      workspace.inert = true;
      parent.postMessage({type:'spektralab:save',channel,blob,width:frame.width,height:frame.height,
        recipe:job.canvasRecipe,name:job.source.name,
        original:job.source === boundPhoto && !boundPhoto.replacement ? undefined : job.source.blob},location.origin);
      status('正在保存照片和配方…');
    } else if (job.kind === 'publish') {
      parent.postMessage({type:'spektralab:publish',channel,blob,width:frame.width,height:frame.height,name:job.source.name}, location.origin);
      status('正在将结果发布到 FrameLab…');
    } else {
      const suffix = job.outputMode === 'mask' ? '-蒙版' : job.outputMode === 'cutout' ? '-抠图' : '';
      downloadFile(blob,'FrameLab-'+job.source.name.replace(/\.[^.]+$/,'')+suffix+'.'+(format==='jpeg'?'jpg':format));
      status('已导出 '+format.toUpperCase()+' · '+frame.width+' × '+frame.height);
    }
  } catch (error) {status(error.message);}
  finally {busy = false; refreshActions();}
}

$('open').onclick = $('empty-open').onclick = () => files.click();
$('open-folder').onclick = () => $('folder').click();
for (const input of [files,$('folder')]) input.onchange = () => {addFiles(input.files);input.value='';};
$('open-project').onclick = () => $('project-file').click();
$('project-file').onchange=async event => {
  const file=event.target.files[0];
  event.target.value='';
  if (!file) return;
  try {
    const record=await decodeProject(file);
    const item=addPhoto({...record,id:makeId()});
    persist(item);
    renderPhotos();
    select(item,true,{restore:true});
  } catch (error) {status(error.message);}
};
$('save-project').onclick=() => {
  if (!photo || !catalog) return;
  try {downloadFile(encodeProject(photo,snapshotRecipe()),photo.name+'.spektraframe');}
  catch (error) {status(error.message);}
};
$('copy-settings').onclick=() => {
  if (photo && catalog) {
    const {advanced:local,...settings}=snapshotRecipe();
    copiedSettings={...settings,automatic:{},advanced:{glow:local.glow}};
    refreshActions();status('已复制冲洗与编辑设置');
  }
};
$('paste-settings').onclick=() => {
  if (!photo || !copiedSettings) return;
  restoreRecipe({...copiedSettings,automatic,advanced:{...advanced.snapshot(),glow:copiedSettings.advanced.glow}});
  schedule({edit:copiedSettings.digitalStarted});
};
$('reset-settings').onclick=() => {if (photo && catalog) {restoreRecipe();schedule();}};
$('sort').onchange=renderPhotos;
$('sort-direction').onclick=() => {descending=!descending;$('sort-direction').textContent=descending?'↓':'↑';renderPhotos();};
$('histogram-mode').onchange=() => {$('histogram').hidden=$('histogram-mode').value==='exposure';};
function stepPhoto(delta) {
  const list=sortedPhotos();
  if (list.length>1) select(list[(list.indexOf(photo)+delta+list.length)%list.length]);
}
$('previous').onclick=()=>stepPhoto(-1);
$('next').onclick=()=>stepPhoto(1);
for (const [id,flag] of [['toggle-left','hide-rail'],['toggle-browser','hide-browser']]) $(id).onclick=() => {
  pressed($(id),!document.querySelector('.workspace').classList.toggle(flag));
};
const workspace=document.querySelector('.workspace');
for (const [id,side,cssVar] of [['rail-divider','left','--rail-width'],['browser-divider','right','--browser-width']]) {
  const handle=$(id);
  const adjust=desired=>{
    const other=workspace.querySelector(side==='left'?'.photos':'.rail').getBoundingClientRect().width;
    const width=bounded(desired,190,Math.max(190,workspace.clientWidth-other-320),240);
    workspace.style.setProperty(cssVar,width+'px');
  };
  handle.onpointerdown=event=>handle.setPointerCapture(event.pointerId);
  handle.onpointermove=event=>{
    if (!handle.hasPointerCapture(event.pointerId)) return;
    const {left,right}=workspace.getBoundingClientRect();
    adjust(side==='left'?event.clientX-left:right-event.clientX);
  };
  handle.onkeydown=event=>{
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    const delta=(event.key==='ArrowRight'?1:-1)*(side==='left'?1:-1);
    adjust(handle.parentElement.getBoundingClientRect().width+delta*12);
  };
  handle.ondblclick=()=>workspace.style.removeProperty(cssVar);
}
$('toggle-grid').onclick=()=>$('gallery-tab').click();
function setCropPanel(open) {
  $('crop-panel').hidden=!open;
  $('crop-button').setAttribute('aria-expanded',String(open));
}
$('crop-button').onclick=()=>{
  if (mode==='gallery') showMode('edit');
  setCropPanel($('crop-panel').hidden);
};
for (const button of document.querySelectorAll('[data-command]')) {
  button.onclick=()=>$(button.dataset.command).click();
}
document.addEventListener('click',event => {
  for (const menu of document.querySelectorAll('.menus details[open],#more[open]')) {
    if (!menu.contains(event.target) || event.target.closest('.menu button,.menu a')) menu.open=false;
  }
});
window.addEventListener('keydown',event => {
  if (event.key==='Escape' && (picking || keepTrial)) {
    event.preventDefault();
    cancelColorPick();
    if (event.target===stage) revealAction(pickColorButton);
    return;
  }
  if (event.defaultPrevented || event.target.closest?.('input,select,textarea,[contenteditable]') || $('export-panel').open) return;
  const key=event.key.toLowerCase();
  const modifier=event.ctrlKey || event.metaKey;
  const shortcuts=modifier ? {'o':event.shiftKey?'open':'open-folder','s':'save-project','e':'download',
    'b':'toggle-left','v':event.shiftKey?'paste-settings':null}
    : {'f8':'toggle-browser','g':'toggle-grid','y':'compare','c':'crop-button','arrowleft':'previous','arrowright':'next'};
  if (shortcuts[key]) {event.preventDefault();$(shortcuts[key]).click();}
  if (!modifier && photo && /^[0-5]$/.test(key)) {photo.rating=Number(key);persist(photo);renderPhotos();}
});
stage.addEventListener('dragover', e => e.preventDefault());
stage.addEventListener('drop', e => { e.preventDefault(); addFiles(e.dataTransfer.files); });
$('develop-photo').onclick = () => {
  if (!photo || !catalog) return;
  if (mode === 'gallery') showMode('develop');
  developmentStarted = true;
  previewFresh = false;
  photo.recipe=snapshotRecipe();
  persist(photo);
  submit('preview');
};
$('bypass-film').onclick = () => {
  developmentStarted = false;
  if (digitalStarted) schedule();
  else {
    comparison=null;
    previewFresh=false;
    preview.dataset.ready='';
    photo.recipe=snapshotRecipe();
    persist(photo);
    original.onload();
  }
};
$('compare').onclick = () => {
  if (mode === 'gallery') showMode('develop');
  comparison = comparison === 'original' ? null : 'original';
  syncPreview();
};
$('reference-button').onclick = () => {
  if (comparison === 'windows') {comparison = null; syncPreview();}
  else $('reference-file').click();
};
$('reference-file').onchange = event => {
  const file = event.target.files[0];
  if (!file) return;
  if (referenceUrl) URL.revokeObjectURL(referenceUrl);
  referenceUrl = URL.createObjectURL(file);
  const item=photo;
  reference.onload=()=>{
    if (photo !== item) return;
    if (mode === 'gallery') showMode('develop');
    comparison='windows';
    syncPreview();
  };
  reference.onerror=()=>status('无法打开 Windows 成片，请选择 PNG 或 JPEG。');
  reference.src=referenceUrl;
  event.target.value='';
};
for (const button of document.querySelectorAll('[data-scale]')) button.onclick = () =>
  setScale(button.dataset.scale === 'fit' ? 'fit' : Number(button.dataset.scale));
$('zoom-fit').onclick = () => setScale('fit');
$('zoom-in').onclick = () => stepZoom(1);
$('zoom-out').onclick = () => stepZoom(-1);
for (const [id,turn] of [['rotate-left',-1],['rotate-right',1]]) $(id).onclick = () => {
  viewTurn=(viewTurn+turn+4)%4;
  layoutViewport();
};
stage.addEventListener('wheel',event=>{
  if (mode==='gallery' || !photo || !event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  stepZoom(event.deltaY<0 ? 1 : -1);
},{passive:false});
for (const [pane,other] of [[panes[1],panes[2]],[panes[2],panes[1]]]) pane.addEventListener('scroll',()=>{
  if ($('pair').hidden) return;
  for (const [position,total,extent] of [['scrollLeft','scrollWidth','clientWidth'],['scrollTop','scrollHeight','clientHeight']]) {
    const available=pane[total]-pane[extent];
    if (available<=0) continue;
    const target=Math.round(pane[position]/available*(other[total]-other[extent]));
    // A fractional-pixel round trip must not keep the two listeners firing.
    if (Math.abs(other[position]-target)>1) other[position]=target;
  }
});
$('download').onclick = $('menu-export').onclick = () => {
  if (!photo) return;
  const finish=advanced.snapshot();
  for (const option of $('export-content').options) option.disabled=option.value!=='photo' &&
    !finish.layers.some(layer=>layer.id===finish.selectedId);
  $('export-content').value='photo';
  $('export-format').disabled=false;
  $('export-source').textContent=photo.dimensions?.length===2 ? '原始尺寸 '+photo.dimensions.join(' × ') : photo.name;
  $('export-panel').returnValue='';
  $('export-panel').showModal();
};
$('export-content').onchange=() => {$('export-format').disabled=$('export-content').value!=='photo';};
$('export-panel').onclose = () => {
  if ($('export-panel').returnValue==='export' && photo) {clearTimeout(timer);submit('download');}
};
$('publish').onclick = () => {clearTimeout(timer); submit('publish');};
$('save-to-canvas').onclick = () => {
  if (!photo || savingCanvas) return;
  clearTimeout(timer);
  previewTimerPending = false;
  submit('save');
};
$('back').onclick = () => {
  if (savingCanvas) return;
  if (channel) parent.postMessage({type:'spektralab:close',channel},location.origin);
  else location.assign('../../');
};
original.onload = () => {
  if (!photo) return;
  photo.dimensions ??= dimensions(original);
  describeOriginal();
  if (!preview.dataset.ready) {
    const [width,height]=dimensions(original);
    const factor=Math.min(1,320/Math.max(width,height));
    const raster=document.createElement('canvas');
    raster.width=Math.max(1,Math.round(width*factor));
    raster.height=Math.max(1,Math.round(height*factor));
    const ctx=raster.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(original,0,0,raster.width,raster.height);
    const rgba=ctx.getImageData(0,0,raster.width,raster.height).data;
    drawHistogram(rgba);
    drawExposure(rgba);
  }
  syncPreview();
  refreshActions();
};
original.onerror = () => {
  if (!photo || !catalog || developmentStarted || photo.thumbnail) return;
  original.removeAttribute('src');
  submit('original');
};
addEventListener('message', ({origin,source,data}) => {
  if (origin !== location.origin || source !== parent || source === window || !data) return;
  if (data.type === 'spektralab:init' && typeof data.channel === 'string' && !channel) {
    channel = data.channel;
    canvasSession = data.context === 'canvas';
    $('publish').hidden = canvasSession;
    $('save-to-canvas').hidden = !canvasSession;
    if (canvasSession) showMode('edit');
    if (data.blob instanceof Blob) {
      const id=canvasSession ? makeId() : data.sourceId ? 'canvas:'+data.sourceId : makeId();
      const openPhoto = sourceId => {
        const item=addPhoto({id:sourceId,name:data.name || 'FrameLab 照片',blob:data.blob,
          recipe:data.recipe,ephemeral:canvasSession,replacement:data.replacement===true});
        if (canvasSession) boundPhoto=item;
        persist(item);
        renderPhotos();
        select(item,false,{restore:canvasSession});
      };
      if (!canvasSession && data.sourceId && crypto.subtle) {
        void data.blob.arrayBuffer().then(bytes=>crypto.subtle.digest('SHA-256',bytes)).then(digest=>{
          const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
          openPhoto(id+':'+hash);
        }).catch(()=>openPhoto(makeId()));
      } else openPhoto(canvasSession ? id : makeId());
    } else if (!canvasSession) showMode('gallery');
    refreshActions();
  }
  if (data.channel === channel && data.type === 'spektralab:error') {
    savingCanvas = false;
    workspace.inert = false;
    status(data.message);
    refreshActions();
  }
});
try {
  catalog = await loadCatalog();
  loadPresets();
  restoreRecipe(photo?.recipe);
  if (photo && !photo.thumbnail && !photo.url) submit('original');
} catch (error) { status(error.message); }
try {
  for (const record of await listPhotos()) addPhoto(record);
  renderPhotos();
} catch {
  libraryUnavailable=true;
  status('当前浏览器无法打开本地图库。仍可导入照片和保存工程。');
}
refreshActions();
if (parent !== window) parent.postMessage({type:'spektralab:ready'},location.origin);
