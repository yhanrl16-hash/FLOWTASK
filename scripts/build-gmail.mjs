import {buildSync} from 'esbuild';
export function gmailCode(){
  return buildSync({entryPoints:['functions/judicialAutomation.cjs'],bundle:true,format:'iife',globalName:'FlowtaskGmail',
    platform:'neutral',target:'es2020',write:false,legalComments:'none',
    footer:{js:'function instalarFlowtask(){ FlowtaskGmail.install(); }\nfunction verificarFlowtask(){ FlowtaskGmail.tick(); }\nfunction desconectarFlowtask(){ FlowtaskGmail.disconnect(); }'}}).outputFiles[0].text;
}
