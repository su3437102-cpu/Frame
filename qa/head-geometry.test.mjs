import test from 'node:test';
import assert from 'node:assert/strict';
import {headRegion,crown,outsideHeads,decodeHeads} from '../ai-web/colorboard/atelier/head-geometry.mjs';

test('profile protection extends away from the nose, below chin and over crown',()=>{
  const left=headRegion({x:50,y:50,w:20,h:30,nose:42});
  const right=headRegion({x:50,y:50,w:20,h:30,nose:58});
  assert.ok(left.cx>50&&right.cx<50&&left.top<20&&left.bottom>65);
  assert.ok(left.left<40&&right.right>60);
});
test('a simplified line cannot bridge a face or reappear between overlapping heads',()=>{
  const rounded=paths=>paths.map(path=>path.map(p=>p.map(v=>+v.toFixed(6))));
  const a={left:.3,top:.3,right:.55,bottom:.7};
  const b={...a,left:.47,right:.8};
  assert.deepEqual(rounded(outsideHeads([[0,50],[100,50]],[a,b],100,100)),
    [[[0,50],[29,50]],[[81,50],[100,50]]]);
  assert.deepEqual(outsideHeads([[50,32],[49,42],[42,36]],[a],100,100),[]);
  assert.deepEqual(rounded(outsideHeads([[48,4],[48,94]],[a],100,100)),
    [[[48,4],[48,29]],[[48,71],[48,94]]]);
  assert.deepEqual(outsideHeads([[28,41],[33,47]],[a],100,100),[]);
  const street=[[0,5],[7,2]];
  assert.deepEqual(outsideHeads(street,[a],100,100),[street]);
});
test('allow one short outer crown arc only, no fallback over the hairline or eyes',()=>{
  const head={cx:50,cy:60,size:40};
  const data=new Uint8ClampedArray(100*100*4).fill(255);
  for(let i=0;i<10000;i++){
    const y=Math.floor(i/100);
    if(y>42&&y<62)data.fill(15,i*4,i*4+3);
  }
  assert.deepEqual(crown(head,data,100,100,100),[]);
  for(let i=0;i<10000;i++)if(Math.floor(i/100)>=24)data.fill(35,i*4,i*4+3);
  const arc=crown(head,data,100,100,100);
  assert.ok(arc.length>2&&arc.every(([x,y])=>y===24&&x>=31&&x<=69));
  assert.deepEqual(crown({...head,cy:20},data,100,100,100),[]);
});
test('multiple detections of one face produce only one arc and ignore padding',()=>{
  const out={};
  for(const s of [8,16,32]){
    out['cls_'+s]={data:[.95,.89,.92]};
    out['obj_'+s]={data:[.92,.97,.96]};
    out['bbox_'+s]={data:[4,4,1,1,3,4,1,1,200,100,1,1]};
    out['kps_'+s]={data:Array(30).fill(3)};
  }
  assert.equal(decodeHeads(out,640,60,60).length,1);
});
