import { installLoupe } from './loupe.mjs';

const $ = id => document.getElementById(id);
const stage = $('light-stage');
const strip = $('light-strip');
const toggle = $('loupe-toggle');
const previous = $('film-prev');
const next = $('film-next');
const caption = $('film-caption');
const count = $('film-count');
const films = [...strip.querySelectorAll('.light-film')];
const viewport = stage.ownerDocument.defaultView;
const reducedMotion = viewport.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const scrollLimit = () => Math.max(0, stage.scrollWidth - stage.clientWidth);
let scene;
let activeFilm = 0;
let drag;
let layoutFrame = 0;

function layout() {
  const stageBox = stage.getBoundingClientRect();
  const bounds = {
    left: stageBox.left + stage.clientLeft, top: stageBox.top + stage.clientTop,
    width: stage.clientWidth, height: stage.clientHeight
  };
  const stripStyle = getComputedStyle(strip);
  const finish = stripStyle.getPropertyValue('--light-paper').trim() || '#ded8cb';
  const frame = stripStyle.getPropertyValue('--film-frame').trim() || '#171915';
  return {
    bounds, finish,
    films: films.map(card => {
      const box = card.getBoundingClientRect();
      if (box.right < bounds.left || box.left > bounds.left + bounds.width) return null;
      const image = card.querySelector('img');
      return {
        box, frame, image, imageBox: image.getBoundingClientRect(),
        fit: getComputedStyle(image).objectFit,
        marks: [...card.querySelectorAll('.film-label, .film-perforations > i')].map(element => {
          const box = element.getBoundingClientRect();
          const css = getComputedStyle(element);
          return {
            box, text: element.textContent.trim(), fill: css.backgroundColor,
            color: css.color, font: `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`,
            align: css.textAlign
          };
        })
      };
    }).filter(Boolean)
  };
}

function paintImage(ctx, image, box, fit) {
  if (!image.complete || !image.naturalWidth || !box.width || !box.height) return;
  const {naturalWidth, naturalHeight} = image;
  const scale = fit === 'contain' ? Math.min(box.width/naturalWidth, box.height/naturalHeight)
    : Math.max(box.width/naturalWidth, box.height/naturalHeight);
  const width = naturalWidth*scale;
  const height = naturalHeight*scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(box.left, box.top, box.width, box.height);
  ctx.clip();
  ctx.drawImage(image, box.left+(box.width-width)/2, box.top+(box.height-height)/2, width, height);
  ctx.restore();
}

function drawScene(ctx) {
  const {bounds, finish, films: frames} = scene ??= layout();
  ctx.save();
  ctx.beginPath();
  ctx.rect(bounds.left, bounds.top, bounds.width, bounds.height);
  ctx.clip();
  ctx.fillStyle = finish;
  ctx.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);
  for (const {box, frame, image, imageBox, fit, marks} of frames) {
    ctx.fillStyle = frame;
    ctx.fillRect(box.left, box.top, box.width, box.height);
    paintImage(ctx, image, imageBox, fit);
    for (const {box, text, fill, color, font, align} of marks) {
      if (text) {
        ctx.fillStyle = color;
        ctx.font = font;
        ctx.textBaseline = 'middle';
        ctx.textAlign = ['center','right','end'].includes(align) ? (align==='center'?'center':'right') : 'left';
        const x = ctx.textAlign === 'center' ? box.left+box.width/2 : ctx.textAlign === 'right' ? box.right : box.left;
        if (box.width > 0) ctx.fillText(text, x, box.top+box.height/2, box.width);
      } else {
        ctx.fillStyle = fill;
        ctx.fillRect(box.left, box.top, box.width, box.height);
      }
    }
  }
  ctx.restore();
}

const loupe = installLoupe({stage, drawScene});

function activateLoupe(value) {
  loupe.setEnabled(value);
  toggle.setAttribute('aria-pressed', String(loupe.enabled));
}

function filmStops() {
  const centers = films.map(film => film.offsetLeft + film.offsetWidth / 2);
  const start = centers[0];
  const span = centers.at(-1) - start;
  const limit = scrollLimit();
  return centers.map(center => span > 0 ? (center - start) / span * limit : 0);
}

function refreshScene() {
  scene = undefined;
  loupe.refresh();
  if (layoutFrame) return;
  layoutFrame = viewport.requestAnimationFrame(() => {
    layoutFrame = 0;
    const left = stage.scrollLeft;
    let distance = Infinity;
    for (const [index, stop] of filmStops().entries()) {
      const offset = Math.abs(stop - left);
      if (offset < distance) {
        distance = offset;
        activeFilm = index;
      }
    }
    if (films.length) {
      const name = films[activeFilm].dataset.caption;
      const position = `${activeFilm+1} / ${films.length}`;
      if (caption.textContent !== name) caption.textContent = name;
      if (count.textContent !== position) count.textContent = position;
    }
    previous.disabled = stage.scrollLeft <= 1;
    next.disabled = stage.scrollLeft >= scrollLimit()-1;
  });
}

function scrollTo(left, animate = true) {
  stage.scrollTo({left:clamp(left, 0, scrollLimit()),behavior:animate && !reducedMotion.matches?'smooth':'instant'});
}

function step(direction) {
  const stops = filmStops();
  const target = stops[clamp(activeFilm + direction, 0, stops.length - 1)];
  if (target !== undefined) scrollTo(target);
}

toggle.addEventListener('click', () => activateLoupe(!loupe.enabled));
previous.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
stage.addEventListener('scroll', refreshScene, {passive:true});
viewport.addEventListener('scroll', refreshScene, {passive:true});
viewport.addEventListener('resize', refreshScene, {passive:true});
const observer = new ResizeObserver(refreshScene);
observer.observe(stage);
observer.observe(strip);
for (const image of strip.querySelectorAll('img')) image.addEventListener('load', refreshScene);

stage.addEventListener('wheel', event => {
  if (event.ctrlKey || event.metaKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  const factor = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientWidth : 1;
  const left = stage.scrollLeft + event.deltaY*factor;
  if (clamp(left,0,scrollLimit()) === stage.scrollLeft) return;
  event.preventDefault();
  scrollTo(left,false);
}, {passive:false});

stage.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 || drag) return;
  drag = {id:event.pointerId, start:event.clientX, left:stage.scrollLeft};
});

stage.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const delta = event.clientX-drag.start;
  if (!drag.moved && Math.abs(delta)<4) return;
  if (!drag.moved) {
    drag.moved = true;
    stage.setPointerCapture(event.pointerId);
    stage.setAttribute('data-dragging','');
  }
  scrollTo(drag.left-delta,false);
});

function stopDrag(event) {
  if (drag?.id !== event.pointerId) return;
  drag = undefined;
  stage.removeAttribute('data-dragging');
}

viewport.addEventListener('pointerup',stopDrag);
viewport.addEventListener('pointercancel',stopDrag);
stage.addEventListener('lostpointercapture',stopDrag);
viewport.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input,textarea,select,[contenteditable]')) return;
  switch (event.key.toLowerCase()) {
    case 'l':
      if (!event.repeat) activateLoupe(!loupe.enabled);
      break;
    case 'escape':
      if (!loupe.enabled) return;
      activateLoupe(false);
      break;
    case 'arrowleft':
      step(-1);
      break;
    case 'arrowright':
      step(1);
      break;
    case 'home':
    case '0':
      scrollTo(0);
      break;
    case 'end':
      scrollTo(scrollLimit());
      break;
    default:
      return;
  }
  event.preventDefault();
});

activateLoupe(true);
refreshScene();
