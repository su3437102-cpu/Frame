import {getOrt} from '../ort-runtime.mjs';
import {decodeHeads,crown} from './head-geometry.mjs';

const model=new URL('../vendor/yunet/face_detection_yunet_2023mar.onnx',import.meta.url);
let session;
async function detect({pixels,width,height,stride}){
  const ort=await getOrt();
  session??=ort.InferenceSession.create(model.href,{executionProviders:['wasm']});
  const net=await session;
  const area=stride*stride,bgr=new Float32Array(area*3);
  for(let i=0;i<area;i++){
    bgr[i]=pixels[4*i+2];bgr[i+area]=pixels[4*i+1];bgr[i+area*2]=pixels[4*i];
  }
  const input=new ort.Tensor('float32',bgr,[1,3,stride,stride]);
  let tensors;
  try{
    tensors=await net.run({[net.inputNames[0]]:input});
    const regions=decodeHeads(tensors,stride,width,height);
    return regions.map(r=>{
      const arc=crown(r,pixels,stride,width,height);
      const crosses=arc.some(([x,y])=>regions.some(o=>o!==r&&x>o.left&&x<o.right&&y>o.top&&y<o.bottom));
      return {left:r.left/width,top:r.top/height,right:r.right/width,bottom:r.bottom/height,
        arc:crosses?[]:arc.map(([x,y])=>[x/width,y/height])};
    });
  }finally{
    input.dispose();
    for(const t of Object.values(tensors||{}))t.dispose();
  }
}

self.onmessage=async ({data})=>{
  try{self.postMessage({id:data.id,heads:await detect(data)})}
  catch{session=undefined;self.postMessage({id:data.id,error:true})}
};
