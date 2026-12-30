import test from 'node:test';
import assert from 'node:assert/strict';
import {gridDefaults,gridLayers,gridStock} from '../ai-web/colorboard/atelier/type-grid.mjs';
import {essayDefaults,essayLayers} from '../ai-web/colorboard/atelier/photo-essay.mjs';
import {lilyTemplates,buildLilyTemplate,rearrangeJournal} from '../ai-web/colorboard/atelier/lily-templates.mjs';
import {journalPlans,validatePlan} from '../ai-web/colorboard/atelier/journal-planner.mjs';
import {composeArt} from '../ai-web/colorboard/atelier/art-panels.mjs';

const geometry=layers=>JSON.stringify(layers.map(({x,y,w,h,rotation})=>[x,y,w,h,rotation].map(Math.round)));
const photos=Array.from({length:16},(_,i)=>({name:'Image',id:'p'+i,aspect:.72+i/18,image:{width:670+i*50,height:900}}));
test('all journal editions keep edits and cycle without shifting mounts',()=>{
  for(const recipe of lilyTemplates){
    const layers=buildLilyTemplate(recipe,photos,{sample:true});
    const first=geometry(layers);
    const label=layers.find(l=>l.kind==='type');
    label.text='我的照片';
    const ids=layers.map(l=>[l.id,l.asset]);
    const seen=new Set();
    for(let turn=0;turn<4;turn++){
      seen.add(geometry(layers));
      rearrangeJournal(recipe,layers);
      assert.equal(label.text,'我的照片');
      assert.deepEqual(layers.map(l=>[l.id,l.asset]),ids);
      if(recipe.id==='lily-rays'&&turn<3)for(const l of layers.filter(l=>l.kind==='type')){
        const a=l.rotation*Math.PI/180;
        for(const sign of [-1,1]){
          const x=l.x+sign*l.w*Math.cos(a)/2,y=l.y+sign*l.w*Math.sin(a)/4;
          assert.ok(x>=0&&x<=1200&&y>=0&&y<=800,[x,y].join(','));
        }
      }
    }
    assert.equal(seen.size,4,recipe.id);
    assert.equal(geometry(layers),first,recipe.id);
  }
});
test('each density has six distinct compositions even with a single source and constant seed',()=>{
  for(const count of [1,3,12,16])for(const density of [0,17,50,60,100]){
    const seen=new Set();
    for(let layout=0;layout<6;layout++){
      const result=essayLayers(photos,{...essayDefaults,count,layout,density,notes:false});
      assert.ok(result.filter(l=>l.essayNote).every(l=>l.hidden));
      const frames=result.filter(l=>l.kind==='photo');
      assert.equal(new Set(frames.map(l=>l.asset)).size,count);
      seen.add(geometry(frames));
      for(const x of [600,1800,3000])for(const y of [400,1200,2000])
        assert.ok(frames.some(l=>Math.abs(l.x-x)<600+l.w/2&&Math.abs(l.y-y)<400+l.h/3));
    }
    assert.equal(seen.size,6);
  }
});
test('glyph masks and photos can be re-registered independently of photo shuffle',()=>{
  for(const word of ['札幌','新千歳','小樽','登別','しんちとせ','おたる','のぼりべつ','雪','東京','北海道','旅の記憶'])for(const mode of ['photo','space']){
    const layouts=new Set();
    for(let layout=0;layout<4;layout++){
      const result=gridLayers(gridStock,{...gridDefaults,word,layout,mode,background:'blur'});
      const backdrop=result.find(l=>l.gridBackdrop);
      assert.equal(backdrop.x,1800);
      const caption=result.find(l=>l.gridCaption);
      assert.ok(caption.x>=caption.w/2&&caption.x+caption.w/2<=3600,word);
      layouts.add(geometry(result.filter(l=>l.kind==='photo')));
    }
    assert.equal(layouts.size,4,word);
  }
});
test('poster and automatic journal have alternatives at all supported source counts',()=>{
  for(let n=1;n<=7;n++){
    const pool=photos.slice(0,n),plans=journalPlans(pool,11);
    assert.ok(plans.length>=2,n);
    assert.ok(plans.every(p=>validatePlan(p,pool)));
    const heroes=new Set();
    for(let shape=0;shape<6;shape++){
      const {layers}=composeArt(pool,{poster:true,shape,level:100,seed:1});
      heroes.add(geometry(layers.filter(l=>l.artCore)));
    }
    assert.equal(heroes.size,6);
  }
});
