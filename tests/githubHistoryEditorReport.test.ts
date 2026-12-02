import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {TechnicalHistoryCatalog} from '../src/utils/githubHistoryEditorReport';
import {
 buildTechnicalHistoryEditorReport,buildTechnicalHistoryStructuredLogs,
 summarizeTechnicalHistory,technicalHistoryAreaTotals,HISTORY_REPOSITORY,
} from '../src/utils/githubHistoryEditorReport';

const sha='a'.repeat(40),second='b'.repeat(40);
const sample:TechnicalHistoryCatalog={
 schemaVersion:1,repository:HISTORY_REPOSITORY,generatedAt:'2026-11-23T12:30:00Z',
 coverage:{commitsComplete:true,pullRequestsComplete:false,commitsSource:'git-all',
  pullRequestsSource:'partial',changeFilesComplete:false,changeFilesSource:'git',
  note:'Consulta de PRs parcial por indisponibilidade'},
 pullRequests:[
  {number:12,title:'Corrigir sincronização financeira',state:'merged',draft:false,
   createdAt:'2026-11-20T10:00:00Z',updatedAt:'2026-11-21T10:00:00Z',
   closedAt:'2026-11-21T10:00:00Z',mergedAt:'2026-11-21T10:00:00Z',
   author:'developer',base:'main',head:'fix/tax',headSha:sha,mergeCommitSha:sha,
   commits:2,files:2,additions:25,deletions:4,url:'https://github.com/example/private',
   changedPaths:['src/utils/refundDeductions.ts','tests/financialSummary.test.tsx']},
  {number:13,title:'Ajustar documentação privada',state:'open',draft:false,
   createdAt:'2026-11-22T12:00:00Z',updatedAt:'2026-11-22T12:10:00Z',
   closedAt:null,mergedAt:null,author:'developer2',base:'main',head:'docs/private',headSha:second,
   mergeCommitSha:'',commits:1,files:1,additions:4,deletions:0,url:'https://github.com/example',
   changedPaths:['docs/MODO_CORRENTE.md'],pathsTruncated:true},
 ],
 commits:[
  {sha,subject:'fix: reconcile real tax calculation (#12)',author:'developer',committer:'bot',
   authoredAt:'2026-11-20T10:00:00Z',committedAt:'2026-11-20T11:00:00Z',
   parents:[],prNumber:12,url:'',filesChanged:2,changedPaths:['src/utils/refundDeductions.ts','tests/financialSummary.test.tsx']},
  {sha:second,subject:'docs: update editor protocol',author:'developer2',committer:'developer2',
   authoredAt:'2026-11-22T10:00:00Z',committedAt:'2026-11-22T11:00:00Z',
   parents:[sha],prNumber:13,url:'',filesChanged:1,changedPaths:['docs/MODO_CORRENTE.md']},
 ],
};
const before=JSON.stringify(sample);
const all={pullRequests:sample.pullRequests,commits:sample.commits,scope:'all' as const};
const report=buildTechnicalHistoryEditorReport(sample,all,new Date('2026-11-23T15:10:00Z'));
assert.match(report,/RELATÓRIO TÉCNICO DE ALTERAÇÕES E LOGS PARA REVISÃO DE CÓDIGO/);
assert.match(report,/Resumo de cada mudança/);
assert.match(report,/PR #12 \[MERGED\] Corrigir sincronização financeira/);
assert.match(report,/PR #13 \[OPEN\] Ajustar documentação privada/);
assert.match(report,/COMMIT a{40}/);
assert.match(report,/Mesclagem: 21\/11\/2026/);
assert.match(report,/tests\/financialSummary\.test\.tsx/);
assert.match(report,/npx|npm run lint/);
assert.match(report,/cobertura parcial/i);
assert.match(report,/NÃO INCLUÍDO NO CATÁLOGO/);
assert.match(report,/STATUS DA INSPEÇÃO FUNCIONAL: NÃO EXECUTADA/);
assert.match(report,/MATRIZ GERAL DE VALIDAÇÃO FUNCIONAL/);
assert.match(report,/\[NÃO VERIFICADO\] Contas e acesso/);
assert.match(report,/\[NÃO VERIFICADO\] Zoho e planilhas/);
assert.match(report,/\[NÃO VERIFICADO\] Arquivo e remessas/);
assert.match(report,/APROVADO \/ FALHOU \/ NÃO EXECUTADO/);
assert.doesNotMatch(report,/Testes aprovados|CI aprovado|Deploy realizado/);
assert.equal(summarizeTechnicalHistory(sample).length,1);
assert.equal(summarizeTechnicalHistory(sample)[0].summary,'Corrigir sincronização financeira');
assert.equal(technicalHistoryAreaTotals(sample.pullRequests).some(([name])=>name==='Tributos e cálculos'),true);
const parsed=JSON.parse(buildTechnicalHistoryStructuredLogs(sample,all,new Date('2026-11-23T15:10:00Z')));
assert.equal(parsed.verification.ci,'not-attached');
assert.equal(parsed.verification.runtime,'not-attached');
assert.equal(parsed.verification.deployment,'not-confirmed');
assert.equal(parsed.pullRequests.length,2);
assert.equal(parsed.commits.length,2);
const filtered={pullRequests:[sample.pullRequests[0]],commits:[sample.commits[0]],scope:'filtered' as const};
const reduced=buildTechnicalHistoryEditorReport(sample,filtered);
assert.match(reduced,/Escopo da exportação: registros correspondentes aos filtros/);
assert.match(reduced,/PR #12/);
assert.doesNotMatch(reduced,/PR #13/);
assert.equal(JSON.parse(buildTechnicalHistoryStructuredLogs(sample,filtered)).commits.length,1);
const bad={...sample,repository:'unknown/private'};
assert.throws(()=>buildTechnicalHistoryEditorReport(bad,all),/repositório autorizado/);
assert.equal(JSON.stringify(sample),before,'A exportação não deve alterar o catálogo recebido');
const view=readFileSync('src/components/GitHistoryView.tsx','utf8');
assert.match(view,/Resumo do que foi alterado/);
assert.match(view,/Baixar relatório \+ logs \(TXT\)/);
assert.match(view,/Baixar logs estruturados \(JSON\)/);
assert.match(view,/scope:'filtered'/);
assert.match(view,/if\(error\|\|!history\)/,'Sem Firestore não gerar relatório falso');
console.log('Histórico técnico: resumo real, filtros, logs Git, exportação, cobertura, limites de CI e privacidade OK.');


const protocolSample:TechnicalHistoryCatalog={...sample,pullRequests:[
 {...sample.pullRequests[0],editorProtocol:{id:'FT-20261202-TESTE',request:'Ajustar a interface',scope:'Layout',expected:'Exibir campo',changes:[{action:'alterado',before:'Oculto',after:'Visível',reason:'Pedido inicial',previousPr:null},{action:'desfeito',before:'Visível',after:'Oculto',reason:'Reversão solicitada',previousPr:11}],validation:'nao_executada',notes:''}},
 sample.pullRequests[1]
]};
const protocolSelection={pullRequests:protocolSample.pullRequests,commits:[],scope:'all' as const};
const protocolReport=buildTechnicalHistoryEditorReport(protocolSample,protocolSelection);
assert.match(protocolReport,/FT-20261202-TESTE/);
assert.match(protocolReport,/DESFEITO \| Antes: Visível \| Depois: Oculto/);
assert.match(protocolReport,/SEM REGISTRO VÁLIDO DOS PROTOCOLOS 0 E 1/);
assert.equal(JSON.parse(buildTechnicalHistoryStructuredLogs(protocolSample,protocolSelection)).pullRequests[0].editorProtocol.changes.length,2);
