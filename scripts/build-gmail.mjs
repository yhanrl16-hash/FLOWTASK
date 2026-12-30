import {buildSync} from 'esbuild';
// O editor do Apps Script rejeita literais BigInt (10n) antes de executar o V8.
export function gmailCode(){
  return buildSync({entryPoints:['functions/judicialAutomation.cjs'],bundle:true,format:'iife',globalName:'FlowtaskGmail',
    platform:'neutral',target:'es2018',write:false,legalComments:'none',
    footer:{js:'function instalarFlowtask(){ FlowtaskGmail.install(); }\nfunction verificarFlowtask(){ FlowtaskGmail.tick(); }\nfunction desconectarFlowtask(){ FlowtaskGmail.disconnect(); }'}}).outputFiles[0].text;
}
