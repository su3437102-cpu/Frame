import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,cpSync,readdirSync,statSync,rmSync} from 'node:fs';
const files=['index.html','spektralab.html','spektralab.css','spektralab-host.js','app.js','ai-color.js','node-histogram.js','style.css','colorboard-workbench.css','context-ui.js','task-board.js','image-layout.js','context-ui.css','interactions.js','workbench-graph.js','cloud-sync.js','desk-media.js','device-store.js','ps-system.js','pikado-host.js','assets/fonts/latin.css','assets/fonts/geist-latin.woff2','assets/fonts/hedvig-letters-serif-latin.woff2','assets/fonts/Geist-OFL.txt','assets/fonts/Hedvig-Letters-Serif-OFL.txt',...Array.from({length:8},(_,i)=>`assets/photo-${i}.jpg`)];
const assets={};
for(const file of files){
  let bytes=readFileSync(new URL('../'+file,import.meta.url));
  if(file==='index.html') bytes=Buffer.from(bytes.toString().replace('<body ', '<body data-cloud ').replace('</body>','<script type="module" src="cloud-sync.js"></script></body>'));
  if(file==='app.js') bytes=Buffer.from(bytes.toString().replace("KEY='framelab:r11:v1:desk'","KEY='framelab:r11:cloud:v1:desk'").replace("if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});",''));
  assets['/'+file]={body:bytes.toString('base64'),type:file.endsWith('.woff2')?'font/woff2':file.endsWith('.png')?'image/png':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.txt')?'text/plain; charset=utf-8':file.endsWith('.json')||file.endsWith('.webmanifest')?'application/json':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'};
}
const serialized=JSON.stringify(assets);
const fingerprint=createHash('sha256').update(serialized);
fingerprint.update(readFileSync(new URL('./auth.mjs', import.meta.url)));
const colorBoard=new URL('../ai-web/',import.meta.url);
for(const name of readdirSync(colorBoard,{recursive:true}).map(path=>path.replaceAll('\\','/')).sort()){
  const file=new URL(name,colorBoard);
  if(statSync(file).isFile())fingerprint.update(name).update('\0').update(readFileSync(file));
}
const fonts=new URL('../assets/fonts/ui/',import.meta.url);
for(const name of readdirSync(fonts).sort()){
  fingerprint.update('assets/fonts/ui/'+name).update('\0').update(readFileSync(new URL(name,fonts)));
}
const buildId=fingerprint.digest('hex').slice(0,16);
mkdirSync(new URL('../dist/',import.meta.url),{recursive:true});
writeFileSync(new URL('../dist/assets.mjs',import.meta.url),`export const buildId=${JSON.stringify(buildId)};\nexport default ${serialized};`);
console.log('Cloud build: '+files.length+' approved runtime files; no test data, credentials or R10 files.');

mkdirSync(new URL('../.cloud-assets/editor/',import.meta.url),{recursive:true});
cpSync(new URL('../editor/',import.meta.url),new URL('../.cloud-assets/editor/',import.meta.url),{recursive:true});

const builtAi=new URL('../.cloud-assets/ai-web/',import.meta.url);
rmSync(builtAi,{recursive:true,force:true});
cpSync(new URL('colorboard/',colorBoard),new URL('colorboard/',builtAi),{recursive:true});
cpSync(new URL('spektralab/',colorBoard),new URL('spektralab/',builtAi),{recursive:true});

const builtFonts=new URL('../.cloud-assets/assets/fonts/ui/',import.meta.url);
rmSync(builtFonts,{recursive:true,force:true});
cpSync(fonts,builtFonts,{recursive:true});
