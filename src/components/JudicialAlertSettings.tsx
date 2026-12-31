import {JudicialRealTest} from './JudicialRealTest';
import {watchJudicialQueue,gmailPanel,previewJudicial,type JudicialPreview} from '../services/judicialGmail';
import {useEffect,useState} from 'react';
import manifest from '../../apps-script/appsscript.json';

const labels={to:'Para',cc:'CC',bcc:'CCO'};
type Route=Record<keyof typeof labels,string>;
type Config={minute:number;frequency:"daily"|"once";startDate:string;enabled:boolean;hour:number;subject:string;instructions:string;routes:Record<number,Route>};
type SavedRoute=Record<keyof Route,string[]>;
type Log={at:number;day:number;route:SavedRoute;status:string;reference:string};
type Data={manualSelection?:number;realTest?:number;protocol?:number;sender:string;registered:boolean;pending:boolean;quota?:number;at?:number;state?:string;ready:boolean;users:string[];history:Log[];config:null|Omit<Config,'routes'>&{routes:Record<number,SavedRoute>}};
const defaults:Config={minute:0,frequency:"daily",startDate:"",enabled:false,hour:8,subject:'Pagamento Judicial Pendente',instructions:'',routes:{10:{to:'',cc:'',bcc:''}}};
const formatDay=(d:string)=>d.split('-').reverse().join('/');
const term=(n:number)=>n===0?'Vence hoje':n===1?'Falta 1 dia':n<0?'Vencido há '+(-n)+(n===-1?' dia':' dias'):'Faltam '+n+' dias';
const pad=(n:number)=>String(n).padStart(2,'0');
const input='block w-full rounded-lg border border-slate-300 bg-white text-slate-900 p-2 mt-1';
const button='rounded-lg border px-3 py-2 font-semibold disabled:opacity-50';

export function alertError(e:{code?:string;message?:string}){
  if(e.code==='permission-denied') return 'Confira o perfil de administrador e se as regras do Firestore para flowtaskGmail já foram publicadas.';
  if(e.code==='unauthenticated') return 'Entre novamente com uma conta verificada.';
  if(!e.code&&e.message) return e.message;
  return 'Não foi possível consultar o Firestore. Verifique a conexão e atualize antes de repetir a operação.';
}

export function QueueConfirmation({count}:{count:number}){
  if(!count)return null;
  return <div role="status" className="rounded-lg border border-emerald-600 bg-emerald-50 p-3 text-emerald-950">
    <label className="flex items-center gap-2 font-bold">
      <input type="checkbox" checked readOnly aria-disabled="true" onClick={event=>event.preventDefault()} className="size-5 accent-emerald-700"/>
      Seleção confirmada e programada para envio
    </label>
    <p>{count} parcela(s) na fila para a próxima verificação. A rotina revalida os dados antes do envio. Confira o resultado no histórico.</p>
  </div>;
}

export function JudicialAlertSettings(){
  const [draft,setDraft]=useState(defaults);
  const [data,setData]=useState<Data>();
  const [preview,setPreview]=useState<JudicialPreview>();
  const [selected,setSelected]=useState<string[]>([]);
  const chosen=preview?.groups.map(group=>group.filter(i=>selected.includes(i.id))).filter(group=>group.length)??[];
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [confirmed,setConfirmed]=useState<string[]>([]);
  useEffect(()=>{
    setConfirmed([]);
    if(!data?.pending)return;
    return watchJudicialQueue(setConfirmed,message=>{
      setConfirmed([]);
      setData(current=>current&&{...current,pending:false});
      setNotice(message);
    });
  },[data?.pending]);
  async function copy(kind:string){
    try{
      let content=JSON.stringify(manifest,null,2);
      if(kind==='Código.gs'){
        const response=await fetch('/flowtask-gmail.gs.txt',{cache:'no-store'});
        content=await response.text();
        if(!response.ok||!content.includes('function instalarFlowtask()')) throw Error();
      }
      await navigator.clipboard.writeText(content);
      setNotice(kind+' copiado.');
    }catch{setNotice('Falha ao copiar. Abra os arquivos pelos links do painel.');}
  }
  async function run(action:string,day=10){
    if(busy)return;
    if(action==='manual'){
      if(!preview?.canSend||!chosen.length||dirty)return;
      const summary=chosen.map(group=>{
        const r=group[0].route;
        return [group.map(i=>[i.number,i.client,i.property,i.row.purpose,formatDay(i.row.date),term(i.row.days)].join(' • ')).join('\n'),
          'Para: '+r.to.join(', '),'CC: '+(r.cc.join(', ')||'—'),'CCO: '+(r.bcc.join(', ')||'—')].join('\n');
      }).join('\n\n');
      if(!window.confirm('Confirmar o envio de '+chosen.length+' e-mail(s) oficiais? Mesmo quem já recebeu um aviso poderá recebê-lo novamente.\n\n'+summary))return;
    }
    if(action==='test'){
      const {to,cc,bcc}=draft.routes[day];
      if(!to.trim()){setNotice('Informe o destinatário em Para.');return;}
      if(!window.confirm(['Agendar para a próxima verificação um e-mail de teste com dados fictícios?', 'Prazo de '+day+' dia(s)', 'Para: '+to,'CC: '+(cc||'—'),'CCO: '+(bcc||'—'),'O corpo é igual ao do aviso oficial. Apenas o assunto identifica o teste com [TESTE]. O teste usa os campos atuais e não altera o envio automático.'].join('\n'))) return;
    }
    try{
      setBusy(true);
      setNotice('');
      if(action==='preview'){
        setPreview(undefined);
        setSelected([]);
        setPreview(await previewJudicial());
        return;
      }
      const next=await gmailPanel(action,draft,day,preview?{...preview,groups:chosen}:undefined) as Data;
      if(action==='manual')setNotice('Envio solicitado. Acompanhe a confirmação no histórico.');
      setSelected([]);
      if(action==='test') setNotice('Teste solicitado. Confira o histórico após a próxima execução.');
      if(action==='save'||action==='disable') setNotice('Configuração salva no Firestore.');
      setData(next);
      if(['read','save','disable'].includes(action) && next.config){
        const routes:Config['routes']={};
        for(const [days,r] of Object.entries(next.config.routes)) routes[Number(days)]={to:r.to.join(', '),cc:r.cc.join(', '),bcc:r.bcc.join(', ')};
        setDraft({...defaults,...next.config,routes});setDirty(false);
      }
      if(['read','save','disable'].includes(action)){
        setPreview(undefined);
        setPreview(await previewJudicial());
      }
    }catch(e:any){
      setNotice(alertError(e));
    }finally{setBusy(false);}
  }
  return <section className="rounded-xl border p-4 text-sm space-y-3">
    <h2 className="font-bold text-lg">Automações • Pagamentos judiciais pelo Gmail</h2>
    <p>Aviso de extrema importância para a primeira parcela de cada obrigação sem número de pagamento, mesmo antes da aprovação. A configuração vale para toda a empresa.</p>
    {!data && <button type="button" className={button} disabled={busy} onClick={()=>run('read')}>Configurar alertas por e-mail</button>}
    <details className="rounded-lg border p-3 space-y-2">
      <summary className="font-semibold cursor-pointer">Conectar conta Google • instalação única</summary>
      <ol className="list-decimal pl-5 space-y-2">
        <li>Abra a configuração com a conta Google administradora que executará a automação. No Gmail dessa conta, confirme flowtask.admin@gmail.com em “Enviar e-mail como” antes de instalar. Preencha Para e salve com o envio desligado.</li>
        <li>Com a mesma conta, abra um <a className="underline" target="_blank" rel="noreferrer" href="https://script.google.com/home/projects/create">projeto privado no Apps Script</a>. A conta precisa de acesso de leitura e gravação ao Firestore do projeto. Não compartilhe nem publique o script na web.</li>
        <li>Nas configurações do projeto, exiba o arquivo appsscript.json. No editor, substitua seu conteúdo pelo manifesto abaixo.</li>
        <li>Substitua o conteúdo de Código.gs pelo código abaixo. Salve, selecione <strong>instalarFlowtask</strong>, execute e autorize. A instalação não envia mensagens.</li>
        <li>Atualize o painel, faça um teste e confira o histórico antes de ativar o envio automático.</li>
      </ol>
      <div className="flex flex-wrap gap-2">
        {['appsscript.json','Código.gs'].map(k=><button key={k} className={button} type="button" onClick={()=>copy(k)}>Copiar {k}</button>)}
        <a className={button} href="/flowtask-gmail.gs.txt" download="Codigo.gs">Baixar código</a>
        <a className={button} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(manifest,null,2))} download="appsscript.json">Baixar manifesto</a>
      </div>
    </details>
    {data?.registered&&<JudicialRealTest ready={data.ready&&data.realTest===1&&!busy} queued={data.pending}
      onQueued={()=>{setData({...data,pending:true});setSelected([]);setNotice('');}}/>}
    {data && <fieldset onChange={()=>{setDirty(true);setSelected([]);}} disabled={busy} className="space-y-4">
      <p className="font-semibold">{data.config?.enabled?'Envio ativo':'Envio desativado'} • Horário de Araguaína</p>
      <div className="rounded-lg border p-3 space-y-2">
        <p><strong>Conta da automação</strong> {data.sender}</p>
        <p><strong>Remetente previsto</strong> FLOWTASK | Não Responda &lt;flowtask.admin@gmail.com&gt;</p>
        <p>Confirme o endereço no Gmail e atualize o manifesto e o Código.gs antes de testar.</p>
        <p>{data.ready?data.state:'Sem conexão recente com o Apps Script'} • Cota restante na última consulta {data.quota??'—'} destinatários</p>
        <p>Última execução {data.at?new Date(data.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'}):'aguardando instalação'}</p>
        {!data.ready&&<p>Salve os destinatários com o envio desligado e siga as instruções em Conectar conta Google.</p>}
        {data.pending&&<p role="status">Solicitação na fila. A rotina atualizada verifica a cada minuto. A solicitação expira em 15 minutos.</p>}
        <button type="button" className={button} onClick={()=>run('refresh')}>Atualizar conexão e histórico</button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label><input type="checkbox" checked={draft.enabled} disabled={!data.ready||data.protocol!==2} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Ativar envio automático</label>
        <label>Frequência<select className={input} value={draft.frequency} onChange={e=>setDraft({...draft,frequency:e.target.value as Config['frequency']})}>
          <option value="daily">Diariamente</option><option value="once">Uma única vez</option>
        </select></label>
        <label>{draft.frequency==='once'?'Data do envio':'A partir de (opcional)'}
          <input className={input} type="date" value={draft.startDate} onChange={e=>setDraft({...draft,startDate:e.target.value})}/></label>
        <label>Horário de Araguaína<input className={input} type="time" step={60} value={pad(draft.hour)+':'+pad(draft.minute)}
          onChange={e=>{if(e.target.value){const [hour,minute]=e.target.value.split(':').map(Number);setDraft({...draft,hour,minute});}}}/></label>
      </div>
      <p>O envio ocorre na primeira verificação a partir do horário escolhido. O Google pode atrasar a execução.</p>
      {data.protocol!==2&&<p role="status">Atualize o Código.gs e execute instalarFlowtask para habilitar a agenda por minuto e o envio imediato.</p>}
      <section className="space-y-3 rounded-xl border p-3" onChange={e=>e.stopPropagation()}>
        <h3 className="font-bold">Acordos judiciais sem número de processo de pagamento</h3>
        {data.manualSelection!==1&&<p>Atualize o Apps Script e aguarde a próxima verificação para liberar a seleção manual.</p>}
        <p>Selecione as primeiras parcelas sem número de pagamento, com ou sem aprovação, em qualquer prazo. Inclui vencidos e permite reenviar avisos. O limite de 10 dias vale apenas para a agenda automática.</p>
        <p>Datas diferentes seguem no mesmo e-mail quando Para, CC e CCO coincidem. Reenvios opcionais respeitam os dias e destinatários configurados.</p>
        {dirty&&<p>A lista usa a configuração salva. Salve as alterações antes de enviar.</p>}
        <button type="button" className={button} onClick={()=>run('preview')}>Atualizar lista</button>
        <button type="button" className={button+' ml-2 bg-indigo-700 text-white'} disabled={!preview?.canSend||!chosen.length||data.manualSelection!==1||!data.ready||data.pending||data.protocol!==2||dirty} onClick={()=>run('manual')}>Enviar agora</button>
        <p>Marque os processos desejados. Após confirmação, a rotina revalida a lista na próxima execução, mesmo com o automático desligado. A prévia vale por 5 minutos.</p>
        <QueueConfirmation count={confirmed.length}/>
        {preview&&<>
          <p className="font-semibold">{preview.total} processo(s) • {preview.review.length} somente para consulta • {preview.groups.flat().length} parcela(s) apta(s) • {data.pending?'Aguardando processamento':selected.length+' selecionada(s) • '+chosen.length+' e-mail(s)'} • Consulta em {new Date(preview.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})}</p>
          {!preview.canSend&&<p>Para enviar, use a conta vinculada e salve os destinatários.</p>}
          {preview.review.length>0&&<div className="rounded-lg border p-3">
            <strong>Somente consulta • {preview.review.length}</strong>
            <div className="max-h-64 overflow-auto divide-y">
              {preview.review.map(item=><div key={item.id} className="py-2 break-words">
                <strong>{item.number||'Sem identificação'}</strong> • {item.client}<br/>{item.property}<br/>
                <span className="font-semibold">{item.reason}</span>
              </div>)}
            </div>
          </div>}
          {!preview.groups.length&&<p>Nenhuma parcela apta para envio agora.</p>}
          {preview.groups.map((group,i)=><div key={group[0].group} className="rounded-lg border p-3 space-y-2 break-words">
            <strong>Grupo {i+1} • {group.length} parcela(s)</strong>
            <p>Para {group[0].route.to.join(', ')||'—'} | CC {group[0].route.cc.join(', ')||'—'} | CCO {group[0].route.bcc.join(', ')||'—'}</p>
            {group.map(({id,number,row,client,property})=><label key={id} className="grid gap-1 border-t pt-2 md:grid-cols-3">
              <span><input type="checkbox" className={confirmed.includes(id)?"accent-emerald-700":"accent-indigo-700"} disabled={!preview.canSend||dirty||data.pending} checked={data.pending?confirmed.includes(id):selected.includes(id)} onChange={e=>setSelected(e.target.checked?[...selected,id]:selected.filter(key=>key!==id))}/> <strong>{number} • {row.parcel}</strong> {confirmed.includes(id)&&<strong className="text-emerald-700">Na fila • </strong>} {client}<br/>{property}</span><span>{row.purpose} • {row.approved?'Aprovado':'A conferir'}</span>
              <span>{formatDay(row.date)} • {term(row.days)}</span>
            </label>)}
          </div>)}
        </>}
      </section>
      <label className="block">Assunto após o aviso de extrema importância<input className={input} maxLength={100} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
      <label className="block">Orientações adicionais no corpo do e-mail<textarea className={input} maxLength={1500} value={draft.instructions} onChange={e=>setDraft({...draft,instructions:e.target.value})}/></label>
      <p>Separe os endereços por vírgula. Para é obrigatório. Os reenvios começam com uma cópia dos destinatários de 10 dias e podem ser ajustados individualmente.</p>
      <p>Cada endereço em Para, CC ou CCO consome cota. O teste usa dados fictícios e funciona mesmo com a automação desligada. Confira os destinatários antes de confirmar.</p>
      <datalist id="judicial-users">{data.users.map(u=><option key={u} value={u}/>)}</datalist>
      {[10,7,5,3,1].map(day=>{
        const route=draft.routes[day];
        return <div key={day} className="rounded-lg border p-3 space-y-2">
          <label className="font-semibold"><input type="checkbox" disabled={day===10} checked={!!route} onChange={e=>{
            const routes={...draft.routes};
            if(e.target.checked) routes[day]={...routes[10]};
            else delete routes[day];
            setDraft({...draft,routes});
          }}/> {day===10?'Alerta inicial • até':'Reenvio •'} {day} {day===1?'dia':'dias'} antes</label>
          {route && <><div className="grid gap-3 lg:grid-cols-3">{(Object.keys(labels) as (keyof Route)[]).map(field=>
            <label key={field}>{labels[field]}<input type="email" multiple list="judicial-users" className={input} value={route[field]} onChange={e=>setDraft({...draft,routes:{...draft.routes,[day]:{...route,[field]:e.target.value}}})}/></label>)}</div>
            <button type="button" className={button} disabled={!data.ready||data.pending} onClick={()=>run('test',day)}>Enviar e-mail de teste</button></>}
        </div>;
      })}
      <button type="button" className={button+' bg-indigo-700 text-white'} onClick={()=>run('save')}>Salvar alertas</button>
      {data.config?.enabled && <button type="button" className={button} onClick={()=>run('disable')}>Desativar agora</button>}
      <details><summary>Histórico dos últimos 30 envios</summary>
        {data.history.length===0 && <p>Nenhuma tentativa registrada.</p>}
        {data.history.map((item,i)=><div className="border-b py-2 break-words" key={i}>
          <strong>{item.status}</strong> • {new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})} • {item.reference}
          <p>{item.reference==='Teste real cancelado'
            ? (item.route.to.length?'Destino previsto • '+item.route.to.join(', '):'Destinatário não registrado')
            : <>Para {item.route.to.join(', ')||'—'} | CC {item.route.cc.join(', ')||'—'} | CCO {item.route.bcc.join(', ')||'—'}</>}</p>
        </div>)}
      </details>
    </fieldset>}
    <p role="status">{busy?'Aguarde…':notice}</p>
  </section>;
}
