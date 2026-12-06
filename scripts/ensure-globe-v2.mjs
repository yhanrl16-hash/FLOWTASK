// Build-only fallback for installations where GitHub Actions did not commit the videos.
import {existsSync,statSync,mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const files=['webm','mp4'].map(ext=>'public/media/flowtask-globo-v2-loop.'+ext);
const stamp='public/media/flowtask-globo-v2-loop.sha256';
const sourceHash=createHash('sha256').update(readFileSync('scripts/generate-holo-v2.py')).digest('hex');
const ready=()=>files.every(p=>existsSync(p)&&statSync(p).size>1024)&&existsSync(stamp)&&readFileSync(stamp,'utf8').trim()===sourceHash;
const run=(command,args,timeout=180000,quiet=false)=>spawnSync(command,args,{stdio:quiet?'ignore':'inherit',timeout}).status===0;
if(ready()){console.log('[Globo 2.0] Mídias já presentes.');process.exit(0);}
if(process.env.FLOWTASK_SKIP_GLOBE_RENDER==='1'){console.warn('[Globo 2.0] Renderização de build desativada explicitamente. Mantendo mídia original.');process.exit(0);}
const python=['python3','python'].find(p=>run(p,['--version'],10000,true));
if(!python){console.warn('[Globo 2.0] Python indisponível. Mantendo mídia original.');process.exit(0);}
const deps=['-c','import cv2,numpy,shutil; assert shutil.which("ffmpeg") or __import__("imageio_ffmpeg")'];
let temp;
try{
 let interpreter=python;
 if(!run(python,deps,15000,true)){
  temp=mkdtempSync(join(tmpdir(),'flowtask-globe-'));
  if(!run(python,['-m','venv',temp],60000))throw Error('Não foi possível criar ambiente isolado.');
  interpreter=join(temp,process.platform==='win32'?'Scripts':'bin',process.platform==='win32'?'python.exe':'python');
  if(!run(interpreter,['-m','pip','install','--disable-pip-version-check','--only-binary=:all:','numpy','opencv-python-headless','imageio-ffmpeg'],180000))throw Error('Dependências de renderização indisponíveis.');
 }
 if(!run(interpreter,['scripts/generate-holo-v2.py'],240000)||!ready())throw Error('A renderização não produziu os dois arquivos.');
 console.log('[Globo 2.0] Vídeos gerados antes do Vite.');
}catch(e){console.warn('[Globo 2.0] '+e.message+' Mantendo mídia original; 2.0 não está ativo.');}
finally{if(temp)rmSync(temp,{recursive:true,force:true});}
