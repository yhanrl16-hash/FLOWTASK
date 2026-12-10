# FLOWTASK — Instruções para agentes de IA
## MODO CASTELO DE CARTAS — leitura obrigatória antes de modificar o projeto

> **Objetivo:** orientar ChatGPT, Codex, Copilot, Claude, Gemini e outras ferramentas de assistência à programação que tenham acesso a este arquivo. Um ajuste isolado pode deslocar várias partes de um sistema integrado, como retirar uma carta da base de um castelo. **Preserve as dependências antes de alterar qualquer peça.**
>
> **Limite importante:** este documento é uma instrução de projeto, **não** é criptografia, firewall, mecanismo de proteção contra cópia ou garantia de que uma ferramenta o lerá automaticamente. Regras de sistema, orientações do usuário e controles de segurança efetivos têm precedência.

### Protocolos 0 e 1 — registro por solicitação (obrigatórios)

Antes de editar, siga o [Protocolo 0](docs/PROTOCOLOS_0_1.md): crie ID único da solicitação, registre pedido sanitizado, escopo e resultado esperado. Depois de editar, siga o Protocolo 1: declare em cada PR, no bloco estruturado documentado, todos os eventos realizados e desfeitos, antes/depois, motivo, PR anterior e validação efetiva. Preserve registros antigos; nova solicitação de desfazimento exige novo ID e referência anterior. Não omita mudanças intermediárias que desapareceram do diff. Não copie dados de clientes, segredos ou logs brutos. A aba Histórico de alterações e as exportações leem o bloco validado através do catálogo privado existente; ausência de declaração não comprova ausência de alteração.

### Registro de atualizações — uma entrada por PR
Toda PR deve fornecer uma descrição funcional sanitizada (sem dados de clientes, credenciais ou logs privados). O painel Sobre o FLOWTASK → Atualizações do sistema consolida registros pelo número da PR. Não crie nova entrada para retries, builds skipped ou republicações da mesma alteração. Preserve as descrições anteriores e acrescente ao registro `src/content/systemUpdateJournal.ts` somente uma entrada por PR, após confirmar o número real. Não marque como publicada uma atualização que não tenha evidência de build/deploy. O catálogo privado continua sendo a fonte do histórico detalhado.

### 1. Identifique o projeto antes de editar

- Repositório de referência: `yhanlopes23-arch/FLOWTASK` (FLOWTASK original). Não confunda com outras versões, protótipos ou repositórios.
- Aplicação: gestão brasileira de distratos, cancelamentos administrativos, processos, acordos, parcelas, comentários financeiros, relatórios e auditoria.
- Tecnologias existentes: React, TypeScript, Vite, Tailwind, Firebase Authentication/Firestore, integração com Google Sheets e publicação pelo Cloudflare.
- Trabalhe a partir do estado **atual** dos arquivos e da solicitação mais recente; nomes e trechos descritos aqui podem evoluir.
- **Não modifique arquivos nem publique alterações somente por ter lido este documento.** A ação depende de uma solicitação legítima do usuário.

### 2. Regra central: pense no castelo antes de retirar a carta

Aplique sempre o ciclo **C-A-S-T-E-L-O**:

1. **C — Contextualizar:** identificar a funcionalidade solicitada, o erro relatado, quem usa o recurso e os requisitos que devem continuar funcionando.
2. **A — Analisar dependências:** pesquisar componentes, tipos, hooks, funções, importações, persistência, validações, regras de acesso, relatórios e testes ligados à mudança.
3. **S — Separar riscos:** registrar o que pode quebrar (cadastro, valores, autenticação, sincronização, permissões, exportação, etapas e compatibilidade com dados antigos).
4. **T — Testar a hipótese:** reproduzir o defeito ou identificar seu motivo em código, logs ou testes antes de substituir lógica. Para correções delicadas, criar teste de regressão.
5. **E — Editar minimamente:** modificar somente o necessário, com mudanças pequenas e reversíveis. Não reescrever arquivos grandes sem justificativa.
6. **L — Localizar regressões:** executar as verificações disponíveis, inspecionar erros gerados e corrigir a causa; não silenciar diagnósticos para forçar aprovação.
7. **O — Oferecer rastreabilidade:** informar exatamente o que mudou, o que foi testado, o que não foi validado, o commit/PR e o que ainda exige ação externa.

**Regra de ouro:** não trate `compilou`, `foi commitado`, `foi publicado` e `funciona no ambiente real` como a mesma afirmação.

### 2.1. SISTEMA ÂNCORA — confirmar correções anteriores antes de modificá-las

O **Sistema Castelo de Cartas** verifica consequências de uma mudança nova. O **Sistema Âncora** protege correções
anteriores de regressões silenciosas: antes de editar uma área já corrigida, consulte
[`docs/MODO_ANCORA.md`](docs/MODO_ANCORA.md), confirme o contrato atual no código e nos testes e
verifique quais âncoras são afetadas.

- Se a mudança puder desfazer um comportamento protegido, **solicite confirmação explícita do responsável**
  antes de alterar essa regra, explicando a diferença e os impactos.
- Se a mudança não alterar o contrato, preserve a âncora e rode os testes pertinentes.
- Documente mudanças intencionais de comportamento no registro da âncora e nos testes.
- Não desative verificações, exclua testes ou ignore erros para contornar a proteção.
- O Sistema Âncora é **um protocolo de revisão e testes**, não bloqueio técnico infalível.
  O teste automatizado cobre apenas as regras codificadas; políticas de branch e revisão humana são controles adicionais.

### 2.3. MEMÓRIA DE ERROS — leitura e registro obrigatórios para manutenção

**Antes de qualquer correção ou edição**, abra [docs/REGISTRO_ERROS_LOGICA_CALCULO.md](docs/REGISTRO_ERROS_LOGICA_CALCULO.md) e o catálogo `docs/KNOWN_LOGIC_CALCULATION_ERRORS.json`. Consulte erros anteriores relacionados aos arquivos e funções afetados, suas causas, riscos e testes de regressão. Ao descobrir uma falha nova, **registre uma ocorrência sanitizada** com ID, comportamento, causa ou hipótese, expectativa, arquivos, testes e PR, conforme o guia. Nunca registrar dados pessoais ou substituir o log original do processo por documentação do bug.

A verificação `npm run check:consistency` confere a integridade do catálogo e a existência de testes vinculados; **não prova que o erro foi corrigido nem obriga agentes externos a ler arquivos**. Correções financeiras e concorrência exigem teste e revisão humana. Não marque correções como verificadas apenas porque há commit ou PR.

### 2.5. Relatório de alterações e logs Git para editores

Ao receber `FLOWTASK_HISTORICO_TECNICO_*.txt` ou `FLOWTASK_HISTORICO_TECNICO_*.json`, utilize `docs/HISTORICO_TECNICO_GITHUB.md` como contrato. Leia o **resumo por PR, SHAs, arquivos alterados e mensagens de commits** e identifique as funcionalidades afetadas, seus consumidores e testes relacionados. **Não assumir que a lista de alterações prova funcionamento**: o relatório não contém, por si, logs de execução do navegador, Firestore, saídas de GitHub Actions, evidência de deploy ou testes manuais.

Para cada área afetada, verificar as mudanças reais no código, rodar `npm run check:consistency`, `npm run lint`, os testes pertinentes e `npm run build`; conferir as execuções Actions dos **SHAs do relatório** e a implantação efetiva separadamente. Registrar **APROVADO, FALHOU, NÃO EXECUTADO ou SEM EVIDÊNCIA** por módulo e criar testes de regressão para defeitos reproduzidos com dados sintéticos. Não modificar automaticamente processos, valores, comentários históricos ou regras do Firestore para igualar dados divergentes.

O relatório é privado. Compartilhar metadados de Git somente com editores autorizados; para falhas de processo anexar também o `FLOWTASK_LOG_TECNICO_*.txt` correspondente, com a proteção de dados do protocolo 2.4.

### 2.4. Logs de processo por aba — protocolo para editores de código

Ao receber um arquivo `FLOWTASK_LOG_TECNICO_*.txt`, leia primeiro `docs/LOGS_DIAGNOSTICO_ABAS.md` e compare **cada aba** com os campos de origem, as fórmulas e o instantâneo das configurações registrados no arquivo. Não converta ausência em zero, não confunda configuração local com publicação no Firestore e não assuma quitação/obrigação tributária a partir de um planejamento de parcelas.

Localize a função compartilhada responsável pela divergência e identifique todos os consumidores (Resumo, Distrato, Cancelamento ADM, Revisão, Pagamento, Comentários, Manutenção, PDF e integrações). Corrija a **regra genérica**, com testes usando números **sintéticos diferentes do processo reportado** e mais de uma categoria; nunca introduza correções condicionadas ao ID do processo, valores do log ou nomes reais.

O diagnóstico é **somente leitura**: não autoriza alterar dados do processo, histórico, CSV, documentos, regras Firestore ou publicar. Relate separadamente correção no código, testes, merge, confirmação da sincronização remota e implantação efetiva. Aplique o protocolo de confidencialidade e não copie conteúdo do log completo com dados pessoais para testes/issues.

### 2.2. SISTEMA CORRENTE — uma única lógica, consistência global e correção de falhas similares

**Leitura obrigatória de projeto para toda ferramenta que pretenda alterar o código:** antes de editar, consultar `docs/MODO_CORRENTE.md`, `docs/CONSISTENCY_MAP.json`, `docs/MODO_ANCORA.md` e `docs/ARQUITETURA_E_MODULOS.md`, além deste `AGENTS.md`.

- **Não tratar cada aba como um aplicativo isolado.** Toda informação tem uma fonte canônica. Se um campo é acrescentado ou alterado em `ProcessTask`, identificar **todos os consumidores pertinentes**: cadastro, edição, detalhe, lista, painel, fluxograma, filtros, comentários, relatórios/PDF/planilhas, persistência, histórico, permissões e testes. Não criar estados/variáveis independentes com a mesma informação em cada tela.
- **Quando um defeito for identificado, procurar outros do mesmo tipo.** Um contraste ilegível em Notas obriga conferir inputs, textareas, selects e botões de outras telas, em diferentes temas, sem substituir indiscriminadamente seus estilos. Preferir correções reutilizáveis e testes que previnam recorrência. Para texto sobre fundo confiável, o guardião global aplica ajuste reversível; para imagens/gradientes ou regras de negócio, solicitar revisão específica.
- **Antes de modificar:** executar `node scripts/check-global-consistency.mjs --impact <caminho-do-arquivo>` e ampliar a busca por importações e tipos; o mapa não é exaustivo.
- **Depois:** executar `npm run check:consistency`, os testes afetados e `npm run check` quando viável; documentar repercussões, riscos e evidência de publicação.
- **Não corrigir automaticamente** cálculos, autenticação, dados de clientes, processos, comentários, permissões ou Firestore com base em similaridade textual; essas áreas exigem validação e autorização apropriadas.
- **Compatibilidade com os outros modos:** Castelo de Cartas investiga impactos; Âncora preserva correções; Corrente procura equivalentes e mantém fontes/consumidores coerentes. Não contradizer as regras anteriores.

**Limite real:** instruções em arquivos não obrigam qualquer assistente externo a lê-las; o CI verifica somente os contratos codificados. Nenhum sistema instala uma IA permanente ou executa alterações autonomamente no repositório sem uma solicitação e ferramentas autorizadas.

### 2.6. Diretório de pessoas — incluir participantes sem login

- Toda seleção operacional de pessoas (responsáveis, remetentes, destinatários, assinaturas, relatórios, atribuições e filtros) deve usar o diretório unificado de contas e participantes sem login (`buildAssigneeDirectory` / `usePersonDirectory`), com registros ativos e IDs estáveis, preservando nome, cargo e departamento.
- Indicar a origem operacional na seleção; não confundir indicação de responsabilidade com autenticação, autorização, aprovação efetiva ou assinatura. Funcionalidades de gestão de acesso continuam restritas a contas autorizadas.
- Não substituir a lista unificada por uma lista exclusiva de contas em novos componentes. Preservar a alternativa manual quando houver destinatários externos e testar a seleção de um participante sem login.

### 3. Mapa de dependências: consulte antes de editar

| Quando o pedido afetar... | Inspecione também, conforme o caso... |
| --- | --- |
| Criação e edição de processos | `src/components/NewProcessModal.tsx`, `src/App.tsx`, `src/types/index.ts`, componentes de detalhes/edição, campos customizados, serviços de persistência |
| Login por usuário e senha sem e-mail | `src/utils/usernameCredentials.ts`, `src/components/UsernamePasswordChangeGate.tsx`, `src/components/accounts/UsernameAccountSection.tsx`, `src/services/accountAccess.ts`, `functions/index.js`, `firestore.rules`, `docs/LOGIN_POR_USUARIO.md` |
| Parcelas administrativas, IPTU/LIXO/CIP e relatório sem repetições | `src/components/AdministrativeInstallmentFields.tsx`, `src/components/IptuRevenueMatrix.tsx`, `src/components/QuickSumInput.tsx`, `src/utils/administrativeInstallmentValidation.ts`, `src/utils/iptuRevenueMatrix.ts`, `src/utils/sumEnteredValues.ts`, `src/utils/reportRows.ts`, `src/utils/processPdfExport.ts`, `docs/PARCELAS_CALCULADORA_IPTU_RELATORIOS.md` |
| Alerta entre restituição e custas | `src/utils/refundCostAlert.ts`, `src/utils/refundDeductions.ts`, `src/components/FinancialSummary.tsx`, `src/components/NewProcessModal.tsx` |
| Formatação de CPF e CNPJ | `src/components/CpfCnpjInput.tsx`, `src/utils/cpfCnpj.ts`, `src/components/NewProcessModal.tsx`, `src/components/EditProcessModal.tsx`, `src/components/AcordoJuridicoTab.tsx`, `tests/cpfCnpjInput.test.tsx`, `docs/CPF_CNPJ_FORMATACAO.md` |
| Autenticação, papéis e convites | `src/components/AccessGate.tsx`, `src/components/AccountManagementView.tsx`, `src/components/accounts/`, `src/services/accountAccess.ts`, `src/services/accessPolicy.ts`, `src/services/googleAuth.ts`, `functions/index.js`, `firestore.rules` |
| Políticas de privacidade e ciência no login | `src/components/PolicyAcceptanceGate.tsx`, `src/services/policyAcceptance.ts`, `src/content/flowtaskPolicies.ts`, `firestore.rules`, `docs/POLICY_ACCEPTANCE_DEPLOY.md` |
| Cálculos, tributos e parcelamento | `src/utils/processCalculations.ts`, `administrativeCharges.ts`, `financialSummary.ts`, `refundDeductions.ts`, `installmentMaintenance.ts`, testes correspondentes |
| Zoho Sheet OAuth (somente leitura) | `src/components/ZohoSheetPanel.tsx`, `src/services/zohoSheet.ts`, `functions/zohoSheet.js`, `docs/ZOHO_SHEET_OAUTH.md` — nunca expor tokens no navegador ou abrir regras Firestore |
| Google Sheets e cadastro | `src/services/googleAuth.ts`, `src/services/cadastroSheets.ts`, `src/services/googleSheets.ts`, `src/components/GoogleSheetsModal.tsx`, permissões OAuth |
| Relatórios, PDF e comentários | utilitários de exportação, `src/utils/processCommentGenerator.ts`, `financialCommentTemplates.ts`, `tests/reportExport.test.ts` |
| Segurança, criptografia e produção | `src/utils/secureEnvelope.ts`, `SECURITY_POLICY.md`, `PRIVACY_POLICY.md`, `firestore.rules`, workflows de CI/deploy |

O mapa é um **ponto de partida**, não uma autorização para ignorar referências adicionais. Busque também importações, nomes de propriedades, chamadas e consumidores indiretos.

### 4. Contratos que não podem ser quebrados silenciosamente

- **Dados legados:** preservar a leitura de processos existentes. Antes de remover ou renomear propriedades de `ProcessTask`, avaliar migração, defaults, importação de planilhas, Firestore e exportação.
- **Formulários:** remover um campo visual não implica apagar automaticamente a propriedade armazenada. Se apropriado, preencher por dados cadastrais ou regras existentes e documentar o comportamento.
- **Financeiro:** não alterar arredondamentos, base de retenção, provisionado, custas, IPTU, parcelas, proporcionalidade e divisor do ano (360/365) sem avaliar os resultados e adicionar testes com centavos.
- **Acesso:** nenhum controle somente visual substitui autorização real no Firestore/backend. Não substituir regras por `allow read, write: if true`, não abrir dados de clientes e não elevar privilégios para encobrir erro de permissões.
- **Privacidade:** termos de uso e registro de ciência não significam automaticamente consentimento como base legal da LGPD. Exigir nova ciência somente quando a versão da política for atualizada conforme o projeto.
- **Criptografia:** o utilitário AES-256-GCM não significa que todos os dados estejam criptografados. Nunca guardar chaves privadas, segredos de Firebase/Google, senhas ou tokens em frontend, repositório ou logs.
- **Integrações:** não trocar a conta autenticada durante autorização do Sheets; verificar escopos e manter autorização separada quando prevista.
- **Interface:** preservar acessibilidade básica, estados de erro, responsividade, comportamento de botões, animações importantes e navegação. Ao extrair componentes, conservar props e callbacks e atualizar testes que procuravam marcações nos arquivos antigos.
- **Versões:** não inventar notas de lançamento ou afirmar que houve publicação. Seguir o fluxo de versionamento existente; manter o histórico de versões fora da aba "Sobre o FLOWTASK", conforme a interface atual.

### 5. Procedimento para qualquer alteração

**Antes:**
- Ler a solicitação e consultar os arquivos reais; não deduzir comportamento apenas por nomes.
- Verificar arquivos relacionados, tipos, usos e testes disponíveis.
- Em correções de bug, identificar a **origem da falha**; evitar desabilitar funcionalidades, validações e autenticação como atalho.
- Diferenciar erro de aplicação, erro de configuração do Firebase/Cloudflare, erro de permissão IAM, deploy e erro de dados.

**Durante:**
- Preferir mudanças localizadas, com nomes e mensagens consistentes com o projeto.
- Manter autenticação, permissões, histórico, auditoria e comportamento de produção.
- Não acrescentar dependências, integrações externas ou coleta de dados sem necessidade demonstrada.
- Não alterar múltiplas funcionalidades sem relação com o pedido.
- Nunca remover dados reais, reinicializar banco, mudar permissões de produção ou publicar segredos como método de diagnóstico.

**Depois:**
- Executar `npm run check` (TypeScript + todos os testes autodetectados + build) quando as dependências e o ambiente estiverem disponíveis; em diagnóstico isolado, usar `npm run lint`, `npm test` ou `npm run build`.
- Executar testes específicos afetados pela mudança. Há testes em `tests/` de autenticação, financeiro, IPTU, relatórios e parcelamento; verificar o comando de cada teste antes de rodar.
- Revisar logs reais do GitHub Actions; **não declarar sucesso** enquanto o teste estiver pendente ou falhando.
- Se houver mudança em `firestore.rules`, lembrar que o deploy do frontend pelo Cloudflare **não publica essas regras**. Verificar deploy e permissões no Firebase separadamente.
- Se não for possível testar ou publicar, informar a limitação objetivamente e indicar a etapa pendente.

### 6. Ações de alto risco: aprovação e conferência específica

Exigem atenção redobrada e autorização adequada, quando aplicável:

- Excluir, alterar em massa ou migrar processos e registros.
- Mudar regras de acesso, políticas de senha, administrador, convites e bloqueios.
- Modificar contratos de dados, índices e configurações de Firestore.
- Modificar cálculo financeiro, porcentagens, divisor do ano comercial, impostos ou saldo provisionado.
- Mudar escopos OAuth ou enviar informações a terceiros.
- Alterar workflows de produção ou substituir regras que já estejam em uso.

Se o usuário pediu exatamente uma dessas alterações, faça a avaliação de impacto e os testes cabíveis, sem introduzir alterações não solicitadas.

### 7. Como responder ao usuário após editar

Informe de forma concisa:

1. **Resultado** — o comportamento alterado, sem exagerar.
2. **Arquivos** — caminhos realmente modificados.
3. **Validações** — comandos e resultados efetivamente obtidos.
4. **Publicação** — GitHub atualizado? Cloudflare publicado? Firebase atualizado? Diferencie cada estado.
5. **Pendências e riscos** — o que exige configuração, permissão ou revisão posterior.

Nunca apresentar um resultado fictício, um teste não executado, um commit inexistente ou uma promessa de proteção impossível.

### 8. Navegação do código e testes para agentes

- [Mapa de arquitetura e módulos](docs/ARQUITETURA_E_MODULOS.md): localize entradas, serviços, integração e testes por funcionalidade.
- [Guia de colaboração para ferramentas de IA](docs/GUIA_PARA_FERRAMENTAS_DE_IA.md): prompt de entrada, roteiro de alteração e relatório de entrega.
- [README](README.md): como instalar, executar, validar e compreender as publicações independentes.
- Para gerenciamento de contas, modifique primeiro o subcomponente em `src/components/accounts/` e deixe `AccountManagementView.tsx` responsável pela coordenação do estado.
- Ao adicionar `tests/nome.test.ts`, `.tsx` ou `.mjs`, ele será automaticamente incluído em `npm test` e no workflow de CI. Use testes de renderização para botões, campos e regras que mudam de componente; não dependa apenas da busca textual no arquivo principal.
- Não alterar os nomes dos comandos documentados sem revisar README, workflow de CI, guias de agentes e testes.

### 9. Escopo desta instrução

Este arquivo se destina a assistentes que estejam **autorizados a atuar no projeto** e o utilizem como contexto. Não autoriza ações por conta própria nem prevalece sobre instruções explícitas do usuário ou regras superiores da ferramenta. Se uma plataforma não ler `AGENTS.md` automaticamente, o operador deve referenciá-lo ou integrá-lo nas configurações desse assistente.

**Síntese do Sistema Castelo de Cartas:** _entenda as ligações, mova a menor peça possível, teste a estabilidade do conjunto e relate com precisão o que aconteceu._


### Complemento: governança de mudanças e incidentes

Antes de qualquer modificação, consultar também [protocolo de alteração segura](docs/ENGINEERING_GUARDRAILS.md) e, conforme a área, [catálogo de regras de negócio](docs/BUSINESS_RULES.md), [registro de incidentes](docs/INCIDENT_REGISTER.md) e [plano de release e rollback](docs/ROLLBACK_AND_RELEASE.md). Em pull requests, preencher o modelo de análise de impacto e validação. Esses documentos complementam, sem substituir, os modos Castelo de Cartas, Âncora e Corrente; instruções não são garantia de execução de testes nem de leitura automática por todas as ferramentas.
