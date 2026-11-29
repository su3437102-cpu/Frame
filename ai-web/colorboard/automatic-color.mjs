const gap = ([red, blue]) => Math.max(red, 0, blue) - Math.min(red, 0, blue);
const percentile = (values, fraction) => values.slice().sort((a, b) => a - b)[Math.floor((values.length - 1) * fraction)];
const median = values => percentile(values, .5);
const agrees = ([red, blue], [otherRed, otherBlue]) =>
  Math.max(Math.abs(red - otherRed), Math.abs(blue - otherBlue), Math.abs(red - blue - otherRed + otherBlue)) <= .13;

function channelRatios(samples, data, decoded) {
  const ratios = (channel) => median(samples.map(({ offset }) =>
    Math.log2(decoded[data[offset + channel]] / decoded[data[offset + 1]])));
  return [ratios(0), ratios(2)];
}

export function neutralChannelGap(groups, data, decoded) {
  return median(groups.map(samples => gap(channelRatios(samples, data, decoded))));
}

export function estimateColorCast({ width, height, data }, decoded, lightCode, opaque) {
  const tiles = Array.from({ length: 9 }, () => ({ midtones: 0, samples: [] }));
  const stride = Math.max(1, Math.ceil(Math.max(width, height) / 180));
  for (let y = 0; y < height; y += stride) {
    for (let x = 0; x < width; x += stride) {
      const offset = 4 * (y * width + x);
      if (data[offset + 3] < opaque) continue;
      const light = lightCode(data, offset);
      if (light < 56 || light > 211) continue;
      const tile = tiles[3 * Math.floor(3 * y / height) + Math.floor(3 * x / width)];
      tile.midtones++;
      const red = data[offset], green = data[offset + 1], blue = data[offset + 2];
      const low = Math.min(red, green, blue), high = Math.max(red, green, blue);
      if (low <= 1 || high >= 254 || decoded[high] > decoded[low] * 2 ** .6) continue;
      tile.samples.push({ offset, light });
    }
  }
  // Use multiple low-chroma regions as evidence, giving each region an equal vote.
  const regions = tiles.filter(tile => tile.samples.length >= Math.max(12, .18 * tile.midtones))
    .map(({ samples }) => ({ samples, ratios: channelRatios(samples, data, decoded) }));
  if (regions.length < 3) return null;
  const estimate = [median(regions.map(region => region.ratios[0])), median(regions.map(region => region.ratios[1]))];
  if (gap(estimate) < .12) return null;
  const groups = regions.filter(region => agrees(estimate, region.ratios)).map(region => region.samples);
  if (groups.length < Math.max(3, Math.ceil(regions.length * .8))) return null;

  const samples = groups.flat().sort((a, b) => a.light - b.light);
  if (samples.length < Math.max(80, .18 * tiles.reduce((sum, tile) => sum + tile.midtones, 0))) return null;
  const at = fraction => samples[Math.floor((samples.length - 1) * fraction)].light;
  if (at(.85) - at(.15) < 30) return null;
  const split = Math.floor(samples.length / 2);
  if (!agrees(estimate, channelRatios(samples.slice(0, split), data, decoded))
    || !agrees(estimate, channelRatios(samples.slice(split), data, decoded))) return null;

  const [red, blue] = estimate;
  const mean = (red + blue) / 3;
  const gainsEv = [mean - red, mean, mean - blue].map(ev => Math.max(-.3, Math.min(.3, ev)));
  return { groups, gainsEv, beforeEv: neutralChannelGap(groups, data, decoded) };
}
