import test from 'node:test';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const {chromium,expect} = require('@playwright/test');
const base = process.env.FRAME_TEST_URL ?? 'http://127.0.0.1:4311';
const file = name => fileURLToPath(new URL('../assets/'+name,import.meta.url));
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const browserOptions = {executablePath:process.env.FRAME_TEST_CHROMIUM || (existsSync(chrome) ? chrome : undefined)};

test('SpektraLab derives a reference template and applies it in the same workbench', {timeout:60000}, async () => {
  const browser = await chromium.launch(browserOptions);
  try {
    const context = await browser.newContext({viewport:{width:1440,height:900}});
    const page = await context.newPage();
    const errors = [];
    const requests = [];
    page.on('pageerror',error=>errors.push(error.message));
    context.on('request',request=>requests.push(request.url()));

    await page.goto(base+'/ai-web/spektralab/index.html');
    await page.locator('#files').setInputFiles([file('photo-0.jpg'),file('photo-1.jpg')]);
    const original = page.locator('#original');
    const preview = page.locator('#preview');
    const develop = page.getByRole('button',{name:'开始冲洗',exact:true});
    const download = page.getByRole('button',{name:'导出',exact:true});
    const centrallySample = canvas => Array.from(canvas.getContext('2d')
      .getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data);
    await expect(original).toBeVisible();
    await expect(develop).toBeEnabled();
    await expect(preview).toBeHidden();

    const templates = page.getByRole('button',{name:'调色模板',exact:true});
    await templates.click();
    const shelf = page.getByRole('region',{name:'调色模板',exact:true});
    await shelf.locator('[data-template-photo]').setInputFiles(file('photo-2.jpg'));
    const dialog = shelf.getByRole('dialog');
    const name = dialog.getByRole('textbox',{name:'模板名称'});
    await expect(name).toHaveValue('photo-2');
    await name.fill('参考图浏览器测试');
    await dialog.getByRole('button',{name:'保存到我的模板'}).click();

    const template = shelf.getByRole('button',{name:'参考图浏览器测试',exact:true});
    const apply = shelf.getByRole('button',{name:'套用模板',exact:true});
    await expect(shelf.getByRole('button',{name:'我的模板'})).toHaveAttribute('aria-pressed','true');
    await expect(template).toHaveAttribute('aria-pressed','true');
    await expect(apply).toBeEnabled();
    await expect(preview).toBeHidden();
    await expect(original).toBeVisible();
    await expect(apply).toBeEnabled();

    await shelf.getByRole('button',{name:'取消预览',exact:true}).click();
    await expect(preview).toBeHidden();
    await expect(original).toBeVisible();
    await expect(apply).toBeDisabled();
    await template.click();
    await expect(preview).toBeHidden();
    await apply.click();
    await expect(preview).toBeVisible();
    const firstPreview = await preview.evaluate(centrallySample);
    await expect(shelf.getByText('已套用 参考图浏览器测试',{exact:true})).toBeVisible();
    await expect(download).toBeEnabled();
    expect(await preview.evaluate(centrallySample)).toEqual(firstPreview);
    await expect(develop).toBeEnabled();
    await expect(page.locator('#count')).toHaveText('2 张照片');

    await templates.click();
    const photos = page.locator('#photos');
    await photos.getByRole('button',{name:'photo-1.jpg',exact:true}).click();
    await expect(original).toBeVisible();
    await expect(preview).toBeHidden();
    await photos.getByRole('button',{name:'photo-0.jpg',exact:true}).click();
    await expect(download).toBeEnabled();
    expect(await preview.evaluate(centrallySample)).toEqual(firstPreview);
    await templates.click();
    await expect(shelf.getByText('已套用 参考图浏览器测试',{exact:true})).toBeVisible();
    expect(requests.some(url=>url.includes('spektrafilm_wasm_bg.wasm'))).toBe(false);
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test('SpektraLab keeps digital automatic grade strength separate from film mode', {timeout:60000}, async () => {
  const browser = await chromium.launch(browserOptions);
  try {
    const page = await browser.newPage({viewport:{width:1440,height:900}});
    await page.goto(base+'/ai-web/spektralab/index.html');
    const data = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 144;
      canvas.height = 96;
      const context = canvas.getContext('2d');
      const ramp = context.createLinearGradient(0,0,canvas.width,0);
      ramp.addColorStop(0,'rgb(26,18,10)');
      ramp.addColorStop(1,'rgb(169,161,153)');
      context.fillStyle = ramp;
      context.fillRect(0,0,canvas.width,canvas.height);
      return canvas.toDataURL().split(',')[1];
    });
    await page.locator('#files').setInputFiles({name:'暖偏色阶.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
    const auto = page.locator('#run-ai');
    const strength = page.getByRole('slider',{name:'AI 强度'});
    const caption = page.locator('#ai-caption');
    const download = page.getByRole('button',{name:'导出',exact:true});
    await page.locator('#edit-tab').click();
    await auto.click();
    await expect(caption).toContainText('中性区通道差');
    await expect(strength).toHaveValue('100');
    await expect(download).toBeEnabled();
    await strength.fill('35');
    await expect(page.locator('#ai-strength-value')).toHaveText('35%');
    await expect(download).toBeEnabled();

    await page.getByRole('button',{name:'开始冲洗',exact:true}).click();
    await expect(strength).toBeDisabled();
    await expect(caption).toContainText('保留胶片配色');
    await expect(download).toBeEnabled({timeout:20000});
    await page.locator('#more summary').click();
    await page.getByRole('button',{name:'暂时关闭胶卷效果',exact:true}).click();
    await expect(strength).toHaveValue('35');
    await expect(strength).toBeEnabled();
    await expect(caption).toContainText('中性区通道差');
    await expect(download).toBeEnabled();
  } finally {
    await browser.close();
  }
});
