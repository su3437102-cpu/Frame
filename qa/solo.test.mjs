import test from 'node:test';
import assert from 'node:assert/strict';
import {subjects,soloPlan} from '../ai-web/colorboard/atelier/solo.mjs';
import {additions} from '../ai-web/colorboard/atelier/journal-stock.mjs';

test('single-subject templates retain one exposure through every editable crop',()=>{
  assert.deepEqual(subjects.map(t=>t.key),['flower','cloud','coffee','food']);
  for(const theme of subjects){
    for(const id of [theme.sample,theme.accent])assert.ok(additions.some(a=>a.id===id));
    for(const aspect of [.35,.82,1.33,2.2,4]){
      const plan=soloPlan(theme,'user',aspect);
      const panes=plan.art.filter(l=>l.windowUV);
      assert.equal(panes.length,6);
      assert.ok(panes.some(l=>l.windowUV.join()==='0,0,1,1'));
      for(const l of panes){
        assert.equal(l.asset,'user');
        const [x,y,w,h]=l.windowUV;
        assert.ok(x>=0&&y>=0&&x+w<=1&&y+h<=1);
        assert.ok(Math.abs(l.w/l.h-aspect*w/h)<.001);
      }
      assert.equal(plan.art.filter(l=>l.asset===theme.accent).length,1);
    }
  }
});
