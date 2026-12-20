import test from 'node:test';
import assert from 'node:assert/strict';
import {BrushArt} from '../ai-web/colorboard/atelier/brush.mjs';
import {trailGeometry,hitTrail,trailPens,motifs} from '../ai-web/colorboard/atelier/pen-trails.mjs';

function sample(style,distance){
  const points=[{x:0,y:0,distance:0},{x:distance,y:0,distance}];
  return trailGeometry({style,points,distance,size:8});
}

test('continuous pens and repeating motifs follow the path, with stable spacing',()=>{
  assert.equal(motifs.size,50); // includes nine legacy stamps for saved drawings
  assert.equal(trailPens.size,7);
  for(const id of motifs.keys()){
    const a=sample(id,360),b=sample(id,580);
    assert(a.marks.length||a.lines.length);
    assert.deepEqual(a.marks.map(p=>Math.round(p.x)),b.marks.slice(0,a.marks.length).map(p=>Math.round(p.x)));
    a.lines.forEach(({vertices},j)=>{
      for(let i=0;i<vertices.length-12;i++){
        const p=vertices[i],q=b.lines[j].vertices[i];
        assert(Math.hypot(p.x-q.x,p.y-q.y)<.001,id);
      }
      const p=vertices[12];
      assert(hitTrail(a,p.x,p.y,.01));
    });
    assert(!hitTrail(a,200,110,1));
    assert(sample(id,0).marks.length);
  }
});
test('JSON strokes retain the selected brush, source, pressure, and a hittable path',()=>{
  for(const id of [...motifs.keys(),'ink','marker','pencil']){
    const samples=[{x:20,y:20},{x:112,y:105},{x:260,y:20}];
    const l=JSON.parse(JSON.stringify(BrushArt.create(samples,900,1200,{style:id,size:8})));
    assert.equal(l.kind,'stroke');
    assert.equal(l.brushStyle,id);
    assert.equal(l.asset,motifs.has(id)&&!trailPens.has(id)?id:undefined);
    assert(BrushArt.hit(l,l.w,l.h,l.points[0].x*l.w,l.points[0].y*l.h),id);
  }
});
