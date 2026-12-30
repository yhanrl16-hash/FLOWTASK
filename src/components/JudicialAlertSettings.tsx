import {gmailPanel} from '../services/judicialGmail';
import {useState} from 'react';
import manifest from '../../apps-script/appsscript.json';

const labels={to:'Para',cc:'CC',bcc:'CCO'};
type Route=Record<keyof typeof labels,string>;
type Config={enabled:boolean;hour:number;subject:string;instructions:string;routes:Record<number,Route>};
type SavedRoute=Record<keyof Route,string[]>;
type Log={at:number;day:number;route:SavedRoute;status:string;reference:string};
type Data={sender:string;registered:boolean;pending:boolean;quota?:number;at?:number;state?:string;ready:boolean;users:string[];history:Log[];config:null|Omit<Config,'routes'>&{routes:Record<number,SavedRoute>}};
const defaults:Config={enabled:false,hour:8,subject:'Pagamento Judicial Pendente',instructions:'',routes:{10:{to:'',cc:'',bcc:''}}};
const input='block w-full rounded-lg border border-slate-300 bg-white text-slate-900 p-2 mt-1';
const button='rounded-lg border px-3 py-2 font-semibold disabled:opacity-50';

export function alertError(e:{code?:string;message?:string}){
  if(e.code==='permission-denied') return 'Confira o perfil de administrador e se as regras do Firestore para flowtaskGmail já foram publicadas.';
  if(e.code==='unauthenticated') return 'Entre novamente com uma conta verificada.';
  if(!e.code&&e.message) return e.message;
  return 'Não foi possível consultar o Firestore. Verifique a conexão e atualize antes de repetir a operação.';
}

export function JudicialAlertSettings(){
  const [draft,setDraft]=useState(defaults);
  const [data,setData]=useState<Data>();
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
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
    if(action==='test'){
      const {to,cc,bcc}=draft.routes[day];
      if(!to.trim()){setNotice('Informe o destinatário em Para.');return;}
      if(!window.confirm(['Agendar para a próxima verificação um e-mail de teste com dados fictícios?', 'Prazo de '+day+' dia(s)', 'Para: '+to,'CC: '+(cc||'—'),'CCO: '+(bcc||'—'),'O teste usa os campos atuais e não altera o envio automático.'].join('\n'))) return;
    }
    try{
      const next=await gmailPanel(action,draft,day) as Data;
      if(action==='test') setNotice('Teste solicitado. Confira o histórico após a próxima execução.');
      if(action==='save'||action==='disable') setNotice('Configuração salva no Firestore.');
      setData(next);
      if(action!=='test' && action!=='refresh' && next.config){
        const routes:Config['routes']={};
        for(const [days,r] of Object.entries(next.config.routes)) routes[Number(days)]={to:r.to.join(', '),cc:r.cc.join(', '),bcc:r.bcc.join(', ')};
        setDraft({...next.config,routes});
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
    {data && <fieldset disabled={busy} className="space-y-4">
      <p className="font-semibold">{data.config?.enabled?'Envio ativo':'Envio desativado'} • Horário de Araguaína</p>
      <div className="rounded-lg border p-3 space-y-2">
        <p><strong>Conta da automação</strong> {data.sender}</p>
        <p><strong>Remetente previsto</strong> FLOWTASK | Não Responda &lt;flowtask.admin@gmail.com&gt;</p>
        <p>Confirme o endereço no Gmail e atualize o manifesto e o Código.gs antes de testar.</p>
        <p>{data.ready?data.state:'Sem conexão recente com o Apps Script'} • Cota restante na última consulta {data.quota??'—'} destinatários</p>
        <p>Última execução {data.at?new Date(data.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'}):'aguardando instalação'}</p>
        {!data.ready&&<p>Salve os destinatários com o envio desligado e siga as instruções em Conectar conta Google.</p>}
        {data.pending&&<p role="status">Teste na fila. A rotina verifica a cada cinco minutos. A solicitação expira em 15 minutos.</p>}
        <button type="button" className={button} onClick={()=>run('refresh')}>Atualizar conexão e histórico</button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <label><input type="checkbox" checked={draft.enabled} disabled={!data.ready} onChange={e=>setDraft({...draft,enabled:e.target.checked})}/> Ativar envio automático</label>
        <label>Hora do envio <select className={input} value={draft.hour} onChange={e=>setDraft({...draft,hour:Number(e.target.value)})}>{Array.from({length:24},(_,h)=><option key={h} value={h}>{String(h).padStart(2,'0')}h00</option>)}</select></label>
      </div>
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
          }}/> {day===10?'Alerta':'Reenvio'} • {day} {day===1?'dia':'dias'} antes</label>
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
          <strong>{item.status}</strong> • {new Date(item.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})} • {item.reference} • {item.day} dia(s)
          <p>Para {item.route.to.join(', ')} | CC {item.route.cc.join(', ')||'—'} | CCO {item.route.bcc.join(', ')||'—'}</p>
        </div>)}
      </details>
    </fieldset>}
    <p role="status">{busy?'Aguarde…':notice}</p>
  </section>;
}
