// The PS card can show an input preview before an edited output is available.
function createPSNode(p,input){checkpoint();const o={id:crypto.randomUUID(),type:'image',parentBoardId:state.activeBoardId||null,variant:'ps',name:'PS',src:'',x:p?.x??100,y:p?.y??100,w:280,h:220,r:0,z:Math.max(0,...state.objects.map(o=>o.z||0))+1};state.objects.push(o);if(input)(state.connections??=[]).push(photoInputEdge(input,o));selected=new Set([o.id]);update()}
function connectPS(fromId,toId){return connectWorkbenchInput(fromId,toId)}
function syncPSPreviews(){
 const graph=createWorkbenchGraph();
 for(const node of state.objects){
  if(node.variant!=='ps')continue;
  node.psInputSrc=graph.source(node);
  node.src=graph.output(node)||node.psInputSrc;
 }
}
const workbenchShortNames = {ps:'PS',grade:'调色',collage:'拼贴'};
function collageContactHTML(image,empty,prints){
 if(prints?.length){
  const count=prints.length;
  const slots=['left','top','right'];
  const backs=slots.map((position,i)=>{
   const source=prints[i+1]?.source;
   const photo=source?`<img src="${esc(source)}" alt="" draggable="false">`:'';
   return `<span class="collage-print collage-print--${position}" data-slot="${i+1}" aria-hidden="true">${photo}</span>`;
  }).join('');
  return `<div class="collage-contact collage-stack" data-prints="${count}" role="group" aria-label="${count} 张输入照片">
    <span class="collage-print collage-print--main" data-slot="0">${image}</span>${backs}
    ${count>slots.length+1?`<span class="collage-count" aria-hidden="true">${count} 张</span>`:''}
   </div>`;
 }
 return `<div class="collage-contact">
   <span class="collage-print collage-print--left" aria-hidden="true"></span>
   <span class="collage-print collage-print--top" aria-hidden="true"></span>
   <span class="collage-print collage-print--right" aria-hidden="true"></span>
   <span class="collage-print collage-print--main"${image?'':' aria-hidden="true"'}>${image}</span>
  </div>${image?'':`<span class="collage-contact-hint">${esc(empty)}</span>`}`;
}
function workbenchCardHTML({kind,name,status,image,alt,empty,hint,visual,published,prints}){
 const description=esc(`${name} · ${status} · ${hint}`);
 const glyph=visual?paletteIcon(visual==='grade'?'ai':visual):'';
 const layers=visual==='ps'?'<span class="workbench-layer" aria-hidden="true"></span><span class="workbench-layer" aria-hidden="true"></span>':'';
 const histogram=visual==='grade'&&image
  ?'<svg data-node-histogram viewBox="0 2 256 46" preserveAspectRatio="none" aria-hidden="true" hidden><path data-channel="common"/><path data-channel="r"/><path data-channel="g"/><path data-channel="b"/></svg>':'';
 const photo=image?`<img src="${esc(image)}" alt="${esc(alt)}" draggable="false"${histogram?' data-node-histogram-source':''}>`:'';
 const preview=photo||`<div class="ps-empty"><i class="ps-node-glyph" aria-hidden="true">${glyph||icon(kind)}</i><span>${esc(empty)}</span></div>`;
 const artwork=visual==='collage'&&!published
  ? `<div class="workbench-media collage-input">${collageContactHTML(photo,empty,prints)}</div>`
  : `<div class="workbench-media"><div class="workbench-photo${image?'':' is-empty'}">${layers}${preview}</div></div>`;
 const inset=visual==="grade"?` style="--grade-frame-inline:${gradingFrameInset.inline}px;--grade-frame-block:${gradingFrameInset.block}px;--grade-footer:${gradingFrameInset.footer}px"`:'';
 return `<div class="inner ps-node workbench-card workbench-card--${visual}"${inset} title="${description}">
   ${visual==="grade"?histogram+artwork:artwork}<div class="ps-title"><span class="workbench-label">${glyph}<span class="ps-title-name">${esc(name)}</span></span><span class="ps-status">${esc(status)}</span></div>
   <span class="workbench-identity" aria-hidden="true"><span class="workbench-identity-label">${paletteIcon(visual==='grade'?'ai':visual)}<span>${workbenchShortNames[visual]}</span></span></span>
  </div>`;
}
const psBaseHTML=objectHTML;
objectHTML=function(o){
 if(o.variant!=='ps')return psBaseHTML(o);
 const project=state.pikadoProjects?.[o.id];
 const hasOutput=Boolean(project?.preview&&o.psInputSrc&&project.inputSrc===o.psInputSrc);
 const waiting=!o.psInputSrc&&Boolean(createWorkbenchGraph().input(o));
 const status=hasOutput?'已输出':o.psInputSrc?(project?'输入已更新 · 进入编辑同步':'已连接照片'):(waiting?'等待上游输出':'等待连接');
 return workbenchCardHTML({
  kind:'ps',visual:'ps',name:'PS',status,image:o.src,alt:hasOutput?'PS 输出预览':'输入照片预览',
  empty:waiting?'上一级保存后将在此显示':'将照片连线到此处',
  hint:o.src?'双击查看照片':'连接照片后进入编辑'
 });
};
const psBaseDelete=actions.delete;
actions.delete=function(){if(!state.objects.some(o=>selected.has(o.id)&&o.variant==='ps'))return psBaseDelete();checkpoint();const removed=state.objects.filter(o=>selected.has(o.id));state.trash.push(...removed);state.objects=state.objects.filter(o=>!selected.has(o.id));state.connections=(state.connections||[]).filter(e=>!selected.has(e.from)&&!selected.has(e.to));selected.clear();update();toast('已移到回收站，可撤销或恢复')};
const psBaseRender=render;
render=function(){syncPSPreviews();psBaseRender()};render();
