import {readAdministrativeCsv,csvHeaderKey} from './administrativeCsv';
export const TASK_PASTE_HEADERS=[
 'Obra','CHAVE','LOTEAMENTO','VENDA','IDENTIFICADOR','CÓD. CLIENTE','NOME DO CLIENTE','CPF/CNPJ DO CLIENTE','VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','INADIMPLÊNCIA DESDE','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','STATUS DA VISTORIA','VALOR DA VISTORIA','VISTORIA COM FOTO','TIPO DO DISTRATO','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO','USR. CADASTRO','DATA E HORA QUE O ACORDO FOI FEITO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)','STATUS DO PROCESSO DE DISTRATO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).','DATA E HORA DA APROVAÇÃO','INSUMO DISTRATO','INSUMO IPTU','DATA E HORA DA ASSISTENTE','N° ASSISTENTE','STATUS DO PROCESSO'
].join('\t');
/** Never split by spaces or monetary commas. Preserve interior blank cells. */
export function prepareTaskPaste(headersText:string,dataText:string,allowTrailingBlanks=false){
 const separator=headersText.includes('\t')?'\t':headersText.includes(';')?';':null;
 if(!separator)throw Error('Cole os cabeçalhos da planilha separados por tabulação ou ponto e vírgula.');
 const headerRows=readAdministrativeCsv(headersText,separator);
 if(headerRows.length!==1)throw Error('Cole somente uma linha de cabeçalhos.');
 const headers=headerRows[0];
 const keys=headers.map(csvHeaderKey);
 if(keys.some((key,i)=>!key||keys.indexOf(key)!==i))throw Error('Há cabeçalhos vazios ou repetidos.');
 const data=readAdministrativeCsv(dataText,separator);
 if(!data.length)throw Error('Cole pelo menos uma linha de dados.');
 if(data.length>10000)throw Error('Limite de 10.000 linhas.');
 const oversized=data.findIndex(row=>row.length>headers.length);
 if(oversized>=0)throw Error('Linha '+(oversized+1)+' dos dados tem mais valores que cabeçalhos. Confira os separadores.');
 const missing=data.flatMap((row,index)=>row.length<headers.length?[{line:index+1,missing:headers.slice(row.length)}]:[]);
 if(missing.length&&!allowTrailingBlanks)return {source:null,headers,missing,count:data.length};
 // Only trailing cells may be padded, after explicit operator confirmation.
 const rows=[headers,...data.map(row=>[...row,...Array(headers.length-row.length).fill('')])];
 const source=rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\n');
 return {source,headers,missing,count:data.length};
}
