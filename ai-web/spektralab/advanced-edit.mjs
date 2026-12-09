import { installBoxSelection } from '../colorboard/box-selection.mjs';
import { toBase64, fromBase64 } from '../colorboard/framelab-project.mjs';
import { DEFAULT_GLOW, normalizeGlow } from '../colorboard/glow-engine.mjs';
import { DEFAULT_SETTINGS } from '../colorboard/grade-engine.mjs';
import { NIGHT_GLOW } from '../colorboard/luts/feishu/catalog.mjs';

const maxSide = 640;
const maxLayers = 8;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const bounded = (value, low, high, fallback) => Number.isFinite(value) ? clamp(value, low, high) : fallback;
const pressed = (button, active) => button.setAttribute('aria-pressed', String(active));
const symbols = {
  reset: '<path d="M3 12a9 9 0 1 1 3 6.7M3 6v6h6"/>',
  sparkles: '<path d="M12 2 9.9 8.3 4 10l5.9 1.7L12 18l2.1-6.3L20 10l-5.9-1.7L12 2zm-8 13v6m-3-3h6M20 3v4m-2-2h4"/>',
  eye: '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  'eye-off': '<path d="m3 3 18 18M10.6 6.1 12 6c6 0 10 6 10 6a15 15 0 0 1-2.5 2.8M6.5 7.5A16 16 0 0 0 2 12s4 6 10 6a11 11 0 0 0 4.5-.9"/>',
  frame: '<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/><rect x="7" y="7" width="10" height="10" rx="1.5"/>',
  brush: '<path d="m11 15 7-11a2 2 0 0 1 3 3l-9 9m0 0c.2 3.5-2.6 5-8 5 2-1.4 1-5 3.5-6.1a3 3 0 0 1 4.5 1.1Z"/>',
  eraser: '<path d="M8 20 3.5 15.5a2 2 0 0 1 0-2.8l8.8-8.8a2 2 0 0 1 2.8 0l5 5a2 2 0 0 1 0 2.8L12 20H8Zm1-11 7 7m-4 4h9"/>',
  invert: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17Z" fill="currentColor"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>'
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + symbols[name] + '</svg>';
const warmth = '#9eb8ee, #e9dce9, #f1bb80';
const glowGroups = [
  ['高光晕染', 2, [
    ['amount', '辉光强度', 0, 100, 1, '%'], ['threshold', '高光门槛', 0, 100, 1, '%'],
    ['radius', '扩散范围', 0, 100, 1, '%'], ['warmth', '辉光冷暖', -100, 100, 1, '', warmth]
  ]],
  ['方向光带', 2, [['streak', '光带强度', 0, 100, 1, '%'], ['angle', '光带方向', -90, 90, 1, '°']]]
];
const toneGroups = [
  ['明暗', 3, [
    ['exposure', '曝光', -3, 3, .01, ' EV'], ['contrast', '对比度'], ['highlights', '高光'],
    ['shadows', '阴影'], ['whites', '白色'], ['blacks', '黑色']
  ]],
  ['色彩', 3, [
    ['temperature', '色温', -100, 100, 1, '', warmth],
    ['tint', '色调', -100, 100, 1, '', '#9ec5ac, #e8dce9, #d99bcc'],
    ['vibrance', '自然饱和度'], ['saturation', '饱和度'], ['hue', '色相', -180, 180, 1, '°']
  ]],
  ['质感', 3, [
    ['clarity', '清晰度'], ['dehaze', '去雾'], ['sharpen', '锐化', 0, 100],
    ['vignette', '暗角'], ['fade', '褪色', 0, 100], ['grain', '颗粒', 0, 100]
  ]]
];
const prompt = '大致圈住目标，拖动框内移动，拉边或角调整大小，再点「确认识别」。';
const full = '已达到 8 个蒙版，请先删除一个。';
const newId = () => globalThis.crypto?.randomUUID?.() ?? `mask-${Date.now()}-${Math.random().toString(36).slice(2)}`;

function validBox(box) {
  if (![box?.x, box?.y, box?.width, box?.height].every(Number.isFinite)) return null;
  const x = clamp(box.x), y = clamp(box.y);
  const width = clamp(box.width, 0, 1 - x), height = clamp(box.height, 0, 1 - y);
  return width && height ? { x, y, width, height } : null;
}

function validSettings(settings) {
  const result = { ...DEFAULT_SETTINGS };
  for (const [, , fields] of toneGroups) for (const [key, , low = -100, high = 100] of fields) {
    result[key] = bounded(settings?.[key], low, high, DEFAULT_SETTINGS[key]);
  }
  return result;
}

export function mountAdvancedEdit({ glowPanel, maskPanel, stage, getSource, getView, onChange }) {
  const doc = stage.ownerDocument;
  const el = id => doc.getElementById(id);
  const create = (tag, options) => Object.assign(doc.createElement(tag), options);
  const makeCanvas = (width, height) => create('canvas', { width, height });
  const panels = [glowPanel, maskPanel];
  for (const panel of panels) panel.classList.add('advanced-edit');
  const button = (label, glyph, id, extra = '') => `<button type="button" id="${id}" class="advanced-button" ${extra}>${icon(glyph)}<span>${label}</span></button>`;

  glowPanel.innerHTML = `
    <div class="advanced-heading"><h2>高光辉光</h2>${button('重置辉光', 'reset', 'reset-glow', 'data-quiet')}</div>
    <p class="advanced-note">让画面中的灯光和其他高光自然向外扩散。</p>
    <div class="advanced-actions">${button('开启辉光', 'sparkles', 'toggle-glow', 'aria-pressed="false"')}
      ${button('夜灯辉光', 'sparkles', 'preset-night-glow', 'aria-pressed="false"')}</div>
    <div id="glow-controls"></div>`;
  maskPanel.innerHTML = `
    <div class="advanced-heading"><h2>局部蒙版</h2></div>
    ${button('框选主体', 'frame', 'create-box-mask', 'data-wide aria-pressed="false"')}
    <div class="advanced-actions mask-secondary-actions">${button('全图 AI 主体', 'sparkles', 'create-subject-mask')}
      ${button('新建画笔', 'brush', 'create-brush-mask')}</div>
    ${button('叠加预览', 'eye', 'mask-overlay', 'data-quiet aria-pressed="true"')}
    <p class="advanced-note" id="mask-box-guide" role="status"></p>
    <div id="mask-list"></div>
    <p class="advanced-note" id="mask-empty">生成蒙版后，可用画笔补选和擦除、保留主体颜色，或单独调色。</p>
    <div id="mask-editor" hidden>
      <div class="advanced-actions">${button('背景黑白', 'invert', 'mask-keep-color', 'aria-pressed="false"')}
        ${button('重新框选', 'frame', 'mask-reselect', 'hidden')}
        <button type="button" id="mask-show-box" class="advanced-button" data-quiet aria-pressed="true" hidden>显示范围</button></div>
      <div class="advanced-actions">${button('画笔补选', 'brush', 'paint-mask', 'aria-pressed="false"')}
        ${button('橡皮擦除', 'eraser', 'erase-mask', 'aria-pressed="false"')}
        ${button('反选', 'invert', 'invert-mask', 'aria-pressed="false"')}</div>
      <div id="mask-brush-controls"></div>
      <div class="advanced-heading advanced-subhead"><h2>局部调整</h2>${button('重置', 'reset', 'reset-mask-tone', 'data-quiet')}</div>
      <div id="mask-tone-controls"></div>
    </div>`;

  const overlay = create('div', { className: 'advanced-overlay', hidden: true });
  const clip = create('div', { className: 'advanced-overlay-clip' });
  const maskSurface = create('div', { className: 'advanced-mask-surface' });
  const tint = create('canvas', { className: 'advanced-mask-tint', hidden: true });
  const brushArea = create('div', { className: 'advanced-mask-brush', hidden: true });
  const cursor = create('span', { className: 'advanced-brush-cursor', hidden: true });
  const boxSurface = create('div', { className: 'advanced-mask-box', hidden: true });
  tint.setAttribute('aria-hidden', 'true');
  brushArea.setAttribute('aria-hidden', 'true');
  brushArea.append(cursor);
  maskSurface.append(tint, brushArea, boxSurface);
  clip.append(maskSurface);
  overlay.append(clip);
  const banner = create('div', { className: 'advanced-box-session', hidden: true });
  banner.innerHTML = `<span id="advanced-box-status" role="status"></span>
    <button type="button" id="box-confirm" class="primary" disabled>确认识别</button><button type="button" id="box-cancel">取消</button>`;
  stage.append(banner);

  let glow = { ...DEFAULT_GLOW, enabled: false };
  let beforeGlowPreset = null;
  let mode = 'develop';
  let layers = [], selectedId = null, colorLayerId = null;
  let maskOverlay = true, brushSize = 9, brushFeather = 72;
  let brushMode = null, stroke = null, boxSession = null, job = null;
  let statusMessage = prompt, statusError = false;
  let photoTransform = null, overlayFrame = 0, visibleBox = null;
  const selected = () => layers.find(layer => layer.id === selectedId);

  function range(parent, scope, field, value, onInput) {
    const [key, name, min = -100, max = 100, step = 1, suffix = '', gradient] = field;
    const id = scope + '-' + key;
    const row = create('div', { className: 'advanced-range' });
    const label = create('label', { textContent: name, htmlFor: id });
    const input = create('input', { type: 'range', id, min, max, step });
    const output = create('output');
    output.htmlFor.add(id);
    label.append(output);
    if (gradient) input.style.setProperty('--track', `linear-gradient(90deg,${gradient})`);
    row.append(label, input);
    parent.append(row);
    const display = next => { output.value = (step < 1 ? next.toFixed(2) : next) + suffix; };
    const update = next => { input.value = next; display(input.valueAsNumber); };
    input.addEventListener('input', () => { display(input.valueAsNumber); onInput(key, input.valueAsNumber); });
    update(value);
    return { key, update };
  }

  function ranges(container, scope, groups, values, onInput) {
    return groups.flatMap(([title, first, fields], index) => {
      const group = create('section', { className: 'advanced-group' });
      const heading = create('h3', { textContent: title });
      const extra = fields.length > first ? create('div', { id: `${scope}-expanded-${index}`, hidden: true }) : null;
      if (extra) {
        const expansion = create('button', { type: 'button', className: 'advanced-disclosure', textContent: title });
        expansion.setAttribute('aria-expanded', 'false');
        expansion.setAttribute('aria-controls', extra.id);
        expansion.addEventListener('click', () => {
          extra.hidden = !extra.hidden;
          expansion.setAttribute('aria-expanded', String(!extra.hidden));
        });
        heading.replaceChildren(expansion);
      }
      group.append(heading);
      const controls = fields.map((field, position) =>
        range(position < first ? group : extra, scope, field, values[field[0]], onInput));
      if (extra) group.append(extra);
      container.append(group);
      return controls;
    });
  }

  const glowControls = ranges(el('glow-controls'), 'glow', glowGroups, DEFAULT_GLOW, (key, value) => {
    glow[key] = value;
    if (key === 'amount') glow.enabled = value > 0;
    updateGlow();
    onChange();
  });
  const toneControls = ranges(el('mask-tone-controls'), 'local', toneGroups, DEFAULT_SETTINGS, (key, value) => {
    const layer = selected();
    if (!layer) return;
    layer.settings[key] = value;
    onChange();
  });
  const brushControls = [
    range(el('mask-brush-controls'), 'mask', ['size', '画笔大小', 1, 35, 1, '%'], 9, (_, value) => { brushSize = value; onChange({ preview: false }); }),
    range(el('mask-brush-controls'), 'mask', ['feather', '羽化', 0, 100, 1, '%'], 72, (_, value) => { brushFeather = value; onChange({ preview: false }); }),
    range(el('mask-brush-controls'), 'mask', ['opacity', '效果强度', 0, 100, 1, '%'], 100, (_, value) => {
      const layer = selected();
      if (layer) { layer.opacity = value; onChange(); }
    })
  ];

  function updateGlow() {
    for (const control of glowControls) control.update(glow[control.key]);
    pressed(el('toggle-glow'), glow.enabled);
    pressed(el('preset-night-glow'), Boolean(beforeGlowPreset));
    el('toggle-glow').querySelector('span').textContent = glow.enabled ? '关闭辉光' : '开启辉光';
  }

  el('toggle-glow').onclick = () => {
    glow.enabled = !glow.enabled;
    if (glow.enabled && !glow.amount) glow.amount = 35;
    updateGlow();
    onChange();
  };
  el('reset-glow').onclick = () => {
    glow = { ...DEFAULT_GLOW, enabled: false };
    beforeGlowPreset = null;
    updateGlow();
    onChange();
  };
  el('preset-night-glow').onclick = () => {
    if (beforeGlowPreset) {
      glow = beforeGlowPreset;
      beforeGlowPreset = null;
    } else {
      beforeGlowPreset = { ...glow };
      glow = { ...NIGHT_GLOW, enabled: true };
    }
    updateGlow();
    onChange();
  };

  function sourceDimensions() {
    if (getView()?.ready === false) return null;
    const source = getSource();
    const width = source?.naturalWidth ?? source?.width;
    const height = source?.naturalHeight ?? source?.height;
    return width > 0 && height > 0 ? { width, height } : null;
  }

  function makeMaskCanvas() {
    const dimensions = sourceDimensions();
    if (!dimensions) throw new Error('请先打开一张照片。');
    const scale = Math.min(1, maxSide / Math.max(dimensions.width, dimensions.height));
    return makeCanvas(Math.max(1, Math.round(dimensions.width * scale)), Math.max(1, Math.round(dimensions.height * scale)));
  }

  function writeAlpha(canvas, alpha) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const image = ctx.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < alpha.length; i++) image.data[4 * i + 3] = alpha[i];
    ctx.putImageData(image, 0, 0);
  }

  function encodedAlpha(layer) {
    if (!layer.alpha) {
      const { width, height } = layer.canvas;
      const pixels = layer.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, width, height).data;
      layer.alpha = toBase64(Uint8Array.from({ length: width * height }, (_, i) => pixels[4 * i + 3]));
    }
    return layer.alpha;
  }

  function maskThumbnail(layer) {
    const canvas = makeCanvas(48, 36);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#efefed';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = layer.invert ? 'destination-out' : 'destination-in';
    ctx.drawImage(layer.canvas, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function makeRow(layer) {
    const row = create('div', { className: 'advanced-mask-row' });
    row.dataset.layerId = layer.id;
    row.classList.toggle('active', selectedId === layer.id);
    const select = create('button', { type: 'button', className: 'advanced-mask-select' });
    const name = create('span', { textContent: layer.name + (layer.invert ? ' · 反选' : '') });
    pressed(select, selectedId === layer.id);
    select.append(maskThumbnail(layer), name);
    if (colorLayerId === layer.id) select.append(create('span', { textContent: '留色', className: 'advanced-mask-tag' }));
    select.onclick = () => {
      resetSession();
      selectedId = layer.id;
      updateMask();
      onChange({ preview: false });
    };
    const visibleLabel = layer.visible ? '隐藏蒙版效果' : '显示蒙版效果';
    const visible = create('button', { type: 'button', title: visibleLabel, className: 'advanced-button' });
    visible.setAttribute('aria-label', visibleLabel);
    visible.innerHTML = icon(layer.visible ? 'eye' : 'eye-off');
    visible.onclick = () => {
      if (boxSession?.replace === layer) resetSession();
      layer.visible = !layer.visible;
      if (!layer.visible && selectedId === layer.id) brushMode = null;
      updateMask();
      onChange();
    };
    const remove = create('button', { type: 'button', title: '删除蒙版', className: 'advanced-button' });
    remove.setAttribute('aria-label', '删除' + layer.name);
    remove.innerHTML = icon('trash');
    remove.onclick = () => {
      if (boxSession?.replace === layer || selectedId === layer.id) resetSession();
      layers = layers.filter(item => item !== layer);
      if (selectedId === layer.id) selectedId = layers.at(-1)?.id ?? null;
      if (colorLayerId === layer.id) colorLayerId = null;
      updateMask();
      onChange();
    };
    row.append(select, visible, remove);
    return row;
  }

  function setStatus(text = prompt, error = false) {
    statusMessage = text;
    statusError = error;
    updateActions();
  }

  function updateActions() {
    const layer = selected();
    const ready = Boolean(sourceDimensions());
    const comparing = Boolean(getView()?.comparing);
    const unavailable = !ready || comparing;
    const guide = el('mask-box-guide');
    const message = comparing ? '关闭并排对比后编辑蒙版。' : statusMessage;
    if (guide.textContent !== message) guide.textContent = message;
    guide.dataset.error = String(statusError);
    banner.hidden = !boxSession || comparing || mode !== 'mask';
    const bannerStatus = el('advanced-box-status');
    if (bannerStatus.textContent !== statusMessage) bannerStatus.textContent = statusMessage;
    el('box-confirm').disabled = !boxSession?.draft || Boolean(job);
    el('create-box-mask').disabled = unavailable || (Boolean(job) && !boxSession);
    el('create-subject-mask').disabled = unavailable || Boolean(job || boxSession);
    el('create-subject-mask').querySelector('span').textContent = job && !boxSession ? '正在找主体…' : '全图 AI 主体';
    el('create-brush-mask').disabled = unavailable || Boolean(job || boxSession);
    el('mask-overlay').disabled = unavailable;
    const editorDisabled = unavailable || !layer || Boolean(job);
    for (const control of el('mask-editor').querySelectorAll('button,input')) control.disabled = editorDisabled;
    for (const control of el('mask-list').querySelectorAll('button')) control.disabled = unavailable || Boolean(job);
    pressed(el('create-box-mask'), Boolean(boxSession));
    pressed(el('mask-overlay'), maskOverlay);
    pressed(el('paint-mask'), brushMode === 'paint');
    pressed(el('erase-mask'), brushMode === 'erase');
    pressed(el('invert-mask'), Boolean(layer?.invert));
    pressed(el('mask-keep-color'), Boolean(layer && layer.id === colorLayerId));
    el('mask-reselect').hidden = !layer?.box;
    el('mask-show-box').hidden = !layer?.box;
    pressed(el('mask-show-box'), Boolean(layer?.showBox));
  }

  function updateMask() {
    const layer = selected();
    const maskList = el('mask-list');
    const focusedRow = doc.activeElement?.closest('.advanced-mask-row');
    const focusIndex = focusedRow ? Array.from(focusedRow.children).indexOf(doc.activeElement) : -1;
    const rows = layers.map(makeRow);
    maskList.replaceChildren(...rows);
    el('mask-empty').hidden = Boolean(layers.length);
    el('mask-editor').hidden = !layer;
    if (layer) {
      for (const control of toneControls) control.update(layer.settings[control.key]);
      brushControls[0].update(brushSize);
      brushControls[1].update(brushFeather);
      brushControls[2].update(layer.opacity);
    }
    refresh();
    if (focusedRow) {
      const sameRow = rows.find(row => row.dataset.layerId === focusedRow.dataset.layerId);
      const selectedRow = rows.find(row => row.dataset.layerId === selectedId);
      (sameRow?.children[focusIndex] ?? selectedRow?.firstElementChild ?? el('create-brush-mask')).focus({ preventScroll: true });
    }
  }

  function addMask(name, canvas, box = null) {
    if (layers.length >= maxLayers) throw new Error(full);
    const layer = {
      id: newId(), name, canvas, alpha: null, visible: true, invert: false, opacity: 100,
      settings: { ...DEFAULT_SETTINGS }, box, showBox: Boolean(box)
    };
    layers.push(layer);
    selectedId = layer.id;
    maskOverlay = true;
    return layer;
  }

  function jumpToStage() {
    if (matchMedia('(max-width: 720px)').matches) stage.scrollIntoView({ block: 'center', behavior: 'instant' });
  }

  function resetSession() {
    job?.abort();
    job = null;
    boxSession = null;
    brushMode = null;
    stroke = null;
    cursor.hidden = true;
    statusMessage = prompt;
    statusError = false;
    selection.disable();
    selection.clear();
    visibleBox = null;
    refresh();
  }

  function beginBox(replace = null) {
    if (!sourceDimensions() || getView()?.comparing || (job && !boxSession)) return;
    if (!replace && layers.length >= maxLayers) { setStatus(full, true); return; }
    resetSession();
    boxSession = { replace, draft: null };
    refresh();
    selection.enable(replace?.box ?? null);
    jumpToStage();
  }

  async function segment(box = null) {
    const session = boxSession;
    if (job || (box && !session) || (!session?.replace && layers.length >= maxLayers)) {
      if (layers.length >= maxLayers && !session?.replace) setStatus(full, true);
      return;
    }
    const request = new AbortController();
    job = request;
    const { signal } = request;
    const onStatus = text => { if (job === request && text) setStatus(text); };
    if (box) { selection.disable(); selection.setBox(box); }
    setStatus(box ? 'AI 正在识别框内主体…' : '正在识别照片主体…');
    try {
      const input = makeMaskCanvas();
      input.getContext('2d').drawImage(getSource(), 0, 0, input.width, input.height);
      const alpha = box
        ? await (await import('../colorboard/box-segment.mjs')).generateBoxMask(input, box, { signal, onStatus })
        : await (await import('../colorboard/matte.mjs')).generateSubjectMask(input, { signal, onStatus });
      if (job !== request || signal.aborted) return;
      if (alpha.length !== input.width * input.height || !alpha.some(value => value >= 96)) {
        throw new Error(box ? '框内没有识别到清晰的主体。' : '没有找到明显主体，可以使用画笔。');
      }
      const canvas = makeCanvas(input.width, input.height);
      writeAlpha(canvas, alpha);
      if (session?.replace) {
        Object.assign(session.replace, { canvas, alpha: null, box, showBox: true, visible: true });
        selectedId = session.replace.id;
      } else {
        const count = layers.filter(layer => Boolean(layer.box) === Boolean(box)).length + 1;
        addMask((box ? '框选主体 ' : '主体 ') + count, canvas, box);
      }
      boxSession = null;
      selection.clear();
      brushMode = null;
      maskOverlay = selectedId !== colorLayerId;
      setStatus('主体蒙版已生成。可修边，也可开启「背景黑白」。');
      updateMask();
      onChange();
    } catch (error) {
      if (signal.aborted || job !== request) return;
      if (box) selection.enable(box);
      setStatus(error.message || '未能生成主体蒙版。', true);
    } finally {
      if (job === request) { job = null; updateActions(); }
    }
  }

  const selection = installBoxSelection({
    surface: boxSurface,
    keyboardRoot: doc,
    showGuide: false,
    clientToPoint: sourcePoint,
    onDraft: box => {
      if (!boxSession || job) return;
      boxSession.draft = box;
      setStatus(box ? '拖动框内移动，拉边或角调整大小' : '在照片上拖一个框');
    },
    onSelect: box => { void segment(box); },
    onCancel: resetSession
  });
  el('box-confirm').onclick = () => selection.confirm();
  el('box-cancel').onclick = resetSession;
  el('create-box-mask').onclick = () => { if (boxSession) resetSession(); else beginBox(); };
  el('create-subject-mask').onclick = () => { void segment(); };
  el('mask-reselect').onclick = () => beginBox(selected());
  el('create-brush-mask').onclick = () => {
    if (layers.length >= maxLayers) { setStatus(full, true); return; }
    try {
      addMask('画笔 ' + (layers.length + 1), makeMaskCanvas());
      brushMode = 'paint';
      updateMask();
      jumpToStage();
      onChange();
    } catch (error) { setStatus(error.message, true); }
  };
  el('mask-overlay').onclick = () => { maskOverlay = !maskOverlay; refresh(); onChange({ preview: false }); };
  el('mask-keep-color').onclick = () => {
    const layer = selected();
    if (!layer) return;
    colorLayerId = colorLayerId === layer.id ? null : layer.id;
    if (colorLayerId) { layer.visible = true; maskOverlay = false; }
    updateMask();
    onChange();
  };
  el('mask-show-box').onclick = () => {
    const layer = selected();
    if (layer) { layer.showBox = !layer.showBox; refresh(); onChange({ preview: false }); }
  };
  el('invert-mask').onclick = () => {
    const layer = selected();
    if (layer) { layer.invert = !layer.invert; updateMask(); onChange(); }
  };
  el('reset-mask-tone').onclick = () => {
    const layer = selected();
    if (layer) { layer.settings = { ...DEFAULT_SETTINGS }; updateMask(); onChange(); }
  };
  for (const [id, nextMode] of [['paint-mask', 'paint'], ['erase-mask', 'erase']]) el(id).onclick = () => {
    const layer = selected();
    if (!layer) return;
    const next = brushMode === nextMode ? null : nextMode;
    const revealing = Boolean(next && !layer.visible);
    resetSession();
    brushMode = next;
    if (brushMode) { layer.visible = true; maskOverlay = true; jumpToStage(); }
    updateMask();
    onChange({ preview: revealing });
  };

  // Map the visible photo to its pre-crop mask grid using the same centering and
  // cover scale as geometryCanvas. The viewport may add its own right-angle rotation.
  function placeOverlay(visual, source, appearance) {
    const width = parseFloat(visual.style.width), height = parseFloat(visual.style.height);
    if (!(width && height)) return false;
    const viewAngle = parseFloat(visual.style.getPropertyValue('--view-rotation')) || 0;
    const angle = appearance ? (appearance.turn * 90 + appearance.straighten) * Math.PI / 180 : 0;
    const flip = appearance?.flip ? -1 : 1;
    let photoWidth = width, photoHeight = height, borderX = 0, borderY = 0;
    if (appearance) {
      const turned = appearance.turn % 2 !== 0;
      const baseWidth = turned ? source.height : source.width;
      const baseHeight = turned ? source.width : source.height;
      const ratio = { '1:1': 1, '4:5': .8, '3:2': 1.5, '16:9': 16 / 9 }[appearance.aspect] || baseWidth / baseHeight;
      const croppedWidth = Math.min(baseWidth, baseHeight * ratio) * appearance.zoom;
      const croppedHeight = croppedWidth / ratio;
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
      const cover = Math.max(1, (c * croppedWidth + s * croppedHeight) / source.width, (s * croppedWidth + c * croppedHeight) / source.height);
      const border = appearance.border === 'none' ? 0 : Math.min(croppedWidth, croppedHeight) * (appearance.border === '135' ? .10 : .065);
      const factor = width / (croppedWidth + 2 * border);
      photoWidth = source.width * cover * factor;
      photoHeight = source.height * cover * factor;
      borderX = border * factor;
      borderY = border * height / (croppedHeight + 2 * border);
    }
    const rotation = angle + viewAngle * Math.PI / 180;
    photoTransform = { width: photoWidth, height: photoHeight, flip, c: Math.cos(rotation), s: Math.sin(rotation) };
    if (overlay.parentElement !== visual.parentElement) visual.parentElement.append(overlay);
    Object.assign(overlay.style, { width: width + 'px', height: height + 'px', transform: `translate(-50%, -50%) rotate(${viewAngle}deg)` });
    clip.style.inset = `${borderY}px ${borderX}px`;
    Object.assign(maskSurface.style, {
      width: photoWidth + 'px', height: photoHeight + 'px',
      transform: `translate(-50%, -50%) rotate(${angle}rad) scaleX(${flip})`
    });
    return true;
  }

  function sourcePoint(event) {
    if (!photoTransform) return { x: 0, y: 0 };
    const { width, height, flip, c, s } = photoTransform;
    const rect = maskSurface.getBoundingClientRect();
    const x = event.clientX - (rect.left + rect.width / 2);
    const y = event.clientY - (rect.top + rect.height / 2);
    return { x: .5 + (x * c + y * s) * flip / width, y: .5 + (-x * s + y * c) / height };
  }

  function paintOverlay() {
    overlayFrame = 0;
    const layer = selected();
    tint.hidden = overlay.hidden || !maskOverlay || !layer?.visible;
    if (tint.hidden) return;
    const { width, height } = layer.canvas;
    if (tint.width !== width || tint.height !== height) { tint.width = width; tint.height = height; }
    const ctx = tint.getContext('2d');
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(185,64,222,.43)';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = layer.invert ? 'destination-out' : 'destination-in';
    ctx.drawImage(layer.canvas, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
  }

  function requestOverlay() {
    if (!overlayFrame) overlayFrame = requestAnimationFrame(paintOverlay);
  }

  function refresh() {
    const view = getView();
    if (view?.comparing && (boxSession || brushMode || job)) {
      resetSession();
      return;
    }
    const source = sourceDimensions();
    const visual = view?.visual;
    const available = mode === 'mask' && !view?.comparing && visual && !visual.hidden && source;
    overlay.hidden = !available || !placeOverlay(visual, source, view.processed ? view.appearance : null);
    if (overlay.hidden) photoTransform = null;
    const layer = selected();
    brushArea.hidden = overlay.hidden || !brushMode || !layer?.visible;
    const hint = !overlay.hidden && layer?.visible && layer.showBox && !brushMode ? layer.box : null;
    if (!boxSession && visibleBox !== hint) { visibleBox = hint; selection.setBox(hint); }
    updateActions();
    requestOverlay();
  }

  function drawStroke(layer, start, end) {
    const { canvas } = layer;
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const radius = Math.max(1, brushSize * .005 * Math.min(width, height));
    const dx = (end.x - start.x) * width, dy = (end.y - start.y) * height;
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, radius * .4)));
    ctx.save();
    ctx.globalCompositeOperation = (brushMode === 'erase') !== layer.invert ? 'destination-out' : 'source-over';
    for (let index = 1; index <= count; index++) {
      const x = start.x * width + dx * index / count;
      const y = start.y * height + dy * index / count;
      const core = radius * (1 - brushFeather / 100);
      const gradient = ctx.createRadialGradient(x, y, core, x, y, radius + .01);
      gradient.addColorStop(0, '#000');
      gradient.addColorStop(1, '#0000');
      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    ctx.restore();
    layer.alpha = null;
    requestOverlay();
  }
  const brushPoint = event => {
    const point = sourcePoint(event);
    return { x: clamp(point.x), y: clamp(point.y) };
  };
  brushArea.addEventListener('pointerdown', event => {
    const layer = selected();
    if (!layer || event.button !== 0 || stroke || !photoTransform) return;
    event.preventDefault();
    brushArea.setPointerCapture(event.pointerId);
    const point = brushPoint(event);
    stroke = { id: event.pointerId, layer, point };
    drawStroke(layer, point, point);
  });
  brushArea.addEventListener('pointermove', event => {
    if (!photoTransform) return;
    const point = brushPoint(event);
    if (event.pointerType !== 'touch') {
      const size = Math.max(3, brushSize * .01 * Math.min(photoTransform.width, photoTransform.height));
      Object.assign(cursor.style, { left: point.x * 100 + '%', top: point.y * 100 + '%', width: size + 'px', height: size + 'px' });
      cursor.hidden = false;
    }
    if (stroke?.id !== event.pointerId) return;
    drawStroke(stroke.layer, stroke.point, point);
    stroke.point = point;
  });
  brushArea.addEventListener('pointerleave', () => { cursor.hidden = true; });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) brushArea.addEventListener(name, event => {
    if (stroke?.id !== event.pointerId) return;
    stroke = null;
    updateMask();
    onChange();
  });

  function snapshot() {
    return {
      glow: { ...glow }, beforeGlowPreset: beforeGlowPreset && { ...beforeGlowPreset },
      layers: layers.map(layer => {
        const { canvas, ...recipe } = layer;
        return { ...recipe, box: recipe.box && { ...recipe.box }, settings: { ...recipe.settings },
          width: canvas.width, height: canvas.height, alpha: encodedAlpha(layer) };
      }),
      maskOverlay, brushSize, brushFeather, selectedId, colorLayerId
    };
  }

  function load(recipe = {}) {
    resetSession();
    glow = { ...normalizeGlow(recipe?.glow), enabled: recipe?.glow?.enabled === true };
    beforeGlowPreset = recipe?.beforeGlowPreset
      ? { ...normalizeGlow(recipe.beforeGlowPreset), enabled: recipe.beforeGlowPreset.enabled === true } : null;
    layers = (Array.isArray(recipe?.layers) ? recipe.layers.slice(0, maxLayers) : []).flatMap(saved => {
      const width = saved?.width, height = saved?.height;
      if (![width, height].every(value => Number.isInteger(value) && value >= 1 && value <= maxSide)) return [];
      try {
        const alpha = fromBase64(saved.alpha, width * height);
        if (alpha.length !== width * height) return [];
        const canvas = makeCanvas(width, height);
        writeAlpha(canvas, alpha);
        return [{ id: typeof saved.id === 'string' ? saved.id.slice(0, 100) : newId(),
          name: typeof saved.name === 'string' ? saved.name.slice(0, 80) : '蒙版', canvas, alpha: saved.alpha,
          visible: saved.visible !== false, invert: saved.invert === true, opacity: bounded(saved.opacity, 0, 100, 100),
          box: validBox(saved.box), showBox: saved.showBox !== false, settings: validSettings(saved.settings) }];
      } catch { return []; }
    });
    selectedId = layers.find(layer => layer.id === recipe?.selectedId)?.id ?? layers.at(-1)?.id ?? null;
    colorLayerId = layers.find(layer => layer.id === recipe?.colorLayerId)?.id ?? null;
    maskOverlay = recipe?.maskOverlay !== false;
    brushSize = bounded(recipe?.brushSize, 1, 35, 9);
    brushFeather = bounded(recipe?.brushFeather, 0, 100, 72);
    updateGlow();
    updateMask();
  }
  updateGlow();
  updateMask();
  return {
    load, snapshot, refresh, resetSession,
    setMode(next) {
      if (next !== mode) { mode = next; if (mode !== 'mask') resetSession(); }
      refresh();
    }
  };
}
