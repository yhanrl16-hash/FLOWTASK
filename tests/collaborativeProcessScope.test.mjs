import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {runInNewContext} from 'node:vm';
import {transformSync} from 'esbuild';
const require=createRequire(import.meta.url),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
class Element {
 constructor(field){this.dataset={collabField:field};this.parentElement=null;this.disabled=false;this.readOnly=false;this.type='text';}
 closest(){return this.dataset.collabField?this:null;}
 contains(other){return other===this;}
 matches(){return this.disabled;}
 getClientRects(){return [{}];}
 getBoundingClientRect(){return {top:100,left:100,bottom:135,right:300,width:200,height:35};}
}
class Input extends Element {}
class Textarea extends Element {}
class Select extends Element {}
const input=new Input('clientName'),root=new Element();
root.contains=other=>other===input;root.querySelectorAll=()=>[input];
let focused=null,markers=[],effect,hit=input,unavailable=false;
const doc={activeElement:input,elementFromPoint:()=>hit,body:{}};
const peers=[{uid:'ana',name:'Ana',field:'clientName'},{uid:'bruno',name:'Bruno',field:'clientName'}];
const module={exports:{}};
const source=transformSync(readFileSync('src/components/CollaborativeProcessScope.tsx','utf8'),{loader:'tsx',format:'cjs'}).code;
runInNewContext(source,{
 module,exports:module.exports,HTMLElement:Element,HTMLInputElement:Input,HTMLTextAreaElement:Textarea,HTMLSelectElement:Select,
 document:doc,window:{innerWidth:1200,innerHeight:800,addEventListener(){},removeEventListener(){}},
 getComputedStyle:()=>({overflowY:'visible',overflowX:'visible'}),
 MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},
 requestAnimationFrame:fn=>{fn();return 1;},cancelAnimationFrame(){},
 require:name=>{
  if(name==='react')return {...React,useRef:()=>({current:root}),useState:()=>[markers,next=>{markers=next;}],useEffect:fn=>{effect=fn;}};
  if(name==='react-dom')return {createPortal:children=>children};
  if(name==='../services/fieldPresence')return {useFieldPresence:()=>({field:focused,setField:field=>{focused=field;},editors:peers,ready:true,unavailable})};
  if(name==='../utils/fieldPresence')return {editorColor:uid=>uid==='ana'?'#7c3aed':'#0369a1'};
  return require(name);
 },
});
const render=()=>module.exports.CollaborativeProcessScope({user:{id:'self'},processId:'process-1',children:React.createElement('input',{'data-collab-field':'clientName'})});
let tree=render(),cleanup=effect();tree=render();
let html=renderToStaticMarkup(tree);
assert.match(html,/Ana/);assert.match(html,/Bruno/);assert.match(html,/border-color:#7c3aed/);assert.match(html,/top:100px/);
tree.props.onFocusCapture({target:input});assert.equal(focused,'clientName');
tree=render();assert.match(renderToStaticMarkup(tree),/também está neste campo/);
tree.props.onBlurCapture({relatedTarget:null});assert.equal(focused,null);
input.readOnly=true;tree.props.onFocusCapture({target:input});assert.equal(focused,null);
input.readOnly=false;input.type='password';tree.props.onFocusCapture({target:input});assert.equal(focused,null);
input.type='text';input.disabled=true;tree.props.onFocusCapture({target:input});assert.equal(focused,null);
input.disabled=false;
cleanup();hit=new Element();render();cleanup=effect();assert.equal(markers.length,0,'do not paint through another modal');
cleanup();hit=input;input.getClientRects=()=>[];render();cleanup=effect();assert.equal(markers.length,0,'do not paint a hidden tab/section');
cleanup();unavailable=true;tree=render();assert.match(renderToStaticMarkup(tree),/indisponível/);
console.log('Marcadores: nomes/cores no campo, conflito, foco/blur, campos privados/somente leitura, sobreposição e erro verificados com DOM simulado.');
