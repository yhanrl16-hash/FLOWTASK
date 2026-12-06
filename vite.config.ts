import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {existsSync,statSync} from 'node:fs';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  // Activate only when both pre-rendered assets were actually included.
  const globeV2Ready=['webm','mp4'].every(ext=>{const file=path.resolve(__dirname,'public/media/flowtask-globo-v2-loop.'+ext);return existsSync(file)&&statSync(file).size>1024;});
  return {
    define:{__FLOWTASK_GLOBE_V2_READY__:JSON.stringify(globeV2Ready)},
    plugins: [react(), tailwindcss()],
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
