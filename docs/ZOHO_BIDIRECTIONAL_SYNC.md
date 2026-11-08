# FLOWTASK — sincronização bidirecional Zoho Sheet ↔ Firestore

## Sistema Corrente — consulta pela Chave Obra + Venda e espelhamento de etapa

A identificação de cada linha Zoho utiliza **Chave = código da Obra + Venda**: `A4` + `5656` = `A45656`. A mesma regra está em `src/services/zohoSyncKey.ts` e na consulta cadastral `src/services/saleWorkMatching.ts`. Para a Zoho, o cadastro usa agora o endpoint protegido `POST /api/lookup-key` do Worker, que faz consulta por critério na coluna **Chave**, sem percorrer o limite de prévia de 5.000 linhas. A busca não altera registros e rejeita chave inexistente, repetida ou incongruente com os campos Venda/Obra.

Quando uma etapa muda e é confirmada no Firestore, `src/services/zohoStageSync.ts` solicita `POST /api/update-stage` para modificar **somente** o campo de status da linha com Chave exclusiva. O Worker valida a linha e verifica o status anterior no critério de alteração. Falhas são registradas separadamente na interface; **não há transação distribuída entre Firestore e Zoho**. A exportação utiliza `exportSyncedZohoShape`, preservando nomes, posição de colunas, linhas e dados originais da resposta da Zoho, substituindo somente a coluna de status dos processos correspondentes. Se uma chave aparecer em mais de uma linha, o CSV é bloqueado. A exportação não grava diretamente na Zoho.

**Pré-requisito para funcionar no aplicativo:** o Worker atualizado precisa ser publicado no Cloudflare com OAuth READ/UPDATE e os vínculos de planilha/aba/linha de cabeçalhos devem estar configurados por categoria. Alterar apenas o GitHub não modifica o Worker publicado. A configuração de vínculo atual reside no navegador; outros dispositivos podem precisar configurá-la novamente. Consulte também os testes `tests/zohoSyncKey.test.ts`, `tests/zohoCloudflareWorker.test.mjs` e `tests/zohoSheetClient.test.tsx`.


> **Escopo separado da implementação atual:** o Worker `cloudflare/zoho-worker/src/index.js` agora oferece **sincronização unidirecional e específica de status/etapa, FLOWTASK → Zoho**, baseada exclusivamente na chave `Cód. obra + Venda`. Essa operação não faz parte da conciliação bidirecional geral proposta neste documento: não altera os campos cadastrais ou financeiros e não permite à planilha mudar etapas no Firestore. Somente uma linha com chave única recebe a atualização, usando permissão `ZohoSheet.dataAPI.UPDATE`. A sincronização de dados gerais, controle de revisão tridirecional e resolução de conflitos seguem pendentes. Leia [README](../README.md).

## Estado da implementação

**Proposta técnica em desenvolvimento; nenhum dado de produção foi sincronizado.**
O módulo `src/utils/zohoSyncReconciliation.ts` implementa somente a **conciliação pura de três versões**. A publicação de uma API OAuth Cloudflare Worker, a persistência de revisões, os endpoints de sincronização, as verificações de acesso e a interface de revisão de conflitos **ainda são tarefas pendentes**. Não acione sincronização real sem esses controles.

## Política de integridade

- **Firestore é o registro operacional oficial** de processos, financeiros, permissões, usuários, aprovações, auditorias, documentos, parcelas, histórico e alterações de etapa.
- O Zoho Sheet é uma cópia de colaboração externa, inicialmente para campos não críticos.
- Não importar planilhas automaticamente como registros completos do tipo `ProcessTask`. Não executar `rowToTask` de Google Sheets para linhas Zoho: essa rotina pode introduzir defaults e não preserva campos desconhecidos.
- **Identificação:** cada linha deve conter `processId` imutável; células editadas, linhas novas sem ID, IDs duplicados e exclusões devem ser bloqueados e encaminhados à revisão manual. Ausência de linha Zoho **não é ordem para excluir**.
- **Campos inicialmente sincronizáveis:** `taskName`, `description`, `notes`, `clientName`, `enterprise`, `loteamento`, `quadra`, `lote`. Alterações em dados cadastrais de cliente devem estar sujeitas às permissões do administrador e à trilha de auditoria. Documentos de identificação (CPF/CNPJ) e dados bancários não estão incluídos.
- **Campos bloqueados:** categoria, status, etapa, prazos SLA, aprovação, histórico, comentários, autenticação, credenciais, valores, deduções, IPTU, taxas, parcelas, restituições e permissões. A expansão da lista requer validações dedicadas, revisão das regras de negócio e testes.
- Uma edição no Zoho não corresponde à identidade Firebase de um editor individual: **cada alteração externa será atribuída à conexão Zoho e deverá ser revisada por um administrador habilitado**, com origem, momento e diferença armazenados para auditoria.
- A planilha não pode atribuir permissões ou ampliar escopo de usuários.

## Conciliação de alterações

Para cada campo autorizado, compare:

- `baseline`: último valor confirmado como igual no Firestore e na Zoho.
- `firestore`: valor lido diretamente do Firestore na revisão atual.
- `zoho`: valor lido da planilha na revisão atual.

| Estado | Resultado |
|---|---|
| Apenas Firestore mudou | Proposta de exportação Zoho |
| Apenas Zoho mudou | Proposta de importação Firestore, exigindo aprovação e transação |
| Mudanças em campos diferentes | Propostas independentes, desde que ambas passem na verificação |
| Ambos mudaram o mesmo campo para o mesmo valor | Nada a fazer |
| Ambos mudaram o mesmo campo para valores distintos | **Conflito**, sem gravação automática nesse processo |
| Baseline ausente, ID ausente, linha duplicada ou erro de autorização | **Bloquear**, exigir vinculação/revisão |
| Linha ausente na Zoho | Não excluir no Firestore |
| Processo ausente no Firestore | Não recriar ou ressuscitar pelo Zoho |

A decisão do administrador sobre conflitos deve ficar em registro auditável. Não usar “última atualização vence” como regra universal.

## Etapas obrigatórias antes de publicar

1. Configurar o OAuth Zoho em **Cloudflare Workers Free**, no Worker já criado `flowtask-zoho-api.yhanrl16.workers.dev`, usando D1 `ZOHO_DB` e Secrets, sem Firebase Functions Blaze. O `/callback` **ainda precisa ser implementado**. Rotacionar qualquer segredo exposto anteriormente.
2. Armazenar no D1 exclusivamente tokens **criptografados por usuário**, estado OAuth de uso único com expiração, baseline por `processId`, revisão e lote; cuidar de exclusões e TTL. Criar migrações SQL de schema. Segredo AES-GCM de 32 bytes e chave aleatória nunca vão ao GitHub.
3. Validar Firebase ID token **no servidor** por chave pública, incluindo assinatura, audiência, emissor e expiração, e consultar diretamente perfil/departamento/política no Firestore via API segura. Nenhum cabeçalho de UID enviado pelo cliente substitui identidade verificada.
4. Usar contas de serviço com privilégios mínimos caso o Worker acesse Firestore, armazenadas apenas em secrets; respeitar todas as permissões de negócio que o Firebase Admin SDK não aplica automaticamente.
5. Criar endpoints `preview`, `resolve`, `apply` e `status` com autorização por operação, limites de lote, rate limiting e idempotência. Jamais expor tokens Zoho a React.
6. Para importar, fazer **transação Firestore com leitura atual**, comparar hash/revisão da baseline e campos modificados, aplicar apenas campos permitidos, auditar cada mutação. Nunca sobrescrever o `task` integral com uma cópia antiga.
7. Para exportar, verificar revisão/hash da linha Zoho antes de sobrescrever. Se a API não oferecer atualização condicional suficiente, utilizar somente uma fila de revisão explícita para mudanças concorrentes, ou reservar células/planilha de integração para controle. Em falha parcial, preservar baseline antiga e registrar divergência; implementar reconciliação de compensação e retries idempotentes.
8. A UI deve exibir prévia lado a lado, autor da proposta, origem, conflito por campo e botões separados para **aprovar entrada** ou **aprovar saída**. Nunca ativar autosync para processos reais antes de uma homologação.
9. Rodar testes de criação, edição concorrente, remoção, revogação de acesso, conflito de pagamentos, rede indisponível, expiração de OAuth, token trocado, paginação e migração reversível em projeto de teste sem dados financeiros reais.
10. Fazer backup verificável de Firestore e planilha antes da primeira sincronização; plano de rollback e trilha de auditoria. Deploy do Cloudflare separado do merge no GitHub.

## Observações sobre custos

Cloudflare Workers e D1 têm cotas gratuitas, não garantem custo zero acima dos limites. O Firebase Spark tem cotas específicas, e exportações/backups podem exigir soluções alternativas. Validar disponibilidade de API do Zoho na assinatura do usuário e limites atuais antes de habilitar produção.

## Validação técnica parcial

`npm test` inclui `tests/zohoSyncReconciliation.test.ts`, que testa os cenários determinísticos de reconciliação e bloqueio dos campos sensíveis. Testes puros **não verificam** integração OAuth, autenticação real, escrita no Firestore ou operações de planilha Zoho.
