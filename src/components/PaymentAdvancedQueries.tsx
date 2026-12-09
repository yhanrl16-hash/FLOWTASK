import React,{useState} from 'react';
import {buildUauPaymentFilter,type UauPaymentFilterField} from '../utils/paymentReferenceFilter';

const queries:{field:UauPaymentFilterField;title:string}[]=[
 {field:'Dados_Proc.Num_Proc',title:'Contas a pagar'},
 {field:'NumProc_Pag',title:'Contas pagas'},
];
/** As duas consultas usam os mesmos números para conferir a situação no UAU,
 * independentemente do status local. Não altera registros nem consulta o UAU. */
export function PaymentAdvancedQueries({references}:{references:readonly string[]}){
 const [feedback,setFeedback]=useState<{field:UauPaymentFilterField;message:string;expression:string}|null>(null);
 const [manualInput,setManualInput]=useState<string|null>(null);
 const input=manualInput??references.filter(ref=>ref?.trim()).join('; ');
 return <section aria-label="Consulta avançada de pagamentos UAU" className="rounded-lg border border-slate-500/60 p-3 space-y-2">
  <h4 className="font-bold text-sm">CONSULTA AVANÇADA — UAU</h4>
  <label className="block text-xs">Números para consulta<input aria-label="Números para consulta avançada de pagamentos" className="mt-1 block w-full rounded border p-2" value={input} onChange={e=>setManualInput(e.target.value)} placeholder="16777, 16780 A 16784"/></label>
  {manualInput!==null&&<button type="button" className="text-xs underline" onClick={()=>setManualInput(null)}>Usar números dos registros exibidos</button>}
  <p className="text-xs">{buildUauPaymentFilter(input).numbers.join(', ')}</p>
  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
   {queries.map(({field,title})=>{
    const generated=buildUauPaymentFilter(input,field);
    return <div key={field} className="min-w-0 rounded-lg border border-slate-500/40 p-2 space-y-2">
     <label className="block text-xs font-bold">{'CONSULTA AVANÇADA PARA '+title.toLocaleUpperCase('pt-BR')}
      <textarea aria-label={'Consulta avançada para '+title} readOnly rows={3} value={generated.expression} placeholder={'( '+field+' = 0 )'} onFocus={e=>e.currentTarget.select()} className="mt-1 block w-full resize-y rounded border border-slate-500/60 bg-transparent p-2 font-mono text-xs"/>
     </label>
     <button type="button" disabled={!generated.expression} onClick={async()=>{try{await navigator.clipboard.writeText(generated.expression);setFeedback({field,message:'Consulta copiada.',expression:generated.expression});}catch{setFeedback({field,message:'Selecione o texto para copiar manualmente.',expression:generated.expression});}}} className="w-full rounded border border-sky-500 px-2 py-1.5 text-xs font-semibold disabled:opacity-40">Copiar consulta — {title}</button>
     {feedback?.field===field&&feedback.expression===generated.expression&&<p role="status" className="text-xs">{feedback.message}</p>}
    </div>;
   })}
  </div>
  {buildUauPaymentFilter(input).invalid.length>0&&<p role="alert" className="text-xs text-amber-400">Confira os números inválidos: {buildUauPaymentFilter(input).invalid.join(', ')}. Corrija as referências para gerar as consultas.</p>}
  <p className="text-xs">Os dois filtros usam os mesmos números informados ou dos registros exibidos, sem duplicidades e unidos por OR. Cole no módulo correspondente do UAU para conferir a situação; nenhuma baixa é realizada por esta ação.</p>
 </section>;
}
