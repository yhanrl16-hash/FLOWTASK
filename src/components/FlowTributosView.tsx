import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Landmark, RefreshCw, Play, Square } from 'lucide-react';
import { auth } from '../services/googleAuth';

type RecordData = {cci:string;state:string;stage?:string;total?:string;attempts?:number;property?:Record<string,string>;summary?:Record<string,string>;debts?:Record<string,string>[]};
type Log = {at:string;cci?:string;message:string;details?:unknown};
type Progress = {id?:string;phase:string;requested?:number;processed?:number;confirmed?:number;current?:string;message?:string;runnerOpen?:boolean;nextRetryAt?:string;records?:RecordData[];logs?:Log[];ccis?:string[]};
type Reply = {ok:boolean;error?:string;version?:string;protocol?:number;id?:string;data?:Progress};

export async function flowTributosRequest(command:string,payload:Record<string,unknown>={}):Promise<Reply>{
 const endpoints:Record<string,string>={PING:'health',GET_PROGRESS:'progress',GET_REPORT:'report',START_QUERY:'start',START_BATCH:'start',CANCEL_QUERY:'cancel'};
 const path=endpoints[command];if(!path)throw Error('Operação não suportada no motor em nuvem.');
 const user=auth.currentUser;if(!user)throw Error('Entre no FLOWTASK.');
 const token=await user.getIdToken();
 const post=path==='start'||path==='cancel';
 const response=await fetch('/api/flowtributos/'+path,{method:post?'POST':'GET',headers:{Authorization:'Bearer '+token,...(post?{'Content-Type':'application/json'}:{})},...(post?{body:JSON.stringify(payload)}:{}),cache:'no-store',signal:AbortSignal.timeout(30000)});
 const reply=await response.json().catch(()=>null) as Reply|null;
 if(!response.ok||!reply?.ok)throw Error(reply?.error||'Motor em nuvem indisponível. Verifique a publicação e a configuração do Cloudflare.');
 return reply;
}
export function parseFlowTributosRange(input:string):number{
 const m=input.trim().match(/^(\d{1,12})(?:\s*[-–]\s*(\d{1,12}))?$/);
 if(!m)return 0;const a=Number(m[1]),b=Number(m[2]??m[1]);return a>0&&b>=a&&b-a+1<=500?b-a+1:0;
}
const active=(p?:string)=>['starting','running','recovering','waiting'].includes(p||'');
const phases:Record<string,string>={idle:'Pronto',starting:'Iniciando',running:'Executando',recovering:'Recuperando portal',waiting:'Aguardando normalização',complete:'Concluído',incomplete:'Finalizado com pendências',paused:'Impedimento crítico',cancelled:'Cancelado',interrupted:'Execução interrompida'};
const download=(data:unknown,name:string)=>{const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

export function FlowTributosView({isAdmin}:{isAdmin:boolean}){
 const [cci,setCci]=useState(''),[version,setVersion]=useState(''),[progress,setProgress]=useState<Progress|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[filter,setFilter]=useState('');
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const [connectionAttempt,setConnectionAttempt]=useState(0);
 useEffect(()=>{
   if(!isAdmin)return;
   let stopped=false;
   const connect=async()=>{try{const r=await flowTributosRequest('PING');if(!stopped){setVersion(r.version||'cloud');setError('');}}catch(e){if(!stopped){setVersion('');setError(e instanceof Error?e.message:String(e));}}};
   void connect();return()=>{stopped=true;};
 },[isAdmin,connectionAttempt]);
 const getProgress=useCallback(async()=>{const r=await flowTributosRequest('GET_PROGRESS');if(mounted.current)setProgress(r.data||null);},[]);
 useEffect(()=>{
   if(!isAdmin||!version)return;
   let stopped=false,timer:number|undefined;
   const poll=async()=>{try{await getProgress();if(!stopped)setError('');}catch(e){if(!stopped){setError(e instanceof Error?e.message:String(e));}}if(!stopped)timer=window.setTimeout(poll,5000);};
   void poll();return()=>{stopped=true;window.clearTimeout(timer);};
 },[getProgress,isAdmin,version]);
 const action=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const count=parseFlowTributosRange(cci),running=active(progress?.phase);
 if(!isAdmin)return <section className="p-5"><h2 className="text-lg font-bold">FlowTributos</h2><p>Integração piloto restrita a administradores.</p></section>;
 const records=(progress?.records||[]).filter(r=>!filter||JSON.stringify(r).toLocaleLowerCase('pt-BR').includes(filter.toLocaleLowerCase('pt-BR')));
 const pct=progress?.requested?Math.round(100*(progress.processed||0)/progress.requested):0;
 return <section className="space-y-4 p-4" aria-label="Central de Automação Tributária">
   <header className="flex items-center gap-3"><Landmark className="h-8 w-8 text-emerald-600"/><div><h2 className="text-xl font-bold">FlowTributos</h2><p className="text-sm opacity-75">Central de Automação Tributária • motor independente em nuvem</p></div></header>
   <div className="rounded-xl border p-4 space-y-3">
     <p className="text-sm">A consulta é executada pelo navegador remoto do Cloudflare, sem instalar extensão. Os resultados são salvos progressivamente por usuário; o painel pode ser fechado. Utilize somente imóveis cuja consulta esteja autorizada.</p>
     <button type="button" disabled={busy} onClick={()=>setConnectionAttempt(x=>x+1)} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2"><RefreshCw size={16}/> Verificar motor em nuvem</button>
     <span className="ml-2 text-sm" role="status">{version?'Motor disponível • '+version:'Motor em nuvem não verificado'}</span>
     <form className="flex flex-wrap items-end gap-3" onSubmit={e=>{e.preventDefault();if(!count||!version||running||busy)return;if(!window.confirm('Consultar '+count+' imóvel(is) autorizados no portal de Porto Nacional? A consulta pode consumir a cota do Browser Run.'+(progress?.id?' O último lote será substituído; exporte-o antes.':'')))return;void action(async()=>{await flowTributosRequest(count===1?'START_QUERY':'START_BATCH',{cci:cci.trim(),authorized:true,replace:!!progress?.id});await getProgress();});}}>
       <label className="grid gap-1 text-sm">Prefeitura<input className="rounded-lg border px-3 py-2 bg-transparent" value="Porto Nacional – TO" readOnly/></label>
       <label className="grid gap-1 text-sm">CCI ou intervalo<input className="rounded-lg border px-3 py-2 bg-transparent" placeholder="42300-42500" value={cci} onChange={e=>setCci(e.target.value)} disabled={running||busy}/></label>
       <button type="submit" disabled={!version||!count||running||busy} className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-50"><Play size={16}/> Consultar {count||''}</button>
       <button type="button" disabled={!running||!version||busy} className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-3 py-2 text-white disabled:opacity-50" onClick={()=>void action(async()=>{await flowTributosRequest('CANCEL_QUERY');await getProgress();})}><Square size={16}/> Cancelar</button>
     </form>
     <p className="text-xs opacity-75">Até 500 CCIs por lote. Não precisa deixar abas abertas. A execução pode consumir a cota do Cloudflare. Não emite nem paga boletos e não contorna restrições do portal.</p>
     {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
   </div>
   <div className="rounded-xl border p-4 space-y-3">
     <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Relatório progressivo</h3><span role="status">{phases[progress?.phase||'idle']||progress?.phase}</span></div>
     <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[['Solicitados',progress?.requested||0],['Processados',progress?.processed||0],['Confirmados',progress?.confirmed||0],['CCI atual',progress?.current||'—']].map(([label,value])=><div className="rounded-lg border p-3" key={label}><div className="text-xs opacity-70">{label}</div><strong className="text-lg">{value}</strong></div>)}</div>
     <progress className="w-full" value={pct} max={100}/><p className="text-sm">{pct}% percorrido • {progress?.message||'Nenhuma consulta iniciada.'}</p>
     {progress?.phase==='waiting'&&progress.nextRetryAt&&<p role="status" className="rounded-lg border border-amber-500/50 p-2 text-sm">Próxima tentativa prevista: <strong>{new Date(progress.nextRetryAt).toLocaleString('pt-BR')}</strong>. Nenhum CCI será marcado como consultado enquanto o motor estiver aguardando a cota.</p>}
     <div className="flex flex-wrap gap-2"><input aria-label="Filtrar imóveis e receitas" placeholder="Filtrar últimos registros" className="rounded-lg border px-3 py-2 bg-transparent" value={filter} onChange={e=>setFilter(e.target.value)}/><button type="button" disabled={!version||!progress?.id||busy} onClick={()=>void action(async()=>{const r=await flowTributosRequest('GET_REPORT');download(r.data,'FlowTributos-'+(r.data?.id||'relatorio')+'.json');})} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2"><Download size={16}/> Exportar relatório JSON</button></div>
     <div className="max-h-[30rem] overflow-auto space-y-2">{records.map(r=><details key={r.cci} className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">CCI {r.cci} • {r.state} • {r.total||'Total não informado'} • {r.debts?.length||0} linhas</summary><div className="grid grid-cols-2 gap-1 mt-2 text-sm">{Object.entries({...r.property,...r.summary}).map(([k,v])=><div key={k}><strong>{k}:</strong> {v}</div>)}</div><div className="overflow-auto"><table className="w-full text-xs mt-3"><thead><tr>{['DUAM','Exercício','Receita','Parcela','Vencimento','Valor débito','Desconto'].map(k=><th key={k} className="p-2 text-left">{k}</th>)}</tr></thead><tbody>{(r.debts||[]).map((d,i)=><tr key={i} className="border-t">{['DUAM','Exercício','Receita','Parcela','Vencimento','Valor débito','Desconto'].map(k=><td className="p-2" key={k}>{d[k]||'—'}</td>)}</tr>)}</tbody></table></div></details>)}</div>
     <p className="text-xs opacity-75">A prévia mostra até 30 registros recentes; a exportação inclui o último lote. A cobertura integral da grade ainda não é validada. Leituras parciais e falhas não equivalem a ausência de débitos. Nome e CPF/CNPJ não são extraídos por este motor. Os dados ficam na fila privada do usuário no Cloudflare; não há gravação automática nos processos ou no Firebase.</p>
   </div>
   <div className="rounded-xl border p-4"><h3 className="font-semibold mb-2">Log técnico • atualizado a cada 5 segundos</h3><pre className="rounded-lg bg-slate-950 text-emerald-100 p-3 text-xs whitespace-pre-wrap max-h-80 overflow-auto">{(progress?.logs||[]).map(e=>e.at+' | '+(e.cci?'CCI '+e.cci+' | ':'')+e.message+(e.details?' | '+JSON.stringify(e.details):'')).join('\n')||'Nenhuma ação registrada.'}</pre></div>
 </section>;
}
