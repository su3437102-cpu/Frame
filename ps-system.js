// The PS card can show an input preview before an edited output is available.
function createPSNode(p){checkpoint();const o={id:crypto.randomUUID(),type:'image',parentBoardId:state.activeBoardId||null,variant:'ps',name:'PS',src:'',x:p?.x??100,y:p?.y??100,w:280,h:220,r:0,z:Math.max(0,...state.objects.map(o=>o.z||0))+1};state.objects.push(o);selected=new Set([o.id]);update()}
function connectPS(fromId,toId){return connectWorkbenchInput(fromId,toId)}
function syncPSPreviews(){
 const graph=createWorkbenchGraph();
 for(const node of state.objects){
  if(node.variant!=='ps')continue;
  node.psInputSrc=graph.source(node);
  node.src=graph.output(node)||node.psInputSrc;
 }
}
const workbenchCardGlyphs = {
 ps:'<path d="m2 5 6-3 6 3-6 3-6-3Zm0 3 6 3 6-3M2 11l6 3 6-3"/>',
 grade:'<path d="M2 13h12M3.5 10V7.5M6.5 10V4.5M9.5 10V3M12.5 10V6"/>'
};
function workbenchCardHTML({kind,name,status,image,alt,empty,hint,visual}){
 const description=esc(`${name} · ${status} · ${hint}`);
 const glyph=visual?'<svg viewBox="0 0 16 16" aria-hidden="true">'+workbenchCardGlyphs[visual]+'</svg>':'';
 const layers=visual==='ps'?'<span class="workbench-layer" aria-hidden="true"></span><span class="workbench-layer" aria-hidden="true"></span>':'';
 const histogram=visual==='grade'&&image
  ?'<svg data-node-histogram viewBox="0 2 256 46" preserveAspectRatio="none" aria-hidden="true" hidden><path data-channel="common"/><path data-channel="r"/><path data-channel="g"/><path data-channel="b"/></svg>':'';
 const preview=image
  ? `<img src="${esc(image)}" alt="${esc(alt)}" draggable="false"${histogram?' data-node-histogram-source':''}>`
  : `<div class="ps-empty"><i class="ps-node-glyph" aria-hidden="true">${glyph||icon(kind)}</i><span>${esc(empty)}</span></div>`;
 const artwork=visual
  ? `${histogram}<div class="workbench-media"><div class="workbench-photo${image?'':' is-empty'}">${layers}${preview}</div></div>`
  : preview;
 const classes=visual?` workbench-card workbench-card--${visual}`:'';
 const nameMarkup=visual?`<span class="workbench-label">${glyph}<span class="ps-title-name">${esc(name)}</span></span>`
  : `<span class="ps-title-name">${esc(name)}</span>`;
 const inset=visual==='grade'
  ?` style="--grade-frame-inline:${gradingFrameInset.inline}px;--grade-frame-block:${gradingFrameInset.block}px;--grade-footer:${gradingFrameInset.footer}px"`:'';
 return `<div class="inner ps-node${classes}"${inset} title="${description}">${artwork}<div class="ps-title">${nameMarkup}<span class="ps-status">${esc(status)}</span></div></div>`;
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
