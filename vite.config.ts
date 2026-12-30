import {gmailCode} from './scripts/build-gmail.mjs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {existsSync,statSync,readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  // Activate only when both pre-rendered assets were actually included.
  const stamp=path.resolve(__dirname,'public/media/flowtask-globo-v2-loop.sha256');
  const sourceHash=createHash('sha256').update(readFileSync(path.resolve(__dirname,'scripts/generate-holo-v2.py'))).digest('hex');
  const globeV2Ready=['webm','mp4'].every(ext=>{const file=path.resolve(__dirname,'public/media/flowtask-globo-v2-loop.'+ext);return existsSync(file)&&statSync(file).size>1024;})&&existsSync(stamp)&&readFileSync(stamp,'utf8').trim()===sourceHash;
  // Only PR numbers and dates are bundled; private Git metadata stays in Firestore.
  const buildUpdates:{pr:number;date:string}[]=[];
  // Short Git revision identifies the actual loaded bundle even on login failure.
  let buildRevision='local';
  try{
    const revision=execFileSync('git',['rev-parse','--short=12','HEAD'],{encoding:'utf8',timeout:5000}).trim();
    if(/^[0-9a-f]{7,40}$/i.test(revision))buildRevision=revision;
  }catch{/* Builds outside a Git checkout remain identifiable as local. */}
  try{
    const lines=execFileSync('git',['log','--first-parent','--format=%cs%x09%s','HEAD'],{encoding:'utf8',maxBuffer:8*1024*1024,timeout:10000}).split('\n');
    for(const line of lines){
      const [date,subject='']=line.split('\t');
      const match=subject.match(/^Merge pull request #(\d+)\b/)||subject.match(/\(#(\d+)\)$/);
      if(match&&/^\d{4}-\d{2}-\d{2}$/.test(date))buildUpdates.push({pr:Number(match[1]),date});
    }
  }catch{console.warn('[FLOWTASK] Histórico Git do build indisponível; usar registro recuperado e catálogo privado.');}
  return {
    define:{__FLOWTASK_GLOBE_V2_READY__:JSON.stringify(globeV2Ready),__FLOWTASK_BUILD_UPDATES__:JSON.stringify(buildUpdates),__FLOWTASK_BUILD_REVISION__:JSON.stringify(buildRevision)},
    plugins: [react(), tailwindcss(), {name:'flowtask-gmail',generateBundle(){this.emitFile({type:'asset',fileName:'flowtask-gmail.gs.txt',source:gmailCode()})},configureServer(server){server.middlewares.use('/flowtask-gmail.gs.txt',(_req,res)=>{res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(gmailCode())})}}],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
