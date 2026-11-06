/**
 * Preferências locais do renomeador de boletos. Não altera documentos,
 * processos nem regras compartilhadas do Firestore.
 */
export const BOLETO_RECEITA_SETTINGS_KEY='flowtask_boleto_receita_settings_v1';
export const BOLETO_RECEITA_SETTINGS_EVENT='flowtask-boleto-receita-settings-updated';
export const BOLETO_RECEITA_TEMPLATE='BOLETO QD [quadra] LT [lote] [obra] RECEITA [receitaTipo] [periodoReceita] VENC [vencimento]';
export const BOLETO_RECEITA_TOKENS=[
 'quadra','lote','obra','receitaTipo','periodoReceita','vencimento',
] as const;
export type BoletoReceitaToken=(typeof BOLETO_RECEITA_TOKENS)[number];
export interface BoletoReceitaSettings{
 template:string;
 revenueTypes:string[];
}
export const DEFAULT_BOLETO_RECEITA_SETTINGS:BoletoReceitaSettings={
 template:BOLETO_RECEITA_TEMPLATE,
 revenueTypes:['IPTU','LIXO','IPTU E LIXO','CIP','TAXA DE CARTÓRIO','OUTRAS RECEITAS'],
};
export const defaultBoletoReceitaSettings=():BoletoReceitaSettings=>({
 template:BOLETO_RECEITA_TEMPLATE,
 revenueTypes:[...DEFAULT_BOLETO_RECEITA_SETTINGS.revenueTypes],
});

/** Não permitir referências desconhecidas ou repetidas que produzam nomes incorretos. */
export function validateBoletoReceitaTemplate(template:string):void{
 if(typeof template!=='string'||!template.trim()||template.length>500||/[\r\n]/.test(template))
  throw Error('O padrão precisa ter entre 1 e 500 caracteres em uma única linha.');
 const keys=[...template.matchAll(/\[([^\[\]\r\n]*)\]/g)].map(match=>match[1]);
 const noTokens=template.replace(/\[[^\[\]\r\n]*\]/g,'');
 if(noTokens.includes('[')||noTokens.includes(']'))
  throw Error('Use variáveis entre colchetes, como [quadra].');
 for(const key of keys)if(!(BOLETO_RECEITA_TOKENS as readonly string[]).includes(key))
  throw Error('Variável não reconhecida: ['+key+'].');
 for(const key of BOLETO_RECEITA_TOKENS){
  const count=keys.filter(item=>item===key).length;
  if(count!==1)throw Error('Inclua a variável ['+key+'] exatamente uma vez.');
 }
}
export function validateBoletoReceitaSettings(settings:BoletoReceitaSettings):void{
 if(!settings||!Array.isArray(settings.revenueTypes))
  throw Error('Configurações do boleto inválidas.');
 validateBoletoReceitaTemplate(settings.template);
 if(settings.revenueTypes.length>40)
  throw Error('O limite é de 40 tipos de receita.');
 if(settings.revenueTypes.some(value=>typeof value!=='string'||!value.trim()||value.trim().length>80||/[\r\n]/.test(value)))
  throw Error('Informe tipos de receita válidos (até 80 caracteres por tipo).');
 const normalized=settings.revenueTypes.map(value=>value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleUpperCase('pt-BR'));
 if(new Set(normalized).size!==normalized.length)throw Error('Remova os tipos de receita repetidos.');
}
export function loadBoletoReceitaSettings():BoletoReceitaSettings{
 try{
  if(typeof localStorage==='undefined')return defaultBoletoReceitaSettings();
  const raw=localStorage.getItem(BOLETO_RECEITA_SETTINGS_KEY);
  if(!raw)return defaultBoletoReceitaSettings();
  const parsed=JSON.parse(raw) as BoletoReceitaSettings;
  validateBoletoReceitaSettings(parsed);
  return {template:parsed.template,revenueTypes:parsed.revenueTypes.map(item=>item.trim())};
 }catch{return defaultBoletoReceitaSettings();}
}
export function saveBoletoReceitaSettings(settings:BoletoReceitaSettings):void{
 validateBoletoReceitaSettings(settings);
 if(typeof localStorage==='undefined')throw Error('O armazenamento do navegador não está disponível.');
 localStorage.setItem(BOLETO_RECEITA_SETTINGS_KEY,JSON.stringify({
  template:settings.template.trim(),
  revenueTypes:settings.revenueTypes.map(value=>value.trim()),
 }));
 if(typeof window!=='undefined')window.dispatchEvent(new Event(BOLETO_RECEITA_SETTINGS_EVENT));
}
export function resetBoletoReceitaSettings():void{
 if(typeof localStorage==='undefined')throw Error('O armazenamento do navegador não está disponível.');
 localStorage.removeItem(BOLETO_RECEITA_SETTINGS_KEY);
 if(typeof window!=='undefined')window.dispatchEvent(new Event(BOLETO_RECEITA_SETTINGS_EVENT));
}
