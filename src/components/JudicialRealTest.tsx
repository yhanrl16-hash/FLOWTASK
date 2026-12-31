import {useState} from 'react';
import {previewRealTest,queueRealTest,type TestPreview} from '../services/judicialGmail';
import type {TestRange} from '../utils/judicialBatch';

const control='block mt-1 rounded-lg border w-full p-2 bg-white text-slate-900';
const button='border rounded-lg px-3 py-2 font-semibold disabled:opacity-50';
const date=(s:string)=>s.split('-').reverse().join('/');
const days=(n:number)=>n===0?'Hoje':n===1?'Amanhã':n<0?'Vencida há '+Math.abs(n)+' dia(s)':'Em '+n+' dias';
const amount=(n:number)=>(n/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const parse=(s:string)=>s.trim()===''?null:Number(s);
export function JudicialRealTest({ready,queued,onQueued}:{ready:boolean;queued:boolean;onQueued:()=>void}){
  const [min,setMin]=useState('0'),[max,setMax]=useState('');
  const [approval,setApproval]=useState<TestRange['approval']>('all');
  const [results,setResults]=useState<TestPreview>();
  const [selected,setSelected]=useState<string[]>([]);
  const [to,setTo]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  function clear(){setResults(undefined);setSelected([]);setNotice('');}
  async function search(){
    clear();setBusy(true);
    try{setResults(await previewRealTest({min:parse(min),max:parse(max),approval}));}
    catch(e){setNotice(e instanceof Error?e.message:'Falha na consulta.');}
    finally{setBusy(false);}
  }
  async function sendTest(){
    if(!results||busy||!selected.length)return;
    const chosen=results.items.filter(i=>selected.includes(i.hash));
    const details=chosen.map(i=>[i.number,i.property,i.row.purpose,i.row.parcel,date(i.row.date),amount(i.row.amountCents)].join(' • '));
    if(!window.confirm(['Enviar um único TESTE com dados reais para '+to.trim()+'?', 'Sem CC ou CCO. A mensagem inclui cliente, imóvel, aprovação e valores.',...details,'O corpo é igual ao do aviso oficial. Apenas o assunto identifica o teste com [TESTE]. O teste não registra aviso oficial.'].join('\n')))return;
    setBusy(true);
    try{
      await queueRealTest(results,selected,to);
      clear();setTo('');setNotice('Teste solicitado. Confira o histórico após a próxima execução.');onQueued();
    }catch(e){setNotice(e instanceof Error?e.message:'Não foi possível solicitar o teste.');}
    finally{setBusy(false);}
  }
  return <fieldset disabled={busy} className="space-y-3 rounded-xl border border-indigo-400 p-4">
    <legend className="px-2 font-bold">Teste com dados reais • Acordos jurídicos</legend>
    <p>Primeira parcela sem número de pagamento. O filtro é independente da agenda de 10 dias e permite testar mesmo após um alerta oficial.</p>
    <div className="flex flex-wrap gap-2">
      {([['Hoje','0','0'],['Até 10 dias','0','10'],['Até 30 dias','0','30'],['Próximos vencimentos','0',''],['Todos os prazos','','']] as const).map(([label,a,b])=>
        <button type="button" key={label} aria-pressed={a===min&&b===max} className={button+(a===min&&b===max?' bg-indigo-700 text-white':'')} onClick={()=>{clear();setMin(a);setMax(b);}}>{label}</button>)}
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      <label>De (dias)<input type="number" step="1" placeholder="Sem mínimo" className={control} value={min} onChange={e=>{clear();setMin(e.target.value);}}/></label>
      <label>Até (dias)<input type="number" step="1" placeholder="Sem máximo" className={control} value={max} onChange={e=>{clear();setMax(e.target.value);}}/></label>
      <label>Aprovação<select className={control} value={approval} onChange={e=>{clear();setApproval(e.target.value as TestRange['approval']);}}>
        <option value="all">Todos</option><option value="today">Aprovados hoje</option><option value="approved">Aprovados</option><option value="pending">Sem aprovação efetiva</option>
      </select></label>
    </div>
    <p>Os dias são contados a partir de hoje, em Araguaína. Use 0 para hoje, números negativos para vencidos ou o mesmo número nos dois campos para um prazo exato.</p>
    <button type="button" className={button} onClick={search}>{busy?'Aguarde…':'Consultar acordos'}</button>
    {results&&<>
      <p className="font-semibold">{results.items.length} parcela(s) em {date(results.today)} • {selected.length} selecionada(s)</p>
      {results.items.length===0?<p>Nenhum acordo apto nesse intervalo e situação de aprovação.</p>:<>
        <div className="max-h-80 overflow-auto divide-y">
          {results.items.map(i=><label key={i.hash} className="flex gap-3 py-3 items-start break-words">
            <input type="checkbox" className="mt-1" checked={selected.includes(i.hash)} disabled={selected.length>=50&&!selected.includes(i.hash)}
              onChange={e=>setSelected(e.target.checked?[...selected,i.hash]:selected.filter(h=>h!==i.hash))}/>
            <span className="min-w-0"><strong>{i.number} • {date(i.row.date)} • {days(i.row.days)}</strong><br/>
              {i.client} • {i.property}<br/>{i.row.purpose} • Parcela {i.row.parcel} • {amount(i.row.amountCents)}<br/>
              {i.approvalDate?'Aprovado em '+date(i.approvalDate):'Sem aprovação efetiva'}</span>
          </label>)}
        </div>
        <label className="block">Destinatário exclusivo do teste<input type="email" className={control} autoComplete="off" value={to} placeholder="Informe um único endereço" onChange={e=>setTo(e.target.value)}/></label>
        <p>Selecione até 50 parcelas para um único e-mail identificado como teste. Sem cópias. A consulta vale por 5 minutos e os dados serão conferidos novamente antes do envio.</p>
        <button type="button" className={button+' bg-indigo-700 text-white'} disabled={!ready||queued||!selected.length||!to.trim()} onClick={sendTest}>Enviar teste com dados reais</button>
      </>}
    </>}
    {!ready&&<p>Atualize a conexão e confira a versão do Apps Script para liberar o teste real.</p>}
    {queued&&<p>Há uma solicitação na fila. Atualize a conexão e o histórico antes de enviar outra.</p>}
    <p role="status">{notice}</p>
  </fieldset>;
}
