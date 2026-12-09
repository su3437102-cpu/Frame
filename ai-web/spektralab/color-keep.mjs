const clamp = value => Math.max(0, Math.min(1, value));
const smooth = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const linear = Float32Array.from({length:256},(_,index)=>{
  const value=index/255;
  return value<=.04045 ? value/12.92 : ((value+.055)/1.055)**2.4;
});
const srgb = Uint8ClampedArray.from({length:4097},(_,index)=>{
  const value=index/4096;
  return 255*(value<=.0031308 ? value*12.92 : 1.055*value**(1/2.4)-.055);
});

export function normalizeColorKeep(value) {
  if (!Array.isArray(value?.rgb) || value.rgb.length !== 3 ||
      value.rgb.some(channel => !Number.isFinite(channel) || channel < 0 || channel > 255)) return null;
  const chroma = Math.max(...value.rgb) - Math.min(...value.rgb);
  if (chroma < 12) return null;
  return {rgb:value.rgb.map(Math.round), range:Number.isFinite(value.range) ? clamp(value.range / 100) * 100 : 45};
}

export function keepChosenColor(pixels, recipe) {
  const settings = normalizeColorKeep(recipe);
  if (!settings) return pixels;
  const [red,green,blue] = settings.rgb;
  const x = 2 * red - green - blue, y = Math.sqrt(3) * (green - blue);
  const norm = Math.hypot(x,y);
  const limit = (12 + settings.range * .48) * Math.PI / 180;
  const inside = Math.cos(limit * .62), outside = Math.cos(limit);
  const result = new Uint8ClampedArray(pixels);
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i+3]) continue;
    const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
    const px = 2*r-g-b, py = Math.sqrt(3)*(g-b);
    const length = Math.hypot(px,py);
    const similarity = length ? (px*x+py*y)/(norm*length) : 0;
    const share = smooth((similarity-outside)/(inside-outside)) * smooth((length-9)/28);
    if (share===1) continue;
    const gray = linear[r]*.2126 + linear[g]*.7152 + linear[b]*.0722;
    const neutral = gray*(1-share);
    result[i] = srgb[Math.round((neutral+linear[r]*share)*4096)];
    result[i+1] = srgb[Math.round((neutral+linear[g]*share)*4096)];
    result[i+2] = srgb[Math.round((neutral+linear[b]*share)*4096)];
  }
  return result;
}
