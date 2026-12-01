// Size the card from the active decoded preview, including linked input photos.
function fitDecodedImage(img){
 const card=img.closest('#world .object.image');
 if(!card||!img.naturalWidth||!img.naturalHeight)return false;
 const object=state.objects.find(item=>item.id===card.dataset.id);
 if(!object)return false;
 const framed=hasWorkbenchFrame(object)&&img.matches('.workbench-photo > img');
 if(!framed&&img.getAttribute('src')!==object.src)return false;
 const ratio=img.naturalHeight/img.naturalWidth;
 const {w,h}=framed?workbenchFrameSize(object,object.w,ratio):{
  w:object.w,
  h:object.variant==='ai'?Math.max(1,object.w-24)*ratio+80:object.w*ratio
 };
 const changed=object.w!==w||Math.abs(object.h-h)>.1||object.imageRatio!==ratio;
 Object.assign(object,{w,h,imageRatio:ratio});
 card.style.width=w+'px';
 card.style.height=h+'px';
 return changed;
}
document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement&&fitDecodedImage(e.target)){renderConnections();drawMap();save()}},true);
const imageLayoutBaseRender=render;
render=function(){
 let resized=false;
 // Lift saved undersized frames before drawing so connections and hit boxes agree.
 for(const object of visibleObjects()){
  if(!hasWorkbenchFrame(object)||(object.w>=workbenchFrameMinimum.w&&object.h>=workbenchFrameMinimum.h))continue;
  Object.assign(object,workbenchFrameSize(object,object.w));
  resized=true;
 }
 imageLayoutBaseRender();
 let decoded=false;
 for(const img of world.querySelectorAll('.object.image img')){
  if(img.complete)decoded=fitDecodedImage(img)||decoded;
 }
 if(decoded){renderConnections();drawMap()}
 if(resized||decoded)save();
};
render();
// Fit the preview and its controls together, rather than sizing the image to 70vh alone.
function fitPreviewDialog(){
 const img=dialog.querySelector('.projectpreview');if(!dialog.open||!img?.naturalWidth)return;
 const vw=window.visualViewport?.width||innerWidth,vh=window.visualViewport?.height||innerHeight;
 const ratio=img.naturalWidth/img.naturalHeight,maxWidth=Math.min(1100,vw-32);
 dialog.style.width=Math.min(maxWidth,Math.max(300,(vh-170)*ratio+40))+'px';
 for(let i=0;i<2;i++){
  const style=getComputedStyle(dialog),paddingY=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
  const body=$('#dialogbody'),others=[...body.children].filter(el=>el!==img);
  const controls=others.reduce((sum,el)=>{const s=getComputedStyle(el);return sum+el.getBoundingClientRect().height+parseFloat(s.marginTop)+parseFloat(s.marginBottom)},0);
  const gap=parseFloat(getComputedStyle(body).rowGap)||0;
  const available=Math.max(40,vh-40-paddingY-dialog.querySelector('form').getBoundingClientRect().height-controls-gap*others.length-12);
  const width=Math.min(body.clientWidth,available*ratio),height=width/ratio;
  img.style.width=width+'px';img.style.height=height+'px';
 }
}
const previewBaseModal=modal;modal=function(title,html){dialog.classList.toggle('image-preview-dialog',html.includes('class="projectpreview"'));dialog.style.removeProperty('width');previewBaseModal(title,html);const img=dialog.querySelector('.projectpreview');if(img){img.addEventListener('load',fitPreviewDialog,{once:true});if(img.complete)fitPreviewDialog()}};
window.addEventListener('resize',fitPreviewDialog);window.visualViewport?.addEventListener('resize',fitPreviewDialog);
