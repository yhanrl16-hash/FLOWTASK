import React,{useState} from 'react';
import {APP_VERSION} from '../services/releaseNotes';

type Page='dashboard'|'processes'|'reports'|'audit'|'settings'|'installments'|'mine'|'overdue'|'approvals';
const convidado=[
 {id:'DEMO-001',type:'Distrato Bilateral',status:'Em conferência',stage:'Conferência',assignee:'Usuário área de convidados',deadline:'Exemplo',progress:45},
 {id:'DEMO-002',type:'Cancelamento Administrativo',status:'Em andamento',stage:'Análise',assignee:'Usuário área de convidados',deadline:'Exemplo',progress:70},
 {id:'DEMO-003',type:'Reaproveitamento de Crédito',status:'Concluído',stage:'Finalização',assignee:'Usuário área de convidados',deadline:'Exemplo',progress:100},
];
const pages:{key:Page;label:string;icon:string}[]=[
 {key:'dashboard',label:'Dashboard',icon:'▦'},
 {key:'processes',label:'Processos',icon:'▤'},
 {key:'reports',label:'Relatórios',icon:'▥'},
 {key:'installments',label:'Manutenção de parcelas',icon:'▧'},
 {key:'mine',label:'Minhas Tarefas',icon:'♙'},
 {key:'overdue',label:'Processos Vencidos',icon:'◷'},
 {key:'approvals',label:'Aguardando Aprovação',icon:'✓'},
 {key:'audit',label:'Auditoria',icon:'◷'},
 {key:'settings',label:'Configurações',icon:'⚙'},
];
export function GuestWorkspaceView({onLogin}:{onLogin:()=>void}){
 const [page,setPage]=useState<Page>('dashboard');
 const [search,setSearch]=useState('');
 const [selected,setSelected]=useState<string|null>(null);
 const [records,setRecords]=useState(convidado);
 const [history,setHistory]=useState<string[]>([]);
 const [newType,setNewType]=useState('Distrato Bilateral');
 const [creating,setCreating]=useState(false);
 const [installmentCount,setInstallmentCount]=useState(4);
 const [installmentTotal,setInstallmentTotal]=useState(1000);
 const [notice,setNotice]=useState('');
 const createExample=()=>{const id='DEMO-'+String(Date.now()).slice(-6);setRecords(old=>[...old,{id,type:newType,status:'Em conferência',stage:'Conferência',assignee:'Convidado',deadline:'Exemplo',progress:20}]);setHistory(old=>[id+' criado pelo convidado',...old]);setCreating(false);setPage('processes');setSelected(id);};
 const updateExample=(id:string,status:string)=>{setRecords(old=>old.map(x=>x.id===id?{...x,status,stage:status,progress:status==='Concluído'?100:60}:x));setHistory(old=>[id+' movido para '+status,...old]);};
 const deleteExample=(id:string)=>{setRecords(old=>old.filter(x=>x.id!==id));setHistory(old=>[id+' excluído na área de convidados',...old]);setSelected(null);};
 const resetDemo=()=>{setRecords(convidado);setHistory([]);setSelected(null);setNotice('Área de convidados reiniciada. Nenhum dado oficial foi alterado.');};

 const filtered=records.filter(p=>[p.id,p.type,p.status,p.stage].join(' ').toLowerCase().includes(search.toLowerCase()));
 return <div className="flex min-h-screen bg-[#f4f6fa] text-slate-900">
  <aside className="hidden w-60 shrink-0 flex-col bg-[#152641] text-white md:flex">
   <div className="border-b border-white/10 px-6 py-6 text-xl font-extrabold tracking-wide">🔷 FLOWTASK</div>
   <div className="px-5 pt-4 text-[11px] font-semibold uppercase tracking-wider text-indigo-200">Área de convidados</div>
   <nav className="mt-4 space-y-1 px-3">{pages.map(item=><button key={item.key} onClick={()=>{setPage(item.key);setSelected(null);}} className={`flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold transition ${page===item.key?'bg-indigo-600 text-white':'text-slate-300 hover:bg-white/10'}`}><span className="text-lg">{item.icon}</span>{item.label}</button>)}</nav>
   <div className="mt-auto space-y-2 px-5 pb-6 text-xs text-slate-300"><p>v{APP_VERSION}</p><p>© 2026 FLOWTASK</p><p>Simulação interativa e isolada</p></div>
  </aside>
  <div className="flex min-w-0 flex-1 flex-col">
   <header className="flex flex-wrap items-center gap-3 border-b bg-white px-5 py-3 shadow-sm">
    <strong className="text-indigo-800 md:hidden">FLOWTASK</strong>
    <input aria-label="Pesquisar exemplos" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Pesquisar processos de área de convidados..." className="min-w-[170px] flex-1 rounded-lg border border-slate-200 px-4 py-2 text-sm outline-indigo-500"/>
    <span className="rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">ACESSO LIVRE</span>
    <button onClick={onLogin} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Entrar</button>
   </header>
   <nav className="flex gap-1 overflow-x-auto border-b bg-white p-2 md:hidden">{pages.map(item=><button key={item.key} onClick={()=>{setPage(item.key);setSelected(null);}} className={`whitespace-nowrap rounded px-3 py-2 text-xs ${page===item.key?'bg-indigo-600 text-white':'text-slate-700'}`}>{item.label}</button>)}</nav>
   <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-5 md:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">{pages.find(p=>p.key===page)?.label}</h1><p className="mt-1 text-sm text-slate-500">Visualização ilustrativa do FLOWTASK — nenhum dado real é exibido.</p></div><div className="flex gap-2"><button onClick={resetDemo} className="rounded-lg border bg-white px-3 py-2 text-sm">Reiniciar convidado</button><button onClick={()=>setCreating(true)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white">+ Nova Tarefa</button></div></div>
    <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"><strong>Ambiente público seguro:</strong> os dados abaixo são criados exclusivamente para área de convidados. CPF, CNPJ, nomes de clientes, números reais de processos, contratos, documentos, planilhas e valores financeiros não são carregados. Criação, edição e exclusão de exemplos funcionam apenas nesta sessão, sem gravar dados no Firestore, Sheets ou sistema oficial.</div>
    {page==='dashboard'&&<>
     <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[{label:'Total de processos',value:'03'},{label:'Em conferência',value:'01'},{label:'Em andamento',value:'01'},{label:'Concluídos',value:'01'}].map(x=><div key={x.label} className="rounded-xl border bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">{x.label}</p><p className="mt-3 text-3xl font-extrabold text-indigo-700">{x.value}</p><p className="mt-1 text-xs text-slate-400">Dados fictícios</p></div>)}</div>
     <div className="rounded-xl border bg-white p-5 shadow-sm"><h2 className="mb-4 text-lg font-bold">Visão geral dos processos</h2><div className="grid gap-3 md:grid-cols-3">{records.map(p=><button key={p.id} onClick={()=>{setPage('processes');setSelected(p.id);}} className="rounded-xl border p-4 text-left hover:border-indigo-400"><p className="text-xs font-semibold text-indigo-600">{p.id}</p><p className="mt-2 font-semibold">{p.type}</p><p className="mt-2 text-sm text-slate-500">{p.status}</p><div className="mt-3 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-indigo-600" style={{width:p.progress+'%'}}/></div></button>)}</div></div>
    </>}
    {page==='processes'&&<div className="overflow-hidden rounded-xl border bg-white shadow-sm"><div className="border-b p-5 text-lg font-bold">Processos de área de convidados</div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr>{['Processo','Tipo','Cliente','Status','Responsável','Ação'].map(h=><th key={h} className="p-4">{h}</th>)}</tr></thead><tbody>{filtered.map(p=><tr key={p.id} className="border-t"><td className="p-4 font-semibold text-indigo-700">{p.id}</td><td className="p-4">{p.type}</td><td className="p-4 text-slate-400">Dado sigiloso oculto</td><td className="p-4">{p.status}</td><td className="p-4">{p.assignee}</td><td className="p-4"><button className="font-semibold text-indigo-700" onClick={()=>setSelected(selected===p.id?null:p.id)}>Visualizar</button></td></tr>)}</tbody></table></div>{filtered.length===0&&<p className="p-5 text-sm text-slate-500">Nenhum exemplo encontrado.</p>}</div>}
    {page==='processes'&&selected&&<div className="rounded-xl border bg-white p-5 shadow-sm"><h2 className="font-bold">Detalhes ilustrativos — {selected}</h2><p className="mt-2 text-sm text-slate-600">{records.find(p=>p.id===selected)?.type} · {convidado.find(p=>p.id===selected)?.status}</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{['Nome do cliente: ••••••••','CPF/CNPJ: •••.•••.•••-••','Contrato: ••••••••','Valores financeiros: R$ •••••','Documentos: acesso restrito','Histórico real: acesso restrito'].map(x=><p key={x} className="rounded-lg bg-slate-50 p-3 text-sm">{x}</p>)}</div><div className="mt-4 flex flex-wrap gap-3"><select aria-label="Alterar situação do exemplo" className="rounded-lg border p-2 text-sm" value={records.find(p=>p.id===selected)?.status||''} onChange={e=>updateExample(selected,e.target.value)}>{['Em conferência','Em andamento','Aguardando aprovação','Concluído','Vencido'].map(x=><option key={x}>{x}</option>)}</select><button onClick={()=>deleteExample(selected)} className="rounded-lg border border-rose-300 px-4 py-2 text-sm text-rose-700">Excluir exemplo</button></div><p className="mt-4 text-xs text-slate-500">Alterações somente em memória; nenhuma gravação nos dados reais.</p></div>}
    {page==='reports'&&<div className="rounded-xl border bg-white p-6 shadow-sm"><h2 className="font-bold">Relatórios ilustrativos</h2><div className="mt-4 grid gap-3 sm:grid-cols-3">{records.map(p=><div key={p.id} className="rounded-lg border p-4"><p className="text-sm font-semibold">{p.type}</p><p className="mt-2 text-2xl font-bold text-indigo-700">01</p><p className="text-xs text-slate-500">Quantidade fictícia</p></div>)}</div><p className="mt-4 text-sm text-slate-500">Exportação de dados desativada no modo público.</p></div>}
    {page==='audit'&&<div className="rounded-xl border bg-white p-6 shadow-sm"><h2 className="font-bold">Auditoria</h2><p className="mt-3 text-sm text-slate-600">O histórico real de movimentações e exclusões é confidencial. Esta seção não consulta os registros de auditoria do Firestore.</p><div className="mt-3 space-y-2">{(history.length?history:['DEMO-001 · Exemplo de movimentação fictícia']).map((h,i)=><p key={i} className="rounded-lg bg-slate-50 p-4 text-sm">{h}</p>)}</div></div>}
    {page==='installments'&&<div className="rounded-xl border bg-white p-6 shadow-sm"><h2 className="text-lg font-bold">Simulação de manutenção de parcelas</h2><div className="mt-4 flex flex-wrap gap-4"><label className="text-sm">Montante fictício (R$)<input type="number" min="0" value={installmentTotal} onChange={e=>setInstallmentTotal(Number(e.target.value))} className="ml-2 w-32 rounded border p-2"/></label><label className="text-sm">Parcelas<input type="number" min="1" max="120" value={installmentCount} onChange={e=>setInstallmentCount(Math.max(1,Math.min(120,Number(e.target.value)||1)))} className="ml-2 w-20 rounded border p-2"/></label></div><div className="mt-4 space-y-2">{Array.from({length:installmentCount},(_,i)=><p key={i} className="rounded-lg bg-slate-50 p-3 text-sm">Parcela {i+1}: R$ {(Math.floor(installmentTotal*100/installmentCount)+(i<Math.round(installmentTotal*100)%installmentCount?1:0))/100}</p>)}</div></div>}
    {(page==='mine'||page==='overdue'||page==='approvals')&&<div className="rounded-xl border bg-white p-5 shadow-sm">{records.filter(x=>page==='mine'||(page==='overdue'?x.status==='Vencido':x.status==='Aguardando aprovação')).map(x=><button key={x.id} onClick={()=>{setPage('processes');setSelected(x.id)}} className="mb-2 block w-full rounded-lg border p-3 text-left text-sm">{x.id} · {x.type} · {x.status}</button>)}</div>}
    {page==='settings'&&<div className="rounded-xl border bg-white p-6 shadow-sm"><h2 className="font-bold">Configurações</h2><p className="mt-3 text-sm text-slate-600">As configurações administrativas, permissões, usuários, departamentos e integrações estão disponíveis somente após autenticação autorizada.</p><button onClick={onLogin} className="mt-5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-bold text-white">Entrar com conta autorizada</button></div>}
    {notice&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm">{notice}</p>}
    {creating&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"><div role="dialog" aria-modal="true" className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"><h2 className="text-xl font-bold">Nova tarefa fictícia</h2><p className="mt-2 text-sm text-slate-500">Não será salva no sistema oficial.</p><select className="mt-4 w-full rounded-lg border p-3" value={newType} onChange={e=>setNewType(e.target.value)}>{['Distrato Bilateral','Distrato Unilateral','Cancelamento Administrativo','Reaproveitamento de Crédito'].map(x=><option key={x}>{x}</option>)}</select><div className="mt-5 flex justify-end gap-2"><button className="rounded-lg border px-4 py-2" onClick={()=>setCreating(false)}>Cancelar</button><button className="rounded-lg bg-indigo-700 px-4 py-2 text-white" onClick={createExample}>Criar</button></div></div></div>}
   </main>
   <footer className="border-t bg-white px-5 py-4 text-center text-xs text-slate-500"><p className="font-semibold">FLOWTASK — Inteligência, inovação e eficiência na gestão de processos.</p><p>© 2026 Yhan Lopes. Todos os direitos reservados sobre os elementos de sua titularidade.</p></footer>
  </div>
 </div>;
}
