import React from 'react';
import type {ProcessTask} from '../types';
import {currencyMatch,financialAmountOrigin,parseBrazilianCurrency} from '../utils/financialAmountNavigation';
import type {AmountOrigin} from '../utils/financialAmountNavigation';

/** Os valores exibidos seguem idênticos ao texto copiado; apenas a visualização
 * permite abrir a aba que originou o cálculo. Não usa sublinhado.
 */
export function ClickableFinancialText({text,task,onNavigate,precedingText=''}:{
 text:string;task:ProcessTask;onNavigate?:(tab:AmountOrigin)=>void;precedingText?:string
}){
 const fragments:React.ReactNode[]=[];
 let previous=0;let i=0;
 for(const match of text.matchAll(currencyMatch)){
  const index=match.index??0;
  if(index>previous)fragments.push(text.slice(previous,index));
  const raw=match[0],amount=parseBrazilianCurrency(raw);
  const source=financialAmountOrigin(task,amount,(precedingText+text.slice(0,index)).slice(-100));
  fragments.push(onNavigate&&Number.isFinite(amount)
   ?<button key={i++} type="button" onClick={()=>onNavigate(source.tab)}
     aria-label={'Abrir origem de '+raw+': '+source.label} title={'Abrir '+source.label}
     className="inline cursor-pointer rounded-sm font-inherit text-inherit no-underline transition-colors hover:bg-indigo-500/20 hover:text-sky-200 focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
     {raw}
    </button>
   :<React.Fragment key={i++}>{raw}</React.Fragment>);
  previous=index+raw.length;
 }
 if(previous<text.length)fragments.push(text.slice(previous));
 return <>{fragments}</>;
}
