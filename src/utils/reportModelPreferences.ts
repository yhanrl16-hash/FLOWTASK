/** User-editable presentation only; original report data and mandatory sections stay intact. */
export const REPORT_MODEL_TITLES=[
 'RELATÓRIO COMPLETO DO PROCESSO',
 'RELATÓRIO GERENCIAL DE PROCESSOS E SLA',
 'GUIA DE REMESSA DE PROCESSOS',
 'RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO ARQUIVO',
 'RELATÓRIO DE PROCESSOS ENCAMINHADOS PARA O ARQUIVO',
 'RELATÓRIO DE PROCESSOS PENDENTES DE ENVIO AO FINANCEIRO',
 'RELATÓRIO DE PROCESSOS ENCAMINHADOS AO FINANCEIRO',
 'FLOWTASK — RELATÓRIO COMPLETO — MODELO EM BRANCO',
 'FLOWTASK — RESUMO FINANCEIRO — MODELO EM BRANCO',
] as const;
export type ReportModel={organization:string;subtitle:string;title:string;accent:string;titleSize:number;organizationSize:number};
const clean=(v:unknown,max:number,fallback:string)=>typeof v==='string'&&v.trim()?v.trim().replace(/[\r\n\t]+/g,' ').slice(0,max):fallback;
const size=(v:unknown,fallback:number,min:number,max:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.round(v))):fallback;
export function defaultReportModel(title:string):ReportModel{
 return {organization:'FIX URBANISMO',subtitle:'CONTROLE DE PROCESSOS',title,accent:'#166534',titleSize:11,organizationSize:16};
}
export function normalizeReportModel(value:unknown,title:string):ReportModel{
 const d=defaultReportModel(title),v=value&&typeof value==='object'?value as Partial<ReportModel>:{};
 return {organization:clean(v.organization,44,d.organization),subtitle:clean(v.subtitle,65,d.subtitle),title:clean(v.title,110,d.title),accent:typeof v.accent==='string'&&/^#[0-9a-f]{6}$/i.test(v.accent)?v.accent:d.accent,titleSize:size(v.titleSize,11,9,14),organizationSize:size(v.organizationSize,16,11,18)};
}
const key=(title:string)=>'flowtask:report-model:v1:'+encodeURIComponent(title);
export function readReportModel(title:string):ReportModel{
 try{return normalizeReportModel(typeof localStorage==='undefined'?null:JSON.parse(localStorage.getItem(key(title))||'null'),title);}
 catch{return defaultReportModel(title);}
}
export function saveReportModel(title:string,value:ReportModel):boolean{
 try{localStorage.setItem(key(title),JSON.stringify(normalizeReportModel(value,title)));return true;}catch{return false;}
}
export function resetReportModel(title:string):boolean{
 try{localStorage.removeItem(key(title));return true;}catch{return false;}
}
export function reportModelRGB(hex:string):[number,number,number]{
 return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];
}
