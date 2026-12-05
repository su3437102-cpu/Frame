'use strict';
// LAN HTTP exposes getRandomValues, but not the secure-context randomUUID API.
// Install the UUID fallback before any canvas or PS creation handlers run.
if(typeof crypto.randomUUID!=='function')crypto.randomUUID=function(){
 const bytes=crypto.getRandomValues(new Uint8Array(16));
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
 return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], KEY='framelab:r11:v1:desk', RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const paths={note:'M5 3h14v18H5Z M8 8h8 M8 12h8 M8 16h5',link:'M10 14l4-4 M9 15l-2 2a4 4 0 0 1-5-5l5-5a4 4 0 0 1 5 0 M15 9l2-2a4 4 0 0 1 5 5l-5 5a4 4 0 0 1-5 0',todo:'M3 6l2 2 3-4 M11 6h10 M3 13l2 2 3-4 M11 13h10 M11 20h10',line:'M3 19 21 5 M14 5h7v7',board:'M3 4h18v16H3Z M3 8h18 M8 8v12',column:'M5 3h14v18H5Z M5 8h14 M8 12h8 M8 16h8',image:'M3 4h18v16H3Z M3 17l6-6 4 4 3-3 5 5 M15 8h.01',upload:'M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6',trash:'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2Z M9 3v16 M15 5v16',work:'M3 7h18v14H3Z M8 7V3h8v4 M3 12h18',grip:'M9 6h.01 M15 6h.01 M9 12h.01 M15 12h.01 M9 18h.01 M15 18h.01'};
const icon=n=>n==='line'?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="19" r="2.5"/><path d="M7 17 17 7m-5 0h5v5 M17 3h4v4"/></svg>':`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[n]||paths.board}"/></svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Show the original labels for saved demo objects from the translated release.
const demoNames = new Map([
 ['zone-templates', {translated:'模板', original:'Templates'}],
 ['zone-ps', {translated:'Pikado', original:'Photoshop'}],
 ['column-mood', {translated:'灵感笔记', original:'Visual notes'}],
]);
function objectName(object) {
 const demo = demoNames.get(object.id);
 return demo && object.name === demo.translated ? demo.original : object.name;
}
function photoDescription(object) {
 return object.description === '工作预览 · 原片请单独保存' ? '本地照片' : object.description;
}
const names=['雾中的山谷','山脊与光','森林来信','旷野之上','夜色将至','湖岸记忆','林间漫步','地平线','秋日散记','远山的轮廓','静谧时刻','自然的纹理','旅途片段','晨光微澜','山间小径','云与湖','无声之境','绿色边界','日落之前','回到旷野','风的形状','湖边日记','未命名的季节','远方来信','光影采集','雨后山林','旅人视角','慢慢行走','北方的风','最后一束光'];
function initialCanvasCamera(){const width=$('#desk').clientWidth||innerWidth;return {x:30,y:28,z:Math.max(.52,Math.min(.85,(width-48)/1470))}}
function seed(){const featured=[[150,135,310,207,-3],[490,102,225,300,2],[205,390,240,165,2],[460,425,290,193,-2],[78,640,240,160,-2],[345,690,265,177,3],[640,680,230,155,-1],[820,790,260,173,2]];let objects=names.map((name,i)=>{let a=featured[i]||[120+(i-8)%5*270,1020+Math.floor((i-8)/5)*235,240,160,(i%5-2)*1.1];return {id:'project-'+i,type:'image',name,src:`assets/photo-${i%8}.jpg`,x:a[0],y:a[1],w:a[2],h:a[3],r:a[4],z:i+1,description:'摄影探索 · 示例项目',demo:true}});objects.push({id:'note-intro',type:'note',name:'观察与收集',text:'收集光线、颜色与偶然。\n\n让想法在桌面上慢慢成形。',x:805,y:135,w:220,h:175,r:0,z:31},{id:'zone-templates',type:'zone',name:'Templates',kind:'templates',x:1110,y:100,w:340,h:275,r:0,z:0},{id:'zone-work',type:'zone',name:'工作台',kind:'work',x:1130,y:455,w:340,h:255,r:0,z:0},{id:'zone-ps',type:'zone',name:'Photoshop',kind:'ps',x:1190,y:750,w:310,h:200,r:0,z:0},{id:'column-mood',type:'column',name:'Visual notes',text:'光线\n清晨，柔和的侧光\n\n色彩\n苔绿、石灰、雾白',x:805,y:395,w:220,h:260,r:0,z:32});return {version:1,objects,trash:[],camera:initialCanvasCamera(),theme:'light',icons:'linear'}};
const deviceStore=createDeviceStore(KEY),cloudWorkspace=document.body.hasAttribute('data-cloud');
let state=seed(),devicePending=false,deviceGeneration=0,saveCloud=null;
let selected=new Set(),undo=[],redo=[],gesture=null,space=false,level='mid',saveTimer,mapTimer,toastTimer,viewFrame,menu='',mobileCategory='image',focusBefore;
const desk=$('#desk'),world=$('#world'),dialog=$('#dialog');
function validate(v){if(!v||v.version!==1||!Array.isArray(v.objects)||v.objects.length>2000||!v.camera||!Number.isFinite(v.camera.z)||v.camera.z<.15||v.camera.z>3||!Number.isFinite(v.camera.x)||!Number.isFinite(v.camera.y))throw Error('不是有效的 R11 v1 备份');let ids=new Set();for(let o of v.objects){if(!['image','note','column','board','zone','link','todo','line'].includes(o.type)||!['x','y','w','h'].every(k=>Number.isFinite(o[k]))||o.w<30||o.h<20||o.w>10000||o.h>10000||typeof o.id!=='string'||ids.has(o.id))throw Error('对象数据无效');ids.add(o.id);if(o.src&&!/^(assets\/photo-[0-7]\.jpg|data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+)$/i.test(o.src))throw Error('不支持的图片来源')}v.connections=Array.isArray(v.connections)?v.connections.filter(e=>e&&typeof e.id==='string'&&typeof e.from==='string'&&typeof e.to==='string'&&Number.isFinite(e.bend)).slice(0,4000):[];return {...v,trash:Array.isArray(v.trash)?v.trash:[],theme:v.theme==='dark'?'dark':'light',icons:v.icons==='hand'?'hand':'linear'}}
function snapshot(){return JSON.stringify(state)}
function checkpoint(){undo.push(snapshot());if(undo.length>60)undo.shift();redo=[]}
function save(){
 if(cloudWorkspace){saveCloud?.();return}
 clearTimeout(saveTimer);devicePending=true;const generation=++deviceGeneration;$('#saveState').textContent='正在保存…';
 saveTimer=setTimeout(async()=>{
  const text=snapshot();
  try{
   await deviceStore.write({snapshot:text});
   if(deviceGeneration===generation){devicePending=false;$('#saveState').textContent='已保存到此设备'}
  }catch{
   $('#saveState').textContent='本机保存失败，请导出备份';
  }
 },150);
}
function openWorkspace(){
 if(!document.body.classList.contains('workspace-loading'))return;
 document.body.classList.remove('workspace-loading');
 for(const element of $$('[data-workspace-region]'))element.inert=false;
 $('#workspaceStatus').hidden=true;
}
window.addEventListener('DOMContentLoaded',async()=>{
 if(cloudWorkspace)return;
 let record;
 try{
  record=await deviceStore.read();
  if(record)state=validate(JSON.parse(record.snapshot));
  $('#saveState').textContent=record?'已保存到此设备':'本机工作空间';
 }catch{$('#saveState').textContent='无法读取本机存储'}
 applyBoardLocation();openWorkspace();
 if(record?.legacy)save();
});
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('visible'),2800)}
function update(){render();save()}
function zoneHTML(o){if(o.kind==='templates')return `<div class="swatches"><img src="assets/photo-0.jpg" alt="示例封面"><img src="assets/photo-2.jpg" alt="示例封面"><img src="assets/photo-5.jpg" alt="示例封面"></div><button data-template="mood">摄影情绪板 <small> Moodboard</small></button><button data-template="story">项目故事板 <small> Storyboard</small></button>`;if(o.kind==='work')return `<p>把收集的照片组织成一个故事。</p><button data-action="boards">项目与素材库</button><button data-action="add-column">＋ 创建整理栏</button><button data-action="export">导出桌面备份</button>`;return `<p>将选中的照片保存到本机，继续在 Photoshop 中编辑。</p><button data-action="download-image">导出选中照片</button><small>本版提供文件交接，尚未连接 Photoshop。</small>`}
function objectHTML(o){if(o.type==='image')return `<div class="inner"><img src="${esc(o.src)}" alt="${esc(objectName(o))}" draggable="false"><div class="caption">${esc(objectName(o))}<small>${esc(photoDescription(o))}</small></div></div>`;if(o.type==='zone')return `<div class="zoneheader">${icon(o.kind==='work'?'work':'board')}${esc(objectName(o))}<span>⠿</span></div><div class="zonecontent">${zoneHTML(o)}</div>`;if(o.type==='column')return `<div class="inner"><h3>${esc(objectName(o))}</h3><div class="columnline"></div>${(o.text||'双击添加内容').split('\n\n').map(t=>`<div class="sample">${esc(t).replace(/\n/g,'<br>')}</div>`).join('')}</div>`;if(o.type==='board')return `<div class="inner">${icon('board')}<h3>${esc(objectName(o))}</h3><small>双击打开画板</small></div>`;if(o.type==='line')return `<div class="inner"><svg viewBox="0 0 200 40" style="width:100%;height:100%"><path d="M2 20h196"/></svg></div>`;if(o.type==='todo')return `<div class="inner"><h3>${esc(objectName(o))}</h3>${(o.text||'收集参考\n挑选照片\n整理思路').split('\n').map((t,i)=>`<label class="task"><input type="checkbox" data-task="${i}" ${o.done?.includes(i)?'checked':''}> ${esc(t)}</label><br>`).join('')}</div>`;return `<div class="inner">${o.type==='link'?icon('link'):''}<p>${esc(o.text||o.name)}</p>${o.type==='link'?'<small>双击编辑链接</small>':''}</div>`}
function render(){document.body.classList.toggle('dark',state.theme==='dark');document.body.classList.toggle('handdrawn',state.icons==='hand');world.innerHTML=visibleObjects().map(o=>`<article tabindex="0" role="group" aria-label="${esc(objectName(o))}" class="object ${o.type}${selected.has(o.id)?' selected':''}" data-id="${esc(o.id)}" style="left:${o.x}px;top:${o.y}px;width:${o.w}px;height:${o.h}px;transform:rotate(${o.r||0}deg);z-index:${o.z||0}">${objectHTML(o)}<button class="resize" aria-label="调整 ${esc(objectName(o))} 尺寸"></button></article>`).join('');renderCamera();selectionUI();renderMobile();$$('i[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon))}
function selectionUI(){$$('.object').forEach(el=>el.classList.toggle('selected',selected.has(el.dataset.id)));$('#selectionbar').hidden=!selected.size;$('#selectedcount').textContent=`${selected.size} 项`}
function renderCamera(){let c=state.camera;world.style.transform=`translate(${c.x}px,${c.y}px) scale(${c.z})`;let step=22*c.z;while(step<16)step*=2;while(step>34)step/=2;desk.style.backgroundSize=`${step}px ${step}px`;desk.style.backgroundPosition=`${c.x}px ${c.y}px`;$('#zoom').textContent=`${Math.round(c.z*100)}% ⌄`;let old=level;if(level==='far'&&c.z>.43)level='mid';else if(level==='near'&&c.z<1.05)level='mid';else if(level==='mid'){if(c.z<.36)level='far';else if(c.z>1.17)level='near'}world.className=level;if(old!==level)world.querySelectorAll('.zonecontent').forEach(e=>{if(!RM)e.animate([{opacity:0,transform:'perspective(800px) rotateX(-8deg)'},{opacity:1,transform:'none'}],{duration:300})});drawMap();edges()}
function showMap(){clearTimeout(mapTimer);$('#minimap').classList.add('visible');mapTimer=setTimeout(()=>$('#minimap').classList.remove('visible'),1200)}
function bounds(){let a=visibleObjects();return {x:Math.min(-100,...a.map(o=>o.x))-40,y:Math.min(-100,...a.map(canvasObjectTop))-40,r:Math.max(1600,...a.map(o=>o.x+canvasObjectWidth(o)))+40,b:Math.max(1000,...a.map(o=>canvasObjectTop(o)+canvasObjectHeight(o)))+40}}
function drawMap(){let b=bounds(),s=Math.min(210/(b.r-b.x),135/(b.b-b.y)),c=state.camera;$('#map').innerHTML=visibleObjects().map(o=>`<rect x="${(o.x-b.x)*s}" y="${(canvasObjectTop(o)-b.y)*s}" width="${canvasObjectWidth(o)*s}" height="${canvasObjectHeight(o)*s}" fill="${state.theme==='dark'?'#777':'#aaa'}" opacity="${o.type==='zone'?.3:.65}"/>`).join('')+`<rect x="${(-c.x/c.z-b.x)*s}" y="${(-c.y/c.z-b.y)*s}" width="${desk.clientWidth/c.z*s}" height="${desk.clientHeight/c.z*s}" fill="none" stroke="${state.theme==='dark'?'#fff':'#111'}" stroke-width="1"/>`}
function edges(){const c=state.camera;$('#edgeNav').innerHTML=visibleObjects().filter(o=>o.type==='zone'&&(o.x*c.z+c.x>desk.clientWidth-30||o.y*c.z+c.y>desk.clientHeight-30|| (o.x+o.w)*c.z+c.x<0||(o.y+o.h)*c.z+c.y<0)).map((o,i)=>`<button style="top:${140+i*43}px" data-locate="${o.id}">${esc(objectName(o))} ›</button>`).join('')}
function point(e){let r=desk.getBoundingClientRect();return {x:(e.clientX-r.left-state.camera.x)/state.camera.z,y:(e.clientY-r.top-state.camera.y)/state.camera.z}}
// Keep the fitted preview height separate from the user's saved node dimensions.
const workbenchPhotoRatios = new WeakMap();
const workbenchDisplayHeights = new WeakMap();
const workbenchDisplayWidths = new WeakMap();
const workbenchDisplayTopOffsets = new WeakMap();
function canvasObjectTop(object){
 return object.y-(workbenchDisplayTopOffsets.get(object) ?? 0);
}
function canvasObjectHeight(object){
 return workbenchDisplayHeights.get(object) ?? object.h;
}
function canvasObjectWidth(object){
 return workbenchDisplayWidths.get(object) ?? object.w;
}
function fitWorkbenchPhotoFrame(object,card){
 const ratio=workbenchPhotoRatios.get(object);
 const emptyPS=object.variant==='ps'&&card.classList.contains('ps-frame-empty');
 if(!ratio&&!emptyPS)return false;
 let height=ratio?Math.min(10000,Math.max(74,(object.w-28)*ratio+58)):object.h;
 const previous=!ratio?object.h:hasWorkbenchFrame(object)
  ? workbenchFrameSize(object,object.w,ratio).h
  : object.w*ratio;
 if(height>previous){
  for(const neighbor of visibleObjects()){
   if(neighbor===object||neighbor.type==='zone'||neighbor.x>=object.x+object.w||neighbor.x+neighbor.w<=object.x)continue;
   const gap=neighbor.y-object.y;
   if(gap>=Math.max(74,previous)-.1)height=Math.min(height,gap);
  }
 }
 let top=0,right=0,hover=false;
 if(object.variant==='ps'){
  // Keep the photograph anchored while the frame follows the stack up and right.
  top=10;right=10;hover=true;
  for(const neighbor of visibleObjects()){
   if(neighbor===object||neighbor.type==='zone')continue;
   const nx=neighbor.x,ny=canvasObjectTop(neighbor);
   const nr=nx+canvasObjectWidth(neighbor),nb=ny+canvasObjectHeight(neighbor);
   if(nx<object.x+object.w+16&&nr>object.x&&nb<=object.y&&nb>object.y-16){
    top=Math.min(top,object.y-nb);hover=false;
   }
   if(ny<object.y+height&&nb>object.y-16&&nx>=object.x+object.w&&nx<object.x+object.w+16){
    right=Math.min(right,nx-object.x-object.w);hover=false;
   }
  }
  card.style.setProperty('--ps-frame-top',top+'px');
  card.style.setProperty('--ps-frame-right',right+'px');
  card.classList.toggle('ps-frame-can-expand',hover);
 }
 height+=top;
 const width=object.w+right;
 const changed=workbenchDisplayHeights.get(object)!==height||workbenchDisplayWidths.get(object)!==width||workbenchDisplayTopOffsets.get(object)!==top;
 workbenchDisplayHeights.set(object,height);
 workbenchDisplayWidths.set(object,width);
 workbenchDisplayTopOffsets.set(object,top);
 card.classList.toggle('workbench-equal-frame',Boolean(ratio));
 card.style.width=width+'px';
 card.style.marginTop=-top+'px';
 card.style.height=height+'px';
 return changed;
}
const workbenchFrameMinimum = {w:180,h:144};
const gradingFrameInset = {inline:28,block:24,footer:40};
function hasWorkbenchFrame(object){
 return object.type==='image'&&(object.variant==='ps'||(object.variant==='ai'&&object.aiEditor!=='collage'));
}
function workbenchFrameSize(object,width,ratio=object.imageRatio){
 // Reserve the existing frame space when a blank/older card has no decoded photo.
 const grading=object.variant==='ai';
 const padding=grading?2*gradingFrameInset.inline:24,chrome=grading?gradingFrameInset.block+gradingFrameInset.footer:80;
 const scale=Number.isFinite(ratio)&&ratio>0?ratio:Math.max(1,object.h-chrome)/Math.max(1,object.w-padding);
 const w=Math.min(10000,Math.max(workbenchFrameMinimum.w,width));
 const h=Math.min(10000,Math.max(workbenchFrameMinimum.h,(w-padding)*scale+chrome));
 return {w,h};
}
function resizeCanvasObject({id,objects,el},dx,dy){
 const object=state.objects.find(item=>item.id===id);
 const initial=objects.find(item=>item.id===id);
 if(hasWorkbenchFrame(object)){
  Object.assign(object,workbenchFrameSize(initial,initial.w+dx,object.imageRatio));
 }else{
  object.w=Math.max(80,initial.w+dx);
  object.h=object.type==='image'?object.w*(object.imageRatio||initial.h/initial.w):Math.max(60,initial.h+dy);
 }
 el.style.width=object.w+'px';
 el.style.height=object.h+'px';
 fitWorkbenchPhotoFrame(object,el);
}
function canvasBoardCard(id){return world.querySelector(`.board[data-id="${CSS.escape(id)}"] > .board-cutout`)}
function inMarquee(object,left,top,right,bottom){
 if(object.type==='zone')return false;
 if(object.type!=='board'){
  const y=canvasObjectTop(object);
  return object.x<right&&object.x+canvasObjectWidth(object)>left&&y<bottom&&y+canvasObjectHeight(object)>top;
 }
 const rect=canvasBoardCard(object.id)?.getBoundingClientRect();
 if(!rect)return false;
 const start=point({clientX:rect.left,clientY:rect.top}),end=point({clientX:rect.right,clientY:rect.bottom});
 return start.x<right&&end.x>left&&start.y<bottom&&end.y>top;
}
function cameraTo(target,animate=true){cancelAnimationFrame(viewFrame);let from={...state.camera},t0=performance.now();function frame(now){let t=RM||!animate?1:Math.min(1,(now-t0)/500),k=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;state.camera={x:from.x+(target.x-from.x)*k,y:from.y+(target.y-from.y)*k,z:from.z+(target.z-from.z)*k};renderCamera();showMap();if(t<1)viewFrame=requestAnimationFrame(frame);else save()}viewFrame=requestAnimationFrame(frame)}
function locate(id){let o=state.objects.find(o=>o.id===id);if(!o)return;cameraTo({x:desk.clientWidth/2-(o.x+canvasObjectWidth(o)/2)*.95,y:desk.clientHeight/2-(canvasObjectTop(o)+canvasObjectHeight(o)/2)*.95,z:.95})}
function zoomAt(z,x=desk.clientWidth/2,y=desk.clientHeight/2){let c=state.camera;z=Math.min(3,Math.max(.15,z));cameraTo({x:x-(x-c.x)*z/c.z,y:y-(y-c.y)*z/c.z,z},false)}
desk.addEventListener('wheel',e=>{e.preventDefault();cancelAnimationFrame(viewFrame);if(e.ctrlKey){let r=desk.getBoundingClientRect(),c=state.camera,z=Math.min(3,Math.max(.15,c.z*Math.exp(-e.deltaY*.002)));let x=e.clientX-r.left,y=e.clientY-r.top;state.camera={x:x-(x-c.x)*z/c.z,y:y-(y-c.y)*z/c.z,z}}else{state.camera.x-=e.deltaX;state.camera.y-=e.deltaY}renderCamera();showMap();save()},{passive:false});
desk.addEventListener('pointerdown',e=>{if(e.button===2||e.target.closest('button:not(.resize),input,a'))return;cancelAnimationFrame(viewFrame);let p=point(e),el=e.target.closest('.object'),o=el&&state.objects.find(o=>o.id===el.dataset.id);let kind=(space||e.button===1)?'pan':e.target.closest('.resize')?'resize':o?'drag':'marquee';if(kind==='drag'||kind==='resize'){if(e.shiftKey){if(selected.has(o.id))selected.delete(o.id);else selected.add(o.id)}else if(!selected.has(o.id))selected=new Set([o.id]);selectionUI()}if(kind==='marquee'&&!e.shiftKey){selected.clear();selectionUI()}gesture={kind,start:p,screen:{x:e.clientX,y:e.clientY},camera:{...state.camera},before:snapshot(),objects:structuredClone(state.objects),ids:[...selected],id:o?.id,moved:false,samples:[[performance.now(),e.clientX]],last:performance.now(),el};if(kind==='pan'){desk.classList.add('panning');showMap()}e.preventDefault()});
desk.addEventListener('pointermove',e=>{if(!gesture)return;let g=gesture,dx=e.clientX-g.screen.x,dy=e.clientY-g.screen.y;if(!g.moved&&Math.hypot(dx,dy)<3)return;if(!g.moved){desk.setPointerCapture(e.pointerId);g.moved=true;if(g.kind==='drag'||g.kind==='resize'){undo.push(g.before);redo=[]}}if(g.kind==='pan'){state.camera.x=g.camera.x+dx;state.camera.y=g.camera.y+dy;renderCamera();showMap();return}let p=point(e),wx=p.x-g.start.x,wy=p.y-g.start.y;if(g.kind==='drag'){let now=performance.now();g.samples.push([now,e.clientX]);g.samples=g.samples.filter(v=>now-v[0]<100);if(g.samples.length>12)g.samples.shift();let first=g.samples[0],v=(e.clientX-first[1])/Math.max(16,now-first[0]);g.last=now;g.tilt=Math.max(-5,Math.min(5,-v*3));state.objects.forEach(o=>{if(g.ids.includes(o.id)){let a=g.objects.find(a=>a.id===o.id);o.x=a.x+wx;o.y=a.y+wy;let el=world.querySelector(`[data-id="${CSS.escape(o.id)}"]`);el.style.left=o.x+'px';el.style.top=o.y+'px';el.classList.add('dragging');if(o.type==='image'&&!RM&&e.pointerType!=='touch')el.style.setProperty('--tilt',g.tilt+'deg')}});drawMap()}else if(g.kind==='resize'){resizeCanvasObject(g,wx,wy)}else{let minX=Math.min(p.x,g.start.x),minY=Math.min(p.y,g.start.y),maxX=Math.max(p.x,g.start.x),maxY=Math.max(p.y,g.start.y),c=state.camera,m=$('#marquee');m.hidden=false;Object.assign(m.style,{left:minX*c.z+c.x+'px',top:minY*c.z+c.y+'px',width:(maxX-minX)*c.z+'px',height:(maxY-minY)*c.z+'px'});selected=new Set(visibleObjects().filter(o=>inMarquee(o,minX,minY,maxX,maxY)).map(o=>o.id));selectionUI()}});
function endGesture(e){if(!gesture)return;const {kind,moved}=gesture;gesture=null;desk.classList.remove('panning');$('#marquee').hidden=true;$$('.dragging').forEach(el=>{el.classList.remove('dragging');el.style.setProperty('--tilt','0deg')});if(moved&&(kind==='drag'||kind==='resize')){for(const el of world.querySelectorAll('.workbench-equal-frame,.ps-frame-empty')){const object=state.objects.find(o=>o.id===el.dataset.id);if(object)fitWorkbenchPhotoFrame(object,el)}renderConnections()}save();drawMap();edges()}
desk.addEventListener('pointerup',endGesture);desk.addEventListener('pointercancel',endGesture);window.addEventListener('blur',()=>{space=false;desk.classList.remove('space');endGesture()});
setInterval(()=>{if(gesture?.kind==='drag'&&performance.now()-gesture.last>40)$$('.dragging').forEach(e=>e.style.setProperty('--tilt','0deg'))},32);
desk.addEventListener('dblclick',e=>{let el=e.target.closest('.object');if(el)openObject(el.dataset.id)});
function add(type,extra={}){checkpoint();let c=state.camera,o={id:crypto.randomUUID(),type,parentBoardId:state.activeBoardId||null,name:({image:'新项目',note:'新笔记',column:'新栏目',board:'新画板',link:'链接',todo:'待办事项',line:'连接线'})[type],text:type==='note'?'双击编辑笔记':'',x:(desk.clientWidth*.4-c.x)/c.z+Math.random()*30,y:(desk.clientHeight*.35-c.y)/c.z+Math.random()*30,w:type==='image'?280:230,h:type==='image'?187:type==='column'?300:160,r:type==='image'?(Math.random()-.5)*4:0,z:Math.max(0,...state.objects.map(o=>o.z||0))+1,...extra};state.objects.push(o);selected=new Set([o.id]);update();world.querySelector(`[data-id="${o.id}"]`).classList.add(Math.random()>.5?'entry-settle':'entry-slide');return o}
function modal(title,html){focusBefore=document.activeElement;$('#dialogtitle').textContent=title;$('#dialogbody').innerHTML=html;$('#popover').hidden=true;dialog.showModal()}
dialog.addEventListener('close',()=>{if(document.activeElement===document.body||dialog.contains(document.activeElement))focusBefore?.focus()});
function openObject(id){let o=state.objects.find(o=>o.id===id);if(!o)return;if(o.type==='zone'){locate(id);return}selected=new Set([id]);selectionUI();if(o.type==='image'){modal(o.name,`<img class="projectpreview" src="${esc(o.src)}" alt="${esc(objectName(o))}"><p class="dialogcopy">${o.demo?'示例摄影项目 · 可替换为自己的照片。':'本地上传的照片。'} ${esc(photoDescription(o))}</p><div class="dialogactions"><button data-action="edit" class="primary">编辑项目信息</button><button data-action="replace">替换照片</button><button data-action="download-image">下载照片</button></div>`)}else if(o.type==='board'){modal(o.name,`<p class="dialogcopy">此画板的笔记保存在当前设备，可随桌面备份导出。</p><label class="field">画板内容<textarea id="edittext">${esc(o.text||'')}</textarea></label><button class="primary" data-save-board="${o.id}">保存画板</button>`)}else editObject()}
function editObject(){let o=state.objects.find(o=>selected.has(o.id));if(!o)return;if(dialog.open)dialog.close();modal('编辑 '+objectName(o),`<label class="field">名称<input id="editname" value="${esc(objectName(o))}" maxlength="120"></label><label class="field">${o.type==='image'?'描述':'内容'}<textarea id="edittext">${esc(o.type==='image'?photoDescription(o):o.text)}</textarea></label><div class="dialogactions"><button class="primary" data-save-object="${o.id}">保存</button>${o.type==='link'?'<button data-action="open-link">打开链接</button>':''}</div>`)}
function exportBackup(){let blob=new Blob([snapshot()],{type:'application/json'});download(URL.createObjectURL(blob),'FrameLab-R11-backup-'+new Date().toISOString().slice(0,10)+'.json',true);toast('已导出 R11 桌面备份')}
function download(url,name,revoke=false){let a=document.createElement('a');a.href=url;a.download=name;a.click();if(revoke)setTimeout(()=>URL.revokeObjectURL(url),3000)}
function pop(html){$('#popover').innerHTML=html;$('#popover').hidden=false}
function button(label,action){return `<button data-action="${action}">${label}</button>`}
const actions={home:()=>cameraTo({x:35,y:30,z:.85}),new:()=>{add('image',{src:'assets/photo-0.jpg',demo:true,description:'摄影项目 · 待添加照片'});toast('项目已创建，双击可替换照片')},upload:placement=>{const input=$('#fileinput');input.dataset.replace='';input.placement=placement||null;input.click()},replace:()=>{const input=$('#fileinput');input.dataset.replace=[...selected][0]||'';input.placement=null;input.click()},edit:editObject,duplicate:()=>{if(!selected.size)return;checkpoint();let a=state.objects.filter(o=>selected.has(o.id)).map(o=>({...structuredClone(o),id:crypto.randomUUID(),name:objectName(o)+' 副本',x:o.x+30,y:o.y+30,z:o.z+1}));state.objects.push(...a);selected=new Set(a.map(o=>o.id));update()},front:()=>{checkpoint();let z=Math.max(...state.objects.map(o=>o.z||0))+1;state.objects.forEach(o=>{if(selected.has(o.id))o.z=z++});update()},delete:()=>{if(!selected.size)return;checkpoint();state.trash.push(...state.objects.filter(o=>selected.has(o.id)));state.objects=state.objects.filter(o=>!selected.has(o.id));selected.clear();update();toast('已移到回收站，可撤销或恢复')},undo:()=>{if(!undo.length)return;redo.push(snapshot());state=JSON.parse(undo.pop());selected.clear();replaceBoardLocation();update()},redo:()=>{if(!redo.length)return;undo.push(snapshot());state=JSON.parse(redo.pop());selected.clear();replaceBoardLocation();update()},theme:()=>{state.theme=state.theme==='light'?'dark':'light';update()},icons:()=>{state.icons=state.icons==='linear'?'hand':'linear';update();toast(state.icons==='hand'?'已切换手绘线条试验版':'已切换线性图标')},export:exportBackup,import:()=>$('#backupinput').click(),map:()=>{showMap();clearTimeout(mapTimer);mapTimer=setTimeout(()=>$('#minimap').classList.remove('visible'),5000)},desktop:()=>{document.body.classList.toggle('fulldesktop');renderCamera();toast('更多菜单可返回手机列表')},'add-column':()=>add('column'),zoom:()=>pop([15,25,50,75,100,150,200,300].map(v=>`<button data-zoom="${v}">${v}%</button>`).join('')+button('适合所有内容','fit')),fit:()=>{let b=bounds(),z=Math.min(2,Math.max(.15,Math.min(desk.clientWidth/(b.r-b.x),desk.clientHeight/(b.b-b.y))*.9));cameraTo({x:desk.clientWidth/2-(b.x+b.r)/2*z,y:desk.clientHeight/2-(b.y+b.b)/2*z,z})},more:()=>pop(button('切换浅色 / 深色','theme')+button('线性 / 手绘图标试验','icons')+'<hr>'+button('撤销 Ctrl+Z','undo')+button('重做 Ctrl+Shift+Z','redo')+button('导出 R11 备份','export')+button('导入 R11 备份','import')+button('手机列表 / 完整桌面','desktop')+'<hr>'+button('操作帮助与版本说明','help')),people:()=>modal('当前工作空间','<p class="dialogcopy">此版本是独立的本地工作空间。你的内容保存在当前浏览器。多人实时协作尚未接入。</p><div class="dialogactions">'+button('导出备份用于交接','export')+'</div>'),share:()=>modal('Share','<p class="dialogcopy">导出完整桌面备份，交给另一台设备导入。照片与布局随备份一起保存。本版不生成云端公开链接。</p><div class="dialogactions"><button class="primary" data-action="export">导出桌面备份</button><button data-action="import">导入备份</button></div>'),boards:()=>{
 const graph=createWorkbenchGraph();
 const entries=state.objects.filter(o=>['image','board'].includes(o.type)).map(o=>{
  const src=graph.output(o)||graph.source(o);
  return `<button class="listrow" data-open="${o.id}">${src?`<img src="${esc(src)}" alt="">`:icon('board')}<span>${esc(objectName(o))}</span><small>${o.type==='board'?'画板':'项目'}</small></button>`;
 });
 modal('My boards',`<p class="dialogcopy">${state.objects.filter(o=>o.type==='image').length} 个项目 · 当前设备</p>`+entries.join(''));
},trash:()=>modal('回收站',state.trash.length?state.trash.map(o=>`<button class="listrow" data-restore="${esc(o.id)}"><span>${esc(objectName(o))}</span><small>恢复</small></button>`).join(''):'<p class="dialogcopy">回收站为空。删除的对象会保留在这里。</p>'),'download-image':()=>{let o=state.objects.find(o=>selected.has(o.id)&&o.type==='image');if(o)downloadObject(o);else toast('请先选择一张照片')},'open-link':()=>{let val=$('#edittext')?.value||'';try{let u=new URL(val);if(!['http:','https:'].includes(u.protocol))throw Error();window.open(u.href,'_blank','noopener,noreferrer')}catch{toast('请输入完整的 http 或 https 链接')}},help:()=>modal('FrameLab R11 · V0.1',`<div class="dialogcopy"><p>单击选择 · Shift 多选 · 空白拖动框选<br>Space＋左键 / 中键平移 · Ctrl＋滚轮缩放<br>方向键微移 · Delete 删除 · Ctrl+Z 撤销<br>双击编辑 · 右下角斜线调整尺寸</p><p>30 个示例项目。图片来自 Unsplash 演示素材，非你的项目，也非 Milanote 原站截图。</p><p>已实现独立本地原型。未接入云协作、Photoshop API、R10 数据迁移。原站链接需要登录，视觉保真评分尚未验收。</p><p>应用采用独立 R11 存储键。定期导出备份；浏览器清理数据会清除本地记录。</p></div>`)};
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b){if(!e.target.closest('#popover'))$('#popover').hidden=true;return}if(b.dataset.action){let a=b.dataset.action;if(!['more','zoom'].includes(a))$('#popover').hidden=true;actions[a]?.()}if(b.dataset.add)add(b.dataset.add);if(b.dataset.zoom){zoomAt(+b.dataset.zoom/100);$('#popover').hidden=true}if(b.dataset.locate)locate(b.dataset.locate);if(b.dataset.open){dialog.close();openObject(b.dataset.open)}if(b.dataset.saveObject){let o=state.objects.find(o=>o.id===b.dataset.saveObject);checkpoint();o.name=$('#editname').value.trim()||o.name;if(o.type==='image')o.description=$('#edittext').value;else o.text=$('#edittext').value;dialog.close();update()}if(b.dataset.saveBoard){checkpoint();state.objects.find(o=>o.id===b.dataset.saveBoard).text=$('#edittext').value;dialog.close();update()}if(b.dataset.restore){checkpoint();let i=state.trash.findIndex(o=>o.id===b.dataset.restore),o=state.trash.splice(i,1)[0];if(o){if(state.objects.some(a=>a.id===o.id))o.id=crypto.randomUUID();state.objects.push(o)}dialog.close();update()}if(b.dataset.category){mobileCategory=b.dataset.category;$$('[data-category]').forEach(a=>a.classList.toggle('active',a===b));renderMobile()}if(b.dataset.template){const fromDialog=dialog.open;const board=add('board',{name:b.dataset.template==='mood'?'摄影情绪板':'项目故事板',text:b.dataset.template==='mood'?'创作方向\n\n光线参考\n\n色彩与质感':'开场\n\n情绪推进\n\n收尾'});if(fromDialog)enterBoard(board.id);else toast('已创建可编辑的模板画板')}});
document.addEventListener('change',e=>{if(e.target.dataset.task){let o=state.objects.find(o=>o.id===e.target.closest('.object').dataset.id);checkpoint();o.done??=[];let n=+e.target.dataset.task;o.done=e.target.checked?[...o.done,n]:o.done.filter(v=>v!==n);save()}});
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select,[contenteditable="true"]')||dialog.open)return;if(e.code==='Space'&&!e.target.closest('button,a')){space=true;desk.classList.add('space');e.preventDefault()}if(e.key==='Escape'){selected.clear();selectionUI();$('#popover').hidden=true}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();actions[e.shiftKey?'redo':'undo']()}if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();actions.delete()}if(e.key==='Enter'&&!e.target.closest('button,a')&&selected.size===1)openObject([...selected][0]);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)&&selected.size){e.preventDefault();checkpoint();let d=e.shiftKey?10:1;state.objects.forEach(o=>{if(selected.has(o.id)){o.x+=e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0;o.y+=e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0}});update()}});
document.addEventListener('keyup',e=>{if(e.code==='Space'){space=false;desk.classList.remove('space')}});
$('#map').addEventListener('click',e=>{let r=e.currentTarget.getBoundingClientRect(),b=bounds(),s=Math.min(210/(b.r-b.x),135/(b.b-b.y));cameraTo({x:desk.clientWidth/2-((e.clientX-r.left)/s+b.x)*state.camera.z,y:desk.clientHeight/2-((e.clientY-r.top)/s+b.y)*state.camera.z,z:state.camera.z})});
async function imageData(file){if(file.size>25*1024*1024)throw Error('单张图片请小于 25MB');let url=URL.createObjectURL(file);try{let img=new Image();img.src=url;await img.decode();let scale=Math.min(1,1400/img.width,1400/img.height),canvas=document.createElement('canvas');canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);return {src:canvas.toDataURL('image/jpeg',.82),ratio:img.height/img.width}}finally{URL.revokeObjectURL(url)}}
$('#fileinput').addEventListener('change',async e=>{let replacing=e.target.dataset.replace;const placement=e.target.placement; e.target.placement=null;
 const boardId=state.activeBoardId||null; let offset=0;for(let file of [...e.target.files])try{let data=await imageData(file);if(replacing){checkpoint();let o=state.objects.find(o=>o.id===replacing);if(o){o.src=data.src;o.h=o.w*data.ratio;o.demo=false}replacing='';update();if(dialog.open)dialog.close()}else{add('image',{src:data.src,name:file.name.replace(/\.[^.]+$/,''),h:280*data.ratio,description:'本地照片',demo:false,parentBoardId:boardId,...(placement?{x:placement.x+offset,y:placement.y+offset}:{})});offset+=24}}catch(err){toast(err.message)}e.target.value=''});
$('#backupinput').addEventListener('change',async e=>{let file=e.target.files[0];if(!file)return;try{let imported=validate(JSON.parse(await file.text()));modal('导入备份',`<p class="dialogcopy">备份包含 ${imported.objects.length} 个对象。导入会替换当前 R11 桌面；当前桌面先自动下载备份，并保留一次撤销。R10 不受影响。</p><button class="primary" id="confirmImport">备份当前桌面并导入</button>`);$('#confirmImport').onclick=()=>{exportBackup();checkpoint();state=imported;selected.clear();dialog.close();replaceBoardLocation();update();toast('R11 备份导入完成')}}catch(err){toast('导入失败：'+err.message)}e.target.value=''});
function renderMobile() {
 const list=visibleObjects().filter(o=>mobileCategory==='board'?o.type==='board'||o.kind==='templates':o.type===mobileCategory);
 const graph=createWorkbenchGraph();
 const workbench=mobileCategory==='zone'?'<button type="button" class="mobilecard" data-open-workbench aria-haspopup="dialog">'+icon('ai')+'<strong>工作台</strong></button>':'';
 $('#projectcount').textContent=state.objects.filter(o=>o.type==='image').length+' 个项目';
 const cards=list.map(o=>{
  const src=graph.output(o)||graph.source(o);
  const name=o.id==='zone-work'&&o.name==='工作台'?'项目与素材库':objectName(o);
  return `<button class="mobilecard" data-open="${o.id}">${src?`<img src="${esc(src)}" alt="${esc(name)}" loading="lazy">`:icon(o.type==='zone'?'work':'board')}<strong>${esc(name)}</strong><small>${o.demo?'示例项目':o.type==='zone'?'工作空间':'本地内容'}</small></button>`;
 }).join('');
 $('#mobilelist').innerHTML=(workbench+cards)||'<p class="dialogcopy">这里还没有内容。</p><button class="primary" data-action="upload">添加照片</button>';
}
$('#tools').innerHTML=[['note','Note'],['link','Link'],['todo','To-do'],['line','Line'],['board','Board'],['column','Column'],['image','Image']].map(([type,label])=>`<button ${type==='image'?'data-action="upload"':`data-add="${type}"`} title="${label}">${icon(type)}<span>${label}</span></button>`).join('');
window.addEventListener('resize',renderCamera);
window.addEventListener('beforeunload',event=>{if(!cloudWorkspace&&devicePending){event.preventDefault();event.returnValue=''}});
render();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});


function visibleObjects(){return state.objects.filter(o=>(o.parentBoardId||null)===(state.activeBoardId||null))}
