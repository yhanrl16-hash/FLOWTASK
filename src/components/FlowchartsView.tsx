import React,{useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Download,GitBranch,Link2,Plus,Save,Trash2,ZoomIn,ZoomOut} from 'lucide-react';
import type {ProcessTask,Stage,User} from '../types';
import {newId,persistDiagram,removeDiagram,subscribeDiagrams} from '../services/flowDiagrams';
import type {FlowDiagram,FlowEdge,FlowNode,FlowNodeType,FlowCategory} from '../services/flowDiagrams';
import {FLOW_CATEGORY_KEYS,FLOW_CATEGORY_LABELS,loadFlowPalette,flowNodeCategory,defaultFlowCategory} from '../utils/flowchartPalette';

const types:{id:FlowNodeType;label:string}[]=[{id:'start',label:'Início'},{id:'process',label:'Processo'},{id:'decision',label:'Decisão'},{id:'document',label:'Documento'},{id:'wait',label:'Espera'},{id:'end',label:'Finalização'}];
function blank(user:User):FlowDiagram{const now=new Date().toISOString();return{id:newId(),name:'Novo fluxograma',description:'',ownerId:user.id,ownerName:user.name,createdAt:now,updatedAt:now,version:0,nodes:[],edges:[],status:'rascunho'};}
function fromStages(user:User,stages:Stage[]):FlowDiagram{
 const flow=blank(user);flow.name='Fluxo das etapas do FLOWTASK';
 const sorted=[...stages].sort((a,b)=>a.order-b.order);
 flow.nodes=sorted.map((stage,i)=>({id:newId(),type:'process',title:stage.name,stageId:stage.id,x:70+(i%4)*275,y:85+Math.floor(i/4)*155}));
 flow.edges=flow.nodes.slice(1).map((node,i)=>({id:newId(),source:flow.nodes[i].id,target:node.id,label:''}));
 return flow;
}
// Estilo inspirado no modelo enviado: documentos amarelos, decisões claras,
 // etapas centrais azuis, saídas financeiras pêssego e conexões ortogonais.
const nodePalette=(node:FlowNode,palette:Record<FlowCategory,string>)=>[palette[flowNodeCategory(node)],'#858b98'] as const;
const edgePath=(a:FlowNode,b:FlowNode)=>{
 const ax=a.x+95,ay=a.y+30,bx=b.x+95,by=b.y+30;
 if(Math.abs(bx-ax)>Math.abs(by-ay)) {
  const startX=bx>ax?a.x+190:a.x,endX=bx>ax?b.x:b.x+190;
  const mid=(startX+endX)/2;
  return `M ${startX} ${ay} H ${mid} V ${by} H ${endX}`;
 }
 const startY=by>ay?a.y+60:a.y,endY=by>ay?b.y:b.y+60;
 const mid=(startY+endY)/2;
 return `M ${ax} ${startY} V ${mid} H ${bx} V ${endY}`;
};
function bilateralTemplate(user:User):FlowDiagram{
 const d=blank(user);d.name='Modelo · Cancelamento bilateral';d.description='Referência visual do fluxograma Miro enviado; ajuste as etapas antes de ativar.';
 const nodes:Array<[string,FlowNodeType,string,number,number]>=[
 ['central','process','PROCESSO DE CANCELAMENTO BILATERAL',485,365],
 ['docs','decision','DOCUMENTOS DO CLIENTE',255,365],
 ['contract','decision','POSSUI CONTRATO?',45,475],
 ['yes','decision','SIM',45,365],
 ['no','decision','NÃO',45,585],
 ['contractdoc','document','CONTRATO DE COMPRA E VENDA',45,265],
 ['extract','document','TERMO DE EXTRAVIO',45,690],
 ['address','document','COMPROVANTE DE ENDEREÇO',255,125],
 ['id','document','CPF E RG',255,205],
 ['marital','document','CERTIDÃO DE NASCIMENTO OU CASAMENTO',255,285],
 ['screen','document','TELA DE DISTRATO',485,235],
 ['payment','document','EXTRATO DE PAGAMENTO',485,485],
 ['paid','wait','VALOR PAGO',700,95],
 ['zero','wait','ZERO RECEBIMENTO',915,95],
 ['fee','wait','COMISSÃO',700,585],
 ['spe','wait','SPE',915,585],
 ['utility','document','DECLARAÇÃO DE INEXISTÊNCIA DE HIDRÔMETRO E PADRÃO DE ENERGIA',915,235],
 ['term','document','TERMO DE RESCISÃO',915,335],
 ['request','document','REQUERIMENTO',915,435]
 ];
 const lookup=new Map<string,string>();
 d.nodes=nodes.map(([key,type,title,x,y])=>{const id=newId();lookup.set(key,id);return{id,type,title,x,y};});
 const connections:Array<[string,string,string?]>=[['central','docs'],['docs','contract'],['contract','yes','SIM'],['contract','no','NÃO'],['yes','contractdoc'],['no','extract'],['docs','address'],['docs','id'],['docs','marital'],['central','screen'],['central','payment'],['screen','paid'],['screen','zero'],['payment','fee'],['payment','spe'],['central','utility'],['central','term'],['central','request']];
 d.edges=connections.map(([from,to,label])=>({id:newId(),source:lookup.get(from)!,target:lookup.get(to)!,label:label||''}));
 return d;
}
function generateSvg(nodes:FlowNode[],edges:FlowEdge[],palette:Record<FlowCategory,string>):string{
 const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const lines=edges.map(e=>{const a=nodes.find(n=>n.id===e.source),b=nodes.find(n=>n.id===e.target);return a&&b?'<path d="'+edgePath(a,b)+'" fill="none" stroke="#888e98" stroke-width="1.7" marker-end="url(#arrow)"/>':'';}).join('');
 const blocks=nodes.map(n=>'<rect x="'+n.x+'" y="'+n.y+'" rx="13" width="190" height="60" fill="'+nodePalette(n,palette)[0]+'" stroke="'+nodePalette(n,palette)[1]+'"/><text x="'+(n.x+95)+'" y="'+(n.y+34)+'" text-anchor="middle" fill="#0f172a" font-size="13">'+esc(n.title.slice(0,25))+'</text>').join('');
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto"><path d="M0,0 L0,6 L9,3 z" fill="#64748b"/></marker></defs><rect width="1200" height="800" fill="white"/>'+lines+blocks+'</svg>';
}
function download(text:string,filename:string,type:string){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function FlowchartsView({tasks,stages,user,onOpenTask}:{tasks:ProcessTask[];stages:Stage[];user:User;onOpenTask:(task:ProcessTask)=>void}){
 const [items,setItems]=useState<FlowDiagram[]>([]),[diagram,setDiagram]=useState<FlowDiagram|null>(null);
 const [error,setError]=useState(''),[loading,setLoading]=useState(true),[query,setQuery]=useState('');
 const [selected,setSelected]=useState<string|null>(null),[linkFrom,setLinkFrom]=useState<string|null>(null),[drag,setDrag]=useState<string|null>(null);
 const [busy,setBusy]=useState(false),[zoom,setZoom]=useState(1);
 const [selectedProcessId,setSelectedProcessId]=useState('');
 const [palette,setPalette]=useState(loadFlowPalette);
 useEffect(()=>{const listener=()=>setPalette(loadFlowPalette());window.addEventListener('flowtask-flow-palette-changed',listener);return()=>window.removeEventListener('flowtask-flow-palette-changed',listener);},[]);
 const writable=!!diagram&&diagram.ownerId===user.id;
 useEffect(()=>subscribeDiagrams(user.id,data=>{setItems(data);setLoading(false);setError('');},e=>{setLoading(false);setError('Acesso ao banco de fluxogramas indisponível: '+e.message);}),[]);
 const node=diagram?.nodes.find(n=>n.id===selected);
 const update=(change:(d:FlowDiagram)=>FlowDiagram)=>setDiagram(previous=>previous?change(previous):null);
 const save=async()=>{if(!diagram||!writable)return;setBusy(true);try{const result=await persistDiagram(diagram);setDiagram(result);setError('');}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const create=(mode:'blank'|'stages'|'process'|'bilateral')=>{
  if(mode==='process'&&!tasks.length){setError('Não há processos disponíveis para vincular.');return;}
  const data=mode==='stages'?fromStages(user,stages):mode==='bilateral'?bilateralTemplate(user):blank(user);
  if(mode==='process'){const task=tasks.find(t=>t.id===selectedProcessId)||tasks[0];data.name='Fluxo: '+task.processNumber;data.nodes=[{id:newId(),type:'process',title:task.taskName||task.processNumber,processId:task.id,stageId:task.currentStageId,x:220,y:160}];}
  setDiagram(data);setSelected(null);setError('');setZoom(1);
 };
 const addNode=(type:FlowNodeType)=>update(d=>({...d,nodes:[...d.nodes,{id:newId(),type,title:types.find(t=>t.id===type)!.label,category:defaultFlowCategory(type),x:85+(d.nodes.length%4)*240,y:90+Math.floor(d.nodes.length/4)*120}]}));
 const addBranch=()=>{
  if(!diagram||!selected||!writable)return;
  const origin=diagram.nodes.find(n=>n.id===selected);
  if(!origin)return;
  // Existing nodes retain their exact stored x/y positions; only the new branch is placed.
  const candidates=Array.from({length:32},(_,i)=>({x:Math.min(995,origin.x+245+(i%3)*18),y:Math.max(5,Math.min(710,origin.y+Math.floor(i/3)*85+(i%2===0?75:-75)))}));
  const free=candidates.find(p=>diagram.nodes.every(n=>Math.abs(n.x-p.x)>195||Math.abs(n.y-p.y)>64))||{x:Math.max(5,Math.min(995,origin.x+245)),y:Math.max(5,Math.min(710,origin.y+95))};
  const branchId=newId();
  update(d=>({...d,nodes:[...d.nodes,{id:branchId,type:'process',title:'Nova ramificação',x:free.x,y:free.y}],edges:[...d.edges,{id:newId(),source:selected,target:branchId,label:''}]}));
  setSelected(branchId);
 };
 const pressNode=(id:string)=>{if(linkFrom){if(linkFrom!==id)update(d=>({...d,edges:[...d.edges,{id:newId(),source:linkFrom,target:id,label:''}]}));setLinkFrom(null);}else setSelected(id);};
 const move=(e:React.PointerEvent<SVGSVGElement>)=>{if(!drag||!diagram||!writable)return;const rect=e.currentTarget.getBoundingClientRect();const x=(e.clientX-rect.left)*1200/rect.width,y=(e.clientY-rect.top)*800/rect.height;update(d=>({...d,nodes:d.nodes.map(n=>n.id===drag?{...n,x:Math.max(0,Math.min(1000,x-95)),y:Math.max(0,Math.min(715,y-30))}:n)}));};
 const filtered=useMemo(()=>items.filter(d=>(d.name+' '+d.description+' '+d.ownerName).toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR'))),[items,query]);
 return <div className="space-y-4 text-slate-900">
  <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold tracking-widest text-blue-600">FLOWTASK — VISUAL WORKFLOW STUDIO</p><h1 className="text-2xl font-bold">Fluxogramas</h1><p className="text-sm text-slate-600">Crie, organize e acompanhe visualmente os fluxos de trabalho.</p></div>{diagram&&<button type="button" className="rounded-lg border px-3 py-2 text-sm" onClick={()=>{setDiagram(null);setSelected(null);}}><ArrowLeft className="mr-2 inline h-4 w-4"/>Voltar à lista</button>}</header>
  {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  {!diagram?<><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>create('blank')} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white">+ Novo fluxograma</button><button type="button" onClick={()=>create('stages')} className="rounded-lg border px-4 py-2 text-sm">Gerar a partir das etapas</button><button type="button" onClick={()=>create('bilateral')} className="rounded-lg border border-amber-400 bg-amber-100 px-4 py-2 text-sm font-semibold text-amber-950">Modelo visual · Distrato bilateral</button><label className="flex min-w-52 flex-wrap items-center gap-2 text-sm"><span>Processo</span><select value={selectedProcessId} onChange={e=>setSelectedProcessId(e.target.value)} className="max-w-64 rounded-lg border p-2"><option value="">Selecionar primeiro disponível</option>{tasks.map(task=><option key={task.id} value={task.id}>{task.processNumber} — {task.taskName}</option>)}</select></label><button type="button" onClick={()=>create('process')} className="rounded-lg border px-4 py-2 text-sm">Criar a partir de um processo</button></div><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Pesquisar fluxogramas" aria-label="Pesquisar fluxogramas" className="w-full max-w-lg rounded-lg border p-3"/>{loading?<p>Carregando fluxogramas...</p>:filtered.length===0?<p className="rounded-xl border border-dashed p-6 text-sm text-slate-600">Nenhum fluxograma encontrado ou acesso ainda não configurado.</p>:<div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filtered.map(d=><article key={d.id} className="rounded-xl border bg-white p-4 shadow-sm"><h2 className="font-bold">{d.name}</h2><p className="mt-1 text-sm text-slate-600">{d.description||'Sem descrição'}</p><p className="mt-3 text-xs text-slate-500">{d.nodes.length} blocos · {d.ownerName} · {new Date(d.updatedAt).toLocaleDateString('pt-BR')}</p><div className="mt-4 flex gap-2"><button type="button" onClick={()=>{setDiagram(d);setSelected(null);setZoom(1);}} className="rounded-lg bg-blue-700 px-3 py-2 text-xs text-white">Abrir</button>{d.ownerId===user.id&&<button type="button" onClick={async()=>{if(!window.confirm('Excluir somente este fluxograma?'))return;try{await removeDiagram(d.id,d.ownerId);}catch(e){setError(String(e));}}} className="rounded-lg border border-red-200 px-3 py-2 text-xs text-red-700">Excluir</button>}</div></article>)}</div>}</>:
  <><div className="flex flex-wrap items-center gap-2"><input aria-label="Nome do fluxograma" maxLength={160} disabled={!writable} value={diagram.name} onChange={e=>update(d=>({...d,name:e.target.value}))} className="min-w-48 flex-1 rounded-lg border p-2 font-semibold"/><button type="button" onClick={save} disabled={!writable||busy} className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:opacity-50"><Save size={16}/>{busy?'Salvando':'Salvar no Firestore'}</button><button type="button" onClick={()=>download(JSON.stringify(diagram,null,2),diagram.id+'.json','application/json')} className="rounded-lg border p-2" title="Exportar JSON"><Download size={18}/></button><button type="button" onClick={()=>download(generateSvg(diagram.nodes,diagram.edges,palette),diagram.id+'.svg','image/svg+xml')} className="rounded-lg border px-3 py-2 text-sm">SVG</button><button type="button" onClick={()=>{const w=window.open('','_blank');if(w){w.document.write(generateSvg(diagram.nodes,diagram.edges,palette));w.document.close();w.print();}}} className="rounded-lg border px-3 py-2 text-sm">Imprimir / PDF</button></div>
  <div className="grid gap-3 lg:grid-cols-[165px_minmax(0,1fr)_250px]">
   <aside className="space-y-2 rounded-xl border bg-white p-3"><h2 className="text-sm font-bold">Biblioteca</h2><div className="space-y-1 rounded-lg border p-2"><p className="text-xs font-semibold">Legenda de cores</p>{FLOW_CATEGORY_KEYS.map(key=><div key={key} className="flex items-center gap-2 text-[10px]"><span aria-hidden="true" style={{background:palette[key]}} className="h-4 w-5 rounded border border-slate-400"/>{FLOW_CATEGORY_LABELS[key]}</div>)}</div>{types.map(t=><button key={t.id} type="button" disabled={!writable} onClick={()=>addNode(t.id)} className="flex w-full items-center gap-2 rounded-lg border p-2 text-left text-xs hover:bg-blue-50 disabled:opacity-50"><Plus size={13}/>{t.label}</button>)}<button type="button" disabled={!selected||!writable} onClick={addBranch} className="flex w-full items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 p-2 text-xs font-semibold text-blue-800 disabled:opacity-50"><GitBranch size={14}/>Nova ramificação</button><button type="button" disabled={!selected||!writable} onClick={()=>setLinkFrom(selected)} className="flex w-full gap-1 rounded-lg bg-indigo-100 p-2 text-xs text-indigo-900"><Link2 size={14}/>Conectar bloco</button>{linkFrom&&<p className="text-xs text-blue-700">Clique no bloco de destino.</p>}</aside>
   <div className="min-w-0 overflow-auto rounded-xl border bg-slate-100 p-3"><div className="mb-2 flex gap-2"><button type="button" onClick={()=>setZoom(z=>Math.max(.5,z-.1))} aria-label="Diminuir zoom"><ZoomOut size={18}/></button><span className="text-xs">{Math.round(zoom*100)}%</span><button type="button" onClick={()=>setZoom(z=>Math.min(2,z+.1))} aria-label="Aumentar zoom"><ZoomIn size={18}/></button></div><svg role="group" aria-label="Editor visual de fluxograma: selecione e arraste os blocos" viewBox="0 0 1200 800" className="max-w-none rounded-lg bg-white shadow" width={1200*zoom} height={800*zoom} onPointerMove={move} onPointerUp={()=>setDrag(null)} onPointerCancel={()=>setDrag(null)}>{diagram.edges.map(e=>{const a=diagram.nodes.find(n=>n.id===e.source),b=diagram.nodes.find(n=>n.id===e.target);return a&&b?<g key={e.id}><path d={edgePath(a,b)} fill="none" stroke="#9299a3" strokeWidth="1.7"/><circle cx={b.x+95} cy={b.y} r="4" fill="#2563eb"/><text x={(a.x+b.x)/2+95} y={(a.y+b.y)/2+30} textAnchor="middle" fill="#334155" fontSize="12">{e.label}</text></g>:null;})}{diagram.nodes.map(n=><g key={n.id} onPointerDown={e=>{if(!writable||linkFrom)return;e.currentTarget.closest('svg')?.setPointerCapture(e.pointerId);setDrag(n.id);pressNode(n.id);}} onClick={()=>{if(linkFrom)pressNode(n.id);else setSelected(n.id);}} style={{cursor:writable?'move':'pointer'}}><rect x={n.x} y={n.y} width="190" height="60" rx={n.type==='decision'?30:13} fill={selected===n.id?'#dbeafe':nodePalette(n,palette)[0]} stroke={selected===n.id?'#1d4ed8':nodePalette(n,palette)[1]} strokeWidth={selected===n.id?3:1.5}/><text x={n.x+95} y={n.y+28} fill="#0f172a" textAnchor="middle" fontSize="11" fontWeight="600">{n.title.length>27?<><tspan x={n.x+95}>{n.title.slice(0,27)}</tspan><tspan x={n.x+95} dy="14">{n.title.slice(27,54)}</tspan></>:n.title}</text></g>)}</svg></div>
   <aside className="space-y-3 rounded-xl border bg-white p-3"><h2 className="text-sm font-bold">Propriedades</h2>{node?<><label className="block text-xs">Título<input disabled={!writable} value={node.title} onChange={e=>update(d=>({...d,nodes:d.nodes.map(n=>n.id===node.id?{...n,title:e.target.value}:n)}))} className="mt-1 w-full rounded border p-2"/></label><label className="block text-xs">Categoria visual<select disabled={!writable} value={flowNodeCategory(node)} onChange={e=>update(d=>({...d,nodes:d.nodes.map(n=>n.id===node.id?{...n,category:e.target.value as FlowCategory}:n)}))} className="mt-1 w-full rounded border p-2">{FLOW_CATEGORY_KEYS.map(key=><option key={key} value={key}>{FLOW_CATEGORY_LABELS[key]}</option>)}</select></label><label className="block text-xs">Descrição<textarea disabled={!writable} value={node.description||''} onChange={e=>update(d=>({...d,nodes:d.nodes.map(n=>n.id===node.id?{...n,description:e.target.value}:n)}))} className="mt-1 w-full rounded border p-2"/></label><label className="block text-xs">Processo vinculado<select disabled={!writable} value={node.processId||''} onChange={e=>update(d=>({...d,nodes:d.nodes.map(n=>n.id===node.id?{...n,processId:e.target.value}:n)}))} className="mt-1 w-full rounded border p-2"><option value="">Sem vínculo</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.processNumber}</option>)}</select></label><label className="block text-xs">Etapa vinculada<select disabled={!writable} value={node.stageId||''} onChange={e=>update(d=>({...d,nodes:d.nodes.map(n=>n.id===node.id?{...n,stageId:e.target.value}:n)}))} className="mt-1 w-full rounded border p-2"><option value="">Sem vínculo</option>{stages.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>{node.processId&&tasks.some(t=>t.id===node.processId)&&<button type="button" onClick={()=>onOpenTask(tasks.find(t=>t.id===node.processId)!)} className="rounded-lg border p-2 text-xs">Abrir processo</button>}{writable&&<button type="button" onClick={()=>update(d=>({...d,nodes:d.nodes.filter(n=>n.id!==node.id),edges:d.edges.filter(e=>e.source!==node.id&&e.target!==node.id)}))} className="flex items-center gap-2 text-xs text-red-700"><Trash2 size={14}/>Remover bloco</button>}</>:<p className="text-xs text-slate-500">Selecione um bloco para editar.</p>}<h3 className="pt-3 text-xs font-bold">Conexões</h3>{diagram.edges.map(e=><div key={e.id} className="flex gap-1"><input aria-label="Rótulo da conexão" disabled={!writable} value={e.label} onChange={event=>update(d=>({...d,edges:d.edges.map(v=>v.id===e.id?{...v,label:event.target.value}:v)}))} placeholder="SIM / NÃO" className="w-full min-w-0 rounded border p-1 text-xs"/><button type="button" disabled={!writable} aria-label="Excluir conexão" onClick={()=>update(d=>({...d,edges:d.edges.filter(v=>v.id!==e.id)}))}><Trash2 size={14}/></button></div>)}</aside>
  </div><p className="text-xs text-slate-500">A edição visual não altera automaticamente o processo, sua etapa real ou os valores financeiros. Salve para compartilhar entre dispositivos autorizados.</p></>}
 </div>;
}
