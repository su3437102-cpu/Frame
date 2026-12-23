// Share the result between all slices of an original, including exports.
// Keep the worker and decoded pixels local to the current editor.
const masks=new WeakMap();
export const protectedHeads=image=>masks.get(image);

export function createHeadGuard(signal,repaint,notice){
  const pending=new WeakMap();
  let worker,finish,nextId=0,tail=Promise.resolve();
  function stop(){
    worker?.terminate();
    worker=null;
    finish?.();
  }
  signal.addEventListener('abort',stop,{once:true});

  function analyze(image){
    if(signal.aborted)return;
    const stride=640;
    const k=stride/Math.max(image.width,image.height);
    const width=Math.max(1,Math.round(image.width*k)),height=Math.max(1,Math.round(image.height*k));
    const c=document.createElement('canvas');
    c.width=c.height=stride;
    const ctx=c.getContext('2d');
    ctx.drawImage(image,0,0,width,height);
    const pixels=ctx.getImageData(0,0,stride,stride).data;
    worker??=new Worker(new URL('./head-worker.mjs',import.meta.url),{type:'module'});
    const id=++nextId;
    return new Promise(resolve=>{
      const timer=setTimeout(stop,20000);
      finish=heads=>{clearTimeout(timer);finish=null;resolve(heads)};
      worker.onerror=stop;
      worker.onmessage=({data})=>{
        if(data.id===id)finish?.(data.heads);
      };
      try{worker.postMessage({pixels,width,height,stride,id},[pixels.buffer])}
      catch{stop()}
    });
  }

  function prepare(image){
    if(masks.has(image))return;
    if(pending.has(image))return pending.get(image);
    // Limit inference memory to one source at a time, even for large boards.
    tail=tail.then(()=>analyze(image)).catch(()=>null).then(heads=>{
      if(signal.aborted)return;
      masks.set(image,heads||null);
      if(!heads)notice('头部识别不可用，已暂停这张照片的描线。请重新打开工作台重试。');
      repaint();
    });
    pending.set(image,tail);
    return tail;
  }
  return (layers,images)=>{
    const jobs=new Set();
    for(const l of layers){
      if(!l.artInk||l.hidden||!l.opacity)continue;
      const image=images.get(l.asset)?.image;
      if(image&&!masks.has(image))jobs.add(prepare(image));
    }
    if(jobs.size)return Promise.all(jobs);
  };
}
