# FLOWTASK — sincronização bidirecional Zoho Sheet ↔ Firestore

## Configuração: atualizar também as alterações dos campos do processo

No FLOWTASK, acesse **Configurações → Importação de dados → Zoho Sheet → Sincronização automática de alterações — Sistema Corrente**. A configuração é independente para cada categoria: Distrato Unilateral, Distrato Bilateral e Acordo Jurídico.

1. Vincule o link da planilha, a aba, a linha de cabeçalhos e a coluna de Status da categoria.
2. Conecte a conta Zoho com permissão de leitura e edição.
3. Selecione os campos do FLOWTASK que poderão alterar a Zoho e escreva os nomes **exatos** de suas colunas, como `NOME DO CLIENTE`, `QUADRA`, `LOTE`, `OBSERVAÇÕES`. Deixe em branco os campos que não devem ser enviados.
4. Marque **Ativar edição automática na Zoho** e clique em **Salvar configuração de sincronização**.
5. A partir das próximas edições confirmadas no Firestore e iniciadas em um cliente autorizado, **somente depois da confirmação de salvamento no Firestore** o aplicativo enviará à Zoho as colunas cujos valores mudaram; a etapa usa sempre a coluna de Status configurada. As alterações são enfileiradas por processo na ordem local.
6. Em caso de falha, o aplicativo registra uma notificação. Para reenviar os valores atuais dos campos mapeados (e a etapa), use **Reenviar dados mapeados / etapa pela Chave**. O reenvio manual omite valores vazios para não apagar dados antigos sem intenção; apagar um campo durante edição é considerado alteração explícita.

**Segurança e consistência:** a gravação ocorre no endpoint autenticado `POST /api/update-fields` do Worker. Ele procura exclusivamente a Chave `Obra+Venda`, exige uma única linha, confirma existência das colunas, compara os valores antigos no critério de atualização, exige uma linha afetada e consulta novamente o resultado. Nunca adiciona linhas nem altera colunas não mapeadas. Chave, Venda, Obra, CPF/CNPJ, contato e campos financeiros estão protegidos para evitar corrupção de identidade e valores — esses últimos exigem um mapeamento financeiro validado antes de liberar escrita. Não existe transação atômica entre Firestore e Zoho.

**Alcance atualizado em 13/11/2026:** vínculos e mapeamentos salvos são compartilhados no Firestore por categoria, com cache local de compatibilidade. Publicar as regras de segurança do Firestore é pré-requisito para confirmar gravações compartilhadas. O envio automático depende de uma conta Zoho autorizada **no usuário que estiver editando** e somente das alterações confirmadas neste cliente. Alterações feitas em outros navegadores ou dispositivos não são automaticamente exportadas por este mesmo navegador. Para processamento global de todos os usuários em segundo plano, seria necessário persistir as configurações e filas no servidor com mecanismo de sincronização próprio. O Worker atualizado precisa estar efetivamente publicado no Cloudflare para o recurso funcionar.

## Sistema Corrente — consulta pela Chave Obra + Venda e espelhamento de etapa

A identificação de cada linha Zoho utiliza **Chave = código da Obra + Venda**: `A4` + `5656` = `A45656`. A mesma regra está em `src/services/zohoSyncKey.ts` e na consulta cadastral `src/services/saleWorkMatching.ts`. Para a Zoho, o cadastro usa o endpoint protegido `POST /api/lookup-key` do Worker, que consulta a coluna **Chave** por critério, sem depender do limite de prévia de 5.000 linhas. Se a Zoho rejeitar a sintaxe do critério (código 2895, inclusive em resposta HTTP 200), o Worker tenta uma busca alternativa `find` somente leitura na **mesma aba**, e só aceita uma única linha física, reconfirmada por `worksheet.records.fetch` e conferida novamente por Chave, Venda e Obra. Resultados parciais, conflitantes ou incertos bloqueiam o cadastro. A consulta não altera células, não usa uma venda anterior e não ignora falhas OAuth. O diagnóstico devolve HTTP e código da Zoho sem divulgar tokens.

Quando uma etapa muda e é confirmada no Firestore, `src/services/zohoStageSync.ts` solicita `POST /api/update-stage` para modificar **somente** o campo de status da linha com Chave exclusiva. O Worker valida a linha e verifica o status anterior no critério de alteração. Falhas são registradas separadamente na interface; **não há transação distribuída entre Firestore e Zoho**. A exportação utiliza `exportSyncedZohoShape`, preservando nomes, posição de colunas, linhas e dados originais da resposta da Zoho, substituindo somente a coluna de status dos processos correspondentes. Se uma chave aparecer em mais de uma linha, o CSV é bloqueado. A exportação não grava diretamente na Zoho.

**Pré-requisito para funcionar no aplicativo:** o Worker atualizado precisa ser publicado no Cloudflare com OAuth READ/UPDATE e os vínculos de planilha/aba/linha de cabeçalhos devem estar configurados por categoria. Alterar apenas o GitHub não modifica o Worker publicado. O vínculo e os mapeamentos agora são lidos no Firestore por usuários autenticados; o OAuth da Zoho continua individual e pode exigir nova autorização por dispositivo. Consulte também os testes `tests/zohoSyncKey.test.ts`, `tests/zohoCloudflareWorker.test.mjs` e `tests/zohoSheetClient.test.tsx`.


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


## Publicação da consulta alternativa (novembro de 2026)

O ajuste `zoho-key-lookup-2026-11-09-v2` altera o **Worker Zoho**, não apenas o frontend. A publicação exige autorização manual no workflow `Publicar API Zoho FLOWTASK (manual)`, entrada `PUBLICAR_FLOWTASK_ZOHO`. Antes de confirmar em produção, verifique que os testes do repositório passaram e consulte `GET /health` para validar a release anunciada. O frontend aceita temporariamente a release anterior na **escrita autenticada** durante a atualização gradual, sem aumentar as permissões.

Se o usuário ainda receber “A Zoho recusou a busca exata pela Chave”, a API publicada pode estar desatualizada. Para HTTP 403 / códigos 2401–2404, revisar autenticação OAuth e permissão de leitura. Para 2862, 2863, 2894, 2884 ou 2990, conferir workbook, aba e linha do cabeçalho. Para 2895, o código novo busca uma alternativa somente leitura, mas **não autoriza preenchimento** sem confirmação de Chave única. Não repetir cadastros com dados de outra venda, não inserir linha automaticamente e não migrar registros reais como tentativa de conserto.
