import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium,expect} = require('@playwright/test');
const base = process.env.FRAME_TEST_URL ?? 'http://127.0.0.1:4311';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

test('node RGB histogram samples the current preview and caches across board redraws', {timeout:30000}, async () => {
  const browser = await chromium.launch({executablePath:process.env.FRAME_TEST_CHROMIUM || (existsSync(chrome) ? chrome : undefined)});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    await page.goto(base+'/ai-web/spektralab/source.html');
    await page.addScriptTag({url:base+'/node-histogram.js'});
    await page.evaluate(() => {
      const root = document.body.appendChild(document.createElement('main'));
      root.id = 'histogram-fixture';
      const photo = pixels => {
        const canvas = document.createElement('canvas');
        canvas.width = pixels.length/4;
        canvas.height = 1;
        canvas.getContext('2d').putImageData(new ImageData(Uint8ClampedArray.from(pixels),canvas.width,1),0,0);
        return canvas.toDataURL();
      };
      // A board with more than 48 active sources must still reuse cached samples on redraw.
      const sample = photo([47,80,14,255,47,80,200,255,200,80,200,255,240,10,220,0]);
      const sources = Array.from({length:50},(_,index) => sample+'#'+index);
      const staleSource = photo([20,30,40,255]);
      const newSource = photo([123,145,187,255]);
      const readImage = CanvasRenderingContext2D.prototype.getImageData;
      const decode = HTMLImageElement.prototype.decode;
      let reads = 0;
      let staleChart, releaseStale;
      CanvasRenderingContext2D.prototype.getImageData = function (...args) {
        reads++;
        return readImage.apply(this,args);
      };
      HTMLImageElement.prototype.decode = function () {
        if (this.src !== staleSource) return decode.call(this);
        return new Promise(resolve => {
          releaseStale = () => resolve(decode.call(this));
        });
      };
      const render = images => {
        const template = document.createElement('template');
        template.innerHTML = '<div class="workbench-card"><img data-node-histogram-source><svg data-node-histogram hidden>'
          + '<path data-channel="r"/><path data-channel="g"/><path data-channel="b"/>'
          + '<path data-channel-line="r"/><path data-channel-line="g"/><path data-channel-line="b"/></svg></div>';
        root.replaceChildren(...images.map(source => {
          const card = template.content.firstElementChild.cloneNode(true);
          card.querySelector('img').src = source;
          return card;
        }));
        paintNodeHistograms(root);
      };
      window.histogramFixture = {
        renderBoard:() => render(sources),
        reads:() => reads,
        beginSourceSwap() {
          render([staleSource]);
          staleChart = root.querySelector('svg');
          render([newSource]);
        },
        finishOldDecode:() => releaseStale(),
        oldPreviewHidden:() => staleChart.hasAttribute('hidden') && !staleChart.querySelector('[d]')
      };
      window.histogramFixture.renderBoard();
    });

    const complete = page.locator('#histogram-fixture svg:not([hidden])');
    await expect(complete).toHaveCount(50);
    const readSteps = chart => chart.locator('path[data-channel]').evaluateAll(elements => elements.map(path =>
      Array.from(path.getAttribute('d').matchAll(/V([\d.]+)H\d+/g), match => Number(match[1]))));
    const steps = await readSteps(complete.first());
    const populated = heights => heights.flatMap((height,index) => height < 48 ? [index] : []);
    assert.deepEqual(steps.map(heights => heights.length),[256,256,256]);
    assert.deepEqual(steps.map(populated),[[47,200],[80],[14,200]]);
    assert.ok(steps[0][47] < steps[0][200]);
    assert.ok(steps[2][200] < steps[2][14]);
    const contours = complete.first().locator('path[data-channel-line]');
    assert.deepEqual(await contours.evaluateAll(lines => lines.map(line => line.getAttribute('d'))),
      steps.map(heights => 'M0 '+heights[0]+'H1'+heights.slice(1).map((value,index) => `V${value}H${index+2}`).join('')));
    assert.equal(await page.evaluate(() => histogramFixture.reads()),50);

    await page.evaluate(() => histogramFixture.renderBoard());
    await expect(complete).toHaveCount(50);
    assert.equal(await page.evaluate(() => histogramFixture.reads()),50);

    await page.evaluate(() => histogramFixture.beginSourceSwap());
    await expect(complete).toHaveCount(1);
    assert.deepEqual((await readSteps(complete.first())).map(populated),[[123],[145],[187]]);
    await page.evaluate(() => histogramFixture.finishOldDecode());
    await expect.poll(() => page.evaluate(() => histogramFixture.reads())).toBe(52);
    assert.equal(await page.evaluate(() => histogramFixture.oldPreviewHidden()),true);
    assert.deepEqual((await readSteps(complete.first())).map(populated),[[123],[145],[187]]);
  } finally {
    await browser.close();
  }
});
