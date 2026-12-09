import {packLut} from '../colorboard/framelab-project.mjs';
import {parseCube} from '../colorboard/grade-engine.mjs';
import {extractReferenceLook,lookToLut} from '../colorboard/look-extractor.mjs';
import {createLookTemplate,decodeLookTemplate,encodeLookTemplate,readLookLibrary,writeLookLibrary} from '../colorboard/look-library.mjs';
import {FEISHU_LOOKS} from '../colorboard/luts/feishu/catalog.mjs';

export function mountTemplateShelf({root,hasPhoto,getTemplate,applyTemplate,applyGlow,showMask,showColorKeep,setStatus}) {
  root.innerHTML = `
    <div class="template-actions" aria-label="调色模板来源">
      <button type="button" data-template-view="presets" aria-pressed="true">内置预设</button>
      <button type="button" data-template-view="personal" aria-pressed="false">我的模板</button>
    </div>
    <h2 class="template-group-title">交互模板</h2>
    <div class="template-grid template-interactive" aria-label="交互模板"></div>
    <h2 class="template-group-title">纯调色</h2>
    <div class="template-actions template-apply-row">
      <button type="button" class="primary" data-template-apply disabled>套用模板</button>
      <button type="button" data-template-cancel hidden>取消预览</button>
      <button type="button" data-template-clear hidden>移除模板</button>
    </div>
    <p class="template-note" role="status"></p>
    <p class="template-note" data-template-current hidden></p>
    <div class="template-actions">
      <button type="button" data-template-extract>从参考图提色</button>
      <button type="button" data-template-import>导入模板</button>
      <button type="button" data-template-export hidden>导出所选</button>
      <button type="button" data-template-delete hidden>删除所选</button>
    </div>
    <label class="control" data-template-strength-row hidden><span>模板强度</span>
      <input type="range" min="0" max="100" value="100" aria-label="模板强度"><output>100%</output>
    </label>
    <div class="template-grid" aria-label="可选模板"></div>
    <input type="file" data-template-photo accept="image/*" hidden>
    <input type="file" data-template-file accept=".json,.cube,application/json" hidden>
    <dialog class="template-dialog">
      <form method="dialog">
        <label>模板名称 <input type="text" maxlength="36" required></label>
        <div class="template-actions"><button type="button" data-close>取消</button>
        <button class="primary" value="save">保存到我的模板</button></div>
      </form>
    </dialog>`;
  const find = selector => root.querySelector(selector);
  const attribute = name => find('[data-template-'+name+']');
  const presets = new Map(FEISHU_LOOKS.map(look=>[look.id,look]));
  const transient = new Map();
  const nameDialog = find('dialog');
  const strengthRow = attribute('strength-row');
  const strength = strengthRow.querySelector('input');
  let view = 'presets', selected = null, preview = null, nextReference, revision = 0;
  let personal = [];
  try {personal = readLookLibrary();} catch (error) {attribute('current').textContent = error.message;}

  function cardFor(look,action,toggle=false) {
      const button=document.createElement('button');
      button.type='button';
      button.disabled=!hasPhoto();
      if (toggle) button.setAttribute('aria-pressed',String(selected?.id===look.id));
      button.title=look.description || look.name;
      if (look.thumbnail || look.cover) {
        const photo = document.createElement('img');
        photo.src = look.thumbnail || look.cover;
        photo.alt = '';
        photo.loading = 'lazy';
        button.append(photo);
      }
      const title=document.createElement('span');
      title.className='template-name';
      title.textContent=look.name;
      button.append(title);
      if (look.category) {
        const label=document.createElement('small');
        label.textContent=look.category;
        button.append(label);
      }
      button.onclick=action;
      return button;
  }

  function refresh() {
    const active = getTemplate();
    const used = selected && (preview || selected.glow);
    const onPhoto = hasPhoto();
    for (const button of root.querySelectorAll('[data-template-view]')) {
      button.setAttribute('aria-pressed',String(button.dataset.templateView===view));
    }
    const grid = find('.template-grid:not(.template-interactive)');
    const available = view==='presets' ? [...presets.values()] : [...personal,...transient.values()];
    grid.replaceChildren(...available.filter(look=>!look.subjectColor).map(look=>cardFor(look,()=>void choose(look),true)));
    const interactive=find('.template-interactive');
    if (!interactive.childElementCount) {
      const sample={name:'吸色留色',category:'保留照片中的一种颜色',cover:new URL('./color-keep-example.jpg',import.meta.url).href};
      const subject=[...presets.values()].find(look=>look.subjectColor);
      interactive.append(cardFor(sample,showColorKeep),cardFor(subject,showMask));
    }
    for(const button of interactive.children) button.disabled=!onPhoto;
    find('[role=status]').textContent=selected
      ? '已选择 '+selected.name+(selected.description ? ' · '+selected.description : '')
      : view==='personal' && !personal.length && !transient.size
        ? '可从参考照片提色，或导入已有模板。'
        : '选择模板，再点「套用模板」生效。';
    attribute('apply').disabled=!used || !onPhoto;
    attribute('cancel').hidden=!selected;
    attribute('clear').hidden=!active;
    attribute('current').hidden=!active;
    attribute('current').textContent=active ? '已套用 '+active.name : '';
    attribute('export').hidden=!personal.includes(selected);
    attribute('delete').hidden=!personal.includes(selected);
    strengthRow.hidden=!(preview || active) || !onPhoto;
    strength.value=preview?.strength ?? active?.strength ?? 100;
    strengthRow.querySelector('output').value=strength.value+'%';
  }

  function clearPreview() {
    revision++;
    preview=selected=null;
    refresh();
  }

  async function choose(look) {
    clearPreview();
    selected = look;
    refresh();
    if (look.glow) return;
    const run = ++revision;
    try {
      const lut=look.lut ?? packLut(look.url ? parseCube(await (await fetch(look.url)).text()) : lookToLut(look.recipe));
      if (run !== revision) return;
      preview={id:look.id,name:look.name,lut,strength:look.strength ?? 100};
      refresh();
    } catch (error) {
      if (run===revision) setStatus(error.message || '无法读取调色模板。');
    }
  }

  for (const button of root.querySelectorAll('[data-template-view]')) {
    button.onclick=()=>{view=button.dataset.templateView;clearPreview();};
  }
  attribute('cancel').onclick=clearPreview;
  attribute('clear').onclick=()=>{clearPreview();applyTemplate(null);refresh();};
  attribute('apply').onclick=()=>{
    if (selected?.glow) applyGlow(selected.glow);
    else if (preview) applyTemplate(preview);
    clearPreview();
  };
  strength.oninput=()=>{
    const value=strength.valueAsNumber;
    strengthRow.querySelector('output').value=value+'%';
    if (preview) preview={...preview,strength:value};
    else if (getTemplate()) applyTemplate({...getTemplate(),strength:value});
  };
  attribute('extract').onclick=()=>attribute('photo').click();
  attribute('import').onclick=()=>attribute('file').click();
  function store(look) {
    const next=[...personal,look];
    writeLookLibrary(next);
    personal=next;
  }
  attribute('photo').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if (!file) return;
    try {
      const bitmap=await createImageBitmap(file);
      try {
        const scale=Math.min(1,768/Math.max(bitmap.width,bitmap.height));
        const sample=document.createElement('canvas');
        sample.width=Math.max(1,Math.round(bitmap.width*scale));
        sample.height=Math.max(1,Math.round(bitmap.height*scale));
        const ctx=sample.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(bitmap,0,0,sample.width,sample.height);
        nextReference=extractReferenceLook(ctx.getImageData(0,0,sample.width,sample.height));
      } finally {bitmap.close();}
      nameDialog.querySelector('input').value=file.name.replace(/\.[^.]+$/,'').slice(0,36);
      nameDialog.returnValue='';
      nameDialog.showModal();
    } catch (error) {setStatus(error.message || '无法读取参考照片。');}
  };
  nameDialog.querySelector('[data-close]').onclick=()=>nameDialog.close();
  nameDialog.onclose=()=>{
    if (nameDialog.returnValue!=='save' || !nextReference) return;
    try {
      const look=createLookTemplate({name:nameDialog.querySelector('input').value,recipe:nextReference});
      store(look);view='personal';void choose(look);
    } catch (error) {setStatus(error.message);}
  };
  attribute('file').onchange=async event=>{
    const file=event.target.files[0];
    event.target.value='';
    if (!file) return;
    try {
      if (file.size>4*1024*1024) throw new Error('模板文件过大。');
      let look;
      if (/\.cube$/i.test(file.name)) {
        look={id:'cube-'+Date.now(),name:file.name.slice(0,-5),lut:packLut(parseCube(await file.text()))};
        transient.set(look.id,look);
      } else {look=decodeLookTemplate(await file.text());store(look);}
      view='personal';void choose(look);
    } catch (error) {setStatus(error.message);}
  };
  attribute('export').onclick=()=>{
    if (!personal.includes(selected)) return;
    const url=URL.createObjectURL(new Blob([encodeLookTemplate(selected)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download=selected.name+'.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  };
  attribute('delete').onclick=()=>{
    try {
      const next=personal.filter(look=>look!==selected);
      writeLookLibrary(next);personal=next;
      clearPreview();
    } catch (error) {setStatus(error.message);}
  };
  refresh();
  return {refresh,clearPreview};
}

export function mountColorKeepControls({root,hasPhoto,colorPick}) {
  root.insertAdjacentHTML('beforeend', `
    <section class="color-keep-panel" aria-labelledby="color-keep-heading">
      <h3 id="color-keep-heading">吸色留色</h3>
      <div class="template-actions">
        <button type="button" class="primary" data-template-pick>拾取颜色</button>
      </div>
      <div class="color-keep-readout" data-template-readout hidden>
        <span class="color-keep-sample" data-template-sample></span>
        <span data-template-hue></span>
      </div>
      <p class="template-note" data-template-pick-status aria-live="polite">保留取样色及相近色，其余转为灰阶。</p>
      <label class="control" data-template-range-row hidden><span>留色范围</span>
        <input type="range" min="0" max="100" value="45" aria-label="留色范围"><output>45%</output>
      </label>
      <div class="template-actions">
        <button type="button" class="primary" data-template-keep hidden>应用留色</button>
        <button type="button" data-template-stop hidden>取消留色预览</button>
        <button type="button" data-template-remove-keep hidden>关闭留色</button>
      </div>
    </section>
  `);
  const attribute=name=>root.querySelector('[data-template-'+name+']');
  const pickRange=attribute('range-row').querySelector('input');
  function refreshPicker() {
    const {active,trial,picking,message}=colorPick.read();
    const current=trial ?? active;
    attribute('pick').disabled=!hasPhoto();
    attribute('pick').textContent=current ? '重新吸色' : '拾取颜色';
    attribute('pick').setAttribute('aria-pressed',String(picking));
    attribute('readout').hidden=!current;
    if (current) {
      const hex='#'+current.rgb.map(channel=>channel.toString(16).padStart(2,'0')).join('').toUpperCase();
      attribute('sample').style.setProperty('--sample',hex);
      attribute('sample').textContent=hex;
      const [r,g,b]=current.rgb, high=Math.max(r,g,b), span=high-Math.min(r,g,b);
      const hue=high===r ? (g-b)/span : high===g ? 2+(b-r)/span : 4+(r-g)/span;
      attribute('hue').textContent='色相 '+(Math.round((hue*60+360)%360)%360)+'°';
      pickRange.value=current.range;
      pickRange.nextElementSibling.value=Math.round(current.range)+'%';
    }
    attribute('pick-status').textContent=message || (trial ? '正在预览，应用后保存到当前照片。' : active ? '已应用到当前照片。' : '保留取样色及相近色，其余转为灰阶。');
    attribute('pick-status').hidden=!picking&&!current&&!message;
    attribute('range-row').hidden=!current;
    attribute('keep').hidden=!trial;
    attribute('stop').hidden=!picking&&!trial;
    attribute('remove-keep').hidden=!active||Boolean(trial)||picking;
  }
  attribute('pick').onclick=colorPick.start;
  attribute('keep').onclick=colorPick.apply;
  attribute('stop').onclick=colorPick.cancel;
  attribute('remove-keep').onclick=colorPick.remove;
  pickRange.oninput=()=>colorPick.range(pickRange.valueAsNumber);

  refreshPicker();
  return refreshPicker;
}
