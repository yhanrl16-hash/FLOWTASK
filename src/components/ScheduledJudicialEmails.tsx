import {useEffect,useState} from 'react';
import {scheduledEmails} from '../services/judicialGmail';

const dateBR=(iso:string)=>iso.split('-').reverse().join('/');
type Agenda=Awaited<ReturnType<typeof scheduledEmails>>;
export function ScheduledJudicialEmails({source,dirty,history}:{source:{history:unknown[];pending:boolean;ready:boolean;quota?:number};dirty:boolean;history:()=>void}){
  const [agenda,setAgenda]=useState<Agenda>();
  const [failed,setFailed]=useState(false);
  const [search,setSearch]=useState('');
  const [date,setDate]=useState('');
  const [limit,setLimit]=useState(20);
  useEffect(()=>{
    let active=true;
    setFailed(false);
    setAgenda(undefined);
    scheduledEmails().then(value=>{if(active)setAgenda(value);},()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[source.history,source.pending]);
  const q=search.trim().toLowerCase();
  const list=agenda?.batches.filter(b=>(!date||date===b.date)&&(!q||
    [...b.route.to,...b.route.cc,...b.route.bcc].some(v=>v.toLowerCase().includes(q))||
    b.items.some(({item:i})=>[i.client,i.property,i.number].join(' ').toLowerCase().includes(q))))??[];
  const future=agenda?.windows.filter(w=>(!date||date===w.start||date===w.sendDate)&&
    [w.item.number,w.item.client,w.item.property,...(w.route?[...w.route.to,...w.route.cc,...w.route.bcc]:[])]
      .join(' ').toLowerCase().includes(q))??[];
  return <section className="ft-upcoming space-y-3" aria-label="E-mails programados">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="font-bold text-lg">E-mails programados</h3>
      <button type="button" onClick={history}>Ver histórico</button></div>
    {dirty&&<p>Prévia da programação salva. Há alterações pendentes.</p>}
    {source.pending&&<p role="status">Solicitação imediata na fila • aguardando processamento.</p>}
    {!source.ready&&<p role="alert">Confira a conexão com o Gmail antes do envio.</p>}
    {source.quota===0&&<p role="alert">Cota do Gmail esgotada.</p>}
    {failed?<p role="alert">Não foi possível consultar os disparos. Clique em Atualizar.</p>:
      agenda===undefined?<p role="status">Consultando programação e reservas…</p>:
      <>
      {!agenda.frequency?<p>Programação automática desativada.</p>:<>
      <p>{agenda.frequency==='daily'?'Automático diário':agenda.frequency==='selected-once'?'Seleção agendada':'Envio único'} • {agenda.time} (Brasília)
        {' • Consulta em '}{new Date(agenda.at).toLocaleString('pt-BR',{timeZone:'America/Araguaina'})}</p>
      <p>O envio depende das parcelas ainda aptas na hora do disparo.</p></>}
      {agenda.missing>0&&<p role="alert">{agenda.missing} parcela(s) da seleção mudaram ou perderam a elegibilidade. Revise a programação.</p>}
      {(agenda.windows.length>0||agenda.batches.length>0)&&<div className="flex flex-wrap gap-2">
          <input type="search" aria-label="Pesquisar programados" placeholder="Processo, cliente, imóvel ou e-mail" value={search} onChange={e=>{setSearch(e.target.value);setLimit(20);}}/>
          <label>Data de entrada ou envio <input type="date" value={date} onChange={e=>{setDate(e.target.value);setLimit(20);}}/></label>
          {(search||date)&&<button type="button" onClick={()=>{setSearch('');setDate('');}}>Limpar filtros</button>}
        </div>}
      {agenda.windows.length>0&&<section className="space-y-2" aria-label="Previsão de elegibilidade">
        <h4 className="font-bold">Aguardando a janela de 10 dias • {future.length}</h4>
        {future.slice(0,limit).map(({item,start,waitDays,sendDate})=><article key={item.id} className="rounded-xl border p-3">
          <strong>{item.number}</strong> • {item.client}
          <p>{item.property}</p>
          <p>{item.row.purpose} • {item.row.parcel} • Vencimento em {dateBR(item.row.date)}</p>
          <p>Entra na janela em <strong>{dateBR(start)}</strong> • {waitDays===1?'amanhã':'daqui a '+waitDays+' dias'}</p>
          <p>{sendDate?<strong>{agenda.frequency==='daily'?'Próximo envio previsto':'Envio agendado'} em {dateBR(sendDate)} às {agenda.time}</strong>
            :'Sem disparo programado para esta parcela.'}</p>
        </article>)}
        {future.length>limit&&<button type="button" onClick={()=>setLimit(limit+20)}>Mostrar mais previsões</button>}
      </section>}
      <h4 className="font-bold">Disparos da programação salva</h4>
      {!agenda.batches.length?<p>{agenda.expired?'Data encerrada. Consulte o histórico.':agenda.completed?'Seleção processada. Confira o resultado no histórico.':'Nenhum disparo pendente para as parcelas atuais.'}</p>:<>
        <p role="status">{list.length} de {agenda.batches.length} e-mail(s) • {list.reduce((n,b)=>n+b.items.length,0)} parcela(s) nos disparos</p>
        {list.slice(0,limit).map(b=>{
          const reached=Date.parse(b.date+'T'+agenda.time+':00-03:00')<=agenda.at;
          return <details key={b.date+JSON.stringify(b.route)}>
            <summary><strong>{dateBR(b.date)} às {agenda.time}</strong> • {reached?'Horário atingido • conferir histórico':agenda.frequency==='daily'?'Previsto':'Agendado'} • {b.items.length} parcela(s)
              <span className="block">Para {b.route.to.join(', ')}</span></summary>
            <p>CC {b.route.cc.join(', ')||'—'} • CCO {b.route.bcc.join(', ')||'—'}</p>
            {b.items.map(({item,days,day})=><div className="border-t py-2" key={item.id}>
              <strong>{item.number}</strong> • {item.client}<p>{item.property}</p>
              <p>{item.row.purpose} • {item.row.parcel} • Vencimento em {dateBR(item.row.date)}</p>
              <p>{agenda.frequency==='selected-once'?'Seleção confirmada':day===10?'Aviso inicial':'Lembrete'} • {days<0?(-days)+' dia(s) em atraso':days===0?'Vence no dia do envio':days+' dia(s) antes do vencimento'}</p>
            </div>)}
          </details>;
        })}
        {list.length>limit&&<button type="button" onClick={()=>setLimit(limit+20)}>Mostrar mais</button>}
      </>}
    </>}
  </section>;
}
