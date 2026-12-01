const magnification = 3;
const holdDelay = 420;
const dragDistance = 9;

const vertexSource = `
  attribute vec2 position;
  varying vec2 lens;
  void main() {
    lens = position;
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

const fragmentSource = `
  precision mediump float;
  uniform sampler2D scene;
  varying vec2 lens;
  void main() {
    float edge = smoothstep(0.60, 1.0, length(lens));
    vec2 uv = 0.5 + lens * (0.5 - 0.042 * edge * edge);
    vec2 fringe = lens * (0.006 * edge * edge);
    vec3 sampleColor = vec3(
      texture2D(scene, uv + fringe).r,
      texture2D(scene, uv).g,
      texture2D(scene, uv - fringe).b
    );
    gl_FragColor = vec4(sampleColor, 1.0);
  }
`;

function lensOptics(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, antialias: false, depth: false});
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const position = gl.getAttribLocation(program, 'position');
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  return {
    draw(sample) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sample);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    }
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// drawScene paints in client coordinates. Its context is already transformed
// so the point under the pointer stays centered as the surrounding scene grows.
export function installLoupe({stage, drawScene, onSample, signal}) {
  const doc = stage.ownerDocument;
  const win = doc.defaultView;
  const controller = new AbortController();
  const handlers = controller.signal;
  const lens = doc.createElement('div');
  lens.className = 'photo-loupe';
  lens.setAttribute('aria-hidden', 'true');
  lens.hidden = true;
  const sample = doc.createElement('canvas');
  const optic = doc.createElement('canvas');
  optic.hidden = true;
  lens.append(sample, optic);
  (stage.closest('dialog') ?? doc.body).append(lens);

  const context = sample.getContext('2d', {alpha: false});
  let optics;
  let opticsChecked = false;
  let enabled = false;
  let frame = 0;
  let hold = 0;
  let pointer;
  let mouse;
  let touch;
  let completedHold;

  function visibleStage() {
    const box = stage.getBoundingClientRect();
    return {
      left: Math.max(0, box.left),
      top: Math.max(0, box.top),
      right: Math.min(win.innerWidth, box.right),
      bottom: Math.min(win.innerHeight, box.bottom)
    };
  }

  function render() {
    frame = 0;
    if (!enabled || !pointer || !context) return;
    const {x, y, isTouch} = pointer;
    const bounds = visibleStage();
    const inset = 6;
    const diameter = Math.floor(Math.min(isTouch ? 156 : 196,
      bounds.right - bounds.left - 2 * inset, bounds.bottom - bounds.top - 2 * inset));
    if (diameter < 40 || (!isTouch &&
        (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom))) {
      lens.hidden = true;
      return;
    }

    const radius = diameter / 2;
    const centerX = clamp(x, bounds.left + radius + inset, bounds.right - radius - inset);
    const above = y - radius - 28;
    const placedY = isTouch ? (above >= bounds.top + radius + inset ? above : y + radius + 28) : y;
    const centerY = clamp(placedY, bounds.top + radius + inset, bounds.bottom - radius - inset);
    const density = Math.min(2, win.devicePixelRatio || 1);
    const pixels = Math.round(diameter * density);
    const scale = pixels / diameter * magnification;
    if (sample.width !== pixels || sample.height !== pixels) {
      sample.width = sample.height = optic.width = optic.height = pixels;
    }

    context.setTransform(1, 0, 0, 1, 0, 0);
    const style = win.getComputedStyle(stage);
    context.clearRect(0, 0, pixels, pixels);
    context.fillStyle = style.getPropertyValue('--photo-loupe-background').trim() || style.backgroundColor;
    context.fillRect(0, 0, pixels, pixels);
    context.save();
    context.setTransform(scale, 0, 0, scale, pixels / 2 - x * scale, pixels / 2 - y * scale);
    context.beginPath();
    context.rect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top);
    context.clip();
    try {
      onSample?.({x, y});
      drawScene(context);
    } finally {
      context.restore();
    }

    if (!opticsChecked) {
      opticsChecked = true;
      try { optics = lensOptics(optic); } catch { optics = null; }
    }
    try {
      optics?.draw(sample);
    } catch {
      // A cross-origin sample or unsupported GL transfer can still be displayed by Canvas.
      optics?.dispose();
      optics = null;
    }
    sample.hidden = Boolean(optics);
    optic.hidden = !optics;
    lens.style.width = lens.style.height = diameter + 'px';
    lens.style.transform = `translate3d(${centerX - radius}px, ${centerY - radius}px, 0)`;
    lens.hidden = false;
  }

  function refresh() {
    if (!frame && enabled && pointer) frame = win.requestAnimationFrame(render);
  }

  function hide() {
    pointer = undefined;
    lens.hidden = true;
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
  }

  function cancelHold() {
    win.clearTimeout(hold);
    hold = 0;
  }

  function finishTouch(event) {
    if (!touch || (event && event.pointerId !== touch.id)) return;
    cancelHold();
    if (touch.inspecting && event?.type === 'pointerup') {
      completedHold = {x: event.clientX, y: event.clientY, time: win.performance.now()};
    }
    const {id} = touch;
    touch = undefined;
    if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    delete stage.dataset.photoLoupeInspecting;
    hide();
  }

  const capture = {capture: true, signal: handlers};
  stage.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch') {
      mouse = undefined;
      hide();
      return;
    }
    if (!enabled || !event.isPrimary) return;
    completedHold = undefined;
    finishTouch();
    touch = {id: event.pointerId, x: event.clientX, y: event.clientY, inspecting: false};
    hold = win.setTimeout(() => {
      if (!touch) return;
      touch.inspecting = true;
      stage.dataset.photoLoupeInspecting = '';
      // Capture keeps the sample following the finger when it nears an edge.
      try { stage.setPointerCapture(touch.id); } catch { /* Pointer already ended. */ }
      pointer = {x: touch.x, y: touch.y, isTouch: true};
      refresh();
    }, holdDelay);
  }, capture);

  stage.addEventListener('pointermove', event => {
    const {clientX: x, clientY: y, pointerType, pointerId, buttons} = event;
    if (pointerType === 'touch') {
      if (!enabled || touch?.id !== pointerId) return;
      if (!touch.inspecting) {
        if (Math.hypot(x - touch.x, y - touch.y) >= dragDistance) finishTouch(event);
        return;
      }
    } else {
      mouse = buttons ? undefined : {x, y, isTouch: false};
      if (!enabled) return;
      if (!mouse) {
        hide();
        return;
      }
    }
    pointer = {x, y, isTouch: pointerType === 'touch'};
    refresh();
  }, capture);

  stage.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    mouse = undefined;
    hide();
  }, {signal: handlers});
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, finishTouch, capture);
  }
  stage.addEventListener('touchmove', event => {
    if (touch?.inspecting && event.cancelable) event.preventDefault();
  }, {...capture, passive: false});
  stage.addEventListener('contextmenu', event => {
    if (touch?.inspecting || hold) event.preventDefault();
  }, capture);
  stage.addEventListener('click', event => {
    if (!completedHold) return;
    const {x, y, time} = completedHold;
    completedHold = undefined;
    if (win.performance.now() - time > 550 || Math.hypot(event.clientX - x, event.clientY - y) > 18) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, capture);
  optic.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    optics = null;
    refresh();
  }, {signal: handlers});
  optic.addEventListener('webglcontextrestored', () => {
    opticsChecked = false;
    refresh();
  }, {signal: handlers});
  doc.addEventListener('scroll', refresh, {...capture, passive: true});
  win.addEventListener('resize', refresh, {signal: handlers});
  win.addEventListener('blur', () => { mouse = undefined; finishTouch(); hide(); }, {signal: handlers});

  function setEnabled(value) {
    enabled = Boolean(value) && !handlers.aborted;
    stage.toggleAttribute('data-photo-loupe-enabled', enabled);
    if (enabled) {
      if (mouse && !touch?.inspecting) pointer = mouse;
      refresh();
      return;
    }
    finishTouch();
    completedHold = undefined;
    hide();
  }

  function dispose() {
    controller.abort();
    setEnabled(false);
    optics?.dispose();
    lens.remove();
    signal?.removeEventListener('abort', dispose);
  }
  if (signal?.aborted) dispose();
  else signal?.addEventListener('abort', dispose, {once: true});

  return {
    setEnabled,
    refresh,
    get enabled() { return enabled; },
    get inspecting() { return Boolean(touch?.inspecting); },
    dispose
  };
}
