import assert from 'node:assert/strict';
import test from 'node:test';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium} = require('@playwright/test');
const base = process.env.FRAME_TEST_URL ?? 'http://127.0.0.1:4311';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

test('combined worker shares the digital source across analysis, manual edits, and mask export', {timeout:30000}, async () => {
  const browser = await chromium.launch({executablePath:process.env.FRAME_TEST_CHROMIUM || (existsSync(chrome) ? chrome : undefined)});
  try {
    const context = await browser.newContext({serviceWorkers:'block'});
    const page = await context.newPage();
    const requests = [];
    context.on('request', request => requests.push(request.url()));
    await page.goto(base+'/ai-web/spektralab/source.html');
    const {analysis, digital, cutout, mask} = await page.evaluate(async () => {
      const worker = new Worker('./render-worker.mjs',{type:'module'});
      let sequence = 0;
      const run = payload => new Promise((resolve,reject) => {
        worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data.frame);
        worker.onerror = event => reject(new Error(event.message));
        worker.postMessage({...payload,id:++sequence});
      });
      const canvas = new OffscreenCanvas(144,96);
      const ctx = canvas.getContext('2d');
      const image = ctx.createImageData(144,96);
      for (let y = 0; y < 96; y++) {
        for (let x = 0; x < 144; x++) {
          const offset = (y*144+x)*4;
          const v = 18 + x;
          image.data.set([v+8,v,v-8,y < 4 ? 0 : 255],offset);
        }
      }
      ctx.putImageData(image,0,0);
      const source = {id:'ramp',name:'ramp.png',blob:await canvas.convertToBlob()};
      const appearance = {aspect:'original',turn:0,straighten:0,zoom:1,border:'none'};
      const job = {source,edge:256,filmEnabled:false,appearance};
      const {analysis} = await run({...job,kind:'analyze',grade:{exposure:-2}});
      const data = await run({...job,kind:'preview',grade:{exposure:.5},
        finishing:{baseLut:analysis.lut,baseLutStrength:100}});
      const digital = [data.backend,data.width,data.height,data.rgba[3],data.rgba[(70*144+72)*4+1]];
      const exportMask = {width:144,height:96,alpha:Uint8Array.from({length:144*96},(_,i) => i%144<72 ? 255 : 0),invert:true};
      const cornerValues = ({rgba,width,height},channel) => [
        rgba[((height-1)*width)*4+channel],rgba[(width-1)*4+channel]
      ];
      const exportJob = {...job,kind:'download',appearance:{...appearance,turn:1,border:'135',imprint:'omit'},
        finishing:{exportMask}};
      const cutoutFrame = await run({...exportJob,outputMode:'cutout'});
      const maskFrame = await run({...exportJob,outputMode:'mask'});
      worker.terminate();
      return {analysis:{color:analysis.color,stats:analysis.after,lutSize:analysis.lut?.size},
        digital,cutout:[cutoutFrame.width,cutoutFrame.height,...cornerValues(cutoutFrame,3)],
        mask:[maskFrame.width,maskFrame.height,...cornerValues(maskFrame,0)]};
    });
    assert.equal(analysis.lutSize,33);
    assert.ok(analysis.color.beforeEv - analysis.color.afterEv >= .05);
    assert.ok(analysis.stats.p99 > .85);
    assert.deepEqual(digital.slice(0,4),['Canvas 2D',144,96,0]);
    assert.ok(digital[4] > 100);
    assert.deepEqual(cutout,[96,144,255,0]);
    assert.deepEqual(mask,[96,144,255,0]);
    assert.equal(requests.some(url => url.includes('spektrafilm_wasm_bg.wasm')),false);
  } finally {
    await browser.close();
  }
});

test('Negs film stays compatible and its cached base ignores post-processing changes', {timeout:40000}, async () => {
  const browser = await chromium.launch({executablePath:process.env.FRAME_TEST_CHROMIUM || (existsSync(chrome) ? chrome : undefined)});
  try {
    const page = await browser.newPage();
    await page.goto(base+'/ai-web/spektralab/source.html');
    const frames = await page.evaluate(async () => {
      const {loadCatalog} = await import('./engine.mjs');
      const catalog = await loadCatalog();
      const source = {id:'sample',name:'photo-0.jpg',blob:await fetch('/assets/photo-0.jpg').then(res => res.blob())};
      const worker = new Worker('./render-worker.mjs',{type:'module'});
      let sequence = 0;
      const run = (options = {}) => new Promise((resolve,reject) => {
        worker.onmessage = ({data}) => data.error ? reject(new Error(data.error)) : resolve(data.frame);
        worker.onerror = event => reject(new Error(event.message));
        worker.postMessage({id:++sequence,source,film:'kodak_portra_400',paper:'kodak_supra_endura',params:catalog.defaults,
          edge:180,kind:'preview',...options});
      });
      const baseline = await run();
      const analysis = await run({kind:'analyze',filmEnabled:true,grade:{temperature:100}});
      const edited = await run({filmEnabled:true,grade:{exposure:.7}});
      const reset = await run({filmEnabled:true});
      const same = (a,b) => a.rgba.every((value,index) => value === b.rgba[index]);
      worker.terminate();
      return {backend:baseline.backend, valid:baseline.rgba.some((value,index) => index%4!==3 && value>0),
        hasColor:!!analysis.analysis.color, identical:same(baseline,reset),
        changed:!same(baseline,edited), keptBaseTiming:baseline.elapsedMs === reset.elapsedMs};
    });
    assert.ok(frames.valid);
    assert.notEqual(frames.backend,'Canvas 2D');
    assert.equal(frames.hasColor,false);
    assert.equal(frames.identical,true);
    assert.equal(frames.changed,true);
    assert.equal(frames.keptBaseTiming,true);
  } finally {
    await browser.close();
  }
});
