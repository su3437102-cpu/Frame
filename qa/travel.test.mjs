import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {styles,nextTrip,travelDefaults,travelLayers,tripPosition} from '../ai-web/colorboard/atelier/travel.mjs';

const photo={id:'upload',name:'旅行照片'};
const foreground={id:'matte',kind:'cutout'};
const p=travelDefaults();

test('travel remixes visit all five variants per round without immediate repeats',()=>{
  let plan=travelDefaults(),previous;
  for(let round=0;round<3;round++){
    const variants=new Set();
    for(let i=0;i<5;i++){
      if(previous)plan=nextTrip(JSON.parse(JSON.stringify(plan)),()=>.48);
      assert.notEqual(plan.style,previous);
      assert.equal(plan.caption,styles.find(row=>row[0]===plan.style)[2]);
      variants.add(plan.style);
      previous=plan.style;
    }
    assert.equal(variants.size,5);
  }
});

test('older projects keep personal copy, photo and manual adjustments on remix',()=>{
  const old={...p,photo:'id1',style:'quiet',latin:'Kyoto',local:'京都',caption:'小路の記憶',
    manual:true,position:35,size:90,focusX:42,shade:8,depth:false};
  const result=nextTrip(old);
  for(const key of Object.keys(old))if(key!=='style')assert.equal(result[key],old[key]);
  assert.equal(nextTrip({...old,caption:'stills in motion',customCaption:true}).caption,'stills in motion');
});

test('legacy covers keep their original composition until remixed',()=>{
  const {edition,...legacy}=p;
  const old={...legacy,caption:'いらっしゃいませ'};
  const title=travelLayers(photo,old).find(l=>l.travelRole==='title');
  assert.equal(title.w,832);
  assert.ok(!title.tripPrint);
  assert.equal(nextTrip(old,()=>0).edition,2);
  assert.equal(nextTrip(old,()=>0).caption,styles[1][2]);
});

test('new travel titles, dates and marginal notes fit the sheet at adjustment limits',()=>{
  for(const [style,,caption] of styles)for(const position of [31,69])for(const size of [66,116]){
    for(const latin of ['Uji','Minamiaso','Kawaguchiko Station']){
      const layers=travelLayers(photo,{...p,style,position,size,latin,caption},foreground);
      for(const l of layers){
        const y=l.y*15/8;
        assert.ok(l.x>=l.w/2-.001&&l.x+l.w/2<=1200.001,style+' x '+l.travelRole);
        assert.ok(y>=l.h/2-.001&&y+l.h/2<=1500.001,style+' y '+l.travelRole);
      }
    }
  }
});

test('five editable trip covers have matching thumbnails, registration and depth order',()=>{
  assert.equal(styles.length,5);
  for(const [style,,caption,position] of styles){
    assert.ok(existsSync(new URL('../ai-web/colorboard/atelier/assets/travel-'+style+'.webp',import.meta.url)));
    const layers=travelLayers(photo,{...p,style,caption,position},foreground);
    const roles=layers.map(l=>l.travelRole);
    assert.equal(new Set(roles).size,roles.length);
    assert.equal(roles[0],'photo');
    assert.equal(roles.indexOf('front'),roles.indexOf('title')+1);
    for(const l of layers.filter(l=>l.kind==='photo')){
      assert.deepEqual([l.x,l.y,l.w,l.h,l.fit,l.focusX,l.focusY],[600,400,1200,1500,'cover',.5,.5]);
    }
    assert.equal(layers[roles.indexOf('title')].kind,'type');
    assert.ok(layers.every(l=>l.x>=0&&l.x<=1200&&l.y>=0&&l.y<=800));
  }
});

test('the bilingual cover follows custom dates, city names, copy and optional fields',()=>{
  const layers=travelLayers(photo,{...p,depth:false,latin:'Kyoto',local:'京都',date:'2026-11-22',left:'旅日記',right:'',caption:''},foreground);
  const byRole=Object.fromEntries(layers.map(l=>[l.travelRole,l]));
  assert.equal(byRole.title.text,'KYOTO');
  assert.equal(byRole.local.text,'京都');
  assert.equal(byRole.left.text,'旅\n日\n記');
  assert.match(byRole.date.text,/2026 . 11 . 22/);
  for(const role of ['front','right','caption','左引线','右引线'])assert.ok(!byRole[role]);
});

test('automatic placement protects letters over the visible part of the photo',()=>{
  const alpha={width:80,height:100,pixels:new Uint8ClampedArray(80*100*4)};
  const title=travelLayers(photo,p).find(l=>l.travelRole==='title');
  assert.equal(tripPosition(p,alpha,title),p.position);
  for(let j=38;j<100;j++)for(let i=33;i<47;i++)alpha.pixels[(j*80+i)*4+3]=255;
  const pos=tripPosition(p,alpha,title);
  assert.ok(pos>=31&&pos<p.position);
});
