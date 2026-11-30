/** Monetary draft uses comma decimals, without grouping while typing. */
export function normalizeCurrencyDraft(raw:string):string|null{
 let text=raw.trim().replace(/^R\$\s*/i,'').replace(/\s/g,'');
 if(!text)return '';
 if(/^-?[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{0,2})?$/.test(text))text=text.replace(/\./g,'');
 else if(text.includes('.')&&!text.includes(','))text=text.replace('.',',');
 if(!/^-?\d*(?:,\d{0,2})?$/.test(text))return null;
 return text.replace(/^(-?)0+(?=\d)/,'$1').replace(/^(-?),/,(_match,sign:string)=>sign+'0,');
}
export function currencyDraftNumber(draft:string):string{
 return draft===''||draft==='-'?'':draft.replace(',','.');
}
export function formatCurrencyInput(value:unknown,grouping=true):string{
 if(value===undefined||value===null||value==='')return '';
 const number=Number(value);
 return Number.isFinite(number)?number.toLocaleString('pt-BR',{useGrouping:grouping,minimumFractionDigits:grouping?2:0,maximumFractionDigits:Math.max(2,Math.min(20,String(number).split('.')[1]?.length||0))}):'';
}
