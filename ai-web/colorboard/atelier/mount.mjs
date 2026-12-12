import { assets, loadWorkbenchStyle, mountWorkbenchDom } from './bench-dom.mjs';
import { atelierMarkup } from './template.mjs';
import { mountStudio } from './studio.mjs';
import { installWorkbenchSplitters } from '../../spektralab/workbench-splitters.mjs';

let journalFonts;

function loadJournalFonts() {
  if (!globalThis.FontFace) return Promise.resolve();
  journalFonts ??= Promise.allSettled([
    ['Template Brush', 'template-brush.woff2', '400'],
    ['Journal Hand', 'journal-hand.woff2', '600']
  ].map(async ([family, file, weight]) => {
    const font = new FontFace(family, 'url("' + assets + file + '")', {weight});
    await font.load();
    document.fonts.add(font);
  }));
  return journalFonts;
}

export async function mountAtelier(container, {source, inputs, project, theme, signal, onClose, onGrade, onSave, linkedSource}) {
  const root = await mountWorkbenchDom(container, atelierMarkup(assets),
    ['studio', 'templates', 'journal', 'transform-ui', 'framelab'], theme, signal);
  const outlet = root.querySelector('.atelier');
  installWorkbenchSplitters(root.querySelector('.resizable-workbench'), signal);
  const el = id => root.getElementById(id);
  el('atelier-back').addEventListener('click', onClose, {signal});
  if (onGrade) {
    el('atelier-grade').hidden = false;
    el('atelier-grade').addEventListener('click', onGrade, {signal});
  }
  const menus = root.querySelector('.spektralab-menus');
  for (const menu of menus.querySelectorAll('details')) {
    menu.addEventListener('toggle', () => {
      if (!menu.open) return;
      for (const command of menu.querySelectorAll('[data-atelier-command]')) {
        command.disabled = el(command.dataset.atelierCommand).disabled;
      }
    }, {signal});
  }
  menus.addEventListener('keydown', event => {
    const menu = event.target.closest('details[open]');
    if (event.key !== 'Escape' || !menu) return;
    event.preventDefault();
    event.stopPropagation();
    menu.open = false;
    menu.querySelector('summary').focus();
  }, {signal});

  let cutouts;
  let cutoutLoading;
  let cutoutStyle;
  const cutoutToggle = el('atelier-cutout');
  const cutoutPanel = el('cutouts');
  const cutoutStatus = el('cutout-load-status');
  const cutoutRetry = el('cutout-retry-load');
  const journalExamples = el('journal').querySelector('.journal-examples');
  el('template-choices').append(journalExamples.querySelector('ul'));
  journalExamples.remove();
  for (const image of el('template-choices').querySelectorAll('img[data-src]')) {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  }
  el('template-choices').querySelector('ul').setAttribute('aria-label', '模板');
  el('template-choices').querySelector('ul').removeAttribute('aria-labelledby');
  const studio = mountStudio({
    root, revealStudio:() => { outlet.scrollTop = 0; },
    assetRoot:assets, source, inputs, project, onSave, signal, loadJournalFonts,
    onPhotoChange:() => cutouts?.refreshLinked()
  });

  function hideCutout() {
    cutoutPanel.hidden = true;
    cutoutToggle.setAttribute('aria-expanded', 'false');
  }

  function closeCutout() {
    hideCutout();
    cutoutToggle.focus();
  }

  async function openCutout() {
    cutoutPanel.hidden = false;
    cutoutToggle.setAttribute('aria-expanded', 'true');
    cutoutPanel.scrollIntoView({block:'start'});
    el('cutout-title').focus({preventScroll:true});
    if (cutouts) {
      cutouts.refreshLinked();
      return;
    }
    if (cutoutLoading) return;
    cutoutRetry.hidden = true;
    cutoutStatus.textContent = '正在载入抠图工具…';
    cutoutLoading = import('./cutout-mount.mjs');
    try {
      const {mountCutout} = await cutoutLoading;
      cutoutStyle ??= loadWorkbenchStyle(root, 'cutout').catch(error => {
        cutoutStyle = undefined;
        throw error;
      });
      await cutoutStyle;
      signal.throwIfAborted();
      cutouts = mountCutout(root, {
        signal, linkedSource, currentPhoto:studio.cutoutPhoto,
        async onMaterials(records, options) {
          const count = await studio.useMaterials(records, options);
          if (!signal.aborted) {
            hideCutout();
            el('canvas').focus({preventScroll:true});
          }
          return count;
        }
      });
      cutoutStatus.textContent = '';
    } catch {
      if (!signal.aborted) {
        cutoutStatus.textContent = '无法载入抠图工具，请重试。';
        cutoutRetry.hidden = false;
      }
    } finally {
      cutoutLoading = undefined;
    }
  }

  cutoutToggle.addEventListener('click', () => {
    if (cutoutPanel.hidden) void openCutout();
    else closeCutout();
  }, {signal});
  el('cutout-hide').addEventListener('click', closeCutout, {signal});
  cutoutRetry.addEventListener('click', openCutout, {signal});
  cutoutPanel.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeCutout();
  }, {signal});
  let gallery;
  function openGallery() {
    gallery ??= import('./template-gallery.mjs').then(({createTemplateGallery}) => {
      if (!signal.aborted) studio.mountTemplates(createTemplateGallery(root, assets));
    }).catch(() => {
      gallery = undefined;
      el('template-groups').textContent = '模板暂未载入，可点击「构图模板」重试。';
    });
    return gallery;
  }
  el('tab-compose').addEventListener('click', openGallery, {signal});

  root.addEventListener('click', event => {
    const openMenu = menus.querySelector('details[open]');
    const command = event.target.closest?.('[data-atelier-command]');
    if (command) {
      const menu = command.closest('details');
      menu.open = false;
      menu.querySelector('summary').focus();
      el(command.dataset.atelierCommand).click();
      return;
    }
    if (openMenu && !openMenu.contains(event.target)) openMenu.open = false;
    if (event.target.closest?.('#montage-cutouts')) return void openCutout();
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && el(link.getAttribute('href').slice(1));
    if (!target) return;
    event.preventDefault();
    if (openMenu) openMenu.open = false;
    if (target.id === 'templates') {
      el('tab-compose').click();
      outlet.scrollTop = 0;
      el('template-title').focus();
      return;
    }
    target.scrollIntoView({block:'start'});
    target.querySelector('h2').focus({preventScroll:true});
  }, {signal});
  root.querySelector('.atelier-reference').addEventListener('toggle', event => {
    if (event.currentTarget.open) studio.mountReferences();
  }, {signal});

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      if (entry.target.id === 'templates') {
        observer.unobserve(entry.target);
        void openGallery();
      }
    }
  }, {root:outlet, threshold:[0, .2]});
  observer.observe(el('templates'));
  signal.addEventListener('abort', () => observer.disconnect(), {once:true});
  return studio;
}
