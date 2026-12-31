import {ScheduledJudicialEmails} from './ScheduledJudicialEmails';
import {JudicialRealTest} from './JudicialRealTest';
import {settings} from "../../functions/judicialMail.cjs";
import {watchScheduleConnection,scheduleTime,watchSchedule,watchJudicialQueue,gmailPanel,previewJudicial,type JudicialPreview} from '../services/judicialGmail';
import {CalendarDays,CalendarClock,Mail,History,Plug,FlaskConical,RefreshCw,Search} from 'lucide-react';
import {useEffect,useRef,useState} from 'react';
import manifest from '../../apps-script/appsscript.json';

const labels={to:'Para',cc:'CC',bcc:'CCO'};
type Route=Record<keyof typeof labels,string>;
type Config={minute:number;frequency:"daily"|"once";startDate:string;enabled:boolean;hour:number;subject:string;instructions:string;routes:Record<number,Route>};
type SavedRoute=Record<keyof Route,string[]>;
type Log={at:number;day:number;route:SavedRoute;status:string;reference:string};
type Data={viewer?:string;scheduledSelection?:number;manualSelection?:number;realTest?:number;protocol?:number;sender:string;registered:boolean;pending:boolean;quota?:number;at?:number;state?:string;ready:boolean;users:string[];history:Log[];config:null|Omit<Config,'routes'>&{schedule?:{keys:string[];id:string};routes:Record<number,SavedRoute>}};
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
      Seleção confirmada e programada para envio imediato
    </label>
    <p>{count} parcela(s) na fila para a próxima verificação. A rotina revalida os dados antes do envio. Confira o resultado no histórico.</p>
  </div>;
}

export function ScheduledConfirmation({date,time,count}:{date:string;time:string;count:number}){
  return <div role="status" className="rounded-lg border border-emerald-600 bg-emerald-50 p-3 text-emerald-950">
    <label className="flex items-center gap-2 font-bold">
      <input type="checkbox" checked readOnly aria-disabled="true" onClick={e=>e.preventDefault()} className="size-5 accent-emerald-700"/>
      Seleção confirmada e programada para {formatDay(date)} às {time} (Araguaína)
    </label>
    <p>{count} parcela(s) salvas. A rotina confere os dados novamente antes de enviar.</p>
  </div>;
}

type Health=Pick<Data,'pending'|'ready'|'protocol'|'scheduledSelection'|'state'|'quota'|'at'>;
export function inTenMinutes(now=Date.now()){
  const local=new Intl.DateTimeFormat('en-GB',{
    timeZone:'America/Araguaina',year:'numeric',month:'2-digit',day:'2-digit',
    hourCycle:'h23',hour:'2-digit',minute:'2-digit'
  }).formatToParts(new Date(now+600000));
  const {year,month,day,hour,minute}=Object.fromEntries(local.map(part=>[part.type,part.value]));
  return {startDate:[year,month,day].join('-'),hour:Number(hour),minute:Number(minute)};
}

export function scheduleBlock(data:Health,at:number,previewAt:number,now:number){
  if(!(at>now))return 'Escolha uma data e um horário futuros em Araguaína.';
  if(!data.ready||!data.at||now-data.at>=1200000)return 'Sem conexão recente. Verifique a conta e a execução do Apps Script.';
  if(data.protocol!==2||data.scheduledSelection!==1)return 'Atualize Código.gs e execute instalarFlowtask para agendar a seleção.';
  if(data.pending)return 'Há uma solicitação na fila. Aguarde o processamento e atualize a conexão.';
  if(data.quota===0)return 'Cota de envio esgotada. Aguarde a renovação da cota.';
  if(data.state!=='Conectado'||!data.quota)return 'Verifique o estado da automação e a cota de envio no Apps Script.';
  if(now-previewAt>300000)return 'A consulta venceu. Atualize a lista para revalidar as parcelas marcadas.';
  return '';
}

export function retainSelected(ids:string[],groups:{id:string}[][]){
  const eligible=new Set(groups.flat().map(item=>item.id));
  return ids.filter(id=>eligible.has(id));
}

const mailPages=[
  ['agenda','Programação',CalendarClock],['content','Mensagem e destinatários',Mail],
  ['scheduled','Programados',CalendarDays],['tests','Testes',FlaskConical],['history','Histórico',History],['connection','Conexão',Plug]
] as const;
type MailPage=typeof mailPages[number][0];

export function JudicialAlertSettings({workspace=false}:{workspace?:boolean}={}){
  const [page,setPage]=useState<MailPage>('agenda');
  const [search,setSearch]=useState('');
  const opened=useRef(false);
  useEffect(()=>{
    if(workspace&&!opened.current){opened.current=true;void run('read');}
  },[workspace]);
  const [draft,setDraft]=useState(defaults);
  const [data,setData]=useState<Data>();
  const [preview,setPreview]=useState<JudicialPreview>();
  const [selected,setSelected]=useState<string[]>([]);
  const chosen=preview?.groups.map(group=>group.filter(i=>selected.includes(i.id))).filter(group=>group.length)??[];
  const [dirty,setDirty]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const historyKey=data?.viewer?'flowtask:mail:history:'+data.viewer:'';
  const [cutoff,setCutoff]=useState(0);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    try{setCutoff(historyKey?Number(localStorage.getItem(historyKey))||0:0);}
    catch{setStorageError(true);}
  },[historyKey]);
  const logs=data?.history.filter(log=>log.at>cutoff)??[];
  function clearHistory(restore=false){
    if(!historyKey||(!restore&&!window.confirm('Limpar o histórico visível nesta conta e neste navegador? Os agendamentos e os registros que evitam reenvios serão mantidos.')))return;
    const value=restore?0:Math.max(cutoff,...logs.map(log=>log.at));
    try{
      if(restore)localStorage.removeItem(historyKey);
      else localStorage.setItem(historyKey,String(value));
      setCutoff(value);
      setStorageError(false);
    }catch{setStorageError(true);}
  }
  const saved=data?.config;
  const schedule=saved?.enabled?saved.schedule:undefined;
  const [verified,setVerified]=useState('');
  useEffect(()=>{
    setVerified('');
    if(!schedule||!saved)return;
    return watchSchedule(schedule.id,scheduleTime(saved),ok=>setVerified(ok?schedule.id:''));
  },[saved,schedule]);
  const scheduled=schedule&&verified===schedule.id?schedule.keys:[];
  const missing=preview?scheduled.filter(key=>!preview.groups.some(group=>group.some(item=>item.id===key))).length:0;
  const picking=draft.enabled&&draft.frequency==='once'&&chosen.length>0;
  const [clock,setClock]=useState(Date.now);
  const sender=picking?data?.sender:undefined;
  useEffect(()=>{
    if(!sender)return;
    setClock(Date.now());
    const timer=setInterval(()=>setClock(Date.now()),1000);
    const stop=watchScheduleConnection(sender,health=>setData(previous=>previous?.sender===sender?{...previous,...health}:previous));
    return ()=>{clearInterval(timer);stop();};
  },[sender]);
  const blocked=picking&&data&&preview?scheduleBlock(data,scheduleTime(draft),preview.at,clock):'';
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
        if(!response.ok||!content.includes('function instalarFlowtask()')||!content.includes('scheduledSelection')) throw Error();
      }
      await navigator.clipboard.writeText(content);
      setNotice(kind+' copiado.');
    }catch{setNotice('Falha ao copiar. Abra os arquivos pelos links do painel.');}
  }
  async function run(action:string,day=10){
    if(busy)return;
    if(action==='save'){
      try{
        if(picking){
          const routes:Record<number,SavedRoute>=settings(draft).routes;
          const items=chosen.flat().map(item=>{
            const days=Math.round((Date.parse(item.row.date)-Date.parse(draft.startDate))/86400000);
            const r=routes[days]||routes[10];
            return [item.number,item.property,item.row.purpose,term(days),'Para '+r.to.join(', '),
              'CC '+(r.cc.join(', ')||'—'),'CCO '+(r.bcc.join(', ')||'—')].join(' • ');
          });
          if(!window.confirm(['Substituir a agenda atual e enviar somente as parcelas abaixo em '+formatDay(draft.startDate)+' às '+pad(draft.hour)+':'+pad(draft.minute)+' (Araguaína)?',
            'Inclui prazos fora de 10 dias e avisos já enviados.',...items].join('\n')))return;
        }else if(schedule||selected.length||(draft.enabled&&draft.frequency==='once')){
          const summary=draft.enabled?'A agenda usará todos os pagamentos aptos de 0 a 10 dias, sem seleção individual.':'O envio automático ficará desativado.';
          if(!window.confirm('Substituir a programação atual? '+summary))return;
        }
      }catch(e:any){setNotice(alertError(e));return;}
    }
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
      if(action==='preview'||action==='refresh'){
        if(action==='refresh')setData(await gmailPanel('refresh',draft,day) as Data);
        if(action==='preview'||selected.length){
          const fresh=await previewJudicial();
          const kept=fresh.canSend?retainSelected(selected,fresh.groups):[];
          setPreview(fresh);
          setSelected(kept);
          const removed=selected.length-kept.length;
          if(removed)setNotice(removed+' parcela(s) removidas após a atualização. Confira os dados antes de confirmar.');
          else if(kept.length)setNotice('Seleção preservada. Confira as parcelas antes de confirmar.');
        }
        return;
      }
      const next=await gmailPanel(action,draft,day,preview?{...preview,groups:chosen}:undefined) as Data;
      if(action==='manual')setNotice('Envio solicitado. Acompanhe a confirmação no histórico.');
      if(action!=='test'||!workspace)setSelected([]);
      if(action==='test') setNotice('Teste solicitado. Confira o histórico após a próxima execução.');
      if(action==='save'||action==='disable') setNotice('Configuração salva.');
      setData(next);
      if(['read','save','disable'].includes(action) && next.config){
        const routes:Config['routes']={};
        for(const [days,r] of Object.entries(next.config.routes)) routes[Number(days)]={to:r.to.join(', '),cc:r.cc.join(', '),bcc:r.bcc.join(', ')};
        const {schedule:previousSchedule,...base}=next.config;
        setDraft({...defaults,...base,routes});setDirty(false);
      }
      if(['read','save','disable'].includes(action)){
        setPreview(undefined);
        setPreview(await previewJudicial());
      }
    }catch(e:any){
      setNotice(alertError(e));
    }finally{setBusy(false);}
  }

  const selectionLabel=selected.length===1?'1 selecionada':selected.length+' selecionadas';
  const confirmationActions=data&&<>
        {picking&&<p className="font-semibold">Somente a seleção • {selectionLabel} • {formatDay(draft.startDate)||'Informe a data'} às {pad(draft.hour)}:{pad(draft.minute)}</p>}
        {picking&&blocked&&<div role="status" className="rounded-lg border border-amber-500 p-3 space-y-2">
          <strong>Agendamento pendente</strong>
          <p>{blocked}</p>
          {data.scheduledSelection!==1&&<button type="button" className={button} onClick={()=>copy('Código.gs')}>Copiar Código.gs atualizado</button>}
          <button type="button" className={button} onClick={()=>run('refresh')}>Revalidar seleção</button>
        </div>}
        {picking&&<button type="button" className={button+' bg-emerald-700 text-white'} disabled={!!blocked} onClick={()=>run('save')}>Confirmar seleção e agendar envio</button>}
  </>;
  const saveActions=data&&<>
      {!picking&&<button type="button" className={button+' bg-indigo-700 text-white'} onClick={()=>run('save')}>Salvar alertas</button>}
      {data.config?.enabled && <button type="button" className={button} onClick={()=>run('disable')}>Desativar agora</button>}
  </>;
  const hidden=(key:MailPage)=>workspace&&page!==key;
  const normalized=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const query=normalized(search.trim());
  const groups=preview?.groups.map(group=>group.filter(item=>!query||
    normalized([item.number,item.client,item.property,item.row.purpose,formatDay(item.row.date)].join(' ')).includes(query)
  )).filter(group=>group.length)??[];
  const visible=groups.flat().map(item=>item.id);
  const shownSelected=visible.filter(id=>selected.includes(id)).length;
  const statusText=!saved?.enabled?'Desativado':saved.frequency==='once'&&scheduleTime(saved)<=Date.now()?'Horário atingido':
    (saved.frequency==='once'?formatDay(saved.startDate):'Diariamente')+' às '+pad(saved.hour)+':'+pad(saved.minute);
  return <section className={workspace?'ft-mail text-sm':'rounded-xl border p-4 text-sm space-y-3'} aria-label="Programação de e-mails">
    {workspace?<header className="ft-mail-head">
      <div><span className="ft-mail-kicker">ACORDOS JUDICIAIS</span><h2>Programação de e-mails</h2></div>
      {data&&<button type="button" disabled={busy} className={button} onClick={()=>run('refresh')}><RefreshCw size={16}/> Atualizar</button>}
      {data&&<dl>
        <div><dt>Agenda salva</dt><dd>{statusText}</dd></div>
        <div><dt>Gmail</dt><dd>{data.ready?data.state:'Verificar conexão'}</dd></div>
        <div><dt>Cota disponível</dt><dd>{data.quota??'—'} destinatários</dd></div>
        <div><dt>Última execução</dt><dd>{data.at?new Date(data.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'}):'Aguardando'}</dd></div>
      </dl>}
    </header>:<>
    <h2 className="font-bold text-lg">Automações • Pagamentos judiciais pelo Gmail</h2>
    <p>Alertas da empresa para primeiras parcelas sem processo de pagamento.</p>
    </>}
    {workspace&&<nav aria-label="Seções da programação de e-mails" className="ft-mail-nav">
      {mailPages.map(([key,label,Icon])=><button key={key} type="button" aria-current={page===key?'page':undefined}
        disabled={!data&&key!=='connection'&&key!=='agenda'} onClick={()=>setPage(key)}><Icon size={16}/>{label}</button>)}
    </nav>}
    {!data&&!busy&&<button type="button" className={button} onClick={()=>run('read')}>{workspace?'Consultar alertas':'Configurar alertas por e-mail'}</button>}
    {workspace&&(notice||busy)&&<p role="status" className="ft-mail-notice">{busy?'Consultando o servidor…':notice}</p>}
    <div hidden={hidden('connection')}>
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
    </div>
    <div hidden={hidden('tests')}>
      {workspace&&data&&!data.registered&&<p>Salve os destinatários antes de testar o envio.</p>}
    {data?.registered&&<JudicialRealTest ready={data.ready&&data.realTest===1&&!busy} queued={data.pending}
      onQueued={()=>{setData({...data,pending:true});if(!workspace)setSelected([]);setNotice('');}}/>}
    </div>
    {workspace&&data&&page==='scheduled'&&<ScheduledJudicialEmails source={data} dirty={dirty} history={()=>setPage('history')}/>}
    {data&&<fieldset disabled={busy} onChange={()=>setDirty(true)} className={workspace?'ft-mail-body':'space-y-4'}>
      <div hidden={hidden('connection')} className="space-y-3">
      <p className="font-semibold">{saved?.enabled?(saved.frequency==='once'&&scheduleTime(saved)<=Date.now()?'Horário da programação única atingido':'Envio ativo'):'Envio desativado'} • Horário de Araguaína</p>
      <div className="rounded-lg border p-3 space-y-2">
        <p><strong>Conta da automação</strong> {data.sender}</p>
        <p><strong>Remetente previsto</strong> FLOWTASK | Não Responda &lt;flowtask.admin@gmail.com&gt;</p>
        <p>{data.ready?data.state:'Sem conexão recente com o Apps Script'} • Cota disponível na consulta: {data.quota??'—'} destinatários</p>
        <p>Última execução {data.at?new Date(data.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'}):'aguardando instalação'}</p>
        {!data.ready&&<p>Salve os destinatários com o envio desligado e siga as instruções em Conectar conta Google.</p>}
        {data.pending&&<p role="status">Na fila • Validade de 15 minutos.</p>}
        <button type="button" className={button} onClick={()=>run('refresh')}>Atualizar conexão e histórico</button>
      </div>
      </div>
      <div hidden={hidden('agenda')} className={workspace?'ft-mail-agenda':'space-y-4'}>
      <section className={workspace?'ft-mail-time space-y-3':'space-y-3'}>
        {workspace&&<h3>Quando enviar</h3>}
        {workspace&&selected.length>0&&!picking&&<p role="status">Para agendar apenas as parcelas marcadas, ative o envio automático e escolha <strong>Uma única vez</strong>.</p>}
      <div className="flex flex-wrap items-center gap-4">
        <label><input type="checkbox" checked={draft.enabled} disabled={!data.ready||data.protocol!==2} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Ativar envio automático</label>
        <label>Frequência<select className={input} value={draft.frequency} onChange={e=>setDraft({...draft,frequency:e.target.value as Config['frequency']})}>
          <option value="daily">Diariamente</option><option value="once">Uma única vez</option>
        </select></label>
        <label>{draft.frequency==='once'?'Data do envio':'A partir de (opcional)'}
          <input className={input} type="date" value={draft.startDate} onChange={e=>setDraft({...draft,startDate:e.target.value})}/></label>
        <label>Horário de Araguaína<input className={input} type="time" step={60} value={pad(draft.hour)+':'+pad(draft.minute)}
          onChange={e=>{if(e.target.value){const [hour,minute]=e.target.value.split(':').map(Number);setDraft({...draft,hour,minute});}}}/></label>
        {draft.frequency==='once'&&<button type="button" className={button} onClick={()=>{
          setDraft({...draft,...inTenMinutes()});
          setDirty(true);
          setNotice('');
        }}>Daqui a 10 minutos</button>}
      </div>
      <p>Envio na primeira verificação a partir do horário marcado.</p>
      {dirty&&<p role="status">Alterações não salvas. A lista ainda mostra os destinatários anteriores.</p>}
      {missing>0&&<p role="alert">{missing} parcela(s) programadas mudaram ou deixaram de estar aptas. Revise a seleção.</p>}
      {saved&&schedule&&(scheduled.length&&!missing
        ?<ScheduledConfirmation date={saved.startDate} time={pad(saved.hour)+':'+pad(saved.minute)} count={scheduled.length}/>
        :<p role="status">{scheduleTime(saved)<=Date.now()?'Horário atingido. Atualize a conexão e consulte o histórico dos lotes.':'Sem confirmação ao vivo da agenda. Atualize a conexão e confira a configuração salva.'}</p>)}
      {draft.frequency==='once'&&!selected.length&&(!schedule||dirty)&&<p>Sem seleção, a agenda inclui vencimentos de hoje até 10 dias.</p>}
      {!picking&&draft.frequency==='once'&&data.protocol===2&&data.scheduledSelection!==1&&<p role="status">Para agendar parcelas, atualize Código.gs e execute instalarFlowtask.</p>}
      {data.protocol!==2&&<p role="status">Atualize o Código.gs e execute instalarFlowtask para habilitar a agenda por minuto e o envio imediato.</p>}
        {workspace&&<>
          {!data.ready&&<button type="button" className={button} onClick={()=>setPage('connection')}>Verificar conexão</button>}
          <button type="button" className="ft-mail-route" onClick={()=>setPage('content')}>
            <strong>Mensagem e destinatários →</strong><span>{draft.subject||'Sem assunto'}</span>
            <span>Para · {draft.routes[10]?.to||'Definir destinatários'}</span>
          </button>
        {confirmationActions}
        {saveActions}
        <QueueConfirmation count={confirmed.length}/>
        </>}
      </section>
      <section className="space-y-3 rounded-xl border p-3" onChange={e=>e.stopPropagation()}>
        <h3 className="font-bold">Parcelas sem processo de pagamento</h3>
        {data.manualSelection!==1&&<p>Atualize o Apps Script e aguarde a próxima verificação para liberar a seleção manual.</p>}
        <details>
          <summary className="cursor-pointer">Como funciona o envio?</summary>
          <p>A seleção inclui vencidas e não aprovadas. Parcelas com os mesmos destinatários seguem juntas.</p>
          <p>Enviar agora usa a próxima verificação. A consulta vale 5 minutos para confirmar a seleção.</p>
        </details>
        <button type="button" className={button} onClick={()=>run('preview')}>Atualizar lista</button>
        {workspace&&preview&&<div className="ft-mail-search">
          <label><Search size={16}/><input type="search" aria-label="Buscar parcelas" placeholder="Processo, cliente, imóvel ou data" value={search} onChange={e=>setSearch(e.target.value)}/></label>
          <button type="button" className={button} disabled={!visible.length||!preview.canSend||data.pending} onClick={()=>{
            setSelected(shownSelected===visible.length?selected.filter(id=>!visible.includes(id)):[...new Set([...selected,...visible])]);
          }}>{shownSelected&&shownSelected===visible.length?'Desmarcar visíveis':'Marcar visíveis'} ({visible.length})</button>
          {selected.length>shownSelected&&<p>{selected.length-shownSelected} selecionada(s) fora da busca. <button type="button" className="underline" onClick={()=>setSearch('')}>Ver todas</button></p>}
          {query&&!visible.length&&<p>Nenhuma parcela corresponde à busca.</p>}
        </div>}
        <button type="button" className={button+' ml-2 bg-indigo-700 text-white'} disabled={!preview?.canSend||!chosen.length||data.manualSelection!==1||!data.ready||data.pending||data.protocol!==2||dirty} onClick={()=>run('manual')}>Enviar agora</button>
        {!workspace&&<>
        {confirmationActions}
        {(busy||notice)&&<p role="status">{busy?'Aguarde…':notice}</p>}
        <QueueConfirmation count={confirmed.length}/>
        </>}
        {preview&&<>
          <p className="font-semibold">{preview.groups.flat().length} {preview.groups.flat().length===1?'parcela apta':'parcelas aptas'}
            {data.pending?' • Na fila':selected.length?' • '+selectionLabel+' • '+chosen.length+(chosen.length===1?' e-mail':' e-mails'):''}</p>
          {!preview.canSend&&<p>Para enviar, use a conta vinculada e salve os destinatários.</p>}
          {preview.review.length>0&&<details className="rounded-lg border p-3">
            <summary className="cursor-pointer font-semibold">Somente consulta • {preview.review.length}</summary>
            <div className="max-h-64 overflow-auto divide-y">
              {preview.review.map(item=><div key={item.id} className="py-2 break-words">
                <strong>{item.number||'Sem identificação'}</strong> • {item.client}<br/>{item.property}<br/>
                <span className="font-semibold">{item.reason}</span>
              </div>)}
            </div>
          </details>}
          {!preview.groups.length&&<p>Nenhuma parcela apta para envio agora.</p>}
          {groups.map((group,i)=><div key={group[0].group} className="rounded-lg border p-3 space-y-2 break-words">
            <strong>Grupo {i+1} • {group.length} {group.length===1?'parcela':'parcelas'}</strong>
            <p>Para {group[0].route.to.join(', ')||'—'} | CC {group[0].route.cc.join(', ')||'—'} | CCO {group[0].route.bcc.join(', ')||'—'}</p>
            {group.map(({id,number,row,client,property})=><label key={id} className="grid gap-1 border-t pt-2 md:grid-cols-3 ft-mail-row">
              <span><input type="checkbox" className={confirmed.includes(id)?"accent-emerald-700":"accent-indigo-700"} disabled={!preview.canSend||data.pending} checked={data.pending?confirmed.includes(id):selected.includes(id)} onChange={e=>setSelected(e.target.checked?[...selected,id]:selected.filter(key=>key!==id))}/> <strong>{number} • {row.parcel}</strong> {scheduled.includes(id)&&<strong className="text-emerald-700">Agendada • </strong>} {confirmed.includes(id)&&<strong className="text-emerald-700">Na fila • </strong>} {client}<br/>{property}</span><span>{row.purpose} • {row.approved?'Aprovado':'A conferir'}</span>
              <span>{formatDay(row.date)} • {term(row.days)}</span>
            </label>)}
          </div>)}
        </>}
      </section>
      </div>
      <section hidden={hidden('content')} className="space-y-3">
        {workspace&&<h3>Mensagem e destinatários</h3>}
      <label className="block">Assunto após o aviso de extrema importância<input className={input} maxLength={100} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
      <label className="block">Orientações adicionais no corpo do e-mail<textarea className={input} maxLength={1500} value={draft.instructions} onChange={e=>setDraft({...draft,instructions:e.target.value})}/></label>
      <p>Para é obrigatório. Separe os endereços por vírgula.</p>
      <p>Cada destinatário consome cota. O teste usa dados fictícios.</p>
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
        {saveActions}
        {workspace&&<button type="button" className={button} onClick={()=>setPage('agenda')}>{picking?'Revisar seleção e agendar':'Voltar à programação'}</button>}
      </section>
      <div hidden={hidden('history')}>
      <details open={workspace||undefined}><summary>Histórico dos últimos 30 envios</summary>
        <div className="flex gap-2 flex-wrap py-2">
          <button type="button" className={button} disabled={!historyKey||!logs.length} onClick={()=>clearHistory()}>Limpar histórico</button>
          {cutoff>0&&<button type="button" className={button} onClick={()=>clearHistory(true)}>Restaurar histórico</button>}
        </div>
        {storageError&&<p role="alert">Não foi possível acessar o armazenamento deste navegador.</p>}
        {!logs.length&&<p>{cutoff?'Histórico limpo neste navegador.':'Nenhuma tentativa registrada.'}</p>}
        {logs.map((item,i)=><div className="border-b py-2 break-words" key={i}>
          <strong>{item.status}</strong> • {new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})} • {item.reference}
          <p>{item.reference==='Teste real cancelado'
            ? (item.route.to.length?'Destino previsto • '+item.route.to.join(', '):'Destinatário não registrado')
            : <>Para {item.route.to.join(', ')||'—'} | CC {item.route.cc.join(', ')||'—'} | CCO {item.route.bcc.join(', ')||'—'}</>}</p>
        </div>)}
      </details>
      </div>
    </fieldset>}
    {!workspace&&!data&&<p role="status">{busy?'Aguarde…':notice}</p>}
  </section>;
}
