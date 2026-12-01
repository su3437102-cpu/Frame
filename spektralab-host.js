const openSpektraWorkbench = (() => {
  const originalLimit = 3 * 1024 * 1024;
  const libraryPreviewLimit = 12 * 1024 * 1024;
  const previewEdge = 2048;
  let active;

  function close() {
    if (!active) return;
    const {dialog, controller, node, opener} = active;
    active = null;
    controller.abort();
    dialog.close();
    dialog.remove();
    const candidates = node ? [world.querySelector(`[data-id="${CSS.escape(node.id)}"]`)]
      : [opener, $('#mobilelist [data-open-workbench]'), $('#contextRail [data-context="back"]')];
    const focus = candidates.find(element => element?.getClientRects().length);
    focus?.focus({preventScroll:true});
  }

  function open(node, opener) {
    if (active || colorBoardSession) return;
    const graph = createWorkbenchGraph();
    const item = node ? graph.input(node) : [...selected]
      .map(id => state.objects.find(object => object.id === id))
      .find(object => object?.type === 'image' && (graph.output(object) || object.src));
    const source = node ? graph.source(node) : graph.output(item) || item?.src || '';
    if (node && item && !source) {
      toast('请先将上游工作台的成品保存到画布');
      return;
    }
    const project = node?.aiEditor === 'spektra' && (node.aiInput || '') === source ? node.colorBoardEdit : null;
    const dialog = document.createElement('dialog');
    dialog.className = 'spektralab-workspace';
    dialog.setAttribute('aria-label','照片工作台');
    const iframe = document.createElement('iframe');
    iframe.title = '照片工作台';
    iframe.src = './ai-web/spektralab/index.html';
    const controller = new AbortController();
    const session = {dialog, iframe, controller, item, node, source, project, opener, channel:crypto.randomUUID()};
    active = session;
    dialog.addEventListener('cancel', event => {
      event.preventDefault();
      if (!session.saving) close();
    });
    dialog.append(iframe);
    document.body.append(dialog);
    dialog.showModal();
  }

  function send(session, type, data = {}) {
    session.iframe.contentWindow.postMessage({type, channel:session.channel, ...data}, location.origin);
  }

  async function initialize(session) {
    const {node, item, source, project, controller} = session;
    let blob, recipe, error;
    let name = item && objectName(item);
    let replacement = false;
    if (project) {
      try {
        const {unpackProject, fromBase64} = await import('./ai-web/colorboard/framelab-project.mjs');
        const saved = (await unpackProject(project)).spektra;
        if (saved?.version !== 1 || !saved.recipe || typeof saved.recipe !== 'object') {
          throw new Error('无法识别保存的照片配方。');
        }
        if (saved.original) {
          const {data, mime, name:originalName} = saved.original;
          blob = new Blob([fromBase64(data,originalLimit)],{type:mime});
          name = originalName;
          replacement = true;
        }
        recipe = saved.recipe;
      } catch (problem) { error = problem.message; }
    }
    if (!blob && source) {
      try {
        const response = await fetch(colorBoardSource(source),{signal:controller.signal});
        if (!response.ok) throw new Error('无法读取选中的照片，请重新连接原图。');
        blob = await response.blob();
      } catch (problem) { error ||= problem.message; }
    }
    if (active !== session) return;
    send(session,'spektralab:init',{
      blob, name, sourceId:item?.id, context:node ? 'canvas' : 'library', recipe, replacement
    });
    if (error) send(session,'spektralab:error',{message:error});
  }

  function validatePreview({blob,width,height}, limit) {
    if (!(blob instanceof Blob) || blob.type !== 'image/jpeg' || !blob.size || blob.size > limit ||
        ![width,height].every(size => Number.isInteger(size) && size >= 1 && size <= previewEdge)) {
      throw new Error('工作台返回的预览超出画布限制，请先导出成片。');
    }
  }

  function ensureCanvasInput({item,node,source}) {
    const current = state.objects.find(object => object.id === node.id);
    const graph = createWorkbenchGraph();
    if (current !== node || graph.input(current)?.id !== item?.id || graph.source(current) !== source) {
      throw new Error('画布原图已更改，请重开工作台后保存。');
    }
  }

  async function saveCanvas(session,{blob,width,height,recipe,original,name}) {
    const {node, source} = session;
    validatePreview({blob,width,height},colorBoardPreviewLimit);
    if (!recipe || typeof recipe !== 'object' || Array.isArray(recipe)) throw new Error('缺少照片配方，无法保存。');
    ensureCanvasInput(session);
    if (!source && !original) throw new Error('请先打开照片再保存到画布。');
    const {packProject,toBase64} = await import('./ai-web/colorboard/framelab-project.mjs');
    const saved = {version:1,recipe};
    if (original) {
      const {photoType} = await import('./ai-web/spektralab/frame-tools.mjs');
      const originalName = String(name || '照片').slice(0,180);
      if (!(original instanceof Blob) || !original.size || !photoType({type:original.type,name:originalName})) {
        throw new Error('原片格式无法保存到画布。');
      }
      if (original.size > originalLimit) throw new Error('原片超过画布工程的 3 MiB 上限，请先导出可重开的冲洗工程。');
      saved.original = {name:originalName,mime:original.type,data:toBase64(new Uint8Array(await original.arrayBuffer()))};
    }
    const image = await createImageBitmap(blob);
    const validSize = image.width === width && image.height === height;
    image.close();
    if (!validSize) throw new Error('预览尺寸与照片结果不一致。');
    const [src,edit] = await Promise.all([
      aiBlobDataURL(blob),packProject({layers:[],spektra:saved}).then(aiBlobDataURL)
    ]);
    if (active !== session) return;
    ensureCanvasInput(session);
    checkpoint();
    Object.assign(node,{
      src, colorBoardEdit:edit, aiEditor:'spektra', aiInput:source,
      h:Math.min(10000,Math.max(80,(node.w-24)*height/width+80))
    });
    update();
    close();
    toast('调色已保存到画布');
  }

  async function publish(session,{blob,width,height,name}) {
    validatePreview({blob,width,height},libraryPreviewLimit);
    const src = await aiBlobDataURL(blob);
    if (active !== session) return;
    const input = session.item;
    const extra = {src,name:'SpektraLab · '+String(name || '冲洗结果').slice(0,120),w:300,h:Math.max(1,Math.round(300*height/width))};
    if (input && (input.parentBoardId || null) === (state.activeBoardId || null)) {
      Object.assign(extra,{x:input.x+input.w+72,y:input.y,r:0});
    }
    add('image',extra);
    close();
    toast('已发布到当前画布');
  }

  addEventListener('message', async ({origin, source, data}) => {
    const session = active;
    if (!session || origin !== location.origin || source !== session.iframe.contentWindow || !data) return;
    if (data.type === 'spektralab:ready' && !session.initialized) {
      session.initialized = true;
      await initialize(session);
      return;
    }
    if (data.channel !== session.channel || session.saving) return;
    if (data.type === 'spektralab:close') { close(); return; }
    const publishType = session.node ? 'spektralab:save' : 'spektralab:publish';
    if (data.type !== publishType) return;
    session.saving = true;
    try {
      await (session.node ? saveCanvas(session,data) : publish(session,data));
    } catch (problem) {
      if (active === session) send(session,'spektralab:error',{message:problem.message || '结果未能保存到画布。'});
    } finally {
      session.saving = false;
    }
  });
  $('#mobilelist').addEventListener('click', event => {
    const button = event.target.closest('[data-open-workbench]');
    if (button) open(null,button);
  });
  return open;
})();
