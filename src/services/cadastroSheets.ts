import {lookupWorkCode} from './companyWorks';
import {repairTextEncoding} from '../utils/textEncoding';
export const CADASTRO_HEADERS = ['Cód. empresa','Chave','Empresa','Cód. obra','Obra','Identificador','CCI','Logradouro','Venda','Status da unidade','Tipologia de produção','Valor de tabela','Cód. cliente','Nome do cliente','CPF/CNPJ do cliente','Data da venda','Distrato por cessão','Data do distrato','Data de cessão','Categoria de distrato','Status da inad.','Nº de parcelas inadimplentes','Valor pago s/ encargos','Sin. de neg. s/ encargos','Obs','E-mail','Telefone','Endereço','Número','Complemento','Bairro','CEP','Cidade','UF','Area','Titular (IPTU)','RESPONSABILIDADE'];
export type CadastroVenda = Record<string, string>;
const normalize = (value: string) => repairTextEncoding(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');

export const CADASTRO_SOURCE_KEY = 'flowtask_google_cadastro_source_v1';
export type CadastroSourceConfig = {spreadsheetId:string;sheetName:string};
export function getCadastroSourceConfig():CadastroSourceConfig|null {
 try {const config=JSON.parse(localStorage.getItem(CADASTRO_SOURCE_KEY)||'null');
  return config&&typeof config.spreadsheetId==='string'&&typeof config.sheetName==='string'?config:null;
 } catch {return null;}
}
export function extractCadastroSpreadsheetId(raw:string):string {
 const match=raw.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
 return match?match[1]:raw.trim();
}
function escapeSheetName(name:string){return "'"+name.replace(/'/g,"''")+"'";}
export async function fetchCadastroRows(token:string,spreadsheetId:string,sheetName='Dados Cadastrais'):Promise<CadastroVenda[]> {
 if(!token)throw new Error('Conecte sua conta Google para consultar o cadastro em tempo real.');
 if(!spreadsheetId)throw new Error('O administrador precisa vincular uma planilha cadastral.');
 const range=encodeURIComponent(escapeSheetName(sheetName)+'!A1:ZZ');
 const response=await fetch('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(spreadsheetId)+'/values/'+range+'?valueRenderOption=FORMATTED_VALUE',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
 if(!response.ok)throw new Error('Não foi possível consultar a planilha cadastral (HTTP '+response.status+'). Confira o acesso e a aba configurada.');
 const data=await response.json() as {values?:string[][]};
 const rows=data.values||[];
 if(!rows.length)throw new Error('A planilha cadastral está vazia.');
 const headers=rows[0].map(h=>repairTextEncoding(String(h||'')).trim());
 if(new Set(headers.map(normalize)).size!==headers.length)throw new Error('A planilha possui cabeçalhos duplicados. Corrija antes de consultar.');
 return rows.slice(1).filter(row=>row.some(Boolean)).map(row=>Object.fromEntries(headers.filter(Boolean).map((h,i)=>[h,repairTextEncoding(String(row[i]??''))])));
}
export async function findCadastroVenda(token:string,spreadsheetId:string,venda:string,obra:string,sheetName='Dados Cadastrais'):Promise<CadastroVenda>{
 if(!venda.trim()||!obra.trim())throw new Error('Informe a Chave/Venda e a Obra para identificar um cadastro com segurança.');
 const code=lookupWorkCode(obra);
 if(!code)throw new Error('Selecione o código da obra ou o loteamento com código entre parênteses.');
 const rows=await fetchCadastroRows(token,spreadsheetId,sheetName);
 const get=(row:CadastroVenda,name:string)=>Object.entries(row).find(([h])=>normalize(h)===normalize(name))?.[1]||'';
 const codeToFind=code;
 const matches=rows.filter(row=>{
  const key=get(row,'Chave'),sale=get(row,'Venda'),work=get(row,'Obra'),code=get(row,'Cód. obra');
  const workMatches=lookupWorkCode(code)===codeToFind||lookupWorkCode(work)===codeToFind;
  const saleMatches=normalize(key)===normalize(venda)||normalize(sale)===normalize(venda);
  return workMatches&&saleMatches;
 });
 if(!matches.length)throw new Error('Nenhum cadastro encontrado para esta combinação de Venda e Obra. Confira a planilha vinculada.');
 if(matches.length>1)throw new Error('Há registros duplicados. Informe uma Chave única ou confira os dados da planilha.');
 return matches[0];
}
