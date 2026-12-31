import {essayLayers,essayDefaults,essayLimit} from './photo-essay.mjs';
import {destinations,gridCity} from './hokkaido.mjs';
import {gridDesign,gridStock,gridDefaults,cleanWord,gridCapacity,gridLayers,prepareGridFont} from './type-grid.mjs';
import {travelDesign,travelDefaults,travelLayers,tripPosition,nextTrip,styles,places} from './travel.mjs';
import {dishControls} from './dish-controls.mjs';
import {studyDish} from './dish-analysis.mjs';
import {plateScene} from './dish-drawing.mjs';
import {foodShelf,content} from './food-shelf.mjs';
import {plateBounds,platePicker,localRegion,traceRim} from './plates.mjs';
import {rimInks,rimStyle,redrawRim,applyDoubleRim,tableArt,trayArt,tableSticker,tableNotes,tableNote} from './table-art.mjs';
import {supper} from './supper.mjs';
import {inspectStreet,cityFragments,supportingPhotos,composeDetails,addStudyDetails} from './street.mjs';
import {cityTheme,subjects,soloPlan,nextLayoutSeed,general,generalExtras,pickExtra} from './solo.mjs';
import {bloomPlan} from './bloom.mjs';
import {printPlans} from './print-plans.mjs';
import {finishStock} from './print-edge.mjs';
import {stockStudies,studies} from './studies.mjs';
import {additions,materialGroups,fillJournal,resolveStock,stockResolver,localPack} from './journal-stock.mjs';
import {compositions,validStudy} from './composition.mjs';
import { Collage } from './artwork.mjs';
import {createHeadGuard} from './head-guard.mjs';
import {autoLevel,composeArt,editions,applyArtFade,applyArtEffects,preparePrint} from './art-panels.mjs';
import { MontageArt } from './montage.mjs';
import { CollageTemplates } from './templates.mjs';
import { Renderer } from './renderer.mjs';
import { JournalArt } from './journal.mjs';
import {applyDetail,bindDetail,detailFamily} from './template-detail.mjs';
import { lilyTemplates, buildLilyTemplate, identifyJournalParts, rearrangeJournal } from './lily-templates.mjs';
import { analyzeJournalPhoto, journalPlans, validatePlan } from './journal-planner.mjs';
import { createCutoutEngine } from './extract.mjs';
import { lilyPhotoLibrary, lilySamples } from './lily-photo-pack.mjs';
import { JournalMarks } from './journal-marks.mjs';
import { LayerTransform } from './layer-transform.mjs';
import {trailPens,motifs} from './pen-trails.mjs';
import { BrushArt } from './brush.mjs';
import { packProject, unpackProject } from '../framelab-project.mjs';
import { installCanvasViewport } from '../canvas-viewport.mjs';
import { canvasBlob, serializeMaterial, deserializeMaterial } from './project-materials.mjs';

const MAX_EXPORT_PIXELS = 26_000_000;

export function mountStudio({root, revealStudio, assetRoot, signal, source, inputs, project, onSave, loadJournalFonts, onPhotoChange, onTemplates}) {
  const $ = id => root.getElementById(id);
  const stage = $('stage');
  const canvas = $('canvas');
  const smartDesign = {id:'journal-smart', title:'摄影手记 · 智能拼贴', group:'journal', action:'编辑照片图层'};
  const designs = [...Collage.designs, ...CollageTemplates.byId.values(), JournalArt.design, ...lilyTemplates, smartDesign, travelDesign, gridDesign];
  $('template-photo-credits').href = assetRoot + 'lily-real/SOURCES.txt';
  const ridgeStock=['rail','sea','town'].map((key,i)=>({id:'ridge-'+key,file:'ridge-'+key+'.webp',name:['山与列车','海边路口','街角'][i],kind:'source'}));
  const library = [...gridStock,...tableArt,...ridgeStock,...Collage.library, ...CollageTemplates.library, ...JournalArt.library, ...additions, ...lilyPhotoLibrary.filter(a=>!a.privateSample)];
  const styleById = new Map(designs.map(design => [design.id, design]));
  const images = new Map();
  const history = [];
  const future = [];
  const MAX_UPLOADS = 16;
  let state = {
    style: 'dada', aspect: 'landscape', regionCount: 1, bg: '#f2f1ed', flat: true,
    layers: [], uploads: [], example: false, variation: 38
  };
  let selectedId = null;
  let layerClipboard = null;
  let draggedLayerId = null;
  let reorderDrag = null;
  let dropCue = null;
  let pathDrawing = false;
  let pathDraft = null;
  let cropTarget = null;
  const inspectorTabs = ['compose', 'layers', 'regions'];
  let activeTab = 'layers';
  let selectedRegion = 1;
  let renderedRegionCount = 0;
  let ready = false;
  let savedState = '';
  let saving = false;
  let drag = null;
  let filterEdit = null;
  let scheduled = false;
  let stageDragDepth = 0;
  let sequence = 0;
  let pickedTemplate;
  let pendingReplacement = null;
  let lastJournalPhotos = [];
  let journalBusy = false;
  let transformDrag = null;
  let brushMode = false;
  let areaMode=null,areaDrag=null;
  let brushDraft = null;
  let viewportLayout;
  let viewportState;

  const panButton = $('atelier-pan');
  const zoomReadout = $('atelier-zoom-readout');
  const canvasView = installCanvasViewport({
    viewport:stage, stage:canvas.parentElement, keyboardRoot:root,
    allowRotation:false, modifierWheel:true,
    onChange(view) {
      viewportState = view;
      panButton.setAttribute('aria-pressed', String(view.panMode));
      const atFit = Math.abs(view.zoom - 1) < .001 && Math.hypot(view.panX, view.panY) < .5;
      const label = atFit ? '适合' : Math.round(view.zoom * 100) + '%';
      if (zoomReadout.textContent !== label) zoomReadout.textContent = label;
      if (ready) positionTransformOverlay(currentLayer());
    }
  });

  panButton.addEventListener('click', () => canvasView.setPanMode(!viewportState.panMode), {signal});
  $('atelier-zoom-in').addEventListener('click', () => canvasView.zoomBy(1.25), {signal});
  $('atelier-zoom-out').addEventListener('click', () => canvasView.zoomBy(1 / 1.25), {signal});
  $('atelier-zoom-fit').addEventListener('click', () => canvasView.fit(), {signal});

  const svg = name => {
    const graphic = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    graphic.setAttribute('aria-hidden', 'true');
    use.setAttribute('href', '#i-' + name);
    graphic.append(use);
    return graphic;
  };

  function notice(text) {
    $('message').textContent = text;
  }

  const prepareInk=createHeadGuard(signal,enqueuePaint,notice);
  function enqueuePaint() {
    if (signal.aborted || scheduled || !ready) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      if (signal.aborted) return;
      const selected=currentLayer();
      const draft=brushDraft ? BrushArt.create(brushDraft.samples,...Renderer.sizes[state.aspect],brushDraft.settings) : null;
      prepareInk(state.layers,images);
      Renderer.paint(canvas, state, images, {selected, draft, showTextBoxes:Boolean(state.journal)&&!brushMode&&!pathDrawing, drawSelection:false, pathDraft:pathDraft?.points});
      positionTransformOverlay(selected);
    });
  }

  const signalDefaults={asciiOpacity:100,asciiRough:50,asciiFeather:0,asciiAmount:42,asciiDensity:68,trail:0,echo:0,split:0};
  function currentLayer() {
    return state.layers.find(layer => layer.id === selectedId);
  }

  function checkpoint(snapshot = structuredClone(state)) {
    history.push(snapshot);
    if (history.length > 36) history.shift();
    future.length = 0;
  }

  function edit(operation, message) {
    finishFilter();
    checkpoint();
    operation();
    render();
    if (message) notice(message);
  }

  function navigateHistory(from, to, message) {
    cancelArea();
    finishFilter();
    if (!from.length) return;
    to.push(structuredClone(state));
    state = from.pop();
    tripPending=null;
    if(tripPlan()?.depth&&!state.layers.some(l=>l.travelRole==='front')&&images.has(tripPlan().photo))requestTripDepth(images.get(tripPlan().photo));
    restoreGeneral();
    if (state.montage) setMontageControls(state.montage);
    else if (styleById.get(state.style).group==='montage') setMontageControls();
    render();
    notice(message);
  }

  function showTab(tab, focus = false) {
    if(tab!=='compose')cancelArea();
    activeTab = tab;
    if (tab === 'compose') {
      void onTemplates();
      if(ready&&!$('solo').hidden&&$('solo').open)populateSolo();
    }
    for (const name of inspectorTabs) {
      const active = tab === name;
      const button = $('tab-' + name);
      button.classList.toggle('selected', active);
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
      $('panel-' + name).hidden = !active;
      if (active && focus) button.focus();
    }
    syncRegionSelection();
  }

  function chooseLayer(id, showControls) {
    if (id !== selectedId) {
      finishFilter();
      if (pathDrawing) toggleTextPath(false);
    }
    selectedId = id;
    if (showControls) showTab('layers');
    renderLayerPanel();
    enqueuePaint();
  }

  function openFilePicker() {
    $('image-input').click();
  }

  function imageElement(src, alt = '') {
    const img = new Image();
    img.draggable = false;
    img.alt = alt;
    img.decoding = 'async';
    img.loading = 'lazy';
    img.src = src;
    return img;
  }

  function loadImage(src) {
    const img = imageElement(src);
    img.loading = 'eager';
    return img.decode().then(() => img);
  }

  function makeButton(text, className, action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.textContent = text;
    button.addEventListener('click', action);
    return button;
  }

  function makeLink(text, href) {
    const link = document.createElement('a');
    link.textContent = text;
    link.href = href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
  }

  function buildDesign(design, materials, seed, amount) {
    if (design.group === 'journal') return buildLilyTemplate(design, materials);
    if (design.group) {
      return CollageTemplates.layout(design.id, materials.length ? materials : null, seed, amount);
    }
    return materials.length
      ? Collage.uploadLayout(design, materials, seed, amount)
      : Collage.sample(design.id);
  }

  function setMontageControls(settings = {...MontageArt.defaults,theme:state.style,shape:state.style}) {
    const form = $('montage-rules');
    if (!form) return;
    const controls = form.elements;
    for (const key of Object.keys(MontageArt.choices)) controls.namedItem(key).value = settings[key];
    controls.namedItem('uploads').checked = Boolean(settings.useUploads);
  }

  function composeMontage(settings, uploads = state.uploads) {
    const materials = settings.useUploads ? uploads.map(id=>images.get(id)).filter(Boolean) : [];
    const design = styleById.get(settings.shape);
    const layers = MontageArt.compose(CollageTemplates.layout(design.id),settings,materials,id=>images.get(id));
    state = {...state, uploads, style:design.id, layers, aspect:design.aspect, bg:design.background,
      flat:true, journal:null, example:false, montage:settings};
    selectedId = null;
  }

  function showStudio() {
    revealStudio();
  }

  function applyDesign(id, remix = false, assetIds = state.uploads) {
    if (!ready) return;
    if(remix&&lilyTemplates.some(r=>r.id===id))return remixJournal();
    if (id === JournalArt.design.id) {
      regenerateJournal();
      return;
    }
    const design = styleById.get(id);
    if (!design) return;
    const seed = Date.now() + (++sequence * 14647);
    edit(() => {
      if (design.group && remix) {
        const rng = Collage.random(seed);
        const spread = state.variation / 100;
        state.layers = state.layers.map(layer => layer.kind === 'photo' && layer.w < 1199
          ? {...layer, x: layer.x + (rng() - .5) * 38 * spread, y: layer.y + (rng() - .5) * 30 * spread}
          : layer);
        return;
      }
      const materials = assetIds.map(assetId => images.get(assetId)).filter(Boolean);
      const templateInputs = design.group === 'film'
        ? [materials.find(asset => asset.id === currentLayer()?.asset) ?? materials[0]].filter(Boolean)
        : materials;
      let layers = buildDesign(design, templateInputs, remix ? seed : 3049, design.group ? 0 : state.variation);
      if (remix && !materials.length) layers = Collage.vary(layers, id, seed, state.variation);
      state = {
        ...state, style: id, bg: design.background, layers, example: !templateInputs.length,
        aspect: design.aspect || state.aspect, flat: Boolean(design.group), journal:null, montage:null
      };
      selectedId = design.group === 'film' ? layers.find(layer => layer.kind === 'photo')?.id : null;
      if (design.group==='montage') setMontageControls();
    }, remix ? '已生成一版新构图。' : '已应用' + design.name + '。');
  }

  function resetExample() {
    if(gridPlan())return edit(()=>buildGrid({...gridPlan(),seed:0,layout:0},true));
    if(tripPlan())return changeTrip({photo:'ridge-town',focusX:50,focusY:50},true);
    if(activeArt()){
      const opts=activeArt();
      void loadAssets(samples).then(()=>{
        if(signal.aborted||opts!==activeArt())return;
        const sample=images.get(opts.sample||samples[0]);
        if(sample.image)edit(()=>buildArt([sample],opts),'已载入示例。');
      });
      return;
    }
    if (state.journal) {
      loadJournalExample(state.journal.profile);
      return;
    }
    const design = styleById.get(state.style);
    edit(() => {
      state = {
        ...state, layers: buildDesign(design, [], 0, 0), bg: design.background, example: true,
        aspect: design.aspect || state.aspect, flat: Boolean(design.group), journal:null, montage:null
      };
      selectedId = null;
      if (design.group==='montage') setMontageControls();
      if(design.group==='journal')bindDetail(state);
    }, '已载入可编辑的示例。素材仍保留在素材盘。');
  }

  function addMaterial(asset,stock=false,point) {
    const shape = asset.group && asset.id.startsWith("table-") ? tableSticker(asset) : Collage.photo(asset, state.regionCount > 1 ? 1200 : 603, 377, 396, 300, {
      rotation: stock?0:-7, mask: stock?'rect':'tear', fit: stock||asset.id==='head'?'contain':'cover',
      ...(stock&&asset.kind==='cutout'?{journalMatte:true,alphaEdge:0}:{})
    });
    edit(() => {
      if(stock&&!shape.tableAccent)finishStock(shape,asset);
      if(point)[shape.x,shape.y]=point;
      state.layers.push(shape);
      state.example = false;
      selectedId = shape.id;
      showTab('layers');
    }, '已加入图层。');
  }

  function addPaper() {
    const design = styleById.get(state.style);
    const layer = Collage.paper('色纸', design.palette[0], 596, 422, 338, 242, 'cut', -8, {grain: true});
    edit(() => {
      state.layers.push(layer);
      selectedId = layer.id;
    }, '已添加色纸。');
  }

  function addText() {
    const layer = Collage.label('文字', '#26211d', 596, 416, 320, 91, 0, {font:'zh-brush'});
    edit(() => {
      state.layers.push(layer);
      selectedId = layer.id;
    });
    void loadJournalFonts().then(enqueuePaint);
    $('layer-text').focus();
    $('layer-text').select();
  }

  function removeMaterial(asset) {
    edit(() => {
      const plan=activeArt();
      state.uploads = state.uploads.filter(id => id !== asset.id);
      if(plan&&plan.auto&&!artPanel.hidden&&artSources().length){
        return buildArt(artSources(),settingsFor(artSources()));
      }
      if(gridPlan()&&!state.example&&state.layers.some(l=>l.asset===asset.id&&l.gridPart)){
        state.layers=state.layers.filter(l=>l.asset!==asset.id);
        return buildGrid(gridPlan(),!artSources().length);
      }
      if(tripPlan()?.photo===asset.id){
        return applyTrip({...tripPlan(),photo:artSources()[0]?.id||'ridge-town',focusX:50,focusY:50});
      }
      state.layers = state.layers.filter(layer => layer.asset !== asset.id);
    }, '已从当前拼贴移除素材及其图层。');
  }

  $('material-group').onchange=()=>{ $('material-list').scrollTop=0;renderMaterials(); };
  const detected=new WeakMap();
  function detect(a){
    if(!detected.has(a)){
      const extra=[],uv=plateBounds(a.image,null,extra);
      detected.set(a,{extra,uv});
    }
    return detected.get(a);
  }
  let dropMaterial;
  const materialType='application/x-frame-material';
  function fileDrag(event){
    const types=event.dataTransfer?.types;
    return !dropMaterial && types?.includes('Files') && !types.includes(materialType);
  }
  function clearOverlay(){
    stageDragDepth=0;
    stage.classList.remove('drop-active');
  }
  function endMaterialDrag(){
    dropMaterial=null;
    clearOverlay();
  }
  for(const type of ['dragend','drop','blur'])window.addEventListener(type,endMaterialDrag,{signal});
  window.addEventListener('keydown',e=>{if(e.key==='Escape')endMaterialDrag()},{signal});
  function dropRim(event){
    const [x,y]=canvasPoint(event);
    const layers=state.layers.filter(l=>l.kind==='photo'&&!l.tableAccent&&
      !(state.journalPlan?.rule==='food-journal'&&l.name==='店内环境'));
    const target=Renderer.hitTest(canvas.getContext('2d'),{...state,layers},x,y,images);
    if(!target)return notice('请把随形速写拖到照片或抠图上。');
    edit(()=>{
      applyDoubleRim(target);
      selectedId=target.id;
      showTab('layers');
    },'已沿轮廓绘制，可在纹样旁换笔迹。');
  }
  const dropPoint=e=>{
    const [x,y]=canvasPoint(e);
    return [1200*x/canvas.width,800*y/canvas.height];
  };
  canvas.addEventListener('dragover',e=>{
    if(dropMaterial){e.preventDefault();e.dataTransfer.dropEffect='copy'}
  });
  canvas.addEventListener('drop',e=>{
    if(!dropMaterial)return;
    e.preventDefault();e.stopPropagation();
    const add=dropMaterial;endMaterialDrag();add(e);
  });
  function bindDrag(button,add){
    button.draggable=true;button.style.cursor='grab';button.style.touchAction='none';
    button.querySelectorAll('img').forEach(img=>img.draggable=false);
    button.ondragstart=e=>{
      clearOverlay();dropMaterial=add;e.dataTransfer.setData(materialType,'local');e.dataTransfer.effectAllowed='copy';
    };
    button.ondragend=endMaterialDrag;
    button.onpointerdown=e=>{
      if(e.pointerType!=='touch'||!e.isPrimary)return;
      e.preventDefault();button.setPointerCapture(e.pointerId);
      // On stacked screens the drop target can be several panels above the tray.
      button.onpointermove=move=>{
        if(move.pointerId!==e.pointerId||e.clientY-move.clientY<32)return;
        button.onpointermove=null;
        if(canvas.getBoundingClientRect().top<0)canvas.scrollIntoView({block:'center'});
      };
      button.onpointerup=end=>{
        button.onpointermove=button.onpointerup=null;
        if(end.pointerId!==e.pointerId||Math.hypot(end.clientX-e.clientX,end.clientY-e.clientY)<10)return;
        if(root.getRootNode().elementFromPoint(end.clientX,end.clientY)===canvas)add(end);
      };
      button.onpointercancel=()=>{button.onpointermove=button.onpointerup=null};
    };
  }
  const shelf=foodShelf({signal,canvas,detect,bindDrag,
    prepare:(blob,name)=>prepareMaterial({blob,name,id:nextMaterialId('food-piece-'),kind:'cutout'}),
    place(asset,event,replace){
      const target=replace?currentLayer():null;
      if(replace&&target?.kind!=='photo')return notice('先选中画布里要替换的照片。');
      const [x,y]=event?canvasPoint(event):[canvas.width/2,canvas.height/2];
      const layer=Collage.photo(asset,1200*x/canvas.width,800*y/canvas.height,390,350,{fit:'contain',mask:'rect',paperEdge:5});
      edit(()=>{
        if(target){
          for(const key of ['points','windowUV','artUV','gridFrame','supperCut','cutPath','focusX','focusY'])delete target[key];
          if(target.dishInk)Object.assign(target.dishInk,studyDish(asset.image));
          Object.assign(target,{asset:asset.id,fit:'contain',mask:'rect'});
        }else{state.layers.push(layer);selectedId=layer.id}
      },replace?'已替换选中照片。':'已添加独立图层。');
    }
  });
  const foldState=new Map();
  function renderMaterials() {
    const list = $('material-list');
    const plan=state.journalPlan;
    const single=plan?.rule==='single-subject'&&plan.version>=2&&state.style===smartDesign.id;
    $('solo-extras').hidden=!single;
    const group=$('material-group').value;
    const scroll=list.scrollTop;
    for(const fold of list.querySelectorAll('details'))foldState.set(fold.dataset.key,fold.open);
    list.replaceChildren();
    function section(key,label,count,expanded=false){
      const fold=document.createElement('details'),title=document.createElement('summary');
      const grid=document.createElement('div'),counter=document.createElement('span');
      fold.className='material-fold';
      fold.dataset.key=group+'-'+key;
      fold.open=foldState.get(fold.dataset.key)??expanded;
      grid.className='material-grid';
      counter.textContent=count;
      title.append(label,counter);
      // Keep Space on the disclosure instead of starting canvas pan.
      title.addEventListener('keydown',e=>{if(e.code==='Space')e.stopPropagation()});
      fold.append(title,grid);
      list.append(fold);
      return grid;
    }
    const upload = makeButton('', 'material-item material-add', openFilePicker);
    upload.setAttribute('aria-label', '添加图片素材');
    upload.title = '添加图片素材';
    upload.append(svg('plus'));
    const sources=plan?.rule==='food-journal'&&state.style===smartDesign.id&&['all','mine'].includes(group)?state.uploads.filter(id=>state.uploads.length===1||id!==plan.art[0].asset).map(id=>images.get(id)).filter(a=>a?.image):[];
    shelf(sources.length?section('extract','照片提取','',true):null,sources);
    const mine=['all','mine'].includes(group)?section('mine','我的照片',state.uploads.length,!sources.length):null;
    mine?.append(upload);
    if(single&&['all','props'].includes(group)){
      const options=auxiliaryPool(plan).filter(o=>!o.windowUV||images.get(o.asset)?.image);
      const grid=options.length&&section('extras','当前搭配',options.length,true);
      for(const option of options){
        const asset=images.get(option.asset);
        const b=makeButton('','material-item',()=>{});
        bindDrag(b,e=>updateAux(true,option,dropPoint(e)));b.title='拖入辅助 · '+option.name;b.setAttribute('aria-label',b.title);
        b.append(option.windowUV?cityThumb(asset.image,option.windowUV):imageElement(asset.src));
        grid.append(b);
      }
    }
    const template = state.journal || CollageTemplates.byId.get(state.style) || lilySamples.has(state.style);
    const sampleMaterials = template
      ? [...new Set(state.layers.map(layer => layer.asset))].map(id => images.get(id)).filter(asset => asset && !asset.uploaded)
      : Collage.library.map(asset => images.get(asset.id));
    const pens=[...trailPens.keys()].filter(id=>id!=='table-gold');
    const drawings=[...pens,...trayArt.filter(a=>!trailPens.has(a.id)).map(a=>a.id)];
    const groups={accents:drawings.map(id=>images.get(id)),...materialGroups(images)};
    const stockIds=new Set([...tableArt.map(a=>a.id),...Object.values(groups).flat().map(a=>a.id)]);
    const assets=group==='all'||group==='mine'?state.uploads.map(id=>images.get(id)):[];
    for (const asset of assets) {
      if (!asset) continue;
      const button = makeButton('', 'material-item', ()=>{});
      bindDrag(button,e=>addMaterial(asset,false,dropPoint(e)));button.setAttribute('aria-label', '拖入' + asset.name);
      button.title = '拖入' + asset.name;
      button.append(imageElement(asset.preview || asset.src));
      if (!asset.uploaded) {
        mine.append(button);
        continue;
      }
      const wrapper = document.createElement('span');
      wrapper.className = 'material-unload';
      const remove = makeButton('', 'remove-material', () => removeMaterial(asset));
      remove.setAttribute('aria-label', '移除' + asset.name);
      remove.title = '从当前拼贴移除素材及其图层';
      remove.append(svg('close'));
      wrapper.append(button, remove);
      mine.append(wrapper);
    }
    function appendNotes(grid){
      for(const note of tableNotes){
        const button=makeButton(note.name,'material-item stock-item',()=>{});
        button.title='拖入'+note.name;
        button.setAttribute('aria-label',button.title);
        bindDrag(button,e=>{
          const layer=tableNote(note);
          [layer.x,layer.y]=dropPoint(e);
          edit(()=>{state.layers.push(layer);selectedId=layer.id;state.example=false;showTab('layers')});
          void loadArtworkFonts([layer]).then(enqueuePaint);
        });
        grid.append(button);
      }
    }
    groups.other=sampleMaterials.filter(a=>!stockIds.has(a.id));
    const labels={props:'抠图道具',paper:'纸张纹理',full:'完整照片',other:'其他素材'};
    for(const [key,items] of Object.entries(groups)){
      if(!items.length || (group!=='all'&&key!==group))continue;
      const accents=key==='accents';
      let grid=accents
        ?section('lines','线条与文字',pens.length+tableNotes.length,group==='accents')
        :section(key,labels[key],items.length,group===key);
      for(const [index,asset] of items.entries()){
        if(accents&&index===pens.length){
          appendNotes(grid);
          grid=section('stickers','手绘贴纸',items.length-index,group==='accents');
        }
        const button=makeButton('', 'material-item stock-item',()=>{});
        const rim=asset.id==='table-ivory';
        bindDrag(button,e=>rim?dropRim(e):addMaterial(asset,key!=='other',dropPoint(e)));
        button.setAttribute('aria-label','拖入'+asset.name);
        if(key!=='other')button.dataset.stock=asset.id;
        button.title=asset.name;
        if(key==='accents'){
          button.title=rim?'随形速写 · 拖到照片描边，点击沿线画':asset.name+' · 拖入摆放，点击沿线画';
          button.setAttribute('aria-label',button.title);
          button.addEventListener('click',()=>activateMotif(asset));
          button.setAttribute('aria-pressed',String(brushMode&&$('brush-style').value===asset.id));
          if(brushMode&&$('brush-style').value===asset.id)button.style.borderColor='var(--accent)';
        }
        if(asset.group==='crayons')button.style.background='#f5eedf';
        if(asset.group==='doodles')button.style.background='#433830';
        const preview=imageElement(asset.preview||asset.src);
        if(asset.inkFilter)preview.style.filter=asset.inkFilter;
        button.append(preview);
        grid.append(button);
      }
    }
    list.scrollTop=scroll;
  }

  function renderLayerPanel() {
    const list = $('layer-list');
    const focusedId = root.activeElement?.dataset.layer;
    const top = list.scrollTop;
    list.replaceChildren();
    $('layer-count').textContent = String(state.layers.length);
    for (const layer of state.layers.toReversed()) {
      const row = document.createElement('li');
      const item = makeButton('', 'layer-item', () => chooseLayer(layer.id, true));
      item.dataset.layer = String(layer.id);
      item.draggable = true;
      item.addEventListener('dragstart', event => {
        draggedLayerId = layer.id;
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(layer.id));
      });
      item.addEventListener('dragend', () => { draggedLayerId = null; clearDropCue(); });
      item.addEventListener('dragleave', () => { if (dropCue===item) clearDropCue(); });
      item.addEventListener('dragover', event => {
        if (draggedLayerId === null || draggedLayerId === layer.id) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        showDropCue(item,event);
      });
      item.addEventListener('drop', event => {
        if (draggedLayerId === null) return;
        event.preventDefault();
        const sourceId=draggedLayerId;
        const target=showDropCue(item,event);
        draggedLayerId=null;
        clearDropCue();
        reorderLayer(sourceId,target.id,target.above);
      });
      item.dataset.kind = layer.kind;
      if (layer.markGroup) item.dataset.markGroup = layer.markGroup;
      if (layer.journalRole) item.dataset.journalRole = layer.journalRole;
      item.title = layer.name + (layer.hidden ? '（隐藏）' : layer.detailAlpha===0?'（提高复杂度后显示）':'');
      item.classList.toggle('is-hidden', layer.hidden||layer.detailAlpha===0);
      item.setAttribute('aria-pressed', String(layer.id === selectedId));
      const asset = images.get(layer.asset);
      if (asset) {
        const icon=imageElement(asset.src);
        if(asset.inkFilter)icon.style.filter=asset.inkFilter;
        item.append(icon);
      }
      else if (layer.color) {
        const color = document.createElement('i');
        color.setAttribute('aria-hidden', 'true');
        color.style.backgroundColor = layer.color;
        item.append(color);
      } else item.append(svg('image'));
      const name = document.createElement('span');
      name.textContent = layer.name;
      item.append(name);
      const grip=makeButton('⋮⋮','layer-reorder-grip',()=>{});
      grip.dataset.reorderLayer=String(layer.id);
      grip.setAttribute('aria-label','排序 '+layer.name);
      grip.title='拖动或使用上下键排序';
      bindReorderGrip(grip,layer.id);
      row.append(grip,item);
      list.append(row);
    }
    list.hidden = !state.layers.length;
    list.scrollTop = top;
    if (focusedId) list.querySelector('[data-layer="' + focusedId + '"]')?.focus({preventScroll:true});
    const current = currentLayer();
    $('layer-controls').hidden = !current;
    $('layer-controls-empty').hidden = Boolean(current);
    $('layer-replace').hidden = current?.kind !== 'photo';
    const editableMatte = current?.journalMatte && images.get(current.asset)?.kind === 'cutout';
    const printable=current?.kind==='photo' && !!current.asset;
    $('stock-edge-row').hidden=!printable;
    $('signal-tools').hidden=current?.kind!=='photo';
    if(current?.kind==='photo'){
      $('stock-ascii').checked=!!current.asciiEdge;
      $('signal-grid').hidden=!current.asciiEdge;
      $('asciiMode').value=current.asciiMode||'right';
      for(const key of ['asciiAmount','asciiFeather','asciiRough'])$('row-'+key).hidden=current.asciiMode==='all';
      $('reverseTrail').checked=!!current.reverseTrail;
      for(const [id,fallback] of Object.entries(signalDefaults)){
        $(id).value=current[id]??fallback;
        $(id).nextElementSibling.value=$(id).value+'%';
      }
    }
    $('rim-tools').hidden=!printable;
    $('add-spark').hidden=!state.layers.some(l=>l.supperGold!=null);
    if(printable){
      $('rimColor').value=current.rimColor||(current.supperGold?'#ffba29':'#fffcf2');
      $('rimPattern').value=rimStyle(current.rimPattern);
      showPenControls(current.rimPattern);
      const defaults={rimWave:initialWave(current),rimStrength:70,rimTransparency:0};
      for(const id of Object.keys(defaults)){
        $(id).value=current[id]??defaults[id];
        $(id).nextElementSibling.value=$(id).value+'%';
      }
      $('stock-edge-value').value=$('stock-edge').value=current.paperEdge||0;

    }
    $('journal-mask-row').hidden = !editableMatte;
    if (editableMatte) $('journal-mask-edge').value = current.alphaEdge || 0;
    $('journal-pattern-row').hidden = current?.kind !== 'mark';
    $('text-path-row').hidden = current?.kind !== 'type';
    if (pathDrawing && (current?.kind !== 'type' || current.hidden)) toggleTextPath(false);
    $('text-path-edit').disabled = Boolean(current?.hidden);
    $('text-path-clear').hidden = !(current?.textPath || current?.curvePath || current?.curve);
    $('layer-empty').hidden = state.layers.length > 0;
    onPhotoChange();
    if (!current) return;
    const index = state.layers.indexOf(current);
    $('layer-up').disabled = index === state.layers.length - 1;
    $('layer-down').disabled = index === 0;
    $('layer-toggle').setAttribute('aria-pressed', String(current.hidden));
    $('layer-toggle').setAttribute('aria-label', current.hidden ? '显示图层' : '隐藏图层');
    transformValues(current);
    $('opacity').value = Math.round(current.opacity);
    $('opacity-value').textContent = Math.round(current.opacity) + '%';
    const outline = $('mask').querySelector('option[value="polygon"]');
    outline.hidden = outline.disabled = !current.points?.length;
    $('mask').value = current.mask;
    $('blend').value = current.blend;
    $('tone').value = current.tone;
    $('tone-row').hidden = current.kind !== 'photo';
    $('fade-row').hidden=$('fade-amount').hidden=!['photo','paper'].includes(current.kind);
    $('fadeDirection').value=current.fadeDirection||'down';
    $('fadeStrength').value=current.fadeStrength||0;
    $('fadeStrength-value').value=$('fadeStrength').value+'%';
    $('color-row').hidden = !current.color;
    $('color-row').firstChild.textContent=current.kind==='stroke'?'笔迹颜色':'纸片颜色';
    $('text-row').hidden = current.kind !== 'type';
    if (current.color) $('layer-color').value = current.color;
    $('font-row').hidden = current.kind !== 'type';
    if (current.kind === 'type') {
      $('layer-text').value = current.text;
      $('layer-font').value = JournalArt.fonts.some(font => font.id === current.font) ? current.font : '';
    }
    if (current.kind === 'mark') {
      const options = current.markGroup === 'edge' ? JournalMarks.edge : JournalMarks.fill;
      const select = $('journal-pattern');
      select.replaceChildren(...options.map(item => new Option(item.name,item.id)));
      if (!options.some(item => item.id === current.pattern)) {
        const legacy = new Option('旧印纹',current.pattern);
        legacy.disabled = true;
        select.prepend(legacy);
      }
      select.value = current.pattern;
    }
  }

  function syncRegionSelection() {
    const proof=state.style==='glyph'&&activeTab==='compose';
    const essay=gridPlan()?.mode==='essay';
    $('region-guides').classList.toggle('grid-proof',proof&&!essay);
    $('region-guides').classList.toggle('essay-proof',proof&&essay&&state.regionCount===9);
    for (const button of $('region-map').querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.region) === selectedRegion));
    }
    for (const guide of $('region-guides').children) {
      guide.toggleAttribute('data-current', activeTab === 'regions' && Number(guide.dataset.region) === selectedRegion);
    }
    const button = $('export-region');
    button.disabled = saving || !state.layers.length;
    button.querySelector('span').textContent = '导出选区 ' + selectedRegion;
  }

  function renderRegions() {
    const {count, columns, rows} = Renderer.grid(state);
    const guides = $('region-guides'), map = $('region-map');
    if (renderedRegionCount !== count) {
      renderedRegionCount = count;
      selectedRegion = Math.min(selectedRegion, count);
      guides.replaceChildren();
      map.replaceChildren();
      $('export-area').replaceChildren(new Option('整张画布', 'whole'));
      for (const grid of [guides, map]) {
        grid.style.setProperty('--region-columns', columns);
        grid.style.setProperty('--region-rows', rows);
      }
      for (let region = 1; region <= columns * rows; region++) {
        const guide = document.createElement('div');
        guide.className = 'region-guide';
        guide.toggleAttribute('data-seam-top', region > columns);
        guide.toggleAttribute('data-seam-start', (region - 1) % columns !== 0);
        guides.append(guide);
        if (region > count) {
          guide.setAttribute('data-empty', '');
          const placeholder = document.createElement('span');
          placeholder.setAttribute('aria-hidden', 'true');
          map.append(placeholder);
          continue;
        }
        const label = '选区 ' + region;
        guide.dataset.region = region;
        const tag = document.createElement('span');
        tag.textContent = label;
        guide.append(tag);
        const button = makeButton(String(region), '', () => {
          selectedRegion = region;
          syncRegionSelection();
        });
        button.dataset.region = region;
        button.setAttribute('aria-label', label);
        map.append(button);
        $('export-area').add(new Option(label, region));
      }
    }
    $('region-count').value = count;
    guides.hidden = count === 1;
    syncRegionSelection();
  }

  const detailInputs=root.querySelectorAll('input[data-detail]');
  function syncDetail(){
    const current=detailFamily(state);
    for(const input of detailInputs){
      const key=input.dataset.detail;
      input.disabled=current!==key;
      input.value=state.detailLevels?.[key]??100;
      input.closest('.template-detail').querySelector('output').value=input.value+'%';
    }
  }
  for(const input of detailInputs){
    const key=input.dataset.detail;
    input.oninput=()=>{
      if(!ready||saving||detailFamily(state)!==key)return;
      filterEdit??=structuredClone(state);
      // Projects saved before the control was added have no registered layers.
      if(!state.layers.some(l=>l.detailRule)){
        if(key==='journal')identifyJournalParts(styleById.get(state.style),state.layers);
        bindDetail(state);
      }
      const value=input.valueAsNumber;
      state.detailLevels={...state.detailLevels,[key]:value};
      applyDetail(state,key,value);
      input.closest('.template-detail').querySelector('output').value=value+'%';
      if(currentLayer()?.detailAlpha===0)selectedId=null;
      enqueuePaint();
    };
    input.onchange=input.onblur=()=>{if(filterEdit){finishFilter();render()}};
  }
  function render() {
    syncDetail();
    const design = styleById.get(state.style);
    const [w, h] = Renderer.dimensions(state);
    if (!currentLayer()) selectedId = null;
    const soloTitle = state.style === smartDesign.id && (state.journalPlan?.theme || state.journalPlan?.rule === 'dish-sketch');
    $('work-title').textContent = gridPlan() ? (gridPlan().mode==='essay'?'九宫拼贴 · 影像手记':'字形九宫 · '+gridPlan().word) : tripPlan() ? '日本旅行 · '+tripPlan().latin : soloTitle ? '单主体' : activeArt() ? '艺术拼贴 · '+(state.artPlan.poster?'网格海报':isClassic(state.artPlan)?design.title:'几何重组') : state.montage ? '规则拼贴' : state.example || state.journal || ['film','journal'].includes(design.group) ? design.title : '我的拼贴';
    syncJournalLayout();
    $('work-subtitle').textContent = state.example ? (design.group ? '可编辑模板' : '工作室示例') : w + ' × ' + h + ' px';
    $('style-note').textContent = design.action;
    $('variation').value = state.variation;
    $('variation-value').value = String(state.variation) + '%';
    $('undo').disabled = !history.length;
    $('redo').disabled = !future.length;
    $('aspect').value = state.aspect;
    const aspectLabel = state.regionCount > 1 ? '单区比例' : '画布比例';
    $('aspect-label').textContent = aspectLabel;
    $('aspect').title = aspectLabel;
    renderRegions();
    $('atelier-save').disabled = saving || !state.layers.length;
    $('export').disabled = saving || !state.layers.length;
    root.querySelectorAll('.style-card').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.id === state.style));
    });
    const layout = w + '×' + h;
    if (viewportLayout !== layout) {
      viewportLayout = layout;
      canvasView.setImageSize(w, h);
    }
    renderLayerPanel();
    renderMaterials();
    syncMontageMaterials();
    syncJournalControls();
    syncDish();
    syncArt();
    syncTrip();
    syncGrid();
    enqueuePaint();
    const pending = state.layers.map(layer => layer.asset).filter(id => images.has(id) && !images.get(id).image);
    if (pending.length) void loadAssets(pending).then(enqueuePaint);
  }

  function syncMontageMaterials() {
    const form = $('montage-rules');
    if (!form) return;
    const reuse = form.elements.namedItem('uploads');
    reuse.disabled = state.uploads.length === 0;
    if (reuse.disabled) reuse.checked = false;
    $('montage-materials').textContent = state.uploads.length ? '可用 ' + state.uploads.length + ' 张' : '默认用内置示例';
  }

  function mountStyles() {
    if ($('styles').childElementCount) return;
    for (const design of Collage.designs) {
      const card = makeButton('', 'style-card', () => applyDesign(design.id));
      card.dataset.id = design.id;
      const art = imageElement((assetRoot + 'study-') + design.id + '.webp');
      art.className = 'style-art';
      const caption = document.createElement('span');
      caption.className = 'style-label';
      caption.textContent = design.name;
      const check = svg('check');
      check.classList.add('style-check');
      card.append(art, caption, check);
      card.setAttribute('aria-pressed', String(design.id === state.style));
      $('styles').append(card);
    }
  }

  function mountReferences() {
    if ($('references').childElementCount) return;
    for (const design of Collage.designs) {
      const ref = document.createElement('article');
      ref.className = 'reference-card';
      const full = makeLink('', design.source);
      full.className = 'reference-image ref-' + design.id;
      const original = imageElement(assetRoot + design.image + '.webp', design.work + '作品图像');
      original.loading = 'lazy';
      full.append(original);
      if (design.id === 'dada') {
        const detail = document.createElement('span');
        detail.textContent = '作品局部';
        full.append(detail);
      }
      const body = document.createElement('div');
      body.className = 'reference-body';
      const heading = document.createElement('h3');
      heading.textContent = design.work;
        const artist = document.createElement('div');
      artist.className = 'artist';
      artist.textContent = design.artist;
      const analysis = document.createElement('p');
      analysis.textContent = design.analysis;
      const links = document.createElement('div');
      links.className = 'reference-links';
      links.append(makeLink('馆藏原作', design.source));
      if (design.imageSource !== design.source) links.append(makeLink('图像出处', design.imageSource));
      body.append(heading, artist, analysis, links);
      ref.append(full, body);
      $('references').append(ref);

      const row = document.createElement('article');
      row.className = 'rule';
      const ruleHeading = document.createElement('h3');
      ruleHeading.textContent = design.name;
      const idea = document.createElement('p');
      idea.textContent = design.action;
      const steps = document.createElement('p');
      steps.textContent = design.rule;
      const tryIt = makeButton('试试这个手法', 'text-button', () => {
        applyDesign(design.id);
        showTab('compose');
        root.querySelector('.style-card[data-id="' + design.id + '"]').focus();
      });
      row.append(ruleHeading, idea, steps, tryIt);
      $('rules').append(row);
    }
    for (const asset of Collage.library) $('image-credits').append(makeLink(asset.name + ' · 大都会艺术博物馆', asset.source));
  }

  function alphaPreview(image) {
    const ratio = Math.min(1, 160 / Math.max(image.naturalWidth, image.naturalHeight));
    const sample = document.createElement('canvas');
    sample.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    sample.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = sample.getContext('2d', {willReadFrequently: true});
    ctx.drawImage(image, 0, 0, sample.width, sample.height);
    const pixels = ctx.getImageData(0, 0, sample.width, sample.height).data;
    return {width: sample.width, height: sample.height, pixels};
  }

  function nextMaterialId(prefix) {
    let id;
    do {
      id = prefix + Collage.uid();
    } while (images.has(id));
    return id;
  }

  async function prepareMaterial(record) {
    signal.throwIfAborted();
    if (images.has(record.id)) return images.get(record.id);
    const src = URL.createObjectURL(record.blob);
    try {
      const image = await loadImage(src);
      signal.throwIfAborted();
      const asset = {id: record.id, name: record.name, kind: record.kind, blob:record.blob, src, image, uploaded: true};
      if (asset.kind === 'cutout') asset.alpha = alphaPreview(image);
      if (images.has(asset.id)) {
        URL.revokeObjectURL(src);
        return images.get(asset.id);
      }
      images.set(asset.id, asset);
      return asset;
    } catch (error) {
      URL.revokeObjectURL(src);
      throw error;
    }
  }

  function cutoutPhoto() {
    const sourceFor = layer => {
      const asset = images.get(layer?.asset);
      return asset?.kind === 'source' ? asset : undefined;
    };
    return sourceFor(currentLayer()) || sourceFor(state.layers.findLast(sourceFor));
  }

  async function useMaterials(records, {append = false} = {}) {
    if (!ready) await loaded;
    if (!records.length) return 0;
    if (records.length > MAX_UPLOADS) throw new Error('一次最多可拼贴 ' + MAX_UPLOADS + ' 张素材。');
    const materials = await Promise.all(records.map(prepareMaterial));
    signal.throwIfAborted();
    if (saving) throw new Error('作品正在保存，请稍后添加素材。');
    const ids = materials.map(asset => asset.id);
    const combined = [...new Set([...state.uploads, ...ids])];
    if (append && combined.length > MAX_UPLOADS) {
      throw new Error('画布最多使用 ' + MAX_UPLOADS + ' 张素材，请先在素材盘移除几张。');
    }
    edit(() => {
      state.example = false;
      if(((append&&activeTab==='compose'&&!glyph.hidden)||(!append&&gridPlan()))&&materials.every(a=>a.kind==='source')){
        state.uploads=append?combined:ids;
        buildGrid(gridPlan()||essayDefaults,false);
        return;
      }
      if(((append&&activeTab==='compose'&&!trip.hidden)||(!append&&tripPlan()))&&materials.every(a=>a.kind==='source')){
        applyTrip({...tripOptions(),photo:ids[0],focusX:50,focusY:50},append?combined:ids);
        return;
      }
      if(append&&activeTab==='compose'&&!artPanel.hidden&&materials.every(a=>a.kind==='source')){
        state.uploads=combined;
        const photos=artSources();
        buildArt(photos,settingsFor(photos));
        return;
      }
      if (append) {
        state.uploads = combined;
        for (const [index, asset] of materials.entries()) {
          const offset = index * 49;
          const layer = Collage.photo(asset, (state.regionCount > 1 ? 1200 : 553) + offset % 270, 351 + offset % 205, 422, 325,
            {mask: 'rect', fit: 'contain', rotation: (index % 3 - 1) * 7});
          state.layers.push(layer);
          selectedId = layer.id;
        }
        showTab('layers');
        return;
      }
      if (state.montage) {
        const settings = {...state.montage,useUploads:true};
        composeMontage(settings,ids);
        setMontageControls(settings);
        showTab('layers');
        return;
      }
      const design = styleById.get(state.journal ? 'field-notes' : state.style === smartDesign.id || tripPlan() ? 'dada' : state.style);
      state.style = design.id;
      state.journal = null;
      state.uploads = ids;
      state.layers = buildDesign(design, materials, 3049, state.variation);
      state.flat = Boolean(design.group);
      state.bg = design.background;
      selectedId = null;
      showTab('compose');
    }, append ? '已将 ' + ids.length + ' 张素材添加到画布。' : '已用选中的 ' + ids.length + ' 张素材生成拼贴。');
    revealStudio();
    return ids.length;
  }

  function pickReplacement() {
    const current = currentLayer();
    if (current?.kind !== 'photo') return;
    pendingReplacement = {id: current.id, asset: current.asset};
    $('layer-image-input').click();
  }

  async function replaceLayer(event) {
    const target = pendingReplacement;
    pendingReplacement = null;
    const [file] = event.target.files;
    event.target.value = '';
    if (!file || !target) return;
    if (file.size > 32 * 1024 * 1024) {
      notice('请选择 32 MB 以内的图片。');
      return;
    }
    try {
      const record = {id:nextMaterialId('replacement-'), kind:'source', name:file.name || '替换图片', blob:file};
      const asset = await prepareMaterial(record);
      const layer = state.layers.find(item => item.id === target.id && item.asset === target.asset);
      if (!layer) {
        images.delete(asset.id);
        URL.revokeObjectURL(asset.src);
        return;
      }
      const replaceChosenHero = $('journal-hero').value === target.asset;
      const alpha = alphaPreview(asset.image);
      const hasTransparency = alpha.pixels.some((value, index) => index % 4 === 3 && value < 32);
      edit(() => {
        if(gridPlan() && layer.gridPart && !state.uploads.includes(asset.id)){
          const others=state.layers.some(l=>l!==layer && l.asset===target.asset);
          const kept=state.uploads.filter(id=>id!==target.asset||others);
          if(kept.length<MAX_UPLOADS)state.uploads=[...kept,asset.id];
        }
        if(layer.travelRole==='photo'&&tripPlan()){
          applyTrip({...tripPlan(),photo:asset.id},[...new Set([...state.uploads.filter(id=>id!==target.asset),asset.id])]);
        }
        if(layer.dishInk){
          Object.assign(layer.dishInk,studyDish(asset.image));
          state.uploads=[...new Set([...state.uploads.filter(id=>id!==target.asset),asset.id])];
        }
        layer.asset = asset.id;
        delete layer.windowUV;
        delete layer.artUV;
        delete layer.gridFrame;
        if(!hasTransparency){delete layer.paperEdge;delete layer.asciiEdge;}
        if (state.journal?.photos.includes(target.asset) && layer.journalRole === 'photo-' + target.asset) {
          state.journal.photos = state.journal.photos.map(id => id === target.asset ? asset.id : id);
          if (state.journal.hero === target.asset) state.journal.hero = asset.id;
          state.uploads = [...new Set([...state.uploads.filter(id => id !== target.asset), asset.id])];
          for (const piece of state.layers) {
            if (piece.journalRole === 'edge-' + target.asset) piece.journalRole = 'edge-' + asset.id;
          }
          layer.journalRole = 'photo-' + asset.id;
        }
        layer.name = layer.slot ? layer.slot + ' · ' + asset.name : asset.name;
        if (hasTransparency) {
          asset.kind = 'cutout';
          asset.alpha = alpha;
        }
        state.example = false;
      }, '已替换图片，原图层的位置和裁切保留。');
      if (replaceChosenHero && state.journal?.photos.includes(asset.id)) $('journal-hero').value = asset.id;
    } catch {
      notice('无法读取这张图片，请换一张 JPG、PNG 或 WebP。');
    }
  }

  function journalSources() {
    return state.journal?.photos ?? lastJournalPhotos;
  }

  function syncJournalControls() {
    const ids = journalSources();
    const hero = $('journal-hero');
    const selection = hero.value;
    if (hero.dataset.sources !== ids.join(',')) {
      hero.dataset.sources = ids.join(',');
      hero.replaceChildren(new Option('自动选择', 'auto'),
        ...ids.map(id => new Option(images.get(id)?.name || id, id)));
      hero.value = ids.includes(selection) ? selection : 'auto';
    }
    $('journal-regenerate').disabled = journalBusy;
  }

  function setJournalStatus(text) {
    $('journal-status').textContent = text;
  }

  function openStudio() {
    revealStudio();
  }

  function updateLayer(layer, key, value) {
    layer[key] = value;
    if(key==='text' && gridPlan() && layer.gridCaption)gridPlan().caption=value;
    if(key==='text'&&gridPlan()?.mode==='essay'&&layer.essayNote){
      const plan=gridPlan();
      plan.copy={...plan.copy,[layer.essayNote]:value};
    }
    if (key==='text' && tripPlan() && layer.travelRole) {
      const role=layer.travelRole;
      if(role==='caption')tripPlan().customCaption=true;
      if(role==='title')tripPlan().latin=value.replace(/\.$/,'');
      else if(['caption','local','left','right','from','route'].includes(role))tripPlan()[role]=value.replaceAll('\n','');
    }
    if (layer.journalRole) {
      layer.journalEdits ??= {};
      layer.journalEdits[key] = value;
    }
  }

  function applyJournal(ids, options = {}) {
    const {example = false, preserve = false, seed = Date.now(), reveal = true} = options;
    const settings = {layout: $('journal-layout').value, density: $('journal-density').value,
      hero: $('journal-hero').value, print: $('journal-print').value};
    const assets = ids.map(id => images.get(id));
    if (assets.some(asset => !asset?.image)) {
      setJournalStatus('照片还在载入，请稍后再试。');
      return;
    }
    assets.forEach(asset => { asset.journal ??= JournalArt.measure(asset.image); });
    const plan = JournalArt.compose(assets, settings, seed);
    edit(() => {
      const existing = preserve && state.journal;
      const previous = existing ? new Map(state.layers.map(layer => [layer.journalRole, layer.journalEdits])) : new Map();
      const extras = existing ? state.layers.filter(layer => layer.journalManual) : [];
      const layers = plan.layers.map(layer => {
        const saved = previous.get(layer.journalRole);
        if (!saved) return layer;
        const adjusted = normalizeCropMark({...layer, ...saved, journalEdits:{...saved}});
        if (adjusted.kind === 'mark' && saved.pattern) {
          const choices = adjusted.markGroup === 'edge' ? JournalMarks.edge : JournalMarks.fill;
          adjusted.name = markName(adjusted.markGroup, choices.find(item => item.id === saved.pattern)?.name || layer.name);
        }
        if (adjusted.kind === 'type' && saved.text) adjusted.name = saved.text;
        return adjusted;
      });
      state = {
        ...state, style: JournalArt.design.id, aspect: 'journal', flat:true, bg:plan.background, montage:null,
        uploads: ids.filter(id => images.get(id).uploaded), layers:[...layers, ...extras],
        example, journal:{photos:[...ids],profile:plan.profile,hero:plan.hero}
      };
      selectedId = null;
      showTab('layers');
    }, '点击虚线文字框修改文案，或在图层面板替换照片、印纹和字体。');
    void loadJournalFonts().then(enqueuePaint);
    setJournalStatus((example ? '样例' : '已排版 ' + ids.length + ' 张照片') + ' · ' + JournalArt.labels[plan.profile]);
    if (reveal) openStudio();
  }

  async function loadJournalExample(layout = 'banner') {
    if (!ready) await loaded;
    $('journal-layout').value = layout;
    $('journal-hero').value = 'auto';
    const sample = JournalArt.examples[layout];
    await loadAssets(sample.ids);
    if (signal.aborted) return;
    applyJournal(sample.ids, {example:true, seed:sample.seed});
  }

  function regenerateJournal() {
    const sources = inputs ? state.uploads : journalSources();
    if (inputs && (sources.length < 2 || sources.length > 5)) {
      setJournalStatus(sources.length < 2 ? '还需要照片。手记至少需要两张。' : '手记自动排版支持 2–5 张照片。');
      return;
    }
    if (!sources.length) {
      loadJournalExample($('journal-layout').value === 'auto' ? 'banner' : $('journal-layout').value);
      return;
    }
    applyJournal(sources, {example:state.journal ? state.example : false, preserve:true});
  }

  async function loadJournalFiles(files) {
    const items = Array.from(files);
    if (!items.length || journalBusy) return;
    if (items.length < 2 || items.length > 5) {
      setJournalStatus('每次请选择 2–5 张照片。');
      return;
    }
    if (items.some(file => !file.size || file.size > 32 * 1024 * 1024)) {
      setJournalStatus('请选择可读取的图片，单张大小需在 32 MB 以内。');
      return;
    }
    journalBusy = true;
    syncJournalControls();
    $('journal-pick').disabled = true;
    setJournalStatus('正在读取照片并安排主景、文字和印纹…');
    const added = [];
    try {
      if (!ready) await loaded;
      for (const [index, file] of items.entries()) {
        const record = {id:nextMaterialId('journal-photo-'), kind:'source',
          name:file.name || '照片 ' + (index+1), blob:file};
        const material = await prepareMaterial(record);
        added.push(material.id);
      }
      $('journal-hero').value = 'auto';
      applyJournal(added);
      lastJournalPhotos = [...added];
    } catch (error) {
      for (const id of added) {
        URL.revokeObjectURL(images.get(id).src);
        images.delete(id);
      }
      setJournalStatus('照片读取失败，请尝试重新选择 JPG、PNG 或 WebP。');
    } finally {
      journalBusy = false;
      $('journal-pick').disabled = false;
      syncJournalControls();
    }
  }

  function markName(group, name) {
    return (group === 'edge' ? '破边 · ' : '填充 · ') + name;
  }

  function normalizeCropMark(layer) {
    if (layer.kind !== 'mark' || layer.markGroup === 'fill' || !JournalMarks.isCrop(layer.pattern)) return layer;
    const style = JournalMarks.fill.find(item => item.id === layer.pattern);
    return {...layer, markGroup:'fill', name:markName('fill',style.name)};
  }

  function placeCropMark(layer) {
    const photo = state.layers.find(item => item.id === cropTarget && item.kind === 'photo' && !item.hidden)
      || state.layers.findLast(item => item.kind === 'photo' && !item.hidden);
    const direction = layer.pattern === 'crop-left' ? -1 : 1;
    const [width,height] = Renderer.sizes[state.aspect];
    const scale = Math.min(width/1200,height/800);
    const box = photo ? Renderer.placement(photo,width,height) : null;
    let photoWidth = box?.w ?? 440*scale;
    let photoHeight = box?.h ?? 310*scale;
    const image = images.get(photo?.asset)?.image;
    if (box && image && photo.fit === 'contain') {
      const [dw,dh] = Renderer.photoDimensions(image,photo,box.contentW,box.contentH);
      photoWidth = dw*box.sx;
      photoHeight = dh*box.sy;
    }
    const [w,h] = JournalArt.cropSize(photoWidth/scale,photoHeight/scale);
    const patch = {w,h,scale:100,scaleX:1,scaleY:1,rotation:photo?.rotation ?? 0};
    if (box) {
      const dx = direction*photoWidth/2, dy = direction*photoHeight/2;
      const sin = Math.sin(box.angle), cos = Math.cos(box.angle);
      patch.x = (box.x+dx*cos-dy*sin)*1200/width;
      patch.y = (box.y+dx*sin+dy*cos)*800/height;
    } else {
      patch.x = layer.x+direction*w*.63;
      patch.y = layer.y+direction*h*.58;
    }
    for (const [key,value] of Object.entries(patch)) updateLayer(layer,key,value);
  }

  function addJournalElement(group) {
    const layer = JournalArt.manual(group, sequence++);
    if (group === 'fill') {
      const current = currentLayer();
      if (current?.kind === 'photo') cropTarget = current.id;
      else if (current?.markGroup !== 'fill') cropTarget = null;
    }
    if (JournalMarks.isCrop(layer.pattern)) placeCropMark(layer);
    if (group !== 'type') layer.name = markName(group, layer.name);
    edit(() => {
      state.layers.push(layer);
      selectedId = layer.id;
      showTab('layers');
    });
    if (group === 'type') {
      void loadJournalFonts().then(enqueuePaint);
      $('layer-text').focus();
      $('layer-text').select();
    }
  }

  async function queueFiles(files) {
    const selectedFiles = Array.from(files);
    if (!selectedFiles.length) return;
    if (selectedFiles.some(file => (file.type && !file.type.startsWith('image/')) || !file.size || file.size > 32 * 1024 * 1024)) {
      notice('请选择 32 MB 以内的图片。');
      return;
    }
    if (activeTab==='compose' && solo.open && !solo.hidden &&
        ((theme.key==='food' && inkMode && state.layers.some(l=>l.dishInk)) ||
         (theme===general && state.journalPlan?.theme==='general' && state.style===smartDesign.id))) {
      return importSolo(selectedFiles);
    }
    const records = selectedFiles.map(file => ({
      id:crypto.randomUUID(), name:file.name, kind:'source', blob:file
    }));
    try {
      await useMaterials(records, {append:true});
    } catch (error) {
      if (!signal.aborted) notice(error.message || '无法导入这组照片。');
    }
  }

  async function loadArtworkFonts(layers) {
    const textLayers = layers.filter(layer => layer.kind === 'type');
    if(layers.some(l=>l.gridCut))await prepareGridFont(gridPlan()?.mode);
    if (!textLayers.length) return;
    const requests = textLayers.flatMap(layer => {
      const font = JournalArt.fonts.find(item => item.id === layer.font);
      return font?.siteFace && document.fonts
        ? [document.fonts.load(`${font.weight} 16px "${font.siteFace}"`, layer.text)]
        : [];
    });
    await Promise.allSettled([loadJournalFonts(), ...requests]);
  }

  function arrangeLayer(step) {
    const current = currentLayer();
    if (!current) return;
    const index = state.layers.indexOf(current);
    const next = index + step;
    if (next < 0 || next >= state.layers.length) return;
    edit(() => {
      [state.layers[index], state.layers[next]] = [state.layers[next], state.layers[index]];
    });
  }

  function deleteLayer() {
    if (!currentLayer()) return;
    edit(() => {
      const role=currentLayer().travelRole;
      if(tripPlan()&&['front','photo'].includes(role)){
        tripPending=null;
        tripPlan().depth=false;
        state.layers=state.layers.filter(l=>l.travelRole!=='front');
      }
      state.layers = state.layers.filter(layer => layer.id !== selectedId);
      selectedId = null;
    }, '已删除图层。');
  }

  function finishFilter() {
    if (!filterEdit) return;
    checkpoint(filterEdit);
    filterEdit = null;
    $('undo').disabled = false;
    $('redo').disabled = true;
  }

  function rangeLayer(key) {
    $(key).addEventListener('input', event => {
      const layer = currentLayer();
      if (!layer) return;
      filterEdit ??= structuredClone(state);
      updateLayer(layer, key, Number(event.target.value));
      $(key + '-value').textContent = event.target.value + (key === 'rotation' ? '°' : '%');
      enqueuePaint();
    });
    $(key).addEventListener('change', finishFilter);
    $(key).addEventListener('blur', finishFilter);
  }

  const transformFields = {
    rotation: {key:'rotation', factor:() => 1},
    scale: {key:'scale', factor:() => 1},
    'width-scale': {key:'scaleX', factor:layer => layer.scale},
    'height-scale': {key:'scaleY', factor:layer => layer.scale}
  };

  function transformValues(layer) {
    for (const [id,{key,factor}] of Object.entries(transformFields)) {
      const value = (layer[key] ?? 1) * factor(layer);
      const displayed = Number(value.toPrecision(10));
      $(id).value = displayed;
      $(id+'-value').textContent = displayed + (id==='rotation'?'°':'%');
    }
  }

  function updateTransformValue(id) {
    const layer = currentLayer();
    if (!layer) return;
    const {key,factor} = transformFields[id];
    const field = $(id);
    const value = field.valueAsNumber / factor(layer);
    if (!Number.isFinite(value) || (key!=='rotation' && value<=0)) {
      transformValues(layer);
      notice('请输入有效数值。缩放比例需要大于零。');
      return;
    }
    edit(() => { updateLayer(layer, key, value); });
  }

  function clearDropCue() {
    dropCue?.classList.remove('is-drop-before','is-drop-after');
    dropCue=null;
  }

  function showDropCue(item, event) {
    clearDropCue();
    if (!item) return;
    const bounds=item.getBoundingClientRect();
    const above=event.clientY < bounds.top+bounds.height/2;
    item.classList.add(above?'is-drop-before':'is-drop-after');
    dropCue=item;
    return {id:Number(item.dataset.layer),above};
  }

  function reorderLayer(sourceId,targetId,above) {
    const from=state.layers.findIndex(layer=>layer.id===sourceId);
    const target=state.layers.findIndex(layer=>layer.id===targetId);
    if (from<0 || target<0 || from===target) return;
    const next=target+Number(above)-Number(from<target);
    if (next===from) return;
    edit(()=>{
      const [layer]=state.layers.splice(from,1);
      state.layers.splice(next,0,layer);
      selectedId=sourceId;
    },'已调整图层顺序。');
  }

  function bindReorderGrip(handle,layerId) {
    handle.addEventListener('pointerdown',event=>{
      if (event.button!==0 || reorderDrag || transformDrag || brushDraft) return;
      event.preventDefault();
      handle.focus({preventScroll:true});
      reorderDrag={layerId,pointerId:event.pointerId,target:null};
      handle.setPointerCapture?.(event.pointerId);
    });
    handle.addEventListener('pointermove',event=>{
      if (reorderDrag?.pointerId!==event.pointerId) return;
      const item=(root.elementFromPoint?.(event.clientX,event.clientY) ?? document.elementFromPoint(event.clientX,event.clientY))?.closest('#layer-list li')?.querySelector('.layer-item');
      reorderDrag.target=showDropCue(item,event);
    });
    const end=(event,cancel=false)=>{
      if (reorderDrag?.pointerId!==event.pointerId) return;
      const {target}=reorderDrag;
      reorderDrag=null;
      clearDropCue();
      if (target&&!cancel) reorderLayer(layerId,target.id,target.above);
    };
    handle.addEventListener('pointerup',end);
    handle.addEventListener('pointercancel',event=>end(event,true));
    handle.addEventListener('lostpointercapture',event=>end(event,true));
    handle.addEventListener('keydown',event=>{
      if (event.key!=='ArrowUp'&&event.key!=='ArrowDown') return;
      event.preventDefault();
      const index=state.layers.findIndex(layer=>layer.id===layerId);
      const above=event.key==='ArrowUp';
      const target=state.layers[index+(above?1:-1)];
      if (target) {
        reorderLayer(layerId,target.id,above);
        $('layer-list').querySelector('[data-reorder-layer="'+layerId+'"]')?.focus();
      }
    });
  }

  function positionTransformOverlay(layer) {
    const overlay = $('transform-overlay');
    if (!layer || layer.hidden || layer.detailAlpha===0 || brushMode || pathDrawing) {
      overlay.hidden = true;
      return;
    }
    const canvasRect = canvas.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const box = Renderer.placement(layer,...Renderer.sizes[state.aspect]);
    if (!(canvasRect.width && canvasRect.height && stageRect.width && stageRect.height &&
      [box.x, box.y, box.w, box.h].every(Number.isFinite) && box.w>0 && box.h>0)) {
      overlay.hidden = true;
      return;
    }
    const sin=Math.sin(box.angle);
    const cos=Math.cos(box.angle);
    const halfWidth=(Math.abs(box.w*cos)+Math.abs(box.h*sin))/2;
    const halfHeight=(Math.abs(box.w*sin)+Math.abs(box.h*cos))/2;
    if (box.x+halfWidth<=0 || box.x-halfWidth>=canvas.width ||
        box.y+halfHeight<=0 || box.y-halfHeight>=canvas.height) {
      overlay.hidden=true;
      return;
    }
    const sx=canvasRect.width/canvas.width;
    const sy=canvasRect.height/canvas.height;
    const baseX=canvasRect.left-stageRect.left;
    const baseY=canvasRect.top-stageRect.top;
    const project=([x,y])=>[baseX+x*sx,baseY+y*sy];
    const [cx,cy]=project([box.x,box.y]);
    const outline=$('transform-outline');
    outline.style.left=(cx-box.w*sx/2)+'px';
    outline.style.top=(cy-box.h*sy/2)+'px';
    outline.style.width=box.w*sx+'px';
    outline.style.height=box.h*sy+'px';
    outline.style.transform='rotate('+box.angle+'rad)';
    const points=LayerTransform.points(box);
    const marks=[
      ['resize',project(points.resize),[0,0]],
      ['rotate',project(points.rotate),[sin*22,-cos*22]]
    ];
    const extendable=JournalMarks.canExtend(layer);
    $('transform-tape').hidden=!extendable;
    if (extendable) {
      const label={tape:'沿长轴拉伸胶带',seam:'沿长轴延长虚线','slash-seam':'沿长轴延长斜线'}[layer.pattern];
      $('transform-tape').title=label;
      $('transform-tape').setAttribute('aria-label',label);
      marks.push(['tape',project(points.tape),[cos*25,sin*25]]);
    }
    const inset=22;
    const clamp=(value,max)=>Math.max(inset,Math.min(Math.max(inset,max-inset),value));
    const placed=[];
    for (const [key,[x,y],[dx,dy]] of marks) {
      const preferred=[clamp(x+dx,stageRect.width),clamp(y+dy,stageRect.height)];
      const alternatives=[[0,0],[0,-45],[0,45],[-45,0],[45,0],[-45,-45],[45,45]];
      const point=alternatives.map(([a,b])=>[clamp(preferred[0]+a,stageRect.width),clamp(preferred[1]+b,stageRect.height)])
        .find(candidate=>placed.every(previous=>Math.hypot(candidate[0]-previous[0],candidate[1]-previous[1])>=42)) || preferred;
      placed.push(point);
      const button=$('transform-'+key);
      button.style.left=point[0]+'px';
      button.style.top=point[1]+'px';
      if (key==='tape') {
        button.querySelector('svg').style.transform='rotate('+box.angle+'rad)';
        const axis=(Math.round(box.angle/(Math.PI/4))+8)%4;
        button.style.cursor=['ew-resize','nwse-resize','ns-resize','nesw-resize'][axis];
      }
    }
    overlay.hidden=false;
  }

  function useTransformPatch(layer,patch) {
    if (Object.values(patch).some(value=>!Number.isFinite(value))) return false;
    if (Object.entries(patch).every(([key,value])=>(layer[key] ?? 1)===value)) return false;
    for (const [key,value] of Object.entries(patch)) {
      if (key==='x' || key==='y') layer[key]=value;
      else updateLayer(layer,key,value);
    }
    return true;
  }

  function startTransform(event,handle) {
    const layer=currentLayer();
    if (!ready || !layer || brushMode || drag || transformDrag || event.button!==0) return;
    event.preventDefault();
    finishFilter();
    const [width,height]=Renderer.sizes[state.aspect];
    const box=Renderer.placement(layer,width,height);
    const point=canvasPoint(event);
    const session=LayerTransform.begin({layer,box,handle,point,width,height});
    transformDrag={layer,session,pointerId:event.pointerId,before:structuredClone(state),changed:false};
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function moveTransform(event) {
    const gesture=transformDrag;
    if (!gesture || gesture.pointerId!==event.pointerId || !state.layers.includes(gesture.layer)) return;
    const lock=$('transform-lock').checked!==Boolean(event.shiftKey);
    const patch=LayerTransform.update(gesture.session,canvasPoint(event),{lock});
    if (useTransformPatch(gesture.layer,patch)) {
      gesture.changed=true;
      transformValues(gesture.layer);
      enqueuePaint();
    }
  }

  function endTransform(event,cancel=false) {
    const gesture=transformDrag;
    if (!gesture || (event && gesture.pointerId!==event.pointerId)) return;
    if (event && event.type==='pointerup' && !cancel) moveTransform(event);
    transformDrag=null;
    if (!state.layers.includes(gesture.layer)) return;
    if (cancel) state=gesture.before;
    else if (gesture.changed) checkpoint(gesture.before);
    render();
  }

  function handleKey(event,handle) {
    const layer=currentLayer();
    const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[event.key];
    if (!layer || !delta) return;
    event.preventDefault();
    const step=event.shiftKey?15:1;
    if (handle==='rotate') {
      edit(()=>{updateLayer(layer,'rotation',layer.rotation+delta*step);});
      return;
    }
    const [width,height]=Renderer.sizes[state.aspect];
    const box=Renderer.placement(layer,width,height);
    const point=LayerTransform.points(box)[handle];
    const session=LayerTransform.begin({layer,box,handle,point,width,height});
    const lock=$('transform-lock').checked;
    const dw=(handle==='tape' || lock || event.key==='ArrowLeft' || event.key==='ArrowRight') ? box.w*.05*delta*step:0;
    const dh=handle==='resize' && (lock || event.key==='ArrowDown' || event.key==='ArrowUp') ? box.h*.05*delta*step:0;
    const cos=Math.cos(box.angle);
    const sin=Math.sin(box.angle);
    const patch=LayerTransform.update(session,[point[0]+dw*cos-dh*sin,point[1]+dw*sin+dh*cos],{lock});
    edit(()=>{useTransformPatch(layer,patch);});
  }

  const penMenu=$('brush-style'), penColor=$('brush-color');
  let ordinaryColor=penColor.value,previousStyle=penMenu.value;
  for(const [id,[label]] of trailPens)if(id!=='table-gold')penMenu.add(new Option(label,id));

  function syncPenSelection(){
    for(const button of $('material-list').querySelectorAll('[data-stock^="table-"]')){
      const on=brushMode&&button.dataset.stock===penMenu.value;
      button.setAttribute('aria-pressed',String(on));
      button.style.borderColor=on?'var(--accent)':'';
    }
  }
  function choosePen(){
    const id=penMenu.value,pen=trailPens.get(id);
    const stamp=motifs.has(id)&&!pen;
    if(!motifs.has(previousStyle))ordinaryColor=penColor.value;
    penColor.parentElement.hidden=stamp;
    if(pen)penColor.value=pen[1];
    else if(!stamp)penColor.value=ordinaryColor;
    if(stamp)void loadAssets([id]).then(enqueuePaint);
    previousStyle=id;
    syncPenSelection();
  }
  penMenu.addEventListener('change',choosePen);

  function activateMotif(asset){
    if(!ready||saving||transformDrag||brushDraft)return;
    if(!trailPens.has(asset.id)){
      penMenu.querySelector('option[data-stamp]')?.remove();
      const option=new Option(asset.name,asset.id);
      option.dataset.stamp='';penMenu.add(option);
    }
    penMenu.value=asset.id;
    choosePen();
    toggleBrush(true);
    if(canvas.getBoundingClientRect().bottom<100||canvas.getBoundingClientRect().top>innerHeight-100)
      canvas.scrollIntoView({block:'center'});
  }

  function toggleBrush(enabled) {
    if(enabled)cancelArea();
    if (enabled && pathDrawing) toggleTextPath(false);
    brushMode=enabled;
    stage.classList.toggle('is-drawing',enabled);
    $('tool-brush').setAttribute('aria-pressed',String(enabled));
    $('brush-options').hidden=!enabled;
    if (!enabled) brushDraft=null;
    syncPenSelection();
    notice(enabled ? '在画布上画线，完成后再次点画笔或按 Esc。' : '已切回图层编辑。');
    enqueuePaint();
  }

  function addTapeLayer() {
    if (!ready) return;
    if (brushMode) toggleBrush(false);
    const mark=JournalArt.manual('edge',JournalMarks.edge.findIndex(pattern=>pattern.id==='tape'));
    const layer={...mark,name:'胶带 · 撕边',w:310,h:46,rotation:-8,opacity:88};
    edit(()=>{
      state.layers.push(layer);
      selectedId=layer.id;
      showTab('layers');
    },'拖动胶带右侧长轴手柄，沿胶带方向延长。');
  }

  function appendBrushSamples(event) {
    const samples=event.getCoalescedEvents?.() || [];
    for (const entry of (samples.length?samples:[event])) {
      const [x,y]=canvasPoint(entry);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const previous=brushDraft.samples.at(-1);
      if (previous && Math.hypot(previous.x-x,previous.y-y)<.32) continue;
      brushDraft.samples.push({x,y,pressure:entry.pressure,pointerType:event.pointerType});
    }
  }

  function startBrush(event) {
    if (!ready || brushDraft || event.button!==0) return;
    const size=$('brush-size').valueAsNumber;
    if (!(size>0&&Number.isFinite(size))) {
      notice('请输入大于零的笔宽。');
      return;
    }
    const settings={style:$('brush-style').value,color:$('brush-color').value,size,id:Collage.uid()};
    brushDraft={pointerId:event.pointerId,settings,samples:[]};
    appendBrushSamples(event);
    canvas.setPointerCapture?.(event.pointerId);
    enqueuePaint();
  }

  function moveBrush(event) {
    if (!brushDraft || brushDraft.pointerId!==event.pointerId) return;
    appendBrushSamples(event);
    enqueuePaint();
  }

  function endBrush(event,cancel=false) {
    if (!brushDraft || brushDraft.pointerId!==event.pointerId) return;
    if (!cancel) appendBrushSamples(event);
    const {samples,settings}=brushDraft;
    brushDraft=null;
    const layer=cancel?null:BrushArt.create(samples,...Renderer.sizes[state.aspect],settings);
    if (layer) {
      layer.journalManual=true;
      edit(()=>{
        state.layers.push(layer);
        selectedId=layer.id;
        showTab('layers');
      },layer.asset?'已添加图案笔迹。退出画笔即可缩放和旋转。':'已添加笔刷笔迹。退出画笔即可缩放、旋转和改色。');
    } else enqueuePaint();
  }

  function updateVariation(event) {
    state.variation = Number(event.target.value);
    $('variation-value').value = event.target.value + '%';
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return [(event.clientX - rect.left) * canvas.width / rect.width, (event.clientY - rect.top) * canvas.height / rect.height];
  }

  function toggleTextPath(enabled) {
    if (!enabled && pathDrawing) notice('已退出文字路径绘制。');
    pathDrawing = enabled;
    if (!enabled) pathDraft = null;
    stage.classList.toggle('is-drawing',enabled || brushMode);
    const button = $('text-path-edit');
    button.setAttribute('aria-pressed',String(enabled));
    button.textContent = enabled ? '取消绘制' : '绘制文字路径';
    if (enabled) notice('在画布上按住拖动，按阅读方向画出文字路径。松开即可排字。');
    enqueuePaint();
  }

  function addPathSamples(event) {
    const {points} = pathDraft;
    for (const sample of event.getCoalescedEvents?.() || []) append(sample);
    append(event);

    function append(sample) {
      const [x,y] = canvasPoint(sample);
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      const previous = points.at(-1);
      if (previous && Math.hypot(x-previous[0],y-previous[1]) < pathDraft.spacing) return;
      points.push([x,y]);
      if (points.length >= 720) {
        for (let i=1; i<360; i++) points[i]=points[i*2];
        points.length=360;
        pathDraft.spacing *= 2;
      }
    }
    enqueuePaint();
  }

  function finishTextPath(event,cancel) {
    if (pathDraft.pointerId !== event.pointerId) return;
    if (!cancel) addPathSamples(event);
    const {points,layer} = pathDraft;
    pathDraft = null;
    if (cancel || points.length < 2 || !state.layers.includes(layer)) {
      enqueuePaint();
      return;
    }
    const [width,height] = Renderer.sizes[state.aspect];
    const scale = Math.min(width/1200,height/800);
    const oldBox = Renderer.placement(layer,width,height);
    const fontHeight = layer.textPath ? oldBox.h*layer.pathTextHeight : oldBox.h/layer.text.split('\n').length;
    const xs = points.map(([x]) => x), ys = points.map(([,y]) => y);
    const left = Math.min(...xs), right = Math.max(...xs);
    const top = Math.min(...ys), bottom = Math.max(...ys);
    const x = (left+right)/2, y = (top+bottom)/2;
    const w = right-left+fontHeight*2, h = bottom-top+fontHeight*2;
    toggleTextPath(false);
    edit(() => {
      const changes = {x:x*1200/width,y:y*800/height,w:w/scale,h:h/scale,rotation:0,scale:100,scaleX:1,scaleY:1,
        mask:'rect',curve:0,curvePath:null,font:'zh-brush',pathTextHeight:fontHeight/h,
        textPath:points.map(([px,py]) => [(px-x)/w,(py-y)/h])};
      for (const [key,value] of Object.entries(changes)) updateLayer(layer,key,value);
    },'已沿路径排字。可以修改文字、移动图层或重新绘制路径。');
  }

  function startDrag(event) {
    if (!ready || drag || transformDrag || event.button !== 0) return;
    if(areaMode){
      if(areaDrag)return;
      if(areaMode==='edit'){
        selectedArea=hitArea(event);
        areaControls();showAreas();
        if(!selectedArea)return;
      }
      canvas.focus({preventScroll:true});
      areaDrag={id:event.pointerId,start:areaPoint(event)};
      canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (pathDrawing) {
      if (pathDraft) return;
      const spacing = Math.max(1, 2*canvas.width/canvas.getBoundingClientRect().width);
      pathDraft = {pointerId:event.pointerId,layer:currentLayer(),points:[],spacing};
      addPathSamples(event);
      canvas.setPointerCapture?.(event.pointerId);
      return;
    }
    if (brushMode) {
      startBrush(event);
      return;
    }
    const [x, y] = canvasPoint(event);
    const layer = Renderer.hitTest(canvas.getContext('2d'), state, x, y, images);
    chooseLayer(layer?.id ?? null, false);
    if (!layer) return;
    drag = {
      pointerId: event.pointerId, layer, startX: x, startY: y,
      x: layer.x, y: layer.y, moved: false, before: structuredClone(state)
    };
    canvas.setPointerCapture?.(event.pointerId);
    canvas.classList.add('dragging');
  }

  function moveDrag(event) {
    if(areaDrag){
      if(areaDrag.id===event.pointerId)showAreas(areaRect(event));
      return;
    }
    if(areaMode==='edit'){
      const hit=hitArea(event);
      canvas.style.cursor=hit?.handle?hit.handle+'-resize':hit?'move':'default';
      return;
    }
    if (pathDraft?.pointerId===event.pointerId) {
      addPathSamples(event);
      return;
    }
    if (brushMode) {
      moveBrush(event);
      return;
    }
    if (!drag || drag.pointerId !== event.pointerId) return;
    const [x, y] = canvasPoint(event);
    const [width, height] = Renderer.sizes[state.aspect];
    const dx = (x - drag.startX) * 1200 / width;
    const dy = (y - drag.startY) * 800 / height;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
    drag.moved = true;
    if (Number.isFinite(drag.x+dx)) drag.layer.x=drag.x+dx;
    if (Number.isFinite(drag.y+dy)) drag.layer.y=drag.y+dy;
    enqueuePaint();
  }

  function endDrag(event, cancel = false) {
    if(areaDrag)return finishArea(event,cancel);
    if (pathDraft) {
      finishTextPath(event,cancel);
      return;
    }
    if (brushDraft) {
      endBrush(event,cancel);
      return;
    }
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (cancel) {
      drag.layer.x = drag.x;
      drag.layer.y = drag.y;
    } else if (drag.moved) {
      checkpoint(drag.before);
      $('undo').disabled = false;
      $('redo').disabled = true;
    } else {
      showTab('layers');
    }
    drag = null;
    canvas.classList.remove('dragging');
    enqueuePaint();
  }

  function renderExportSize() {
    const resolution = $('resolution');
    const [w, h] = $('export-area').value === 'whole' ? Renderer.dimensions(state) : Renderer.sizes[state.aspect];
    for (const option of resolution.options) option.disabled = w * h * Number(option.value) ** 2 > MAX_EXPORT_PIXELS;
    if (resolution.selectedOptions[0]?.disabled) {
      resolution.value = [...resolution.options].findLast(option => !option.disabled).value;
    }
    const factor = Number(resolution.value);
    $('export-size').textContent = w * factor + ' × ' + h * factor + ' px';
  }

  function openExport(area = 'whole') {
    if (!ready || saving || !state.layers.length) return;
    $('export-area-row').hidden = state.regionCount === 1;
    $('export-area').value = area;
    renderExportSize();
    $('export-dialog').showModal();
  }

  async function downloadWork() {
    const button = $('download');
    button.disabled = true;
    const name = $('work-title').textContent;
    const type = $('file-format').value;
    const factor = Number($('resolution').value);
    if(tripPlan()&&tripPending)await tripPending.task;
    const scene = structuredClone(state);
    const area = $('export-area').value;
    const region = area === 'whole' ? undefined : Number(area);
    const suffix = region === undefined ? '' : '-选区' + region;
    try {
      const picture = document.createElement('canvas');
      await loadArtworkFonts(scene.layers);
      await loadAssets(scene.layers.map(layer => layer.asset));
      await prepareInk(scene.layers,images);
      signal.throwIfAborted();
      const [width, height] = Renderer.dimensions(scene);
      const renderWhole = width * height * factor ** 2 <= MAX_EXPORT_PIXELS;
      // Crop from the same raster when whole-canvas export is available so edges match exactly.
      Renderer.paint(picture, scene, images, {ratio:factor, region:renderWhole ? undefined : region});
      let output = picture;
      if (renderWhole && region !== undefined && scene.regionCount > 1) {
        const {x, y, width, height} = Renderer.regionBounds(scene, region);
        output = document.createElement('canvas');
        output.width = width * factor;
        output.height = height * factor;
        output.getContext('2d').drawImage(picture, -x * factor, -y * factor);
        picture.width = picture.height = 0;
      }
      const blob = await canvasBlob(output, type === 'png' ? 'image/png' : 'image/jpeg', .94);
      signal.throwIfAborted();
      const link = document.createElement('a');
      link.download = 'FrameLab-' + name + suffix + '.' + type;
      link.href = URL.createObjectURL(blob);
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 12000);
      $('export-dialog').close();
      notice('已生成 ' + type.toUpperCase() + ' 文件。');
    } catch {
      if (!signal.aborted) $('export-size').textContent = '导出失败，请尝试较小的输出尺寸。';
    } finally {
      button.disabled = false;
    }
  }

  const smartPreview = $('journal-smart-preview');
  const smartApply = $('journal-smart-apply');
  const smartNext = $('journal-smart-next');
  const smartStatus = $('journal-smart-status');
  const smartGenerate = $('journal-smart-generate');
  const smartCutout = $('journal-smart-cutout');
  const smartSources = () => state.uploads.map(id=>images.get(id)).filter(asset=>asset?.uploaded && asset.image);
  let smartDraft;

  function smartScene(plan) {
    if(plan.art) return {style:smartDesign.id,aspect:'journal',regionCount:1,bg:'#20251c',flat:true,layers:plan.art,journal:null,montage:null,example:false,journalPlan:plan};
    const box = ([x,y,w,h])=>[(x+w/2)/.75,(y+h/2)/1.5,w/.75,h/.75];
    const mounts = plan.layers.map(({rect:[x,y,w,h]})=>
      Collage.paper('相纸','#faf7ed',...box([x-4,y-4,w+8,h+8])));
    const photos = plan.layers.map(layer=>Collage.photo(images.get(layer.sourceId),...box(layer.rect),{fit:'contain'}));
    if (plan.foreground) photos.push(Collage.photo(images.get(plan.foreground.ref),...box(plan.foreground.rect),
      {journalMatte:true,alphaEdge:0}));
    return {style:smartDesign.id,aspect:'journal',regionCount:1,bg:'#e4ddcf',flat:true,layers:[...mounts,...photos],
      journal:null,montage:null,example:false,journalPlan:plan};
  }

  // Probe the same rotated paths used for pointer selection, including cutout alpha.
  // Text and translucent washes are not opaque occluders.
  function sourcesVisible(plan, photos, repair=false) {
    if (!validStudy(plan,photos)) return false;
    const ctx=document.createElement('canvas').getContext('2d');
    const scene={aspect:'journal',layers:plan.art.filter(l=>l.kind!=='text' && l.opacity>=75)};
    const [w,h]=Renderer.sizes.journal;
    const visible=l=>{
      const box=Renderer.placement(l,w,h);
      const c=Math.cos(box.angle),s=Math.sin(box.angle);
      let hits=0;
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const u=i*box.contentW/8,v=j*box.contentH/8;
        const x=box.x+u*c-v*s,y=box.y+u*s+v*c;
        if(x>=0 && y>=0 && x<w && y<h && Renderer.hitTest(ctx,scene,x,y,images)===l && ++hits>=3)return true;
      }
      return false;
    };
    const seen=p=>scene.layers.some(l=>l.asset===p.id && visible(l));
    if(repair)for(const p of photos.filter(p=>!seen(p))){
      // Move only a fully hidden small inset, along its own rotated paper.
      const l=scene.layers.find(l=>l.asset===p.id && l.w<w*.22 && l.h<h*.22);
      if(!l)continue;
      const {x,y,rotation}=l, angle=rotation*Math.PI/180;
      for(const [a,b] of [[-1,0],[1,0],[0,-1],[-1,-1],[1,-1],[0,-2],[-2,0],[2,0]]){
        l.x=x+1.1*(a*l.w*Math.cos(angle)-b*l.h*Math.sin(angle));
        l.y=y+.55*(a*l.w*Math.sin(angle)+b*l.h*Math.cos(angle));
        if(visible(l)&&validStudy(plan,photos)&&photos.every(seen))break;
        l.x=x;l.y=y;
      }
    }
    return photos.every(seen);
  }

  function showSmart() {
    const {plans,index} = smartDraft;
    smartDraft.scene = smartScene(plans[index]);
    smartPreview.dataset.rule = plans[index].rule; smartPreview.hidden = false;
    smartNext.disabled = plans.length<2;
    smartApply.disabled = false;
    if(activeTab==='compose'&&!smartPreview.closest('details').hidden)smartApply.click();
    const message = plans.length===1 ? '当前照片只有一种合格排版。' : '预览 '+(index+1)+' / '+plans.length;
    smartStatus.textContent = smartDraft.fallback ? '主体提取未通过，已按完整照片重新排版。 '+message
      : plans[index].foreground ? '已添加独立主体图层。 '+message : plans[index].art ? (plans[index].name||'素材盘配图')+' · '+message : message;
  }

  function clearSmart(message) {
    smartDraft = undefined;
    smartPreview.hidden = smartApply.disabled = smartNext.disabled = true;
    smartStatus.textContent = message;
  }

  smartGenerate.addEventListener('click',async ()=>{
    if (!ready) await loaded;
    if (signal.aborted) return;
    const assets = smartSources();
    if (assets.length<1 || assets.length>7) return clearSmart('请选择含有 1–7 张照片的素材盘。');
    const tryCutout = smartCutout.checked;
    smartGenerate.disabled = smartCutout.disabled = true;
    clearSmart(tryCutout?'正在本机提取主体…':'正在排版…');
    try {
      const photoInfo = assets.map(analyzeJournalPhoto);
      photoInfo.forEach((p,i)=>{
        if(p.alphaFraction>.02 && !assets[i].alpha)assets[i].alpha=alphaPreview(assets[i].image);
      });
      let subject;
      if (tryCutout) {
        const controller = new AbortController();
        try {
          const engine = createCutoutEngine(AbortSignal.any([signal,controller.signal]));
          for (const source of assets) {
            try {
              const [piece] = await engine.extract(source.image,{strict:true});
              const ref = nextMaterialId('journal-matte-');
              await prepareMaterial({id:ref,name:'主体 · '+source.name,kind:'cutout',blob:piece.blob});
              subject = {id:source.id,ref,aspect:piece.width/piece.height};
              break;
            } catch {
              signal.throwIfAborted();
            }
          }
        } finally { controller.abort(); }
      }
      signal.throwIfAborted();
      if (smartSources().some((asset,i)=>asset!==assets[i]) || smartSources().length!==assets.length) {
        return clearSmart('照片已变更，请重新生成预览。');
      }
      const seed = crypto.getRandomValues(new Uint32Array(1))[0];
      const plans = journalPlans(photoInfo,seed,{subject});
      if(!tryCutout){
        const options=[...bloomPlan(photoInfo,seed),...printPlans(photoInfo,seed),...compositions(photoInfo,seed,{...studies,records:[...studies.records,...stockStudies]})];
        for(const plan of options) {
          const stock=stockResolver(images);
          for(const layer of plan.art)if(layer.asset){
            layer.asset=stock(layer.asset);
            finishStock(layer,images.get(layer.asset));
          }
        }
        const ids=options.flatMap(p=>p.art.map(l=>l.asset)).filter(id=>id&&!images.get(id)?.image);
        await loadAssets([...new Set(ids)]);
        await loadArtworkFonts(options.flatMap(p=>p.art));
        if(signal.aborted || assets.length!==smartSources().length || smartSources().some((p,i)=>assets[i]!==p)) return clearSmart('照片已变更');
        plans.unshift(...options.filter(p=>p.art.every(l=>!l.asset||images.get(l.asset)?.image) && sourcesVisible(p,photoInfo,true)));
      }
      if (!plans.length) return clearSmart('这组照片暂时无法生成完整排版。');
      const index = plans.findIndex(plan=>plan.foreground);
      smartDraft = {assets,photoInfo,plans,index:Math.max(0,index),fallback:tryCutout && index<0};
      showSmart();
    } catch {
      if (!signal.aborted) clearSmart('照片分析失败，请重新生成。');
    } finally {
      smartGenerate.disabled = smartCutout.disabled = false;
    }
  });
  smartNext.addEventListener('click',()=>{
    smartDraft.index = (smartDraft.index+1)%smartDraft.plans.length;
    showSmart();
  });
  smartApply.addEventListener('click',()=>{
    if (!smartDraft) return;
    const current = smartSources();
    const {assets,photoInfo,scene} = smartDraft;
    if (assets.length!==current.length || assets.some((asset,i)=>asset!==current[i]) ||
        !(scene.journalPlan.art ? sourcesVisible : validatePlan)(scene.journalPlan,photoInfo)) return clearSmart('照片已变更，请重新生成预览。');
    edit(()=>{
      state = {...state,...structuredClone(scene)};
      bindDetail(state);
      selectedId = null;
    },'已套用智能拼贴。');
  });

  const localSamples = lilyPhotoLibrary.filter(a=>a.privateSample);
  const packReady = ()=>localSamples.every(a=>images.get(a.id)?.image);
  $('journal-import').onclick=()=>$('journal-pack').click();
  $('journal-pack').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if(!file)return;
    try{
      if(file.size>16000000) throw Error();
      const data=JSON.parse(await file.text());
      const records=localSamples.map(asset=>{
        const raw=atob(data[asset.file.split('/').pop()]);
        if(!raw.startsWith('RIFF')||raw.slice(8,12)!=='WEBP')throw Error();
        return {...asset,blob:new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:'image/webp'})};
      });
      await Promise.all(records.map(prepareMaterial));
      const stored=await localPack(records).then(()=>true,()=>false);
      renderMaterials();
      if(pickedTemplate)pickTemplate(pickedTemplate.id);
      notice(stored?'已存入本机素材盘。':'浏览器存储不可用，样片仅本次可用。');
    }catch{notice('无法读取样片包，请选择完整的 .journal 文件。')}
  };

  const artPanel=$('art-studio'),levelControl=$('art-level');
  const artSources=()=>state.uploads.map(id=>images.get(id)).filter(a=>a?.uploaded&&a.image);
  const samples=['ridge-town','ridge-sea','city-street','ridge-rail'];
  const defaultArt={shape:0,fade:0,edition:editions[0],seed:0,auto:true,classic:false,signal:true,poster:false,color:false,lines:false};
  let previewKey='', sliding=false;
  const activeArt=()=>state.artPlan&&state.layers.some(l=>l.artPart)?state.artPlan:null;
  function isClassic(plan){
    return plan.classic??state.layers.some(l=>l.artPart&&l.montageRole);
  }
  function settingsFor(photos){
    const active=activeArt();
    const opts={...defaultArt,...active};
    if(active && active.classic===undefined){
      opts.classic=isClassic(active);
      opts.signal=false;
    }
    return {...opts,level:opts.auto?autoLevel(photos.length):opts.level};
  }

  function syncArt(){
    if(artPanel.hidden)return;
    const photos=artSources(),opts=settingsFor(photos);
    const used=new Set(state.layers.map(l=>l.asset));
    const n=photos.filter(p=>used.has(p.id)).length;
    $('art-count').textContent=!photos.length?'内置样片':activeArt()&&n<photos.length?n+' / '+photos.length+' 张':photos.length+' 张';
    $('art-apply').setAttribute('aria-pressed',String(!!activeArt()&&!opts.poster&&!opts.classic));
    $('art-poster').setAttribute('aria-pressed',String(!!activeArt()&&opts.poster));
    for(const [key,field] of Object.entries(areaKeys)){
      const count=opts[field]?.length||0;
      $('art-reset-'+key).disabled=!count;
      $('art-box-'+key).textContent=count?'追加 · '+count:'框选';
    }
    areaControls();
    const locked=!opts.poster&&(opts.classic||opts.level<70);
    $('art-print').disabled=locked;
    $('art-print').textContent=locked?'切片后效 · 复杂度 70% 起启用':'切片后效 · 字符 / 拖影 / 分色 / 网点';
    levelControl.value=opts.level;
    $('art-value').value=opts.level+'%';
    $('art-auto').setAttribute('aria-pressed',String(opts.auto));
    for(const b of artPanel.querySelectorAll('[data-art-fx]'))b.setAttribute('aria-pressed',String(b.id==='art-print'&&locked?false:opts[b.dataset.artFx]));
    $('art-fade').value=opts.fade;
    $('art-fade-value').value=opts.fade+'%';
    const key=photos.map(p=>p.id).join('/')||'samples';
    if(previewKey===key)return;
    previewKey=key;
    const draw=()=>{
      if(signal.aborted||key!==previewKey)return;
      const photo=photos[0]||images.get(samples[0]);
      if(!photo?.image)return;
      for(const poster of [false,true]){
        const batch=poster&&photos.length?photos:[photo];
        const scene=composeArt(batch,{...defaultArt,level:autoLevel(batch.length),poster,signal:false});
        Renderer.paint($(poster?'art-poster':'art-apply').firstChild,{...scene,flat:true},images,{ratio:.2});
      }
    };
    const waiting = !photos.length && !images.get(samples[0])?.image;
    $('art-apply').disabled = $('art-poster').disabled = waiting;
    if(photos.length)draw();
    else void loadAssets(samples).then(()=>{
      if(signal.aborted || key!==previewKey)return;
      $('art-apply').disabled = $('art-poster').disabled = false;
      draw();
    });
  }

  function buildArt(photos,opts){
    cancelArea();
    const {layers,bg,aspect='journal'}=composeArt(photos,opts);
    for(const layer of layers)layer.artPart=true;
    state={...state,style:opts.edition,aspect,regionCount:1,bg,flat:true,layers,
      journal:null,journalPlan:null,montage:null,example:!photos[0].uploaded,artPlan:opts};
    selectedId=null;
  }
  function applyArt(change,dragging=false){
    if(!ready||saving)return;
    const photos=artSources();
    const opts={...settingsFor(photos),...change};
    if(opts.auto)opts.level=autoLevel(photos.length);
    if(!photos.length){
      if(change.shape!==undefined&&!change.seed)opts.sample=samples[opts.shape];
      opts.sample??=samples[0];
      const sample=images.get(opts.sample);
      if(!sample?.image)return notice('样片尚未载入，可直接导入自己的照片。');
      photos.push(sample);
    }
    if(!sliding){finishFilter();checkpoint()}
    sliding=dragging;
    buildArt(photos,opts);
    if(dragging&&viewportLayout===Renderer.dimensions(state).join('×')){syncArt();enqueuePaint()}
    else render();
    notice('已重组画面，可单独移动和调整每个裁片。');
  }
  function shuffleArt(){
    const {seed,shape,accent=shape,recent=[]}=settingsFor(artSources());
    const next=nextLayoutSeed(seed||shape,recent,crypto.getRandomValues(new Uint32Array(1))[0]);
    applyArt({classic:false,seed:next,shape:next%6,accent:(accent+1+Math.floor(next/6)%3)%4,recent:[...recent.slice(-2),shape]});
  }

  function changeFade(fade){
    if(!ready||saving)return;
    if(!activeArt())return applyArt({fade});
    filterEdit??=structuredClone(state);
    state.artPlan={...state.artPlan,fade};
    applyArtFade(state.layers.filter(l=>l.artPart),fade);
    $('art-fade').value=fade;
    $('art-fade-value').value=fade+'%';
    enqueuePaint();
  }
  const fadeControl=$('art-fade');
  fadeControl.addEventListener('input',()=>changeFade(fadeControl.valueAsNumber));
  fadeControl.addEventListener('change',()=>{finishFilter();renderLayerPanel()});
  fadeControl.addEventListener('blur',finishFilter);
  $('art-clear-fade').addEventListener('click',()=>{changeFade(0);finishFilter();renderLayerPanel()});
  $('art-import').addEventListener('click',openFilePicker);
  $('art-shuffle').addEventListener('click',shuffleArt);
  $('art-auto').addEventListener('click',()=>applyArt({auto:!settingsFor(artSources()).auto}));
  function chooseArt(poster){
    cancelArea();
    const {other,...current}=settingsFor(artSources());
    if(!current.classic&&activeArt()&&current.poster===poster)return;
    const target={...defaultArt,colorAreas:[],lineAreas:[],...other,classic:false,poster,other:current};
    applyArt(target);
  }
  $('art-apply').onclick=()=>chooseArt(false);
  $('art-poster').onclick=()=>chooseArt(true);

  const areaKeys={color:'colorAreas',lines:'lineAreas'};
  const areaName={color:'留彩',lines:'轮廓'};
  const marquee=$('art-marquee');
  let selectedArea=null;
  const allAreas=()=>Object.entries(areaKeys).flatMap(([key,field])=>
    (activeArt()?.[field]||[]).map((rect,i)=>({key,i,rect})));
  const sameArea=a=>a.key===selectedArea?.key&&a.i===selectedArea.i;

  function cancelArea(){
    if(!areaMode)return;
    areaMode=areaDrag=selectedArea=null;
    marquee.replaceChildren();
    marquee.hidden=$('art-tip').hidden=true;
    stage.classList.remove('art-selecting');
    canvas.style.removeProperty('cursor');
    areaControls();
  }
  function areaControls(){
    const areas=allAreas();
    for(const key of Object.keys(areaKeys)){
      $('art-box-'+key).setAttribute('aria-pressed',String(areaMode===key));
      $('art-list-'+key).replaceChildren();
    }
    $('art-ranges').hidden=!areaMode;
    $('art-remove').hidden=!selectedArea;
    for(const a of areas){
      const b=document.createElement('button');
      b.type='button';
      b.className='button compact outline';
      b.dataset.area=a.key;
      b.textContent=areaName[a.key]+' '+(a.i+1);
      b.setAttribute('aria-pressed',String(sameArea(a)));
      b.onclick=()=>enterArea('edit',a);
      $('art-list-'+a.key).append(b);
    }
    $('art-tip').hidden=!areaMode;
    if(areaMode)$('art-tip').textContent=areaMode==='edit'?
      '拖动选框或边角调整，Delete 删除，Esc 完成。':
      (areaMode==='color'?'框内保留原色，框外转黑白。':'仅在框内勾勒轮廓。')+'拖出新范围，Esc 取消。';
  }
  function showAreas(draft){
    const areas=allAreas();
    if(draft&&areaMode!=='edit')areas.push({rect:draft,key:areaMode,i:areas.filter(a=>a.key===areaMode).length});
    marquee.hidden=false;
    marquee.replaceChildren(...areas.map(a=>{
      const active=sameArea(a)||a.rect===draft;
      const [x,y,w,h]=active&&draft?draft:a.rect;
      const el=document.createElement('div');
      el.dataset.area=a.key;
      Object.assign(el.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
      const tag=document.createElement('span');
      tag.textContent=areaName[a.key]+' '+(a.i+1);
      if(y<.08)tag.style.top='3px';
      el.append(tag);
      if(active){
        el.className='active';
        for(const u of [0,50,100])for(const v of [0,50,100]){
          if(u===50&&v===50)continue;
          const dot=document.createElement('i');
          Object.assign(dot.style,{left:u+'%',top:v+'%'});
          el.append(dot);
        }
      }
      return el;
    }));
  }
  function areaPoint(event){
    const [x,y]=canvasPoint(event);
    return [x/canvas.width,y/canvas.height].map(v=>Math.min(1,Math.max(0,v)));
  }
  function hitArea(event){
    const [px,py]=areaPoint(event),bounds=canvas.getBoundingClientRect();
    const radius=event.pointerType==='touch'?13:7;
    const areas=allAreas().reverse().sort((a,b)=>Number(sameArea(b))-Number(sameArea(a)));
    for(const a of areas){
      const [x,y,w,h]=a.rect;
      const dx=(px-x)*bounds.width,dy=(py-y)*bounds.height;
      const W=w*bounds.width,H=h*bounds.height;
      if(dx<-radius||dy<-radius||dx>W+radius||dy>H+radius)continue;
      const edge=(p,d,lo,hi)=>Math.min(p,d-p)<Math.min(radius,d*.31)?(p<d/2?lo:hi):'';
      const handle=edge(dy,H,'n','s')+edge(dx,W,'w','e');
      return {...a,handle};
    }
  }
  const bound=(v,min,max)=>Math.min(max,Math.max(min,v));
  function movedArea([x,y,w,h],dx,dy,handle=''){
    if(!handle)return [bound(x+dx,0,1-w),bound(y+dy,0,1-h),w,h];
    const b=canvas.getBoundingClientRect();
    const right=x+w,bottom=y+h;
    if(handle.includes('w')){x=bound(x+dx,0,right-Math.min(w,6/b.width));w=right-x}
    if(handle.includes('e'))w=bound(w+dx,Math.min(w,6/b.width),1-x);
    if(handle.includes('n')){y=bound(y+dy,0,bottom-Math.min(h,6/b.height));h=bottom-y}
    if(handle.includes('s'))h=bound(h+dy,Math.min(h,6/b.height),1-y);
    return [x,y,w,h];
  }
  function areaRect(event){
    const [x,y]=areaPoint(event),[a,b]=areaDrag.start;
    if(areaMode==='edit')return movedArea(selectedArea.rect,x-a,y-b,selectedArea.handle);
    return [Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];
  }
  function updateArea(rect){
    if(!selectedArea)return;
    const {key,i}=selectedArea,field=areaKeys[key],list=activeArt()[field].slice();
    if(rect)list[i]=rect;else list.splice(i,1);
    selectedArea=rect?{key,i,rect}:null;
    changeEffect(key,{[field]:list,[key]:list.length>0&&activeArt()[key]});
    if(!allAreas().length)cancelArea();
    else showAreas();
    canvas.focus({preventScroll:true});
  }
  function finishArea(event,cancel){
    if(event.pointerId!==areaDrag.id)return;
    const key=areaMode,field=areaKeys[key],r=areaRect(event);
    areaDrag=null;
    if(cancel){showAreas();return}
    if(key==='edit'){
      if(r.some((v,j)=>Math.abs(v-selectedArea.rect[j])>1e-6))updateArea(r);
      return;
    }
    const bounds=canvas.getBoundingClientRect();
    if(r[2]*bounds.width<3||r[3]*bounds.height<3){showAreas();return}
    const list=[...(activeArt()?.[field]||[]),r];
    areaMode='edit';
    selectedArea={key,i:list.length-1,rect:r};
    changeEffect(key,{[key]:true,[field]:list});
    showAreas();
  }
  function enterArea(mode,selection=null){
    cancelArea();
    if(!activeArt())applyArt({});
    if(!activeArt())return;
    if(brushMode)toggleBrush(false);
    if(pathDrawing)toggleTextPath(false);
    canvasView.setPanMode(false);
    areaMode=mode;
    selectedArea=selection;
    stage.classList.add('art-selecting');
    areaControls();
    showAreas();
    const rect=canvas.getBoundingClientRect();
    if(rect.top<36||rect.bottom>innerHeight)canvas.scrollIntoView({block:'center',inline:'nearest'});
    canvas.focus({preventScroll:true});
  }
  $('art-remove').onclick=()=>updateArea(null);
  $('art-done').onclick=cancelArea;
  for(const [key,field] of Object.entries(areaKeys)){
    $('art-box-'+key).onclick=()=>areaMode===key?cancelArea():enterArea(key);
    $('art-reset-'+key).onclick=()=>{cancelArea();changeEffect(key,{[field]:[]})};
  }

  function changeEffect(key,change){
    const opts=settingsFor(artSources());
    if(!activeArt())return applyArt(change);
    edit(()=>{
      const layers=state.layers.filter(l=>l.artPart);
      // Upgrade existing projects only on request, without reflowing edits.
      const photos=layers.filter(l=>l.kind==='photo');
      if(!photos.some(l=>l.artColor!==undefined)){
        photos.forEach((l,i)=>{
          l.artColor=opts.color?l.tone==='original':i%3===1||photos.length===1;
          if(opts.color)l.artTone=opts.poster||opts.classic?'mono':'original';
        });
      }
      if(key==='signal'&&opts.poster&&!layers.some(l=>l.artSignalMark)){
        const marks=[];
        preparePrint(marks,photos.sort((a,b)=>a.w*a.h-b.w*b.h));
        for(const mark of marks)mark.artPart=true;
        layers.push(...marks);
        state.layers.push(...marks);
      }
      state.artPlan={...opts,...change};
      applyArtEffects(layers,state.artPlan);
    },'已更新效果，保留当前构图。');
  }
  for(const b of artPanel.querySelectorAll('[data-art-fx]')){
    const key=b.dataset.artFx;
    b.addEventListener('click',()=>{
      cancelArea();
      changeEffect(key,{[key]:!settingsFor(artSources())[key]});
    });
  }
  levelControl.addEventListener('input',()=>applyArt({level:+levelControl.value,auto:false},true));
  function endSlide(){
    if(!sliding)return;
    sliding=false;render();
  }
  levelControl.addEventListener('change',endSlide);
  levelControl.addEventListener('blur',endSlide);

  function syncJournalLayout(){
    if($('template-choices').hidden)return;
    const recipe=lilyTemplates.find(r=>r.id===state.style);
    $('journal-next').disabled=!recipe||saving;
    $('journal-current').textContent=recipe?recipe.name:'选择手记版式';
    $('template-guide').hidden=!recipe;
    $('template-guide-text').textContent=recipe?recipe.rule+(packReady()?' 样片已载入。':' 优先使用你的照片，剩余位置由素材盘补齐。'):'';
    for(const b of root.querySelectorAll('[data-journal-layout]')){
      b.setAttribute('aria-pressed',String(b.dataset.journalLayout===recipe?.id));
    }
  }
  function remixJournal(){
    const recipe=lilyTemplates.find(r=>r.id===state.style);
    if(!recipe||!ready||saving)return;
    edit(()=>rearrangeJournal(recipe,state.layers),'已切换手记布局。');
  }
  $('journal-next').onclick=remixJournal;

  async function pickTemplate(id) {
    pickedTemplate = {id};
    for (const button of root.querySelectorAll('#template-choices button')) {
      button.setAttribute('aria-pressed', String(button.dataset.journalLayout === id));
    }
    const recipe = styleById.get(id);
    $('journal-next').disabled=true;
    $('journal-current').textContent='正在载入'+recipe.name+'…';
    const choice = pickedTemplate;
    if (!ready) await loaded;
    if (signal.aborted || activeTab!=='compose' || pickedTemplate !== choice) return;
    const ids = state.uploads.filter(id => images.get(id)?.uploaded);
    const {photos,extra}=fillJournal(choice.id,ids,images);
    const layers=buildLilyTemplate(recipe,photos,{sample:true});
    for(const layer of layers)if(layer.asset){
      layer.asset=resolveStock(layer.asset,images);
      finishStock(layer,images.get(layer.asset));
    }
    const assets = await loadAssets(layers.map(layer => layer.asset));
    if (signal.aborted || activeTab!=='compose' || pickedTemplate !== choice) return;
    if (assets.some(result => result.status === 'rejected')) {
      syncJournalLayout();
      notice('部分模板照片未能载入，请重试。');
      return;
    }
    await loadArtworkFonts(layers);
    if (signal.aborted || activeTab!=='compose' || pickedTemplate !== choice) return;

    edit(() => {
      state = {...state, style:recipe.id, aspect:recipe.aspect, regionCount:1, bg:recipe.background,
        flat:true, layers, example:false, journal:null, journalPlan:null, artPlan:null, montage:null};
      bindDetail(state);
      selectedId = null;
    }, !ids.length ? '已套用素材盘样片。可在图层中替换照片。'
      : extra ? '已套用。其余照片保留在素材盘。' : '已套用' + recipe.name + '。');
  }

  const templateFilters = $('template-filters');
  const templateIndex = $('template-index');
  const glyph=$('glyph-studio');
  const gridPlan=()=>state.style==='glyph'?state.gridPlan:null;
  function buildGrid(plan,example=false){
    const sources=example?[]:artSources();
    const layers=plan.mode==='essay'?essayLayers(sources.length?sources:gridStock,plan,!sources.length):gridLayers(sources,plan);
    if(gridPlan())layers.push(...state.layers.filter(l=>!l.gridPart));
    state={...state,style:'glyph',aspect:'square',regionCount:9,bg:'#ffffff',flat:true,example:!sources.length,
      gridPlan:{...plan},layers,travelPlan:null,journal:null,journalPlan:null,montage:null,artPlan:null};
    bindDetail(state);
    selectedId=null;
    void loadArtworkFonts(layers).then(enqueuePaint);
  }
  function changeGrid(patch){
    if(!ready||saving)return;
    edit(()=>{
      const prev=gridPlan();
      const switching=prev&&patch.mode&&((prev.mode==='essay')!==(patch.mode==='essay'));
      const plan={...(switching?{}:prev||essayDefaults),...patch};
      if(prev && !('word' in patch) && ('background' in patch || 'caption' in patch)){
        const role='background' in patch?'gridBackdrop':'gridCaption';
        const replacements=gridLayers(state.example?[]:artSources(),plan).filter(l=>l[role]);
        const old=state.layers.find(l=>l[role]);
        if(old&&replacements.length&&role==='gridCaption'){
          old.name=old.text=plan.caption;
        }else{
          state.layers=state.layers.filter(l=>!l[role]);
          if(role==='gridBackdrop')state.layers.unshift(...replacements);
          else state.layers.push(...replacements);
          if(old?.id===selectedId)selectedId=null;
        }
        state.gridPlan=plan;
        bindDetail(state);
        void loadArtworkFonts(replacements).then(enqueuePaint);
      }else buildGrid(plan,prev&&state.example);
    });
  }
  function remixGrid(){
    const plan=gridPlan();
    changeGrid(plan?{seed:plan.seed+1,layout:(plan.layout||0)+1}:{});
  }
  function syncGrid(){
    if(glyph.hidden)return;
    const p=gridPlan()||essayDefaults;
    const essay=p.mode==='essay';
    $('essay-controls').hidden=!essay;
    $('glyph-controls').hidden=essay;
    for(const b of glyph.querySelectorAll('[data-grid-style]'))b.setAttribute('aria-pressed',String((b.dataset.gridStyle==='essay')===essay));
    $('grid-help').textContent=essay?'分隔线仅供预览。可移动照片、编辑文字，在九宫格编辑中按编号导出。':'可在画布上移动照片，在九宫格编辑中按编号导出。';
    $('grid-next').textContent=gridPlan()?'换一版':'套用模板';
    if(essay){
      $('essay-density').value=p.density;
      $('essay-level').value=p.density+'%';
      $('essay-notes').checked=p.notes;
      for(const b of glyph.querySelectorAll('[data-density]'))b.setAttribute('aria-pressed',String(Number(b.dataset.density)===p.density));
    }else syncGridType(p);
    syncGridPool(p);
  }
  function syncGridType(p){
    $('grid-word').value=p.word;
    $('grid-caption').value=p.caption;
    const word=gridCity(p.word),city=destinations[word]?.id;
    for(const b of glyph.querySelectorAll('[data-grid-city]'))b.setAttribute('aria-pressed',String(b.dataset.gridCity===word));
    const readings=glyph.querySelector('.grid-readings');
    readings.hidden=!city;
    if(city&&readings.dataset.city!==city){
      readings.dataset.city=city;
      readings.replaceChildren(...[destinations[word].kana,word].map(value=>{
        const btn=document.createElement('button');
        btn.type='button';
        btn.dataset.gridReading=value;
        btn.textContent=value;
        btn.onclick=()=>selectGridWord(value);
        return btn;
      }));
    }
    for(const b of readings.children)b.setAttribute('aria-pressed',String(b.dataset.gridReading===p.word));
    const preview=city&&word!==p.word?city+'-kana':city;
    for(const b of glyph.querySelectorAll('[data-grid-mode]')){
      b.setAttribute('aria-pressed',String(b.dataset.gridMode===p.mode));
      const img=b.querySelector('img');
      const src=assetRoot+'grid-'+(preview?preview+'-':'')+b.dataset.gridMode+'.webp';
      if(img.getAttribute('src')!==src)img.src=src;
    }
    for(const b of glyph.querySelectorAll('[data-grid-bg]'))b.setAttribute('aria-pressed',String(b.dataset.gridBg===p.background));
  }
  function syncGridPool(p){
    const items=gridPlan()&&state.example?[]:artSources();
    const list=items.length?items:gridStock.map(a=>images.get(a.id));
    $('grid-count').textContent=items.length?items.length+' 张照片':'札幌冬日 · 内置样片';
    const quantity=$('grid-quantity');
    const used=new Set(state.layers.filter(l=>l.gridPart&&!l.gridBackdrop&&l.kind==='photo').map(l=>l.asset));
    quantity.max=p.mode==='essay'?Math.min(essayLimit,list.length):gridCapacity(p.word,list.length);
    quantity.value=Math.min(p.count||used.size||gridDefaults.count,Number(quantity.max));
    quantity.parentElement.hidden=Number(quantity.max)<2;
    $('grid-used').textContent=quantity.value+' 张';
    const thumbs=$('grid-thumbs');
    if(thumbs.dataset.ids!==list.map(a=>a.id).join('|')){
      thumbs.dataset.ids=list.map(a=>a.id).join('|');
      thumbs.replaceChildren(...list.map(a=>{const img=imageElement(a.src);img.alt=a.name;return img}));
    }
    Array.from(thumbs.children).forEach((img,i)=>img.classList.toggle('unused',used.size>0&&!used.has(list[i].id)));
  }
  for(const b of glyph.querySelectorAll('[data-grid-style]'))b.onclick=()=>{
    const essay=b.dataset.gridStyle==='essay';
    if(gridPlan()&&(gridPlan().mode==='essay')===essay)return;
    changeGrid(essay?essayDefaults:gridDefaults);
  };
  for(const b of glyph.querySelectorAll('[data-density]'))b.onclick=()=>changeGrid({density:Number(b.dataset.density)});
  $('essay-notes').onchange=e=>{
    const notes=e.target.checked;
    if(!gridPlan())return changeGrid({notes});
    edit(()=>{
      gridPlan().notes=notes;
      for(const layer of state.layers)if(layer.essayNote)layer.hidden=!notes;
    });
  };
  const density=$('essay-density');
  density.oninput=()=>{
    if(!ready||saving)return;
    filterEdit??=structuredClone(state);
    buildGrid({...(gridPlan()||essayDefaults),density:density.valueAsNumber},gridPlan()&&state.example);
    syncGrid();
    enqueuePaint();
  };
  density.onchange=density.onblur=()=>{if(filterEdit){finishFilter();render()}};
  $('grid-quantity').oninput=e=>$('grid-used').textContent=e.target.value+' 张';
  $('grid-quantity').onchange=e=>changeGrid({count:Number(e.target.value)});
  $('grid-import').onclick=openFilePicker;
  $('grid-next').onclick=remixGrid;
  $('grid-regions').onclick=()=>{if(!gridPlan())changeGrid({});showTab('regions',true)};
  $('grid-caption').onchange=e=>changeGrid({caption:e.target.value.trim()});
  const gridTitle=word=>destinations[gridCity(word)]?.caption||places.find(([,local])=>local===word)?.[0]?.toUpperCase()||'';
  function selectGridWord(value){
    const word=cleanWord(value),prev=gridPlan()||gridDefaults;
    if(gridPlan()?.word===word){$('grid-word').value=word;return}
    const caption=prev.caption&&prev.caption!==gridTitle(prev.word)?prev.caption:gridTitle(word);
    changeGrid({word,caption});
  }
  $('grid-word').onchange=e=>selectGridWord(e.target.value);
  for(const b of glyph.querySelectorAll('[data-grid-city]'))b.onclick=()=>{
    const place=destinations[b.dataset.gridCity];
    selectGridWord(place.id?place.kana:b.dataset.gridCity);
  };
  for(const b of glyph.querySelectorAll('[data-grid-mode]'))b.onclick=()=>{
    if(gridPlan()?.mode!==b.dataset.gridMode)changeGrid({mode:b.dataset.gridMode});
  };
  for(const b of glyph.querySelectorAll('[data-grid-bg]'))b.onclick=()=>changeGrid({background:b.dataset.gridBg});
  const trip=$('travel-studio'), tripPhoto=$('trip-photo'), tripStatus=$('trip-status');
  const tripNext=$('trip-next');
  const tripFields=trip.querySelectorAll('[data-trip-field]');
  const tripCache=new WeakMap();
  const tripPlan=()=>state.style==='travel'?state.travelPlan:null;
  const tripOptions=()=>tripPlan()||{...travelDefaults(),photo:artSources()[0]?.id||'ridge-town'};
  let tripDrag,tripPending;
  function syncTrip(){
    if(trip.hidden)return;
    const p=tripOptions(), source=images.get(p.photo);
    const list=[...artSources(),images.get('ridge-town'),images.get('ridge-sea')].filter(Boolean);
    if(source&&!list.includes(source))list.unshift(source);
    if([...tripPhoto.options].map(o=>o.value).join('|')!==list.map(a=>a.id).join('|')){
      tripPhoto.replaceChildren(...list.map(a=>new Option(a.uploaded?a.name:'内置 · '+a.name,a.id)));
    }
    tripPhoto.value=p.photo;
    if(source)$('trip-preview').src=source.src;
    $('trip-place').value=places.findIndex(([name,local])=>name===p.latin&&local===p.local);
    const [style,label]=styles.find(row=>row[0]===p.style)||styles[0];
    const cover=assetRoot+'travel-'+style+'.webp';
    if($('trip-cover').getAttribute('src')!==cover)$('trip-cover').src=cover;
    if($('trip-variant').textContent!==label)$('trip-variant').textContent=label;
    tripNext.textContent=tripPlan()?'换一版':'套用模板';
    for(const el of trip.querySelectorAll('[data-trip-for]'))el.hidden=!el.dataset.tripFor.split(' ').includes(p.style);
    for(const el of tripFields){
      const key=el.dataset.tripField;
      if(el.type==='checkbox')el.checked=p[key];
      else el.value=p[key];
      if(el.type==='range'){
        el.nextElementSibling.value=p[key]+'%';
        if(key.startsWith('focus')&&source?.image){
          const ratio=source.image.naturalWidth/source.image.naturalHeight;
          el.parentNode.hidden=key==='focusX'?ratio<=.8:ratio>=.8;
        }
      }
    }
    tripStatus.textContent=!tripPlan()||!p.depth?'':tripPending?.photo===source?'正在本机识别前景…':
      state.layers.some(l=>l.travelRole==='front')?'':'没有清晰的前景，保留完整题字。';
  }
  async function tripDepth(photo){
    await loadAssets([photo.id]);
    if(!photo.image||signal.aborted)return null;
    const controller=new AbortController();
    try{
      const engine=createCutoutEngine(AbortSignal.any([controller.signal,signal]));
      const blob=await engine.foreground(photo.image);
      if(blob)return await prepareMaterial({id:nextMaterialId('trip-'),kind:'cutout',name:'旅行前景',blob});
    }catch{ /* A cover remains usable without a reliable silhouette. */ }
    finally{controller.abort()}
    return null;
  }
  function requestTripDepth(photo){
    if(!tripCache.has(photo))tripCache.set(photo,tripDepth(photo));
    const request={photo,task:tripCache.get(photo)};
    tripPending=request;
    request.task.then(front=>{
      if(signal.aborted||tripPending!==request)return;
      tripPending=null;
      const p=tripPlan();
      if(!p?.depth||images.get(p.photo)!==photo)return;
      const i=state.layers.findIndex(l=>l.travelRole==='title');
      if(front && i>=0 && !state.layers.some(l=>l.travelRole==='front')){
        const title=state.layers[i];
        if(!p.manual && Math.abs(title.y-p.position*8)<1){
          const position=tripPosition(p,front.alpha,title,photo);
          if(position!==p.position)applyTrip({...p,position});
        }
        const layer=travelLayers(photo,tripPlan(),front).find(l=>l.travelRole==='front');
        state.layers.splice(i+1,0,layer);
        render();
      }else syncTrip();
    });
  }
  function applyTrip(p,uploads=state.uploads,reset=false){
    const prev=tripPlan(),photo=images.get(p.photo);
    if(!photo)return;
    if(p.edition>=2)p={...p,lit:!!photo.image};
    const fresh=reset||!prev||prev.style!==p.style;
    // A manually dragged heading stays where the user put it.
    const refit=!fresh && p.edition===3 && !p.manual && p.depth &&
      (prev.latin!==p.latin || prev.size!==p.size || prev.focusX!==p.focusX || prev.focusY!==p.focusY) &&
      state.layers.some(l=>l.travelRole==='title' && Math.abs(l.y-prev.position*8)<1);
    if(!fresh && (prev.photo!==p.photo || refit) && !p.manual)p.position=styles.find(row=>row[0]===p.style)[3];
    const replace=fresh||prev.photo!==p.photo||prev.depth!==p.depth||!!prev.latin!==!!p.latin;
    let layers=travelLayers(photo,p);
    if(refit && p.depth && !replace){
      const front=state.layers.find(l=>l.travelRole==='front');
      const alpha=front && images.get(front.asset)?.alpha;
      const title=layers.find(l=>l.travelRole==='title');
      if(alpha && title){
        const position=tripPosition(p,alpha,title,photo);
        if(position!==p.position){
          p={...p,position};
          layers=travelLayers(photo,p);
        }
      }
    }
    if(fresh){
      if(prev && prev.style!==p.style)layers.push(...state.layers.filter(l=>!l.travelRole));
      state={...state,style:'travel',aspect:'portrait',regionCount:1,bg:'#161514',flat:true,
        layers,journal:null,journalPlan:null,artPlan:null,montage:null};
      selectedId=null;
    }else{
      // Only apply changed template values. Keep manual type, transforms and extra layers.
      const old=travelLayers(images.get(prev.photo)||photo,prev);
      const roles=new Set(layers.map(l=>l.travelRole));
      state.layers=state.layers.filter(l=>!l.travelRole||roles.has(l.travelRole)||(l.travelRole==='front'&&!replace));
      for(const next of layers){
        const before=old.find(l=>l.travelRole===next.travelRole);
        const layer=state.layers.find(l=>l.travelRole===next.travelRole);
        if(!before || (!layer && next.travelRole==='photo' && replace)){
          const index=next.travelRole==='photo'?0:next.travelRole==='title'?1:state.layers.length;
          state.layers.splice(index,0,next);
        }else if(layer){
          for(const [key,value] of Object.entries(next)){
            if(key!=='id'&&before[key]!==value)layer[key]=value;
          }
        }
      }
      const front=state.layers.find(l=>l.travelRole==='front');
      if(front)Object.assign(front,{focusX:p.focusX/100,focusY:p.focusY/100,travelShade:p.shade});
    }
    state.example=!photo.uploaded;
    state.uploads=uploads;
    state.travelPlan=p;
    bindDetail(state);
    if(replace){
      tripPending=null;
      if(p.depth&&p.latin)requestTripDepth(photo);
    }
    if(!tripDrag||fresh)void Promise.all([loadAssets([p.photo]),loadArtworkFonts(layers)]).then(()=>{
      if(signal.aborted||tripPlan()!==p)return;
      if(p.edition>=2&&!p.lit&&photo.image){
        applyTrip(p);
        render();
      }else {syncTrip();enqueuePaint()}
    });
  }
  function changeTrip(patch,reset=false){
    edit(()=>applyTrip({...tripOptions(),...patch},state.uploads,reset));
  }
  function remixTrip(){
    const current=tripPlan();
    changeTrip(current?nextTrip(current):{});
  }
  tripNext.onclick=remixTrip;
  $('trip-import').onclick=openFilePicker;
  $('trip-place').onchange=e=>{
    const place=places[e.target.value];
    if(place)changeTrip({latin:place[0],local:place[1]});
    else {const field=trip.querySelector('[data-trip-field="latin"]');field.focus();field.select()}
  };
  tripPhoto.onchange=()=>changeTrip({photo:tripPhoto.value,focusX:50,focusY:50});
  for(const el of tripFields){
    const key=el.dataset.tripField;
    if(el.type==='range'){
      el.oninput=()=>{
        if(!tripDrag)tripDrag=structuredClone(state);
        const current=tripOptions();
        applyTrip({...current,[key]:el.valueAsNumber,manual:key==='position'||current.manual});
        syncTrip();enqueuePaint();
      };
      el.onchange=()=>{if(tripDrag)checkpoint(tripDrag);tripDrag=null;render()};
    }else el.onchange=()=>changeTrip({
      [key]:el.type==='checkbox'?el.checked:el.value.trim(),
      ...(key==='caption'?{customCaption:true}:{})
    });
  }

  function openTemplateSection(filter, fromIndex = false) {
    const button = templateFilters.querySelector(`[data-filter="${filter}"]`);
    if (!button) return;
    cancelArea();
    for (const option of templateFilters.children) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    templateIndex.hidden = filter !== 'all';
    solo.hidden = filter !== 'solo';
    if (!solo.hidden) {
      if(ready&&state.style===smartDesign.id&&state.journalPlan?.theme)restoreGeneral();
      else if (solo.open && ready) populateSolo();
      solo.open = true;
    } else if (job && !job.signal.aborted) {
      soloReset('');
    }
    glyph.hidden=filter!=='glyph';
    if(!glyph.hidden){
      if(ready&&!gridPlan()&&(!state.layers.length||state.layers.every(l=>l.kind==='photo'&&l.fit==='contain')))changeGrid({});
      syncGrid();
    }
    trip.hidden=filter!=='travel';
    if(!trip.hidden){
      if(ready&&!tripPlan()&&(!state.layers.length||state.layers.every(l=>l.kind==='photo'&&l.fit==='contain')))changeTrip({});
      syncTrip();
    }
    artPanel.hidden = filter !== 'art';
    if (!artPanel.hidden) {
      syncArt();
      const uncomposed=state.layers.length>0 && !styleById.get(state.style).group &&
        state.layers.every(l=>l.kind==='photo'&&state.uploads.includes(l.asset)&&l.fit==='contain');
      if(ready&&uncomposed&&!activeArt()&&artSources().length)applyArt({});
    }
    smartPreview.closest('details').hidden = filter !== 'journal';
    $('template-choices').hidden = filter !== 'journal';
    syncJournalLayout();
    if (pickedTemplate && filter !== 'journal') {
      pickedTemplate = undefined;
      $('template-choices').querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
      $('template-guide').hidden = true;
    }
    if (fromIndex) {
      button.focus({preventScroll:true});
      templateFilters.scrollIntoView({block:'nearest'});
    }
  }
  templateFilters.addEventListener('click', event => {
    const button = event.target.closest('button[data-filter]');
    if (button) openTemplateSection(button.dataset.filter);
  });
  templateIndex.addEventListener('click', event => {
    const card = event.target.closest('button[data-open-template]');
    if (card) openTemplateSection(card.dataset.openTemplate, true);
  });

  function mountTemplates(TemplateGallery) {
    TemplateGallery.create({
      designs: lilyTemplates, onPick:pickTemplate
    });
    syncArt();
    const montageForm = $('montage-rules');
    for (const [key,choices] of Object.entries(MontageArt.choices)) {
      montageForm.elements.namedItem(key).append(...choices.map(([id,label])=>new Option(label,id)));
    }
    setMontageControls(state.montage || (styleById.get(state.style).group === 'montage'
      ? {...MontageArt.defaults, theme:state.style, shape:state.style} : MontageArt.defaults));
    syncMontageMaterials();
    montageForm.addEventListener('submit',async event => {
      event.preventDefault();
      if (!ready) await loaded;
      await loadAssets(CollageTemplates.library.map(asset => asset.id));
      if (signal.aborted) return;
      const settings = Object.fromEntries(Object.keys(MontageArt.choices).map(key=>[key,montageForm.elements.namedItem(key).value]));
      settings.useUploads = montageForm.elements.namedItem('uploads').checked;
      edit(()=>composeMontage(settings),'已按所选规则生成，可在图层面板继续调整。');
      showTab('layers');
      showStudio();
    });
  }

  const trayIds = new Set(Collage.library.map(asset => asset.id));
  for (const asset of library) {
    images.set(asset.id, {...asset, src:assetRoot + asset.file,
      preview:trayIds.has(asset.id) ? assetRoot + 'tray/' + asset.file : undefined});
  }

  function loadAssets(ids) {
    return Promise.allSettled([...new Set(ids)].map(id => {
      const asset = images.get(id);
      if (!asset || asset.image) return null;
      asset.loading ??= loadImage(asset.src).then(image => {
        asset.image = image;
        if (asset.kind === 'cutout') asset.alpha = alphaPreview(image);
      }).catch(error => {
        asset.loading = undefined;
        throw error;
      });
      return asset.loading;
    }));
  }

  const loaded = (async () => {
    let problem;
    try {
      if (project) {
        await restoreProject(project);
        await loadArtworkFonts(state.layers);
      }
      const cached=await localPack().catch(()=>null);
      if(Array.isArray(cached))await Promise.allSettled(cached.filter(r=>localSamples.some(a=>a.id===r.id)).map(prepareMaterial));
      if (inputs) {
        const linked = await Promise.all(inputs.map(async input => {
          const previous = images.get(input.id);
          images.delete(input.id);
          try {
            const asset = await prepareMaterial({...input, kind:'source'});
            if (previous?.uploaded) URL.revokeObjectURL(previous.src);
            return asset;
          } catch (error) {
            if (previous) images.set(input.id, previous);
            throw error;
          }
        }));
        const manual = state.uploads.filter(id => !id.startsWith('framelab-link-') && id !== 'framelab-input');
        state.uploads = [...linked.map(asset => asset.id), ...manual];
      }
      const first = inputs?.[0] || (source?.blob ? {id:'framelab-input', ...source} : null);
      if (!project && first) {
        const asset = await prepareMaterial({...first, name:first.name || '画布照片', kind:'source'});
        const ratio = asset.image.naturalWidth / asset.image.naturalHeight;
        const distance = ([, [w, h]]) => Math.abs(Math.log(ratio * h / w));
        state.aspect = Object.entries(Renderer.sizes).sort((a, b) => distance(a) - distance(b))[0][0];
        const [width, height] = Renderer.sizes[state.aspect];
        const scale = Math.min(width / 1200, height / 800);
        state.layers = [Collage.photo(asset, 600, 400, width / scale, height / scale, {fit:'contain', mask:'rect'})];
        if (!inputs) state.uploads = [asset.id];
        state.example = false;
        state.flat = true;
        state.bg = '#f2f1ed';
        showTab('layers');
      }
    } catch (error) {
      problem = error.message;
    }
    if (signal.aborted) return;
    const results = await loadAssets(state.layers.map(layer => layer.asset));
    if (signal.aborted) return;
    ready = true;
    savedState = JSON.stringify(state);
    restoreGeneral();
    render();
    mountStyles();
    showTab('compose');
    if(gridPlan())openTemplateSection('glyph');
    else if(tripPlan()){
      openTemplateSection('travel');
      if(tripPlan().depth && inputs?.some(input=>input.id===tripPlan().photo)){
        state.layers=state.layers.filter(l=>l.travelRole!=='front');
        requestTripDepth(images.get(tripPlan().photo));
        render();
      }
    }
    else if(activeArt())openTemplateSection('art');
    else if(project && state.style===smartDesign.id && (state.journalPlan?.theme || state.journalPlan?.rule==='dish-sketch')){
      const key=state.journalPlan.theme || 'food';
      theme=key==='city'?cityTheme:key==='food'?subjects.find(s=>s.key==='food'):general;
      for(const b of $('solo-themes').children)b.setAttribute('aria-pressed',String(b.dataset.subject===theme.key));
      updateDishVisibility();
      openTemplateSection('solo');
    }
    else if(project && styleById.get(state.style)?.group==='journal')openTemplateSection('journal');
    if (problem) notice(problem);
    else if (results.some(item => item.status === 'rejected')) notice('有素材暂时加载失败，可重试打开这项素材。');
    else notice('');
  })();

  const solo=$('solo'), picker=$('solo-source'), proof=$('solo-preview'), applySolo=$('solo-apply');
  for(const el of [proof,applySolo,smartPreview,smartApply])el.style.setProperty('display','none','important');
  smartPreview.closest('details').hidden=true;
  let cityKit,pendingPhotos=[],manualLead=false;
  const photosForSolo=()=>[...new Set([...smartSources(),...pendingPhotos])];
  function analysisOf(a){
    if(!streetSources.has(a))streetSources.set(a,inspectStreet(a.image));
    return streetSources.get(a);
  }
  function chooseLead(photos){
    if(!photos.length)return '';
    if(theme!==cityTheme)return photos[0].id;
    return photos.reduce((best,a)=>analysisOf(a).score>analysisOf(best).score?a:best).id;
  }

  $('city-load').onclick=()=>$('city-files').click();
  $('city-files').onchange=async e=>{
    const files=[...e.target.files];e.target.value='';
    soloReset('正在读取三张原片…');
    if(files.length!==3||files.some(f=>f.size>32*1024*1024)||state.uploads.length+3>MAX_UPLOADS)return soloReset('请选择三张 32 MB 以内的照片，保留三个素材位。');
    const task=job=new AbortController();
    try{
      const kit=await Promise.all(files.map(file=>prepareMaterial({id:nextMaterialId('solo-photo-'),name:file.name,kind:'source',blob:file})));
      if(task.signal.aborted||signal.aborted)return;
      kit.sort((a,b)=>a.image.width/a.image.height-b.image.width/b.image.height);
      if(kit.some(({image},i)=>Math.abs(image.width/image.height-[.598,.681,.8][i])>.012))return soloReset('请按海边、街角、山与列车三联图顺序导入原图。');
      cityKit=kit;pendingPhotos=[];manualLead=true;localPhoto=kit[2];resetLayout(false);populateSolo(localPhoto.id);previewSolo();
    }catch{if(!task.signal.aborted)soloReset('三联原片读取失败。')}
  };
  // Analyze the photo between two phone UI bars, but keep its original
  // asset and translate all supporting crops back to source coordinates.
  const studiesCache=new WeakMap();
  function photoContent(asset){
    if(studiesCache.has(asset))return studiesCache.get(asset);
    const range=content(asset.image,true);
    if(!Array.isArray(range)){
      studiesCache.set(asset,asset);
      return asset;
    }
    const {width:w,height:h}=asset.image;
    const image=document.createElement('canvas');
    image.width=Math.min(w,1280);
    image.height=Math.round(image.width*h*range[3]/w);
    image.getContext('2d').drawImage(asset.image,0,h*range[1],w,h*range[3],0,0,image.width,image.height);
    const result={...asset,image,range};
    studiesCache.set(asset,result);
    return result;
  }
  const extracted=new WeakMap();
  let theme=general,soloScene,localPhoto,job;
  $('solo-credit').href=assetRoot+'lily-real/SOURCES.txt';
  const nextSolo=$('solo-next'),map=$('solo-map');
  const streetSources=new WeakMap();
  let inkMode=false;
  const dishes=dishControls({$,read:()=>state,asset:id=>images.get(id),edit,checkpoint,paint:enqueuePaint});
  function updateDishVisibility(){
    const food=theme.key==='food';
    $('dish-modes').hidden=!food;
    $('dish-table').setAttribute('aria-pressed',String(!inkMode));
    $('dish-ink').setAttribute('aria-pressed',String(inkMode));
    $('food-kit').hidden=!food||inkMode;
    picker.parentElement.hidden=food;
    $('dish-controls').hidden=!food||!inkMode||!state.layers.some(l=>l.dishInk);
  }
  function syncDish(){
    const layer=state.layers.find(l=>l.dishInk);
    if(!layer&&state.journalPlan?.rule==='food-journal'&&inkMode){
      inkMode=false;
      used.replaceChildren();
      $('solo-status').textContent='餐桌手记';
    }
    if(layer){
      theme=subjects.find(s=>s.key==='food');
      inkMode=true;
      manualLead=true;
      populateSolo(layer.asset);
      $('solo-status').textContent='每版取一张照片 · 可在画布拖动构图。';
      showSources(photosForSolo());
      for(const b of $('solo-themes').children)b.setAttribute('aria-pressed',String(b.dataset.subject==='food'));
      nextSolo.disabled=false;
      dishes.sync();
    }
    updateDishVisibility();
  }
  for(const key of ['table','ink'])$('dish-'+key).onclick=()=>{
    inkMode=key==='ink';
    previewSolo();
  };
  let layoutSeed=0,activePoint=0,recentLayouts=[];
  function resetLayout(usePhotos){
    layoutSeed=usePhotos?1+(crypto.getRandomValues(new Uint32Array(1))[0]>>>1):0;
    recentLayouts=[];
  }
  function drawMap(asset){
    const data=streetSources.get(asset);
    map.width=480;map.height=Math.round(480*asset.image.height/asset.image.width);
    const ctx=map.getContext('2d');
    ctx.drawImage(asset.image,0,0,map.width,map.height);
    for(const [i,[x,y]] of data.points.entries()){
      const size=Math.max(16,map.height*.047);
      ctx.fillStyle=i===activePoint?'#efbb73':'#fff';
      ctx.lineWidth=3;ctx.strokeStyle='#181715';
      ctx.beginPath();ctx.arc(x*map.width,y*map.height,size,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='#191919';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+size*1.25+'px sans-serif';
      ctx.fillText(i+1,x*map.width,y*map.height);
      $('solo-points').children[i].setAttribute('aria-pressed',String(activePoint===i));
    }
  }
  const streetAsset=()=>images.get(picker.value||theme.sample);
  for(let i=0;i<3;i++)$('solo-points').append(makeButton('取景 '+(i+1),'button outline compact',()=>{
    activePoint=i;drawMap(streetAsset());
  }));
  function setFocus(x,y){
    const a=streetSources.get(streetAsset());
    if(!a)return;
    (a.adjusted??=[])[activePoint]=true;
    a.points[activePoint]=[Math.max(0,Math.min(1,x)),Math.max(0,Math.min(1,y))];
    previewSolo();
  }
  map.onclick=e=>{
    const b=map.getBoundingClientRect();setFocus((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height);
  };
  map.onkeydown=e=>{
    const v={ArrowLeft:[-.02,0],ArrowRight:[.02,0],ArrowUp:[0,-.02],ArrowDown:[0,.02]}[e.key];
    if(!v)return;
    e.preventDefault();
    const [x,y]=streetSources.get(streetAsset()).points[activePoint];
    setFocus(x+v[0],y+v[1]);
  };
  nextSolo.onclick=()=>{
    if(theme.key==='food'&&inkMode&&state.layers.some(l=>l.dishInk))return dishes.next();
    const n=crypto.getRandomValues(new Uint32Array(1))[0];
    const next=nextLayoutSeed(layoutSeed,recentLayouts,n);
    recentLayouts=[...recentLayouts.slice(-2),layoutSeed%6];
    layoutSeed=next;
    previewSolo(true);
  };
  function cityThumb(source,uv){
    const canvas=document.createElement('canvas');
    canvas.width=104;canvas.height=104;
    const [x,y,w,h]=uv,iw=source.width,ih=source.height;
    const side=Math.min(iw*w,ih*h);
    canvas.getContext('2d').drawImage(source,iw*(x+w/2)-side/2,ih*(y+h/2)-side/2,side,side,0,0,104,104);
    return canvas;
  }
  const randomItem=items=>items[Math.floor(Math.random()*items.length)];
  function auxiliaryPool(plan){
    const pools={
      flower:['specimen-D.webp','specimen-T.webp','night-fern.png','petals.png'],
      cloud:['solo-moon.webp','solo-cloud.webp','specimen-D.webp'],
      food:['specimen-T.webp','petals.png','solo-berry.webp','night-fern.png'],
      coffee:['solo-bean.webp','notepad-source.png','specimen-T.webp','petals.png']
    };
    if(plan.theme==='general')return generalExtras.map(asset=>({asset,name:images.get(asset).name}));
    if(plan.theme==='city')return [...plan.details,...plan.extras].map((windowUV,i)=>({asset:plan.source,windowUV,name:(i<3?'街景取样':'局部放大')+' 0'+(1+i%3)}));
    return (pools[plan.theme]||[]).map(file=>({asset:'journal-stock-'+file,name:images.get('journal-stock-'+file).name}));
  }
  async function updateAux(add,pick,point){
    const plan=state.journalPlan;
    if(plan?.rule!=='single-subject'||state.style!==smartDesign.id)return;
    const items=state.layers.filter(l=>l.soloAux);
    const old=items.find(l=>l.id===selectedId)||items.at(-1);
    const pool=auxiliaryPool(plan);
    const same=(a,b)=>a.asset===b.asset&&String(a.windowUV)===String(b.windowUV);
    const unused=pool.filter(a=>!items.some(b=>same(a,b)));
    const city=plan.theme==='city';
    const chosen=pick||randomItem(unused.length?unused:pool.filter(a=>!old||!same(a,old)));
    if(!chosen)return;
    await loadAssets([chosen.asset]);
    if(state.journalPlan!==plan||signal.aborted||!images.get(chosen.asset)?.image)return;
    const layer=Collage.photo({id:chosen.asset,name:'辅助 · '+chosen.name},0,0,160,160,
      {fit:city?'cover':'contain',mask:chosen.asset.endsWith('moon.webp')?'circle':'rect',soloAux:true,signalVersion:1,
       windowUV:chosen.windowUV,opacity:93});
    const replacing=!add&&old&&state.layers.includes(old);
    const slots=city?[[177,166],[1017,589],[1005,145],[195,590]]:[[196,617],[1013,342],[204,141],[1010,130]];
    const free=slots.filter(([x,y])=>items.every(i=>Math.hypot(i.x-x,2*(i.y-y))>159));
    if(!point&&!replacing&&!free.length)return notice('辅助位置已满，请先替换或移除一个。');
    edit(()=>{
      if(replacing){
        Object.assign(old,{asset:chosen.asset,name:layer.name,mask:layer.mask,windowUV:chosen.windowUV,fit:layer.fit,tone:'original'});
        selectedId=old.id;
      }else{
        [layer.x,layer.y]=point||randomItem(free);state.layers.push(layer);selectedId=layer.id;
      }
      showTab('layers');
    },replacing?'已替换辅助元素。':'已添加独立辅助图层。');
  }
  $('solo-swap').onclick=()=>updateAux(false);
  $('solo-add').onclick=()=>updateAux(true);

  function soloReset(message){
    job?.abort();
    soloScene=null;
    proof.hidden=applySolo.disabled=nextSolo.disabled=true;
    $('solo-focus').hidden=true;
    $('solo-status').textContent=message;
  }
  function populateSolo(id=picker.value){
    const photos=photosForSolo();
    if(cityKit&&theme===cityTheme&&!photos.includes(cityKit[2]))photos.unshift(cityKit[2]);
    const samples=theme===general?subjects.map(t=>new Option('内置示例 · '+(t.key==='food'?'草莓':t.name),t.sample)):[new Option('内置示例','')];
    if(!manualLead||!photos.some(a=>a.id===id)&&!samples.some(o=>o.value===id))id=chooseLead(photos);
    picker.replaceChildren(...samples,...photos.map(a=>new Option(a.name,a.id)));
    picker.value=id||samples[0].value;
  }
  $( 'food-mode' ).onchange=()=>{resetLayout(false);previewSolo()};
  const plates=platePicker($('food-kit'),previewSolo);
  const used=document.createElement('div');
  used.style.cssText='display:flex;gap:6px;overflow-x:auto';
  picker.parentElement.after(used);
  function showSources(list){
    used.replaceChildren();
    for(const a of new Set(list.filter(Boolean))){
      const b=document.createElement('button'),img=document.createElement('img');
      b.type='button';b.className='button outline';b.style.cssText='height:auto;flex:none;padding:4px';
      img.src=a.src;img.alt=a.name;img.style.cssText='width:60px;height:48px;object-fit:cover;display:block';
      b.append(img,theme.key==='food'&&inkMode?(a.id===picker.value?'当前':'选用'):a===list[0]?'主图':'副图');
      b.onclick=()=>{picker.value=a.id;manualLead=true;previewSolo()};
      used.append(b);
    }
  }
  function restoreGeneral(){
    const plan=state.journalPlan;
    if(state.style!==smartDesign.id)return;
    if(plan?.theme==='city'||plan?.theme==='food'){
      theme=plan.theme==='city'?cityTheme:subjects.find(s=>s.key==='food');
      inkMode=false;
      layoutSeed=plan.seed||0;
      recentLayouts=[];
      manualLead=true;
      populateSolo(plan.lead||plan.source);
      nextSolo.disabled=false;
      for(const b of $('solo-themes').children)b.setAttribute('aria-pressed',String(b.dataset.subject===theme.key));
      return;
    }
    if(plan?.theme!=='general')return;
    theme=general;
    manualLead=true;
    layoutSeed=plan.seed;
    recentLayouts=[];
    localPhoto=images.get(plan.lead);
    populateSolo(plan.lead);
    for(const b of $('solo-themes').children)b.setAttribute('aria-pressed',String(b.dataset.subject==='general'));
    $('city-kit').hidden=$('ridge-examples').hidden=$('solo-focus').hidden=true;
    showSources(localPhoto?.uploaded?[localPhoto,...(plan.supportIds||[]).map(id=>images.get(id))]:[]);
    nextSolo.disabled=false;
    $('solo-status').textContent=(plan.supportIds?.length?'1 张主图 · '+plan.supportIds.length+' 张辅助图 · ':'')+'已套用通用模板 · 换一版会更换构图和辅助元素。';
  }
  async function previewSolo(keep=false){
    if(keep===true&&!proof.hidden){job?.abort();soloScene=null;applySolo.disabled=true;}else
      soloReset(theme.key==='city'?'正在选取街景细节…':picker.value?'正在本机提取主体…':'正在载入样片…');
    const task=job=new AbortController();
    const cancel=AbortSignal.any([signal,task.signal]);
    const selected=theme;
    const food=selected.key==='food';
    updateDishVisibility();
    if(food)used.replaceChildren();
    const sample=selected===general&&subjects.find(t=>t.sample===picker.value);
    const original=sample?null:images.get(picker.value);
    const lead=original?.id||sample?.sample||selected.sample;
    const previous=[...(state.journalPlan?.recentExtras||[]),...state.layers.filter(l=>l.soloAux).map(l=>l.asset)]
      .filter(id=>generalExtras.includes(id));
    if(sample&&!keep)resetLayout(false);
    const accent=selected!==general?selected.accent:sample&&!keep?sample.accent:pickExtra(layoutSeed,lead,previous);
    const city=selected===cityTheme;
    $('city-kit').hidden=selected!==cityTheme;
    $('ridge-examples').hidden=!city;
    $('ridge-demo').selectedIndex=original?-1:Math.max(0,$('ridge-demo').selectedIndex);
    const trio=city&&!original&&$('ridge-demo').value==='trio';
    const kit=selected===cityTheme&&cityKit?.[2]===original?cityKit:null;
    try{
      await loadAssets([accent,lead,...(trio?['ridge-sea','ridge-town']:[])]);
      cancel.throwIfAborted();
      let source=images.get(sample?.sample||selected.sample);
      if(food&&inkMode){
        const asset=original||source;
        const plan=plateScene(asset,studyDish(asset.image));
        const scene=smartScene(plan);
        scene.bg=plan.paper;
        scene.journalPlan={rule:plan.rule,version:plan.version,source:asset.id};
        soloScene={scene,original,support:pendingPhotos.filter(a=>a!==original)};
        proof.hidden=applySolo.disabled=nextSolo.disabled=false;
        if(activeTab==='compose'&&solo.open&&!solo.hidden)applySolo.click();
        return;
      }
      if(food){
        const all=original?[original,...photosForSolo().filter(a=>a!==original)]:[];
        const eligible=all.length===3&&all[1].image.width===1707&&all[1].image.height===1280&&all[2].image.width===1280&&all[2].image.height===1707;
        $('bbq-option').hidden=!eligible;
        const bbq=eligible&&$('food-mode').checked;
        const chosen=all.slice(all.length>1?1:0);
        if(all.length>5)return soloReset('整盘模板支持 1–5 张，请重新导入。');
        const cup='journal-stock-solo-cup.webp';
        await loadAssets(['city-street',cup]);
        let items=[images.get(selected.sample),images.get(cup)];
        if(original){
          items=chosen;
          if(!items.length)return soloReset('请启用至少一张餐盘照片。');
          if(!bbq){
            const engine=createCutoutEngine(cancel),parts=[];
            for(const a of items){
              const {uv}=detect(a);
              if(uv==="transparent"){parts.push(a);continue}
              if(uv){parts.push({...a,plateUV:uv});continue}
              let part=extracted.get(a);
              if(!part){
                let p;
                try{[p]=await engine.extract(a.image)}catch{cancel.throwIfAborted()}
                if(!p?.blob){parts.push({...a,fullFrame:true});continue}
                cancel.throwIfAborted();
                part=await prepareMaterial({id:nextMaterialId('solo-matte-'),kind:'cutout',blob:p.blob,name:'餐盘 · '+a.name});
                extracted.set(a,part);
              }
              parts.push(part);
            }
            items=parts;
          }
        }
        if(items.length>4)return soloReset('最多四盘，请停用一张配菜或重新框选。');
        const plan=supper(original||images.get('city-street'),items,layoutSeed,bbq);
        const entries=[];
        await loadAssets(plan.art.filter(l=>l.tableAccent&&l.asset).map(l=>l.asset));
        cancel.throwIfAborted();
        if(original){
          const engine=createCutoutEngine(cancel);
          for(const layer of plan.art.slice(2).filter(l=>l.kind==='photo'&&!l.tableAccent)){
            const index=items.findIndex(item=>item.id===layer.asset);
            const a=chosen[index],key=layer.supperCut||'auto';
            if(!a)continue;
            let item=items[index];
            const selection=plates.boxes.get(a)?.[key];
            if(selection){
              try{
                if(!selection.part){
                  const crop=localRegion(a.image,selection.uv);
                  const rim=plateBounds(crop);
                  if(Array.isArray(rim)&&rim[2]>.62&&rim[3]>.52){
                    const [x,y,w,h]=crop.uv;
                    selection.part={...a,plateUV:[x+rim[0]*w,y+rim[1]*h,rim[2]*w,rim[3]*h]};
                  }else{
                    const [result]=await engine.extract(crop);
                    cancel.throwIfAborted();
                    selection.part=await prepareMaterial({id:nextMaterialId('solo-matte-'),kind:'cutout',blob:result.blob,name:'框选 · '+a.name});
                  }
                }
                item=selection.part;
                delete layer.supperCut;
                const ratio=item.image.width/item.image.height*(item.plateUV?item.plateUV[2]/item.plateUV[3]:1);
                layer.w=Math.min(layer.w,layer.h*ratio);
                layer.h=layer.w/ratio;
                Object.assign(layer,{asset:item.id,windowUV:item.plateUV,mask:item.plateUV?'circle':'rect',fit:item.plateUV?'cover':'contain'});
              }catch{cancel.throwIfAborted();delete plates.boxes.get(a)[key];entries.failed=true}
            }
            if(item.plateUV){
              layer.points=traceRim(item.image,item.plateUV);
              layer.mask='polygon';
            }
            entries.push({a,key,item});
          }
        }
        cancel.throwIfAborted();
        plates.render(entries);
        await loadArtworkFonts(plan.art);
        cancel.throwIfAborted();
        plan.lead=lead;
        const scene=smartScene(plan);
        soloScene={scene,original,support:all.slice(1)};
        proof.hidden=applySolo.disabled=nextSolo.disabled=false;
      if(activeTab==='compose'&&solo.open&&!solo.hidden)applySolo.click();
        $('solo-status').textContent=entries.failed?'未识别到主体，保留自动结果，请重新框选':entries.some(e=>e.item.fullFrame)?'未识别的照片保留原框，可框选抠图':bbq?'烤肉店 · 整盘、杯子、托盘分层':original?'原图 → 抠图 · 点缩略图可框选替换':'食物手记 · 导入环境照与餐盘照';
        return;
      }
      if(city)source=original||source;
      else if(original){
        source=extracted.get(original);
        if(!source){
          const engine=createCutoutEngine(cancel);
          const [part]=await engine.extract(photoContent(original).image,{strict:false}).catch(()=>[]);
          cancel.throwIfAborted();
          if(part){
            source=await prepareMaterial({id:nextMaterialId('solo-matte-'),kind:'cutout',blob:part.blob,name:'主体 · '+original.name});
            cancel.throwIfAborted();
            extracted.set(original,source);
          }else source=photoContent(original);
        }
      }
      cancel.throwIfAborted();
      if(!source?.image||!images.get(accent)?.image)throw Error();
      const aspect=source.image.width/source.image.height;
      const support=trio?['ridge-sea','ridge-town'].map(id=>images.get(id)):original&&!kit?photosForSolo().filter(a=>a!==original):[];
      const study={...general,accent,accentName:images.get(accent).name,tilt:subjects.find(t=>t.accent===accent)?.tilt||0};
      if(sample)Object.assign(study,{study:sample,title:sample.title,note:sample.note});
      const plan=city?cityFragments(source,analysisOf(source),layoutSeed,kit,!kit):soloPlan(study,source.id,aspect,layoutSeed);
      if(!city){
        plan.lead=lead;
        plan.recentExtras=previous.slice(-3);
      }
      const inserts=city?support:support.map(photoContent);
      if(support.length&&!trio){
        if(city)composeDetails(plan,source,inserts,analysisOf);
        else addStudyDetails(plan,source,inserts,analysisOf);
      }else supportingPhotos(plan,support,analysisOf);
      if(!city)for(const a of [source,...inserts]){
        if(!a.range)continue;
        for(const layer of plan.art)if(layer.asset===a.id&&layer.windowUV){
          const [x,y,w,h]=layer.windowUV;
          layer.windowUV=[x,a.range[1]+a.range[3]*y,w,a.range[3]*h];
        }
      }
      await loadArtworkFonts(plan.art);
      cancel.throwIfAborted();
      const scene=smartScene(plan);
      soloScene={scene,original,kit,support:support.filter(a=>a.uploaded)};
      const refs=new Set(plan.art.map(l=>l.asset));
      showSources(original?[original,...(kit||support).filter(a=>a.uploaded&&refs.has(a.id))]:[]);
      const count=support.length?"1 张主图 · "+support.length+" 张辅助图 · ":"";
      proof.hidden=applySolo.disabled=nextSolo.disabled=false;
      if(activeTab==='compose'&&solo.open&&!solo.hidden)applySolo.click();
      if(city){
        if(kit){$('solo-status').textContent='富士山 · 山脊、列车、站钟、招牌与海边信号灯';return;}
        $('solo-focus').hidden=false;drawMap(source);
          $('solo-status').textContent=count+[cityTheme.name,'下沿交叠','侧向错落'][layoutSeed%3]+' · 选择取景编号后点原图调整。';return;
      }
      $('solo-status').textContent=count+(original?.id===source.id?'未提取到主体，已用原图排版。':'已套用通用模板 · 换一版会更换构图和辅助元素。');
    }catch{
      if(!cancel.aborted&&food&&inkMode)return soloReset('无法读取这张照片，请换一张。');
      if(!cancel.aborted&&food)return soloReset('未能识别主体，请重新框选并留出少量背景。');
      if(!cancel.aborted)soloReset(original?'未能提取主体，请换用轮廓清晰的照片或透明 PNG。':'未能载入示例，请重试。');
    }finally{task.abort()}
  }
  for(const t of [general,subjects.find(s=>s.key==='food'),cityTheme]){
    const button=makeButton(t.name,'',()=>{
      theme=t;populateSolo();resetLayout(t===general||picker.value&&!cityKit);activePoint=0;
      for(const b of $('solo-themes').children)b.setAttribute('aria-pressed',String(b===button));
      previewSolo();
    });
    button.dataset.subject=t.key;
    button.setAttribute('aria-pressed',String(t===theme));
    if(t===general){
      const stack=document.createElement('span');
      stack.className='solo-stack';
      for(const item of subjects.slice(0,3)){
        const thumb=imageElement(images.get(item.sample).src);
        thumb.alt='';
        stack.append(thumb);
      }
      button.prepend(stack);
    }else{
      const img=imageElement(images.get(t.sample).src);
      img.alt='';
      button.prepend(img);
    }
    $('solo-themes').append(button);
  }
  solo.ontoggle=async()=>{
    if(!solo.open)return soloReset('');
    await loaded;
    if(!signal.aborted&&solo.open&&!solo.hidden){
      populateSolo(manualLead?picker.value:localPhoto?.id||smartSources()[0]?.id||'');
      if(state.style===smartDesign.id&&state.journalPlan?.theme)nextSolo.disabled=false;
      else if(!layoutSeed&&picker.value&&!cityKit)resetLayout(true);
    }
  };
  $('ridge-demo').onchange=()=>{manualLead=true;picker.value='';resetLayout(false);previewSolo()};
  picker.onchange=()=>{manualLead=true;previewSolo()};
  $('solo-upload').onclick=()=>$('solo-file').click();
  $('solo-file').onchange=e=>{
    const files=Array.from(e.target.files);
    e.target.value='';
    return importSolo(files);
  };
  async function importSolo(files){
    if(!files.length)return;
    soloReset('正在读取照片…');
    if(files.some(f=>f.size>32*1024*1024)||state.uploads.length+files.length>MAX_UPLOADS)return soloReset('每张限 32 MB，素材总数最多 16 张。');
    const task=job=new AbortController();
    try{
      const photos=await Promise.all(files.map(file=>prepareMaterial({id:nextMaterialId('solo-photo-'),name:file.name,kind:'source',blob:file})));
      if(signal.aborted||task.signal.aborted)return;
      cityKit=null;pendingPhotos=photos;manualLead=theme===general||theme.key==='food'&&inkMode;resetLayout(theme.key!=='food');
      localPhoto=photos[0];
      populateSolo(manualLead?localPhoto.id:picker.value);
      previewSolo();
    }catch{if(!task.signal.aborted)soloReset('图片读取失败，请重试。')}
  }
  applySolo.onclick=()=>{
    if(!soloScene)return;
    const {scene,original}=soloScene;
    const uploads=[...state.uploads];
    if(original&&!uploads.includes(original.id)){
      if((!pendingPhotos.includes(original)&&original!==localPhoto)||uploads.length>=MAX_UPLOADS)return soloReset('素材已变更，请重新选择。');
      uploads.push(original.id);
    }
    for(const a of soloScene.kit||soloScene.support)if(!uploads.includes(a.id))uploads.push(a.id);
    if(uploads.length>MAX_UPLOADS)return soloReset('素材位不足。');
    pendingPhotos=[];
    edit(()=>{
      state={...state,...structuredClone(scene),uploads};
      bindDetail(state);
      selectedId=state.layers.find(l=>l.name==='主体 · 全貌')?.id;
    },scene.journalPlan?.theme==='general'?'已套用通用模板，可编辑切片、文字和辅助元素。':scene.journalPlan?.rule==='dish-sketch'?'已套用半幅手绘，可调整取景和文字。':'已套用单主体，可分别调整切片、文字和辅助元素。');
  };

  $('upload').addEventListener('click', openFilePicker);
  $('image-input').addEventListener('change', event => {
    queueFiles(event.target.files);
    event.target.value = '';
  });
  $('undo').addEventListener('click', () => navigateHistory(history, future, '已撤销。'));
  $('redo').addEventListener('click', () => navigateHistory(future, history, '已重做。'));
  $('aspect').addEventListener('change', event => edit(() => { state.aspect = event.target.value; }));
  $('region-count').addEventListener('change', event => {
    if (!ready || saving || drag || brushDraft || pathDraft || transformDrag) {
      event.target.value = state.regionCount;
      return;
    }
    edit(() => { state.regionCount = Number(event.target.value); });
  });
  $('restore').addEventListener('click', resetExample);
  $('remix').addEventListener('click', () => {
    if(gridPlan())return remixGrid();
    if(tripPlan())return remixTrip();
    if(activeArt())return shuffleArt();
    if (state.style !== smartDesign.id) return applyDesign(state.style, true);
    const plan=state.journalPlan;
    if(plan?.theme||plan?.rule==='dish-sketch'){
      showTab('compose');
      openTemplateSection('solo');
      return nextSolo.click();
    }
    showTab('compose');
    openTemplateSection('journal');
    $('journal-smart-generate').closest('details').open = true;
    if(smartDraft&&!smartNext.disabled)return smartNext.click();
    smartGenerate.click();
  });
  $('variation').addEventListener('input', updateVariation);
  $('variation').title = '改变下一次重组构图的幅度';
  for (const name of inspectorTabs) $('tab-' + name).addEventListener('click', () => showTab(name));
  root.querySelector('.inspector-tabs').addEventListener('keydown', event => {
    const movement = {ArrowLeft:-1, ArrowRight:1}[event.key];
    if (!movement && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const index = inspectorTabs.indexOf(activeTab);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? inspectorTabs.length - 1
      : (index + movement + inspectorTabs.length) % inspectorTabs.length;
    showTab(inspectorTabs[next], true);
  });
  $('add-shape').addEventListener('click', addPaper);
  $('add-type').addEventListener('click', addText);
  $('layer-up').addEventListener('click', () => arrangeLayer(1));
  $('layer-down').addEventListener('click', () => arrangeLayer(-1));
  $('layer-delete').addEventListener('click', deleteLayer);
  $('layer-toggle').addEventListener('click', () => {
    const layer = currentLayer();
    if (layer) edit(() => { updateLayer(layer, 'hidden', !layer.hidden); });
  });
  $('layer-replace').addEventListener('click', pickReplacement);
  for(const id of Object.keys(signalDefaults)){
    const input=$(id);
    input.oninput=()=>{
      const l=currentLayer();
      if(l?.kind!=='photo')return;
      filterEdit??=structuredClone(state);
      l.signalVersion=1;
      l[id]=input.valueAsNumber;
      input.nextElementSibling.value=input.value+'%';
      enqueuePaint();
    };
    input.onchange=input.onblur=finishFilter;
  }
  $('ascii-reroll').onclick=()=>{
    $('asciiMode').value='random';
    $('asciiMode').dispatchEvent(new Event('change'));
  };
  $('add-spark').onclick=()=>edit(()=>{
    const points=Array.from({length:10},(_,i)=>{const t=i*Math.PI/5-1.57,r=i%2?.238:.5;return [.5+r*Math.cos(t),.5+r*Math.sin(t)]});
    const layer=Collage.paper('星星','#ffda33',600,400,64,64,'polygon',10,{points,grain:true});
    state.layers.push(layer);selectedId=layer.id;
  });
  // Preserve the old coupled setting when editing an existing hand-drawn layer.
  function initialWave(layer){
    return layer.rimPattern==='hand'?Math.round((layer.rimStrength??70)/2):65;
  }
  function showPenControls(pattern){
    for(const id of ['rimWave','rimStrength'])$(id).parentElement.hidden=rimStyle(pattern)==='plain';
    $('rim-redraw').hidden=$('rim-inks').hidden=rimStyle(pattern)!=='double';
    syncInks();
  }
  $('rim-redraw').onclick=()=>{
    const layer=currentLayer();
    if(layer?.kind!=='photo'||rimStyle(layer.rimPattern)!=='double')return;
    if(!layer.paperEdge)return notice('请先增加描边宽度。');
    edit(()=>redrawRim(layer));
    $('rim-redraw').focus({preventScroll:true});
  };
  const inkButtons=root.querySelectorAll('[data-rim-ink]');
  function syncInks(){
    for(const b of inkButtons)b.setAttribute('aria-pressed',String($('rimColor').value===rimInks[b.dataset.rimInk]));
  }
  for(const b of inkButtons){
    const color=rimInks[b.dataset.rimInk];
    b.style.setProperty('--rim-ink',color);
    b.onclick=()=>{
      const layer=currentLayer();
      if(layer?.kind!=='photo'||layer.rimColor===color)return;
      edit(()=>{layer.rimColor=color});
      b.focus({preventScroll:true});
    };
  }
  for(const id of ['rimColor','rimPattern','rimWave','rimStrength','rimTransparency']){
    const el=$(id);
    el.oninput=()=>{
      const layer=currentLayer();if(layer?.kind!=='photo')return;
      filterEdit??=structuredClone(state);
      if((id==='rimPattern'&&el.value==='hand')||id==='rimStrength')layer.rimWave??=initialWave(layer);
      layer[id]=el.type==='range'?el.valueAsNumber:el.value;
      if(id==='rimColor')syncInks();
      if(id==='rimPattern'){
        if(el.value==='double'){
          applyDoubleRim(layer);
          $('rimColor').value=layer.rimColor;
          $('stock-edge-value').value=$('stock-edge').value=layer.paperEdge;
          $('rimStrength').value=layer.rimStrength;
          $('rimStrength').nextElementSibling.value=layer.rimStrength+'%';
        }
        showPenControls(el.value);
        $('rimWave').value=layer.rimWave??initialWave(layer);
        $('rimWave').nextElementSibling.value=$('rimWave').value+'%';
      }
      if(el.type==='range')el.nextElementSibling.value=el.value+'%';
      enqueuePaint();
    };
    el.onchange=el.onblur=finishFilter;
  }
  $('stock-edge').oninput=()=>{
    const l=currentLayer();
    if(l?.kind!=='photo')return;
    filterEdit??=structuredClone(state);
    $('stock-edge-value').value=l.paperEdge=$('stock-edge').valueAsNumber;
    enqueuePaint();
  };
  $('stock-edge').onchange=$('stock-edge').onblur=finishFilter;
  for(const id of ['stock-ascii','asciiMode','reverseTrail'])$(id).onchange=()=>{
    const l=currentLayer();
    if(l?.kind!=='photo')return;
    edit(()=>{
      l.signalVersion=1;
      if(id==='asciiMode')l.asciiMode=$(id).value==='random'?randomItem(['left','right','top','bottom'].filter(d=>d!==(l.asciiMode||'right'))):$(id).value;
      else l[id==='stock-ascii'?'asciiEdge':id]=$(id).checked;
    });
  };
  $('journal-mask-edge').addEventListener('change',event=>{
    const layer = currentLayer();
    if (!layer?.journalMatte || images.get(layer.asset)?.kind!=='cutout') return;
    edit(()=>updateLayer(layer,'alphaEdge',event.target.valueAsNumber),'已调整蒙版边缘。');
  });
  $('layer-image-input').addEventListener('change', replaceLayer);
  function pasteLayer(source) {
    if (!source) return;
    edit(() => {
      const copy = {...structuredClone(source), travelRole:undefined, gridPart:undefined,essayNote:undefined,gridBackdrop:undefined,gridCaption:undefined,gridCut:undefined, journalRole:undefined, journalEdits:undefined,
        journalManual:Boolean(state.journal), id:Collage.uid(), x:source.x+28, y:source.y+20, name:source.name+' 副本'};
      const selected = currentLayer();
      state.layers.splice(selected ? state.layers.indexOf(selected)+1 : state.layers.length, 0, copy);
      selectedId = copy.id;
      showTab('layers');
    }, '已粘贴图层。');
  }
  $('layer-copy').addEventListener('click', () => pasteLayer(currentLayer()));
  $('text-path-edit').addEventListener('click',()=>{
    const layer=currentLayer();
    if (layer?.kind!=='type' || layer.hidden || layer.detailAlpha===0 || drag || transformDrag) return;
    if (brushMode) toggleBrush(false);
    if (!pathDrawing) canvasView.setPanMode(false);
    toggleTextPath(!pathDrawing);
    if (pathDrawing) {
      stage.scrollIntoView({block:'nearest'});
      canvas.focus({preventScroll:true});
    }
    void loadJournalFonts().then(enqueuePaint);
  });
  $('text-path-clear').addEventListener('click',()=>{
    const layer=currentLayer();
    if (layer?.kind!=='type') return;
    toggleTextPath(false);
    edit(() => {
      if (layer.textPath) {
        const size=layer.h*layer.pathTextHeight;
        updateLayer(layer,'h',size*layer.text.split('\n').length);
        updateLayer(layer,'w',Math.max(size*2,Math.min(layer.w,size*8)));
      }
      for (const key of ['textPath','curvePath','curve']) updateLayer(layer,key,null);
    },'已恢复直排文字。');
  });
  rangeLayer('opacity');
  rangeLayer('fadeStrength');
  for (const id of Object.keys(transformFields)) {
    $(id).addEventListener('change',()=>updateTransformValue(id));
  }
  $('tool-brush').addEventListener('click',()=>{if (ready && !transformDrag) toggleBrush(!brushMode);});
  $('tool-tape').addEventListener('click',addTapeLayer);
  for (const kind of ['resize','rotate','tape']) {
    const button=$('transform-'+kind);
    button.addEventListener('pointerdown',event=>startTransform(event,kind));
    button.addEventListener('pointermove',moveTransform);
    button.addEventListener('pointerup',endTransform);
    button.addEventListener('pointercancel',event=>endTransform(event,true));
    button.addEventListener('lostpointercapture',event=>endTransform(event,true));
    button.addEventListener('keydown',event=>handleKey(event,kind));
  }
  for (const key of ['mask', 'tone', 'blend', 'fadeDirection']) {
    $(key).addEventListener('change', event => {
      const layer = currentLayer();
      if (layer) edit(() => { updateLayer(layer, key, event.target.value); });
    });
  }
  $('layer-color').addEventListener('change', event => {
    const layer = currentLayer();
    if (layer) edit(() => { updateLayer(layer, 'color', event.target.value); });
  });
  $('layer-text').addEventListener('change', event => {
    const layer = currentLayer();
    if (layer) edit(() => {
      updateLayer(layer, 'text', event.target.value.trim() || '文字');
      if (!layer.filmLabel) layer.name = layer.text;
    });
  });

  $('journal-pick').addEventListener('click', () => $('journal-files').click());
  $('layer-font').append(new Option('系统默认', ''),
    ...JournalArt.fonts.map(font => new Option(font.name, font.id)));
  $('layer-font').addEventListener('change', async event => {
    const layer = currentLayer();
    if (layer?.kind !== 'type') return;
    const font = event.target.value;
    await loadArtworkFonts([{...layer, font}]);
    if (!signal.aborted && currentLayer() === layer && $('layer-font').value === font) {
      edit(() => updateLayer(layer, 'font', font));
    }
  });
  $('journal-files').addEventListener('change', event => {
    loadJournalFiles(event.target.files);
    event.target.value = '';
  });
  $('journal-regenerate').addEventListener('click', regenerateJournal);
  function journalHasFiles(event) {
    return Array.from(event.dataTransfer?.types || []).includes('Files');
  }
  $('journal-pick').addEventListener('dragover', event => {
    if (!journalHasFiles(event)) return;
    event.preventDefault();
    $('journal-pick').classList.add('is-dragging');
  });
  $('journal-pick').addEventListener('dragleave', event => {
    if (!(event.relatedTarget instanceof Node) || !$('journal-pick').contains(event.relatedTarget)) $('journal-pick').classList.remove('is-dragging');
  });
  $('journal-pick').addEventListener('drop', event => {
    if (!journalHasFiles(event)) return;
    event.preventDefault();
    $('journal-pick').classList.remove('is-dragging');
    loadJournalFiles(event.dataTransfer.files);
  });
  for (const kind of ['edge','fill','type']) $('journal-add-' + kind).addEventListener('click', () => addJournalElement(kind));
  $('journal-pattern').addEventListener('change', event => {
    const layer = currentLayer();
    if (layer?.kind !== 'mark') return;
    const list = layer.markGroup === 'edge' ? JournalMarks.edge : JournalMarks.fill;
    const pattern = list.find(item => item.id === event.target.value);
    if (!pattern) return;
    const previousPattern = layer.pattern;
    edit(() => {
      updateLayer(layer, 'pattern', pattern.id);
      if (JournalMarks.isCrop(pattern.id) && !JournalMarks.isCrop(previousPattern)) placeCropMark(layer);
      if (pattern.id === 'code') updateLayer(layer,'opacity',Math.max(layer.opacity,88));
      layer.name = markName(layer.markGroup, pattern.name);
    });
  });
  canvas.addEventListener('dblclick', event => {
    if (brushMode || pathDrawing || viewportState.panMode || viewportState.spacePan) return;
    const [x,y] = canvasPoint(event);
    const layer = Renderer.hitTest(canvas.getContext('2d'), state, x, y, images);
    if (layer?.kind === 'type') {
      chooseLayer(layer.id, true);
      $('layer-text').focus();
      $('layer-text').select();
    }
  });
  canvas.addEventListener('pointerdown', startDrag);
  canvas.addEventListener('pointermove', moveDrag);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', event => endDrag(event, true));
  canvas.addEventListener('lostpointercapture', event => endDrag(event, true));
  stage.addEventListener('dragenter', event => {
    if (!fileDrag(event)) return;
    event.preventDefault();
    stageDragDepth++;
    stage.classList.add('drop-active');
  });
  stage.addEventListener('dragover', event => {
    if (!fileDrag(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  stage.addEventListener('dragleave', () => {
    stageDragDepth = Math.max(0, stageDragDepth - 1);
    if (!stageDragDepth) stage.classList.remove('drop-active');
  });
  stage.addEventListener('drop', event => {
    clearOverlay();
    if (!fileDrag(event)) return;
    event.preventDefault();
    queueFiles(event.dataTransfer.files);
  });
  $('export').addEventListener('click', () => openExport());
  $('export-region').addEventListener('click', () => openExport(String(selectedRegion)));
  $('resolution').addEventListener('change', renderExportSize);
  $('export-area').addEventListener('change', renderExportSize);
  $('download').addEventListener('click', downloadWork);
  $('view').addEventListener('click', async () => {
    if (!ready) return;
    await loadArtworkFonts(state.layers);
    await loadAssets(state.layers.map(layer => layer.asset));
    await prepareInk(state.layers,images);
    if (signal.aborted) return;
    Renderer.paint($('preview-canvas'), state, images);
    $('view-dialog').showModal();
  });
  root.addEventListener('keydown', event => {
    if(event.key==='Escape'&&areaMode){cancelArea();event.preventDefault();return}
    if (event.key === 'Escape' && viewportState.panMode && !root.querySelector('dialog[open]')) {
      event.preventDefault();
      canvasView.setPanMode(false);
      return;
    }
    if (event.key==='Escape' && (brushMode || transformDrag || pathDrawing)) {
      event.preventDefault();
      if (transformDrag) endTransform(null,true);
      if (brushMode) toggleBrush(false);
      if (pathDrawing) toggleTextPath(false);
      return;
    }
    if (brushDraft || pathDraft || transformDrag) return;
    const field = event.target.closest?.('input,select,textarea,dialog,[contenteditable]');
    if (field || event.defaultPrevented || !ready) return;
    const key = event.key.toLowerCase();
    if(areaMode&&!event.ctrlKey&&!event.metaKey&&['delete','backspace','arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
      event.preventDefault();event.stopPropagation();
      if(!selectedArea||areaDrag)return;
      if(key==='delete'||key==='backspace')updateArea(null);
      else{
        const step=event.shiftKey?10:1;
        const dx=(Number(key==='arrowright')-Number(key==='arrowleft'))*step/canvas.width;
        const dy=(Number(key==='arrowdown')-Number(key==='arrowup'))*step/canvas.height;
        updateArea(movedArea(selectedArea.rect,dx,dy));
      }
      return;
    }
    if (event.target === canvas && !event.ctrlKey && !event.metaKey && !event.altKey) {
      if (key === '0' || ['+','=','-'].includes(key)) {
        event.preventDefault();
        if (key === '0') canvasView.fit();
        else canvasView.zoomBy(key === '-' ? 1 / 1.25 : 1.25);
        return;
      }
    }
    if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey &&
        event.target.closest?.('#studio') && document.getSelection()?.isCollapsed!==false) {
      const layer = currentLayer();
      if (key === 'v' && layerClipboard) {
        event.preventDefault();
        pasteLayer(layerClipboard);
        return;
      }
      if (layer && ['c','x','d'].includes(key)) {
        event.preventDefault();
        if (key === 'd') pasteLayer(layer);
        else {
          layerClipboard = structuredClone(layer);
          if (key === 'x') deleteLayer();
          else notice('已复制图层，按 Ctrl/⌘+V 粘贴。');
        }
        return;
      }
    }
    if ((event.ctrlKey || event.metaKey) && ['z', 'y'].includes(key)) {
      event.preventDefault();
      if (event.shiftKey || key === 'y') navigateHistory(future, history, '已重做。');
      else navigateHistory(history, future, '已撤销。');
      return;
    }
    const layer = currentLayer();
    if (!layer || (event.target !== canvas && !event.target.closest?.('#panel-layers, .atelier-layer-browser'))) return;
    if (key === 'delete' || key === 'backspace') {
      event.preventDefault();
      deleteLayer();
    }
    const directions = {arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1]};
    if (!directions[key]) return;
    event.preventDefault();
    const [dx, dy] = directions[key];
    const step = event.shiftKey ? 20 : 4;
    edit(() => {
      layer.x += dx*step;
      layer.y += dy*step;
    });
  });

  async function restoreProject(value) {
    const packed = await unpackProject(value);
    const draft = packed.atelier;
    if (!draft || !styleById.has(draft.style) || !Object.hasOwn(Renderer.sizes, draft.aspect) ||
        !Array.isArray(draft.uploads) || !Array.isArray(packed.materials) || packed.materials.length > 128) {
      throw new Error('无法读取这个拼贴工程。');
    }
    await Promise.all(packed.materials.map(record => prepareMaterial({
      ...record, blob: deserializeMaterial(record)
    })));
    const {split, ...saved} = draft;
    const layers = Collage.restoreLayerIds(packed.layers).map(normalizeCropMark);
    state = {...saved, regionCount:Renderer.grid(draft).count, layers};
    if (state.montage) setMontageControls(state.montage);
    else if (styleById.get(state.style).group === 'montage') setMontageControls();
    showTab(state.regionCount > 1 ? 'regions' : 'layers');
  }

  async function saveStudio() {
    if (!ready || saving || !state.layers.length) return;
    saving = true;
    const button = $('atelier-save');
    button.disabled = true;
    const page = root.querySelector('.page');
    page.inert = true;
    const actions = ['atelier-back', 'atelier-grade', 'export'].map($);
    for (const action of actions) action.disabled = true;
    try {
      finishFilter();
      if(tripPlan()&&tripPending)await tripPending.task;
      const snapshot = JSON.stringify(state);
      const {layers, ...draft} = JSON.parse(snapshot);
      const used = [...new Set([...draft.uploads, ...layers.map(layer => layer.asset)])];
      await loadArtworkFonts(layers);
      await loadAssets(used);
      await prepareInk(layers,images);
      signal.throwIfAborted();
      const materials = await Promise.all(used.map(id => images.get(id)).filter(asset => asset?.uploaded).map(serializeMaterial));
      const project = await packProject({layers, atelier:draft, materials});
      const picture = document.createElement('canvas');
      const scene = {...draft, layers};
      const ratio = Math.min(1, 1400 / Math.max(...Renderer.dimensions(scene)));
      Renderer.paint(picture, scene, images, {ratio});
      const preview = await canvasBlob(picture, 'image/jpeg', .88);
      signal.throwIfAborted();
      await onSave({project, preview, width:picture.width, height:picture.height});
      savedState = snapshot;
      notice('拼贴已保存到画布。');
    } catch (error) {
      if (!signal.aborted) notice(error.message.replace('调色工程','拼贴工程'));
    } finally {
      saving = false;
      button.disabled = false;
      page.inert = false;
      for (const action of actions) action.disabled = false;
    }
  }

  $('atelier-save').addEventListener('click', saveStudio, {signal});
  signal.addEventListener('abort', () => {
    canvasView.destroy();
    for (const asset of images.values()) {
      if (asset.uploaded) URL.revokeObjectURL(asset.src);
    }
  }, {once:true});
  return {
    ready:loaded,
    useMaterials,
    cutoutPhoto,
    mountTemplates,
    mountReferences,
    isDirty:() => ready && savedState !== JSON.stringify(state),
    isSaving:() => saving
  };
}
