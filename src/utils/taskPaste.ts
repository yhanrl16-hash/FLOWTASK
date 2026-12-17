import {readAdministrativeCsv,csvHeaderKey,isAdministrativeCsv,isJudicialAgreementCsv} from './administrativeCsv';
export const TASK_PASTE_HEADERS=[
 'Obra','CHAVE','LOTEAMENTO','VENDA','IDENTIFICADOR','CÓD. CLIENTE','NOME DO CLIENTE','CPF/CNPJ DO CLIENTE','CCI','VALOR DO DISTRATO','IPTU EM ABERTO (CLIENTE)','ANO REF. IPTU','INADIMPLÊNCIA DESDE','Nº DE PARCELAS','VALOR NOTIF. CARTÓRIO','PUBLICAÇÃO EDITAL','TAXA DE CARTÓRIO','CARTA COBRANÇA','CUSTAS DE IPTU','DATA DA VISTORIA','STATUS DA VISTORIA','VALOR DA VISTORIA','VISTORIA COM FOTO','TIPO DO DISTRATO','VALOR DAS CUSTAS','VALOR A SER PROVISIONADO','USR. CADASTRO','DATA E HORA QUE O INICIOU O PROCESSO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA)','STATUS DO PROCESSO DE DISTRATO','DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APOVAÇÃO).','DATA E HORA DA APROVAÇÃO','INSUMO DISTRATO','INSUMO IPTU','DATA E HORA DA ASSISTENTE','N° ASSISTENTE','STATUS DO PROCESSO'
].join('\t');
/** Never split by spaces or monetary commas. Preserve interior blank cells. */
export function prepareTaskPaste(headersText:string,dataText:string,allowTrailingBlanks=false){
 const separator=headersText.includes('\t')?'\t':headersText.includes(';')?';':headersText.trim().startsWith('|')?'markdown':null;
 if(!separator)throw Error('Cole os cabeçalhos da planilha separados por tabulação ou ponto e vírgula.');
 const headerRows=separator==='markdown'?readPastedProcessTable(headersText):readAdministrativeCsv(headersText,separator);
 if(headerRows.length!==1)throw Error('Cole somente uma linha de cabeçalhos.');
 const headers=headerRows[0];
 const keys=headers.map(csvHeaderKey);
 if(keys.some((key,i)=>!key||keys.indexOf(key)!==i))throw Error('Há cabeçalhos vazios ou repetidos.');
 const data=dataText.trim().startsWith('|')?readPastedProcessTable(dataText):readAdministrativeCsv(dataText,separator==='markdown'?'auto':separator);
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

const markdownLine=(line:string)=>/^\s*\|.*\|\s*$/.test(line);
const markdownCells=(line:string)=>line.trim().slice(1,-1).split(/(?<!\\)\|/).map(cell=>cell.trim().replace(/^\*\*(.*?)\*\*$/,'$1').replace(/\\\|/g,'|'));
const alignmentRow=(cells:string[])=>cells.length>0&&cells.every(cell=>/^:?-{3,}:?$/.test(cell.replace(/\s/g,'')));
export const pastedTableCsv=(rows:readonly (readonly string[])[])=>rows.map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join(';')).join('\n');
/** Colagem de tabelas Markdown como as do chat, ou blocos copiados do Excel.
 * Ignora somente linhas de alinhamento e linhas inteiramente vazias. */
export function readPastedProcessTable(text:string):string[][]{
 const lines=text.split(/\r?\n/).filter(line=>line.trim());
 if(lines.length&&lines.every(markdownLine)){
  return lines.map(markdownCells).filter(cells=>!alignmentRow(cells)&&cells.some(cell=>cell.trim()));
 }
 return readAdministrativeCsv(text);
}
/** Uma colagem completa tem cabeçalhos e uma ou mais linhas de dados. */
export function prepareCompleteTaskPaste(text:string,allowTrailingBlanks=false){
 const rows=readPastedProcessTable(text);
 if(rows.length<2||!(isAdministrativeCsv(rows[0])||isJudicialAgreementCsv(rows[0])))throw Error('Cole a primeira linha com os cabeçalhos e todas as linhas dos processos. Inclua obra, venda, cliente e tipo de distrato.');
 return prepareTaskPaste(rows[0].join('\t'),rows.slice(1).map(row=>row.map(v=>'"'+v.replace(/"/g,'""')+'"').join('\t')).join('\n'),allowTrailingBlanks);
}
