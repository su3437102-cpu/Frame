import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeProject,encodeProject,rgbaTiff} from '../ai-web/spektralab/frame-tools.mjs';

test('portable darkroom project retains recipe and exact original bytes',async()=>{
  const original = new Uint8Array([255,216,255,224,42,0,1,255,217]);
  const photo={name:'样片.jpg',blob:new Blob([original],{type:'image/jpeg'})};
  const recipe={film:'kodak_gold_200',appearance:{border:'135',imprint:'2026 11 26',turn:1}};
  const record=await decodeProject(encodeProject(photo,recipe));
  assert.equal(record.name,photo.name);
  assert.equal(record.blob.type,'image/jpeg');
  assert.deepEqual(record.recipe,recipe);
  assert.deepEqual(new Uint8Array(await record.blob.arrayBuffer()),original);
  await assert.rejects(decodeProject(new Blob(['FRAMELAB-SPEKTRA-1\n'])),/无法识别/);
});

test('portable V2 stores color tables and masks without changing the input photo',async()=>{
  const bytes = Uint8Array.of(137,80,78,71,13,10,26,10);
  const photo = {name:'原图.png',blob:new Blob([bytes],{type:'image/png'})};
  const recipe = {version:2,filmEnabled:false,finishing:{baseLut:{size:33,data:'A'.repeat(574_992)},
    layers:[{width:256,height:256,alpha:'A'.repeat(87_384),settings:{exposure:1}}]}};
  const project = encodeProject(photo,recipe);
  assert.equal(await project.slice(0,19).text(),'FRAMELAB-SPEKTRA-2\n');
  const decoded = await decodeProject(project);
  assert.deepEqual(decoded.recipe,recipe);
  assert.deepEqual(new Uint8Array(await decoded.blob.arrayBuffer()),bytes);
  await assert.rejects(decodeProject(new Blob(['FRAMELAB-SPEKTRA-1\n',project.slice(19)])),/超过支持/);
});

test('TIFF export declares and retains uncompressed RGB pixels',async()=>{
  const expected=[9,20,30,255,140,33,160,255];
  const data=new Uint8Array(await rgbaTiff(2,1,expected).arrayBuffer());
  const view=new DataView(data.buffer);
  assert.equal(view.getUint16(0,true),0x4949);
  assert.equal(view.getUint16(2,true),42);
  const ifd=view.getUint32(4,true);
  let offset=0;
  for(let i=0;i<view.getUint16(ifd,true);i++){
    const field=ifd+2+i*12;
    if(view.getUint16(field,true)===273) offset=view.getUint32(field+8,true);
  }
  assert.ok(offset>0);
  assert.deepEqual([...data.slice(offset)],[9,20,30,140,33,160]);
});
