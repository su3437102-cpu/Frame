import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeDish, defaults, framing, plateScene, spreads} from '../ai-web/colorboard/atelier/dish-drawing.mjs';

const image={width:1100,height:1900};
const study={bounds:[0,.12,1,.73],parts:[
  {round:true,rect:[.17,.49,.79,.29],lines:[[[15,523],[528,633],[844,322]]]},
  {round:true,rect:[.02,.22,.6,.24],lines:[[[55,70],[455,322],[886,433]]]}
]};
test('layout is repeatable and responsive to source geometry',()=>{
  const modes=spreads.map((_,i)=>composeDish(study,image,i));
  assert.equal(new Set(modes.map(m=>[m.width,m.height,m.zoom].join())).size,4);
  assert.deepEqual(modes[0],composeDish(structuredClone(study),image));
  const frame=parts=>framing({...study,...modes[0],parts},1100,1900,858,885);
  assert.notEqual(frame(study.parts).dy,frame(study.parts.slice(1)).dy);
});
test('aperture stays in photo content at extreme offsets and scales',()=>{
  for(const [w,h] of [[1100,1900],[1920,1080],[400,400],[200,1900]])
  for(const zoom of [65,160])for(const left of [-45,45])for(const top of [-45,45])
  for(const i of spreads.keys()){
    const {x,y,rw,rh,fw,fh,dx,dy}=framing({...study,...defaults(i),zoom,left,top},w,h,858,885);
    assert.ok(rw>0&&rh>0&&x>=dx-1e-7&&x+rw<=dx+fw+1e-7);
    assert.ok(y>=dy+.12*fh-1e-7&&y+rh<=dy+.85*fh+1e-7);
  }
});
test('scene saves one source, editable text and normalized ink for unrecognized photos',()=>{
  const art=plateScene({id:'local',name:'sample',image},{bounds:[0,0,1,1],parts:[{round:false,rect:[0,0,1,1],lines:[]}]}).art;
  const [source,...labels]=JSON.parse(JSON.stringify(art));
  assert.equal(source.asset,'local');
  assert.equal(source.dishInk.parts[0].round,false);
  assert.ok(labels.length===5&&labels.every(l=>l.kind==='type'&&l.dishText));
  assert.deepEqual(art[0].dishInk,source.dishInk);
});
