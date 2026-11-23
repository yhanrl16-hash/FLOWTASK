/** Classificação informativa baseada em caminhos Git, não em texto privado de PR. */
const RULES=[
 ['Processos e cadastros',/(?:NewProcess|EditProcess|ProcessDetail|ProcessList|ProcessOverview|processCustom|processDuplicate|AdministrativeCsv|administrativeCsv)/i],
 ['Tributos e cálculos',/(?:iptu|tribut|financial|refund|restitution|parcel|installment|administrativeCharge|payment|moneyHistory|municipal|boleto)/i],
 ['Comentários e documentos',/(?:comment|notes?|document|pdf|export|attachment)/i],
 ['Dashboards e relatórios',/(?:dashboard|analytics|report|chart|flowchart|heatmap)/i],
 ['Integrações e sincronização',/(?:zoho|googleSheet|googleAuth|firebase|firestore|sync|reconcil|sharedProcess|sharedStages)/i],
 ['Acesso e segurança',/(?:access|account|auth|policy|security|privacy|user|login|rules)/i],
 ['Interface e acessibilidade',/(?:\.css$|\.scss$|contrast|layout|theme|hologram|globe|navigation)/i],
 ['Histórico e auditoria',/(?:history|histor|audit|version|release|log)/i],
 ['Testes e automação',/(?:^tests\/|^scripts\/|^\.github\/workflows\/)/i],
 ['Documentação',/(?:^docs\/|\.md$)/i],
] as const;
export const HISTORY_UNKNOWN_AREA='Escopo não identificado';
export function classifyHistoryPaths(paths:readonly string[]|undefined):string[]{
 if(!Array.isArray(paths)||!paths.length)return [HISTORY_UNKNOWN_AREA];
 const labels=new Set<string>();
 for(const path of paths){
  if(typeof path!=='string')continue;
  let matched=false;
  for(const [label,pattern] of RULES)if(pattern.test(path)){labels.add(label);matched=true;}
  if(!matched)labels.add('Outros módulos');
 }
 return labels.size?[...labels].sort((a,b)=>a.localeCompare(b,'pt-BR')):[HISTORY_UNKNOWN_AREA];
}
