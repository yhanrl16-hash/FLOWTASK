import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';

// Uma aba aberta antes do deploy não pode depender de outro arquivo ao clicar.
const {metafile}=buildSync({
  entryPoints:['src/components/JudicialAlertSettings.tsx'],
  bundle:true,format:'esm',splitting:true,packages:'external',
  outdir:'dist',write:false,metafile:true
});
const entry=Object.values(metafile.outputs).find(o=>o.entryPoint?.endsWith('/JudicialAlertSettings.tsx'));
assert.ok(entry && Object.keys(entry.inputs).includes('src/services/judicialGmail.ts'),
  'O serviço Gmail deve acompanhar o painel na abertura da página');
