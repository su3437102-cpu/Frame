import {test} from 'node:test';
import assert from 'node:assert/strict';
import {region} from '../ai-web/colorboard/atelier/signal.mjs';

test('full ASCII removes all source rows, independent of the partial width',()=>{
  for(let row=0;row<200;row++)assert.deepEqual(region(row/200,'all',10,row),[0,1]);
});
test('partial replacement boundaries are repeatable, mirrored and monotone',()=>{
  for(let row=0;row<200;row++){
    const y=row/200;
    const right=region(y,'right',30,row);
    assert.deepEqual(right,region(y,'right',30,row));
    assert.ok(right[0]>=0&&right[0]<=1&&right[1]===1);
    assert.ok(Math.abs(region(y,'left',30,row)[1]+right[0]-1)<1e-8);
    assert.ok(region(y,'right',80,row)[0]<=right[0]);
  }
  assert.deepEqual(region(.6,'band',40,120),[0,1]);
  assert.deepEqual(region(.05,'band',40,10),[0,0]);
});
