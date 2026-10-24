import React,{useLayoutEffect,useRef} from 'react';
import {documentCaretPosition,formatCpfCnpj} from '../utils/cpfCnpj';
import type {TaxpayerDocumentKind} from '../utils/cpfCnpj';

export type CpfCnpjInputProps=Omit<React.InputHTMLAttributes<HTMLInputElement>,'type'|'value'|'onChange'> & {
 value:string;
 onValueChange:(value:string)=>void;
 documentKind?:TaxpayerDocumentKind;
};

/** Controlled CPF/CNPJ field. Formats paste, typing, deletion, and middle edits. */
export function CpfCnpjInput({value,onValueChange,documentKind='auto',maxLength=18,...props}:CpfCnpjInputProps){
 const ref=useRef<HTMLInputElement>(null);
 const caretCount=useRef<number|null>(null);
 const shown=formatCpfCnpj(value||'',documentKind);

 useLayoutEffect(()=>{
  if(caretCount.current===null||!ref.current)return;
  const count=caretCount.current;
  caretCount.current=null;
  if(typeof document!=='undefined'&&document.activeElement===ref.current){
   const position=documentCaretPosition(shown,count);
   ref.current.setSelectionRange(position,position);
  }
 },[shown]);

 const handleChange=(event:React.ChangeEvent<HTMLInputElement>)=>{
  const input=event.currentTarget;
  const beforeCaret=input.value.slice(0,input.selectionStart??input.value.length);
  caretCount.current=(beforeCaret.match(/[A-Z0-9]/gi)||[]).length;
  onValueChange(formatCpfCnpj(input.value,documentKind));
 };

 return <input {...props} ref={ref} type="text" inputMode="text" autoCapitalize="characters"
  maxLength={maxLength} value={shown} onChange={handleChange}/>;
}
