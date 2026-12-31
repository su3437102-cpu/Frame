import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {atelierMarkup} from '../ai-web/colorboard/atelier/template.mjs';
import {CollageTemplates} from '../ai-web/colorboard/atelier/templates.mjs';

test('template overview and navigation list the same five sections in order', () => {
  const html = atelierMarkup(new URL('../ai-web/colorboard/atelier/assets/', import.meta.url).href);
  assert.equal((html.match(/id="trip-next"/g)||[]).length,1);
  assert.ok(!html.includes('data-trip="'));
  const sections = ['solo','art','journal','travel','glyph'];
  assert.deepEqual([...html.matchAll(/data-filter="(\w+)"/g)].map(m=>m[1]), ['all',...sections]);
  assert.deepEqual([...html.matchAll(/data-open-template="(\w+)"/g)].map(m=>m[1]), sections);
  const captions=[...html.matchAll(/class="template-caption"><strong>([^<]+)<\/strong>/g)];
  assert.deepEqual(captions.map(m=>m[1]),['单主体','艺术拼贴','摄影手记','日本旅行','九宫拼贴']);
  const covers = [...html.matchAll(/class="template-covers">(.*?)<\/span>/g)];
  assert.equal(covers.length, sections.length);
  for (const [,cover] of covers) {
    const images = [...cover.matchAll(/src="([^"]+)"/g)];
    assert.ok(images.length);
    for (const [,src] of images) assert.ok(existsSync(new URL(src)), src);
  }
});

test('the original art and photo essay controls survive without adding sliders to other templates', () => {
  const html = atelierMarkup('');
  assert.doesNotMatch(html, /data-detail=/);
  assert.equal((html.match(/id="essay-density"/g)||[]).length,1);
  assert.deepEqual([...html.matchAll(/data-density="(\d+)"/g)].map(m=>m[1]),['0','50','100']);
  for (const id of ['art-level','art-auto','art-fade','grid-quantity','grid-next','trip-next','solo-next','journal-next','art-shuffle']) {
    assert.ok(html.includes('id="'+id+'"'),id);
  }
});

test('every template shares the photo import and remix positions, with one control per action', () => {
  const html = atelierMarkup('');
  const headers = [...html.matchAll(/class="shelf-head"[^>]*>[\s\S]*?<\/div>([\s\S]*?)<\/div>/g)].map(m => m[1]);
  const pairs = headers.map(header => [...header.matchAll(/<button [^>]*id="([^"]+)"/g)].slice(0,2).map(m => m[1]));
  assert.deepEqual(pairs, [
    ['solo-upload','solo-next'], ['journal-photos','journal-next'], ['grid-import','grid-next'],
    ['trip-import','trip-next'], ['art-import','art-shuffle']
  ]);
  for (const id of [...pairs.flat(),'journal-smart-next','journal-import']) {
    assert.equal(html.split('id="'+id+'"').length,2,id);
  }
  assert.deepEqual([...html.matchAll(/class="complexity-track">[^\n]*?<input [^>]*id="([^"]+)"/g)].map(m=>m[1]).sort(),
    ['art-level','essay-density']);
});

test('retired film layouts still resolve for saved projects', () => {
  assert.ok(!CollageTemplates.groups.some(g=>g.id==='film'));
  assert.ok(!CollageTemplates.designs.some(d=>d.group==='film'));
  for (const id of ['film-120','film-135','film-wide']) {
    assert.equal(CollageTemplates.byId.get(id).group,'film');
    assert.ok(CollageTemplates.layout(id).some(layer=>layer.kind==='photo'));
  }
});
