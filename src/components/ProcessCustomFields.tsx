import React from 'react';
import {repairTextEncoding} from '../utils/textEncoding';
type Props={fields?:Record<string,string>;labels?:Record<string,string>;processType:string};
/** Presentation only: original field keys and stored values are not rewritten. */
export function ProcessCustomFields({fields,labels,processType}:Props){
 if(!fields||!Object.keys(fields).length)return null;
 return <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Informações Específicas do Tipo de Processo ({repairTextEncoding(processType)})</h3>
  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">{Object.entries(fields).map(([key,value])=><div key={key} className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
   <span className="text-slate-500 font-medium">{repairTextEncoding(labels?.[key]||key)}:</span>
   <div className="font-bold text-slate-900 mt-0.5">{repairTextEncoding(value)}</div>
  </div>)}</div>
 </div>;
}
