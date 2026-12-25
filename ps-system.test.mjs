import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';

function setup(){
 const c=vm.createContext({
  crypto:{randomUUID},
  state:{
   objects:[{id:'a',type:'image',src:'assets/photo-0.jpg'},{id:'b',type:'image',src:'assets/photo-1.jpg'}],
   trash:[],connections:[]
  },
  selected:new Set(),checkpoint(){},update(){vm.runInContext('render()',c)},
  render(){},objectHTML(){},actions:{delete(){}},toast(){}
 });
 for(const file of ['workbench-graph.js','ps-system.js']){
  vm.runInContext(readFileSync(new URL(file,import.meta.url),'utf8'),c);
 }
 return c;
}

function connect(c,from,to){
 c.state.connections=c.state.connections.filter(edge=>edge.to!==to);
 c.state.connections.push({from,to,kind:'ps-input'});
 c.update();
}

test('drop without selection makes empty module and no automatic connection',()=>{
 const c=setup();
 vm.runInContext('createPSNode({x:42,y:51})',c);
 assert.equal(c.state.objects[2].src,'');
 assert.equal(c.state.objects[2].x,42);
 assert.equal(c.state.connections.length,0);
});

test('connected photos are shown and replacing a connection changes the preview',()=>{
 const c=setup();
 const node=vm.runInContext('createPSNode();state.objects[2]',c);
 connect(c,'a',node.id);
 assert.equal(node.src,'assets/photo-0.jpg');
 connect(c,'b',node.id);
 assert.equal(node.src,'assets/photo-1.jpg');
 assert.equal(c.state.connections.length,1);
});

test('source replacement propagates and unlink clears preview',()=>{
 const c=setup();
 const node=vm.runInContext('createPSNode();state.objects[2]',c);
 connect(c,'a',node.id);
 c.state.objects[0].src='assets/photo-3.jpg';
 c.update();
 assert.equal(node.src,'assets/photo-3.jpg');
 c.state.connections=[];
 c.update();
 assert.equal(node.src,'');
});

test('a PS chain sends its current authored preview and waits for work after a source change',()=>{
 const c=setup();
 vm.runInContext('createPSNode();createPSNode()',c);
 const [first,second]=c.state.objects.slice(2);
 connect(c,'a',first.id);
 connect(c,first.id,second.id);
 assert.equal(first.src,'assets/photo-0.jpg');
 assert.equal(second.src,'');
 const project={
  pkd:'data:application/x-pikado;base64,AAAA',
  preview:'data:image/png;base64,AAAA',
  inputSrc:'assets/photo-0.jpg'
 };
 c.state.pikadoProjects={[first.id]:project};
 c.update();
 assert.equal(second.src,project.preview);
 connect(c,'b',first.id);
 assert.equal(first.src,'assets/photo-1.jpg');
 assert.equal(second.src,'');
 assert.equal(c.state.pikadoProjects[first.id],project);
});

test('deleting connected PS removes node without generating a photo and preserves originals',()=>{
 const c=setup();
 const node=vm.runInContext('createPSNode();state.objects[2]',c);
 connect(c,'a',node.id);
 c.actions.delete();
 assert.equal(c.state.objects.length,2);
 assert.equal(c.state.objects[0].src,'assets/photo-0.jpg');
 assert.equal(c.state.connections.length,0);
 assert.equal(c.state.trash.length,1);
 assert.equal(c.state.trash[0].variant,'ps');
 assert.equal(c.selected.size,0);
});

test('deleting intermediate PS removes both edges and clears downstream preview',()=>{
 const c=setup();
 vm.runInContext('createPSNode();createPSNode()',c);
 const [first,second]=c.state.objects.slice(2);
 connect(c,'a',first.id);
 connect(c,first.id,second.id);
 c.selected=new Set([first.id]);
 c.actions.delete();
 assert.equal(c.state.objects.length,3);
 assert.equal(c.state.objects[2].variant,'ps');
 assert.equal(c.state.objects[2].src,'');
 assert.equal(c.state.connections.length,0);
});

test('empty PS can be removed directly',()=>{
 const c=setup();
 vm.runInContext('createPSNode();actions.delete()',c);
 assert.equal(c.state.objects.length,2);
 assert.equal(c.state.trash[0].variant,'ps');
});

test('pending collage shows ordered input prints only, with a total on overflow',()=>{
 const c=setup();
 c.esc=String;
 c.paletteIcon=()=>'';
 const sources=['a','b','c','d','e'];
 const card=(n,published=false)=>c.workbenchCardHTML({
  visual:'collage',published,image:published?'result':sources[0],
  prints:sources.slice(0,n).map(source=>({source}))
 });
 for(const n of [1,2,3,5]){
  const html=card(n);
  assert.deepEqual([...html.matchAll(/<img src="([^"]+)"/g)].map(m=>m[1]),sources.slice(0,Math.min(n,3)));
  assert.equal(html.includes('class="collage-count"'),n>3);
  assert.equal(html.includes('collage-print--left'),n>=2);
  assert.equal(html.includes('collage-print--right'),n>=3);
 }
 assert.match(card(5),/>5 张</);
 assert.doesNotMatch(card(5,true),/collage-stack|collage-print/);
 assert.match(card(5,true),/<img src="result"/);
});
