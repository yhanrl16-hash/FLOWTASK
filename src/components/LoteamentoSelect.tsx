import {SearchableSelect} from './SearchableSelect';
import React from 'react';
import {useFormCatalog} from './ConfiguredProcessFields';
import {getLoteamentoOptions,resolveLoteamentoOption} from '../services/formCatalog';

type Props = {
  value:string;
  onChange:(next:string)=>void;
  className?:string;
  ariaLabel?:string;
  disabled?:boolean;
  id?:string;
  /** Limita a lista a opções validadas para o contexto (ex.: município). */
  allowedOptions?:readonly string[];
  /** Se true, não oferece itens importados incompatíveis com allowedOptions. */
  strictOptions?:boolean;
};

/** Validação por lista, sem apagar valores de processos antigos ou importados. */
export function LoteamentoSelect({
 value,onChange,className,ariaLabel='Loteamento',disabled=false,id,
 allowedOptions,strictOptions=false,
}:Props){
 const catalog=useFormCatalog();
 const options=allowedOptions?[...allowedOptions]:getLoteamentoOptions(catalog);
 const normalized=resolveLoteamentoOption(value,catalog);
 const isAllowed=options.includes(normalized);
 const currentValue=strictOptions&&!isAllowed?'':normalized;
 const unknown=!strictOptions&&value.trim().length>0&&!isAllowed;
 return <div className="min-w-0">
  <SearchableSelect
   data-collab-field="loteamento"
   id={id}
   aria-label={ariaLabel}
   value={currentValue}
   disabled={disabled}
   onChange={e=>onChange(e.target.value)}
   className={className||'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm'}
  >
   <option value="">Selecione o loteamento (opcional)</option>
   {unknown&&<option value={normalized}>{normalized} (valor do cadastro — confira)</option>}
   {options.map(option=><option key={option} value={option}>{option}</option>)}
  </SearchableSelect>
  {unknown&&<p className="mt-1 text-[11px] text-amber-800">Valor existente ou importado, fora da lista atual. Para padronizar, selecione um loteamento ou cadastre a opção em Configurações gerais.</p>}
 </div>;
}

