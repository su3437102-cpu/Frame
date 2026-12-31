import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {atelierMarkup} from '../ai-web/colorboard/atelier/template.mjs';
import {CollageTemplates} from '../ai-web/colorboard/atelier/templates.mjs';

test('the template shelf goes straight to the three photo essay presets', () => {
  const html = atelierMarkup(new URL('../ai-web/colorboard/atelier/assets/', import.meta.url).href);
  assert.doesNotMatch(html,/data-(?:open-template|filter|grid-style|grid-mode|grid-city)=/);
  assert.match(html,/href="#glyph-studio">影像手记/);
  const shelf=html.slice(html.indexOf('id="template-shelf"'),html.indexOf('<div hidden inert>'));
  assert.doesNotMatch(shelf,/单主体|艺术拼贴|摄影手记|日本旅行|字形九宫/);
  assert.deepEqual([...shelf.matchAll(/data-density="(\d+)"/g)].map(m=>m[1]),['0','50','100']);
  for(const key of ['grid-next','essay-density','essay-notes','grid-quantity','grid-import','grid-regions']){
    assert.ok(shelf.includes('id="'+key+'"'),key);
  }
  const covers=[...shelf.matchAll(/<img src="([^"]+)"/g)];
  assert.equal(covers.length,3);
  for(const [,src] of covers)assert.ok(existsSync(new URL(src)),src);
});

test('retired film layouts still resolve for saved projects', () => {
  assert.ok(!CollageTemplates.groups.some(g=>g.id==='film'));
  assert.ok(!CollageTemplates.designs.some(d=>d.group==='film'));
  for (const id of ['film-120','film-135','film-wide']) {
    assert.equal(CollageTemplates.byId.get(id).group,'film');
    assert.ok(CollageTemplates.layout(id).some(layer=>layer.kind==='photo'));
  }
});
