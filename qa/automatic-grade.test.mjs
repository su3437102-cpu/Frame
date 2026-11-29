import assert from 'node:assert/strict';
import test from 'node:test';
import { planAutomaticGrade } from '../ai-web/colorboard/automatic-grade.mjs';
import { renderGrade } from '../ai-web/colorboard/grade-engine.mjs';
import { packLut, unpackLut } from '../ai-web/colorboard/framelab-project.mjs';

function ramp(low, high, { alpha = 255, colored = false } = {}) {
  const width = 256, height = 48;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel++) {
    const value = low + (high - low) * (pixel % width) / (width - 1);
    const color = colored ? (pixel % 2 ? [1, .87, .79] : [.8, .94, 1]) : [1, 1, 1];
    data.set([...color.map(channel => value * channel), alpha], pixel * 4);
  }
  return { width, height, data };
}

test('histogram auto extends subdued highlights and keeps the color ordering and alpha', () => {
  const image = ramp(12, 222, { colored: true });
  const { lut, before, after } = planAutomaticGrade(image);
  assert.ok(before.p99 < .88);
  assert.ok(after.p99 >= .87);
  const serialized = unpackLut(packLut(lut));
  const rendered = renderGrade(image, undefined, { baseLut: serialized });
  let changed = 0;
  for (let i = 0; i < image.data.length; i += 4) {
    const red = image.data[i], blue = image.data[i + 2];
    const nextRed = rendered.data[i], nextBlue = rendered.data[i + 2];
    assert.ok((red - blue) * (nextRed - nextBlue) >= 0);
    assert.equal(rendered.data[i + 3], image.data[i + 3]);
    for (let channel = i; channel < i + 3; channel++) {
      assert.ok(rendered.data[channel] > 1 || image.data[channel] <= 1);
      assert.ok(rendered.data[channel] < 254 || image.data[channel] >= 254);
    }
    if (nextRed !== red) changed++;
  }
  assert.ok(changed > image.width * image.height / 5);
});

test('histogram auto corrects dark, bright and narrow distributions', () => {
  const dark = planAutomaticGrade(ramp(12, 115));
  assert.ok(dark.before.p50 < .26 && dark.after.p50 >= .34);
  const bright = planAutomaticGrade(ramp(175, 250));
  assert.ok(bright.before.p50 > .8 && bright.after.p50 <= .66);
  const flat = planAutomaticGrade(ramp(90, 150));
  assert.ok(flat.before.span < .25 && flat.after.span > .65);
  assert.ok(flat.after.p01 <= .13 && flat.after.p99 >= .87);
});

test('balanced images and images without readable detail return distinct reasons', () => {
  assert.deepEqual(planAutomaticGrade(ramp(12, 241)), { lut: null, reason: 'in-range' });
  assert.deepEqual(planAutomaticGrade(ramp(0, 255)), { lut: null, reason: 'in-range' });
  assert.deepEqual(planAutomaticGrade(ramp(0, 0)), { lut: null, reason: 'insufficient' });
  assert.deepEqual(planAutomaticGrade(ramp(12, 222, { alpha: 160 })), { lut: null, reason: 'insufficient' });
});

const linear = code => code <= .04045 ? code / 12.92 : ((code + .055) / 1.055) ** 2.4;
const encoded = value => value <= .0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - .055;
const warm = [1.12, 1, .89];
const green = [.93, 1.12, .96];
const cool = [.89, 1, 1.12];
const neutral = [1, 1, 1];
const isAccent = y => y % 36 < 8;

function swatches(rowGains, high = 241) {
  const width = 108, height = 108;
  const data = new Uint8ClampedArray(width * height * 4);
  const accent = [[1, .22, .14], [.14, 1, .26], [.17, .42, 1]];
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / 36);
    for (let x = 0; x < width; x++) {
      const value = linear((19 + (high - 19) * x / (width - 1)) / 255);
      const gains = isAccent(y) ? accent[(row + Math.floor(x / 36)) % accent.length] : rowGains[row];
      data.set([...gains.map(gain => 255 * encoded(value * gain)), 255], (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

function neutralSpreadEv({ data, width }, row, start, end) {
  const samples = [[], [], []];
  for (let y = row * 36; y < (row + 1) * 36; y++) {
    if (isAccent(y)) continue;
    for (let x = start; x < end; x++) {
      const offset = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) samples[c].push(linear(data[offset + c] / 255));
    }
  }
  const medians = samples.map(channel => channel.sort((a, b) => a - b)[Math.floor(channel.length / 2)]);
  return Math.log2(Math.max(...medians) / Math.min(...medians));
}

test('histogram auto reduces coherent casts independently of tone and preserves saturated colors', () => {
  for (const [name, gains] of [['warm', warm], ['cool', cool], ['green', green]]) {
    const image = swatches([gains, gains, gains]);
    const plan = planAutomaticGrade(image);
    assert.ok(plan.lut && plan.color, `${name} cast should qualify for basic color correction`);
    assert.equal(plan.toneAdjusted, false);
    assert.ok(plan.color.beforeEv - plan.color.afterEv >= .05);
    for (const key of ['p01', 'p50', 'p99']) {
      assert.ok(Math.abs(plan.before[key] - plan.after[key]) <= 2 / 255);
    }
    const rendered = renderGrade(image, undefined, { baseLut: unpackLut(packLut(plan.lut)) });
    for (const [row, start, end] of [[0, 27, 55], [2, 63, 87]]) {
      const before = neutralSpreadEv(image, row, start, end);
      const after = neutralSpreadEv(rendered, row, start, end);
      assert.ok(before - after >= .05,
        `${name} cast should decrease in row ${row + 1}`);
    }
    for (let i = 0; i < image.data.length; i += 4) {
      if (!isAccent(Math.floor(i / (image.width * 4)))) continue;
      for (let channel = 0; channel < 3; channel++) {
        assert.ok(Math.abs(image.data[i + channel] - rendered.data[i + channel]) <= 1,
          `${name} correction should preserve the saturated RGB accents`);
      }
    }
    assert.deepEqual(planAutomaticGrade(image, { color: false }), { lut: null, reason: 'in-range' });
  }
});

test('histogram auto also corrects a cast when the luminance needs adjustment', () => {
  const image = swatches([warm, warm, warm], 207);
  const plan = planAutomaticGrade(image);
  assert.ok(plan.lut && plan.color && plan.toneAdjusted);
  assert.ok(plan.after.p99 >= .87 && plan.after.p99 > plan.before.p99 + .04);
  const rendered = renderGrade(image, undefined, { baseLut: plan.lut });
  assert.ok(neutralSpreadEv(image, 0, 39, 72) - neutralSpreadEv(rendered, 0, 39, 72) >= .05);
});

test('histogram auto preserves a mixed or already neutral white balance', () => {
  for (const rows of [[warm, neutral, cool], [neutral, neutral, neutral]]) {
    const image = swatches(rows);
    assert.deepEqual(planAutomaticGrade(image), planAutomaticGrade(image, { color: false }));
  }
});
