import {classifyHistoryPaths,HISTORY_UNKNOWN_AREA} from './githubHistoryAreas';

export type EditorProtocol={
 id:string;request:string;scope:string;expected:string;
 changes:{action:'adicionado'|'alterado'|'removido'|'desfeito'|'restaurado'|'nao_executado';before:string;after:string;reason:string;previousPr:number|null}[];
 validation:'aprovada'|'falhou'|'parcial'|'nao_executada';notes:string;
};
export type HistoryPullRequest={
 number:number;title:string;state:'open'|'closed'|'merged'|'unknown';draft:boolean;
 createdAt:string|null;updatedAt:string|null;closedAt:string|null;mergedAt:string|null;
 author:string;base:string;head:string;headSha:string;mergeCommitSha:string;
 commits:number|null;files:number|null;additions:number|null;deletions:number|null;
 url:string;changedPaths?:string[];pathsTruncated?:boolean;scopeSource?:string;editorProtocol?:EditorProtocol|null;
};
export type HistoryCommit={
 sha:string;subject:string;author:string;committer:string;authoredAt:string|null;committedAt:string|null;
 parents:string[];prNumber:number|null;url:string;filesChanged?:number|null;
 changedPaths?:string[];pathsTruncated?:boolean;
};
export type TechnicalHistoryCatalog={
 schemaVersion:number;repository:string;generatedAt:string|null;
 coverage:{commitsComplete:boolean;pullRequestsComplete:boolean;commitsSource:string;
  pullRequestsSource:string;changeFilesComplete?:boolean;changeFilesSource?:string;note:string};
 commits:HistoryCommit[];pullRequests:HistoryPullRequest[];
};
export type TechnicalHistorySelection={
 pullRequests:readonly HistoryPullRequest[];commits:readonly HistoryCommit[];
 scope:'all'|'filtered';
 viewEvidence?:{category:'prs'|'commits';status:string;area:string;from:string;to:string;order:'asc'|'desc';searchPresent:boolean;matchedCount:number;page:number;pageSize:number;visibleReferences:(number|string)[]};
};
export const HISTORY_REPOSITORY='yhanrl16-hash/FLOWTASK';
export const FLOWTASK_FUNCTIONAL_REVIEW_MATRIX=[
 ['Contas e acesso','Login, senha/usuário, perfis, permissões e aceites das políticas'],
 ['Cadastro de processos','Criação, alteração, campos por tipo, identificação, pesquisa e filtros'],
 ['Importação CSV e duplicidades','Importação por arquivo ou texto, mapeamento, repetidos e idempotência'],
 ['Distrato e retenções','Juros, descontos, cálculos, IPTU, custas e saldo em centavos'],
 ['Cancelamento ADM','Receitas, custos, históricos, dados importados e validação de divergências'],
 ['Manutenção e parcelas','Distribuição, parcelas fixas, sincronização ADM e saldo final'],
 ['Revisão e pendências','Checklist, dispensas, bloqueios, persistência e alertas'],
 ['Documentos e caminhos','Anexos, caminhos, acesso, dispensas e links'],
 ['Etapas e SLA','Transições, histórico, expediente, prazos, pausas e tempos'],
 ['Aprovação','Encaminhamento, data/hora manual, notas, confirmações e permissões'],
 ['Pagamento e contabilidade','Alocações, datas, protocolos, agendamento, histórico e comprovantes'],
 ['Comentários e modelos','CAPYS, oficial, contábeis, campos manuais e preservação das edições'],
 ['Arquivo e remessas','Arquivamento, remessas em lote, idempotência, guias e comentários'],
 ['Notas','Visibilidade pública/privada, layout, salvar, impressão e movimentação'],
 ['Dashboard e Analytics','Indicadores, BI, gráficos, atualização, filtros e personalização'],
 ['Relatórios e exportações','PDF, CSV, Excel, resumos, paginação, datas e fontes corretas'],
 ['Auditoria e logs','Rastreamento por abas, duplicidades, alterações e diagnóstico de erros'],
 ['Zoho e planilhas','OAuth, importação, chaves únicas, sincronização, conflitos e auditoria'],
 ['Firestore e segurança','Regras de acesso, persistência concorrente, contas e publicação'],
 ['Configurações e catálogos','Fórmulas, etapas, tipos de custo, modelos e parâmetros financeiros'],
 ['Interface e acessibilidade','Contraste, navegação, responsividade, carregamento e teclado'],
] as const;

const orNA=(text:string|number|null|undefined)=>text===null||text===undefined||text===''?'[NÃO INFORMADO]':String(text);
const date=(text:string|null|undefined)=>{
 if(!text)return '[NÃO INFORMADO]';
 const d=new Date(text);
 return Number.isNaN(d.valueOf())?'[DATA INVÁLIDA]':d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',hour12:false});
};
export function summarizeTechnicalHistory(history:TechnicalHistoryCatalog,limit=8){
 return history.pullRequests.filter(p=>p.state==='merged')
 .slice().sort((a,b)=>
  (Date.parse(b.mergedAt||b.updatedAt||'')||0)-(Date.parse(a.mergedAt||a.updatedAt||'')||0))
 .slice(0,Math.max(0,limit))
 .map(pr=>({
  id:pr.number,
  summary:pr.title?.trim()||'Alteração sem título cadastrado',
  when:date(pr.mergedAt),
  areas:classifyHistoryPaths(pr.changedPaths),
  source:'https://github.com/'+HISTORY_REPOSITORY+'/pull/'+pr.number,
 }));
}
export function technicalHistoryAreaTotals(pullRequests:readonly HistoryPullRequest[]){
 const counts=new Map<string,number>();
 for(const pr of pullRequests){
  for(const area of classifyHistoryPaths(pr.changedPaths)){
   if(area!==HISTORY_UNKNOWN_AREA)counts.set(area,(counts.get(area)||0)+1);
  }
 }
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'pt-BR'));
}
export function buildTechnicalHistoryEditorReport(
 history:TechnicalHistoryCatalog,selection:TechnicalHistorySelection,
 issuedAt=new Date(),
):string{
 if(history.repository!==HISTORY_REPOSITORY)throw Error('Histórico não corresponde ao repositório autorizado.');
 const {pullRequests,commits,scope}=selection;
 const complete=history.coverage.pullRequestsComplete&&history.coverage.commitsComplete;
 const areas=technicalHistoryAreaTotals(pullRequests);
 const changedTests=[...new Set([
  ...pullRequests.flatMap(pr=>pr.changedPaths||[]),
  ...commits.flatMap(commit=>commit.changedPaths||[]),
 ].filter(p=>/^tests\/|^\.github\/workflows\//.test(p)))].sort();
 const lines=[
  'FLOWTASK — RELATÓRIO TÉCNICO DE ALTERAÇÕES E LOGS PARA REVISÃO DE CÓDIGO',
  'Evidência da visualização na emissão: '+(selection.viewEvidence?JSON.stringify(selection.viewEvidence):'[NÃO CAPTURADA]'),
  'Gerado em: '+date(issuedAt.toISOString()),
  'Repositório: '+HISTORY_REPOSITORY,
  'Fonte: catálogo privado de metadados do Git e da API GitHub, autorizado no Firestore.',
  'Instantâneo do catálogo: '+date(history.generatedAt),
  'Escopo da exportação: '+(scope==='all'?'todo o catálogo disponível':'registros correspondentes aos filtros da tela'),
  'Cobertura do Git: '+(history.coverage.commitsComplete?'declarada completa':'PARCIAL / NÃO CONFIRMADA'),
  'Cobertura dos PRs: '+(history.coverage.pullRequestsComplete?'declarada completa':'PARCIAL / NÃO CONFIRMADA'),
  'Arquivos alterados: '+(history.coverage.changeFilesComplete?'índice declarado completo (listagens por registro podem estar truncadas)':'metadados parciais / incompletos'),
  'Observação de cobertura: '+orNA(history.coverage.note),
  'ATENÇÃO: um commit ou PR mesclado NÃO confirma compilação, testes, implantação ou funcionamento em produção.',
  'Logs de execução do navegador, Firestore e GitHub Actions NÃO acompanham este catálogo. Para esses resultados, consultar as fontes autorizadas e anexá-los separadamente.',
  '',
  '========== 1. RESUMO EXECUTIVO DO QUE FOI ALTERADO ==========',
  'Pull requests selecionados: '+pullRequests.length,
  '  Mesclados: '+pullRequests.filter(x=>x.state==='merged').length,
  '  Abertos: '+pullRequests.filter(x=>x.state==='open').length,
  '  Fechados sem merge: '+pullRequests.filter(x=>x.state==='closed').length,
  '  Estado não informado: '+pullRequests.filter(x=>x.state==='unknown').length,
  'Commits selecionados: '+commits.length,
  'Áreas identificadas pelos arquivos Git:',
  ...(areas.length?areas.map(([area,count])=>'  - '+area+': '+count+' PR(s)'):['  [NÃO IDENTIFICADAS]']),
  'Resumo de cada mudança (títulos cadastrados no GitHub, sem interpretação ou garantia funcional):',
  ...(pullRequests.length?pullRequests.map(pr=>
   '  PR #'+pr.number+' ['+pr.state.toUpperCase()+'] '+(pr.title||'[SEM TÍTULO]')+
   ' | áreas: '+classifyHistoryPaths(pr.changedPaths).join(', ')+
   ' | merge: '+date(pr.mergedAt)):['  [SEM PRs NO ESCOPO]']),
  '',
  '========== 2. LOGS DE ALTERAÇÕES — PULL REQUESTS ==========',
 ];
 for(const pr of pullRequests){
  lines.push(
   '',
   'PR #'+pr.number+' — '+orNA(pr.title),
   'Estado: '+pr.state+(pr.draft?' (rascunho)':''),
   'Resumo informado no PR: '+orNA(pr.title),
   'Área(s) potencialmente afetada(s): '+classifyHistoryPaths(pr.changedPaths).join(', '),
   'Autor: '+orNA(pr.author),
   'Criação: '+date(pr.createdAt)+' | Atualização: '+date(pr.updatedAt),
   'Fechamento: '+date(pr.closedAt)+' | Mesclagem: '+date(pr.mergedAt),
   'Branch: '+orNA(pr.head)+' → '+orNA(pr.base),
   'SHA da branch: '+orNA(pr.headSha)+' | SHA do merge: '+orNA(pr.mergeCommitSha),
   'Commits: '+orNA(pr.commits)+' | Arquivos: '+orNA(pr.files)+
    ' | Linhas +'+orNA(pr.additions)+' / -'+orNA(pr.deletions),
   'Caminhos identificados: '+(pr.changedPaths?.length?pr.changedPaths.join(', '):'[NÃO INFORMADOS]'),
   'Escopo do PR: '+(pr.pathsTruncated?'LISTA RESUMIDA / TRUNCADA':'conforme metadados disponíveis'),
   'Fonte para conferir diff, comentários e revisões: https://github.com/'+HISTORY_REPOSITORY+'/pull/'+pr.number,
   'Resultado dos testes e da implantação deste PR: [NÃO INCLUÍDO NO CATÁLOGO; VERIFICAR CI / DEPLOY]',
  );
 }
 lines.push('','========== PROTOCOLOS 0 E 1 — RASTREABILIDADE POR SOLICITAÇÃO ==========',
  'Declarações do editor; não equivalem a verificação de diff, CI ou deploy.',
  'PRs com registro: '+pullRequests.filter(pr=>pr.editorProtocol).length,
  'PRs sem registro válido: '+pullRequests.filter(pr=>!pr.editorProtocol).length);
 for(const pr of pullRequests){
  const record=pr.editorProtocol;
  lines.push('','PR #'+pr.number+' | '+pr.state+' | Editor: '+orNA(pr.author)+' | Criação: '+date(pr.createdAt));
  if(!record){lines.push('SEM REGISTRO VÁLIDO DOS PROTOCOLOS 0 E 1');continue;}
  lines.push('Protocolo 0 — '+record.id,'Solicitação: '+record.request,'Escopo: '+record.scope,'Esperado: '+record.expected,
   'Protocolo 1 — eventos informados em ordem');
  if(!record.changes.length)lines.push('Nenhuma alteração declarada até a coleta.');
  for(const event of record.changes)lines.push('  '+event.action.toUpperCase()+' | Antes: '+event.before+' | Depois: '+event.after+' | Motivo: '+event.reason+' | PR anterior: '+orNA(event.previousPr));
  lines.push('Validação declarada: '+record.validation,'Observações: '+orNA(record.notes),'Fonte: https://github.com/'+HISTORY_REPOSITORY+'/pull/'+pr.number);
 }
 lines.push('','========== 3. LOGS DE COMMITS / GIT ===========');
 if(!commits.length)lines.push('[NENHUM COMMIT NO ESCOPO]');
 for(const commit of commits){
  lines.push('',
   'COMMIT '+orNA(commit.sha),
   'Alteração registrada: '+orNA(commit.subject),
   'Autor: '+orNA(commit.author)+' | Committer: '+orNA(commit.committer),
   'Autoria: '+date(commit.authoredAt)+' | Commit: '+date(commit.committedAt),
   'Pais: '+(commit.parents?.join(', ')||'[NÃO INFORMADOS]')+
   ' | PR relacionado: '+orNA(commit.prNumber),
   'Arquivos identificados: '+(commit.changedPaths?.join(', ')||'[NÃO INFORMADOS]')+
    (commit.pathsTruncated?' [LISTA TRUNCADA]':''),
   'Fonte: https://github.com/'+HISTORY_REPOSITORY+'/commit/'+commit.sha,
  );
 }
 lines.push('','========== 4. ARQUIVOS DE TESTE E AUTOMAÇÃO IDENTIFICADOS ==========',
  ...(changedTests.length?changedTests.map(path=>'  - '+path):[
   '  Nenhum caminho de teste informado neste recorte; isso NÃO significa que não existam testes.',
  ]),
  'ATENÇÃO: caminhos identificados são referências para execução pelo editor, não resultados de testes.',
  '',
  '========== 5. ROTEIRO OBRIGATÓRIO PARA O EDITOR DE CÓDIGO ==========',
  '[ ] Ler AGENTS.md, docs/MODO_CORRENTE.md, docs/MODO_ANCORA.md e docs/CONSISTENCY_MAP.json.',
  '[ ] Revisar os PRs e arquivos alterados, com dependências das áreas envolvidas.',
  '[ ] Conferir comportamento real de cada funcionalidade afetada: cadastro, persistência, permissões, sincronização, telas, relatórios, comentários e fluxos dependentes.',
  '[ ] Executar npm run check:consistency, npm run lint, testes afetados e npm run build; registrar comandos, datas e resultados.',
  '[ ] Conferir GitHub Actions para PR, commit e branch exatos: https://github.com/'+HISTORY_REPOSITORY+'/actions',
  '[ ] Validar permissões do Firestore e resultado de sincronização nos dispositivos autorizados quando aplicável.',
  '[ ] Verificar implantação no Cloudflare e a versão realmente servida; NÃO assumir publicação por haver merge.',
  '[ ] Reproduzir cada defeito com dados sintéticos e corrigir funções compartilhadas sem alterar históricos, CSV ou processos reais.',
  '[ ] Documentar falhas, testes que faltam, pontos não verificados e PRs corretivos; distinguir resultados de código, CI e produção.',
  'STATUS DA INSPEÇÃO FUNCIONAL: NÃO EXECUTADA POR ESTA EXPORTAÇÃO.',
  '',
  '========== 6. MATRIZ GERAL DE VALIDAÇÃO FUNCIONAL (A SER EXECUTADA) ==========',
  'Cada linha exige teste do comportamento real, confronto com o código atual e evidência do ambiente. Sem execução, o estado é NÃO VERIFICADO.',
  ...FLOWTASK_FUNCTIONAL_REVIEW_MATRIX.map(([name,checks],index)=>
   String(index+1).padStart(2,'0')+'. [NÃO VERIFICADO] '+name+' — '+checks+
    ' | Resultado: APROVADO / FALHOU / NÃO EXECUTADO / SEM EVIDÊNCIA | Evidência: __________________'),
  'Observação: esta é uma matriz orientadora ampla; novas funcionalidades e integrações devem ser adicionadas pelo editor ao revisar o código.',
  '',
  '========== 7. COMO COMPLEMENTAR COM LOGS DO PROCESSO ==========',
  'Para uma divergência de processo, anexar o LOG TÉCNICO POR ABA obtido no detalhe do processo no FLOWTASK.',
  'Esse log é separado do histórico de Git e deve omitir dados pessoais antes de ser compartilhado fora das pessoas autorizadas.',
  'Os logs de execução GitHub Actions e de produção devem ser obtidos nas ferramentas correspondentes, com privilégios apropriados.',
  'Documento confidencial: contém metadados de um repositório privado. Compartilhar apenas com editores autorizados.',
  'FIM DO RELATÓRIO.'
 );
 if(!complete)lines.push('AVISO FINAL: cobertura parcial — não afirmar que este relatório contém todo o histórico do projeto.');
 return lines.join('\n');
}
export function buildTechnicalHistoryStructuredLogs(
 history:TechnicalHistoryCatalog,selection:TechnicalHistorySelection,issuedAt=new Date(),
):string{
 if(history.repository!==HISTORY_REPOSITORY)throw Error('Histórico não corresponde ao repositório autorizado.');
 return JSON.stringify({
  reportType:'flowtask-technical-git-audit',
  schemaVersion:1,
  generatedAt:issuedAt.toISOString(),
  repository:HISTORY_REPOSITORY,
  sourceCatalogGeneratedAt:history.generatedAt,
  coverage:history.coverage,
  scope:selection.scope,
  viewEvidence:selection.viewEvidence??null,
  verification:{
   source:'git-metadata-only',tests:'not-attached',ci:'not-attached',
   deployment:'not-confirmed',runtime:'not-attached',
  },
  summary:{
   pullRequests:selection.pullRequests.length,
   commits:selection.commits.length,
   changedAreas:technicalHistoryAreaTotals(selection.pullRequests),
  },
  pullRequests:selection.pullRequests,
  commits:selection.commits,
 },null,2);
}
export function downloadHistoryEditorFile(content:string,extension:'txt'|'json',scope:'all'|'filtered'){
 const stamp=new Date().toISOString().slice(0,10);
 const name='FLOWTASK_HISTORICO_TECNICO_'+(scope==='all'?'COMPLETO':'FILTRADO')+'_'+stamp+'.'+extension;
 const blob=new Blob(['\uFEFF',content],{type:extension==='json'?'application/json;charset=utf-8':'text/plain;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');
 try{
  a.href=url;a.download=name;document.body.appendChild(a);a.click();
 }finally{a.remove();URL.revokeObjectURL(url);}
}
