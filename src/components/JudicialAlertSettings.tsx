import {useState} from 'react';

const labels={to:'Para',cc:'CC',bcc:'CCO'};
type Route=Record<keyof typeof labels,string>;
type Config={enabled:boolean;hour:number;subject:string;instructions:string;routes:Record<number,Route>};
type SavedRoute=Record<keyof Route,string[]>;
type Log={at:number;day:number;route:SavedRoute;status:string;reference:string};
type Data={ready:boolean;users:string[];history:Log[];config:null|Omit<Config,'routes'>&{routes:Record<number,SavedRoute>}};
const defaults:Config={enabled:false,hour:8,subject:'Pagamento judicial pendente',instructions:'',routes:{10:{to:'',cc:'',bcc:''}}};
const input='block w-full rounded-lg border border-slate-300 bg-white text-slate-900 p-2 mt-1';
const button='rounded-lg border px-3 py-2 font-semibold disabled:opacity-50';

export function alertError(e:{code?:string;message?:string}){
  switch(e.code){
    case 'functions/not-found': return 'Função manageJudicialAlerts não encontrada. Confira a publicação do painel no Firebase.';
    case 'functions/unauthenticated': return 'Entre novamente com uma conta com e-mail verificado.';
    case 'functions/permission-denied': return 'O painel exige um administrador ativo com departamento ativo.';
    case 'functions/invalid-argument':
    case 'functions/failed-precondition': return e.message || 'Revise os dados da configuração.';
    case 'functions/unavailable': return e.message?.startsWith('Falha no envio de teste') ? e.message : 'Serviço temporariamente indisponível. Tente novamente.';
    default: return 'Sem resposta válida de manageJudicialAlerts. Verifique a publicação da função no Firebase e a conexão.';
  }
}

export function JudicialAlertSettings(){
  const [draft,setDraft]=useState(defaults);
  const [data,setData]=useState<Data>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  async function run(action:string,day=10){
    if(action==='test'){
      const {to,cc,bcc}=draft.routes[day];
      if(!to.trim()){setNotice('Informe o destinatário em Para.');return;}
      if(!window.confirm(['Enviar agora um e-mail de teste com dados fictícios?', 'Prazo de '+day+' dia(s)', 'Para: '+to,'CC: '+(cc||'—'),'CCO: '+(bcc||'—'),'O teste usa os campos atuais e não altera o envio automático.'].join('\n'))) return;
    }
    let confirmed = false;
    setBusy(true);
    setNotice('');
    try{
      const [{getFunctions,httpsCallable},{auth}]=await Promise.all([import('firebase/functions'),import('../services/googleAuth')]);
      const call=httpsCallable<unknown,Data>(getFunctions(auth.app),'manageJudicialAlerts');
      if(action!=='read'){
        await call({action,input:draft,day});
        confirmed=true;
        setNotice(action==='test'?'Teste aceito pelo provedor.':'Configuração salva no servidor.');
      }
      const next=(await call({action:'read'})).data;
      setData(next);
      if(action!=='test' && next.config){
        const routes:Config['routes']={};
        for(const [days,r] of Object.entries(next.config.routes)) routes[Number(days)]={to:r.to.join(', '),cc:r.cc.join(', '),bcc:r.bcc.join(', ')};
        setDraft({...next.config,routes});
      }
    }catch(e:any){
      if(confirmed) setNotice(previous=>previous+' Não foi possível atualizar o painel. Reabra para conferir o histórico.');
      else setNotice(alertError(e));
    }finally{setBusy(false);}
  }
  return <section className="rounded-xl border p-4 text-sm space-y-3">
    <h2 className="font-bold text-lg">Automações • Pagamentos judiciais</h2>
    <p>Aviso de extrema importância para parcelas sem número de pagamento, mesmo antes da aprovação. A configuração vale para toda a empresa.</p>
    {!data && <button type="button" className={button} disabled={busy} onClick={()=>run('read')}>Configurar alertas por e-mail</button>}
    {data && <fieldset disabled={busy} className="space-y-4">
      <p className="font-semibold">{data.config?.enabled?'Envio ativo':'Envio desativado'} • Horário de Araguaína</p>
      {!data.ready && <p role="alert">Painel disponível apenas para configuração. Salve os destinatários com o envio desativado. Para testar ou ativar, publique as funções de alertas com remetente e chave do provedor.</p>}
      <div className="flex flex-wrap items-center gap-4">
        <label><input type="checkbox" checked={draft.enabled} disabled={!data.ready} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Ativar envio automático</label>
        <label>Hora do envio <select className={input} value={draft.hour} onChange={e=>setDraft({...draft,hour:Number(e.target.value)})}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}h00</option>)}</select></label>
      </div>
      <label className="block">Assunto após o aviso de extrema importância<input className={input} maxLength={100} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/></label>
      <label className="block">Orientações adicionais no corpo do e-mail<textarea className={input} maxLength={1500} value={draft.instructions} onChange={e=>setDraft({...draft,instructions:e.target.value})}/></label>
      <p>Separe os endereços por vírgula. Para é obrigatório. Os reenvios começam com uma cópia dos destinatários de 10 dias e podem ser ajustados individualmente.</p>
      <p>O teste usa dados fictícios e funciona mesmo com a automação desligada. Confira os destinatários antes de confirmar.</p>
      <datalist id="judicial-users">{data.users.map(u=><option key={u} value={u}/>)}</datalist>
      {[10,7,5,3,1].map(day=>{
        const route=draft.routes[day];
        return <div key={day} className="rounded-lg border p-3 space-y-2">
          <label className="font-semibold"><input type="checkbox" disabled={day===10} checked={!!route} onChange={e=>{
            const routes={...draft.routes};
            if(e.target.checked) routes[day]={...routes[10]};
            else delete routes[day];
            setDraft({...draft,routes});
          }}/> {day===10?'Alerta':'Reenvio'} • {day} {day===1?'dia':'dias'} antes</label>
          {route && <><div className="grid gap-3 lg:grid-cols-3">{(Object.keys(labels) as (keyof Route)[]).map(field=>
            <label key={field}>{labels[field]}<input type="email" multiple list="judicial-users" className={input} value={route[field]} onChange={e=>setDraft({...draft,routes:{...draft.routes,[day]:{...route,[field]:e.target.value}}})}/></label>)}</div>
            <button type="button" className={button} disabled={!data.ready} onClick={()=>run('test',day)}>Enviar e-mail de teste</button></>}
        </div>;
      })}
      <button type="button" className={button+' bg-indigo-700 text-white'} onClick={()=>run('save')}>Salvar alertas</button>
      {data.config?.enabled && <button type="button" className={button} onClick={()=>run('disable')}>Desativar agora</button>}
      <details><summary>Histórico dos últimos 30 envios</summary>
        {data.history.length===0 && <p>Nenhuma tentativa registrada.</p>}
        {data.history.map((item,i)=><div className="border-b py-2 break-words" key={i}>
          <strong>{item.status}</strong> • {new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})} • {item.reference} • {item.day} dia(s)
          <p>Para {item.route.to.join(', ')} | CC {item.route.cc.join(', ')||'—'} | CCO {item.route.bcc.join(', ')||'—'}</p>
        </div>)}
      </details>
    </fieldset>}
    <p role="status">{busy?'Aguarde…':notice}</p>
  </section>;
}
