const paintNodeHistograms = (() => {
  const sampleEdge = 256;
  const chartHeight = 48;
  const cache = new Map();
  const pending = new Map();
  const activeSources = new WeakMap();
  const channels = ['r', 'g', 'b'];
  const cacheLimit = 48;
  const byteLimit = 16 * 1024 * 1024;
  let canvasSources = new Set();
  let cacheBytes = 0;
  let sampleCanvas;

  const sourceImage = chart => chart.closest('.workbench-card')?.querySelector('[data-node-histogram-source]');
  const imageSource = image => image?.src || image?.currentSrc || '';

  function pruneCache() {
    for (const [source,entry] of cache) {
      if (cache.size <= cacheLimit && cacheBytes <= byteLimit) break;
      if (canvasSources.has(source)) continue;
      cacheBytes -= entry.bytes;
      cache.delete(source);
    }
  }

  function remember(source, paths) {
    const bytes = 2 * (source.length + (paths?.reduce((total, {area, line}) => total + area.length + line.length, 0) || 0));
    cache.set(source, {paths, bytes});
    cacheBytes += bytes;
    pruneCache();
  }

  function sample(image) {
    const {naturalWidth, naturalHeight} = image;
    if (!naturalWidth || !naturalHeight) return null;
    const scale = Math.min(1, sampleEdge / Math.max(naturalWidth, naturalHeight));
    const width = Math.max(1, Math.round(naturalWidth * scale));
    const height = Math.max(1, Math.round(naturalHeight * scale));
    sampleCanvas ??= image.ownerDocument.createElement('canvas');
    sampleCanvas.width = width;
    sampleCanvas.height = height;
    const context = sampleCanvas.getContext('2d', {willReadFrequently:true});
    if (!context) return null;
    // Sample source pixels directly so downscaling cannot make up intermediate RGB values.
    context.imageSmoothingEnabled = false;
    context.drawImage(image, 0, 0, width, height);
    const pixels = context.getImageData(0, 0, width, height).data;
    const counts = channels.map(() => new Uint32Array(256));
    const [red, green, blue] = counts;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      red[pixels[i]]++;
      green[pixels[i + 1]]++;
      blue[pixels[i + 2]]++;
    }
    const peak = Math.max(...red, ...green, ...blue);
    if (!peak) return null;

    return counts.map(bins => {
      const steps = bins.map(count => Math.round((chartHeight - 46 * Math.sqrt(count / peak)) * 4));
      let segments = 'H1';
      for (let bin = 1; bin < bins.length; bin++) {
        segments += `V${steps[bin] / 4}H${bin + 1}`;
      }
      const first = steps[0] / 4;
      return {
        area:`M0 ${chartHeight}V${first}${segments}V${chartHeight}Z`,
        line:`M0 ${first}${segments}`
      };
    });
  }

  function compute(source, image) {
    const previous = pending.get(source);
    if (previous) return previous;
    const task = image.decode().then(() => {
      if (imageSource(image) !== source) return null;
      const paths = sample(image);
      remember(source, paths);
      return paths;
    }).catch(() => null).finally(() => pending.delete(source));
    pending.set(source, task);
    return task;
  }

  function apply(chart, source, paths) {
    if (activeSources.get(chart) !== source) return;
    if (!chart.isConnected) {
      activeSources.delete(chart);
      return;
    }
    if (!paths || imageSource(sourceImage(chart)) !== source) return;
    for (const [index, channel] of channels.entries()) {
      const {area, line} = paths[index];
      chart.querySelector(`path[data-channel="${channel}"]`)?.setAttribute('d', area);
      chart.querySelector(`path[data-channel-line="${channel}"]`)?.setAttribute('d', line);
    }
    chart.removeAttribute('hidden');
  }

  return root => {
    const charts = [...root.querySelectorAll('svg[data-node-histogram]')];
    canvasSources = new Set(charts.map(chart => imageSource(sourceImage(chart))).filter(Boolean));
    pruneCache();
    for (const chart of charts) {
      if (!chart.isConnected) continue;
      const image = sourceImage(chart);
      const source = imageSource(image);
      if (activeSources.get(chart) === source) continue;
      activeSources.set(chart, source);
      chart.setAttribute('hidden', '');
      if (!source) continue;
      const cached = cache.get(source);
      if (cached) {
        cache.delete(source);
        cache.set(source, cached);
        apply(chart, source, cached.paths);
      } else {
        void compute(source, image).then(paths => apply(chart, source, paths));
      }
    }
  };
})();
