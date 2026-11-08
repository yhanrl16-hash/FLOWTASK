# FLOWTASK — Gestão de processos administrativos

Aplicação web de gestão de processos de distratos, cancelamentos administrativos, acordos jurídicos, rotinas financeiras, relatórios, convites e acompanhamento operacional. O código utiliza **React, TypeScript, Vite, Tailwind CSS e Firebase**. O frontend é configurado para distribuição pelo **Cloudflare Workers (assets estáticos)**.

> **Escopo:** `yhanlopes23-arch/FLOWTASK`. Não confunda com `FLOWTASK-V2` e outros protótipos. A aplicação depende de configuração própria de Firebase/Google e permissões administrativas; um checkout do código não disponibiliza dados reais nem garante um ambiente de produção funcional.

## Começar a desenvolver

Requisitos recomendados: **Node.js 24** (versão usada no workflow de build), npm e acesso a uma configuração Firebase apropriada **sem credenciais administrativas no frontend**.

```bash
git clone https://github.com/yhanlopes23-arch/FLOWTASK.git
cd FLOWTASK
npm install --no-audit --no-fund
npm run dev
```

Abra **http://localhost:3000**. O servidor de desenvolvimento não publica dados e não equivale a um login operacional: para autenticação, configure os domínios autorizados e o projeto Firebase apropriado.

A inicialização Firebase do navegador está em `src/services/googleAuth.ts` e lê `firebase-applet-config.json`. Use valores de configuração web de um projeto autorizado, não um JSON de conta de serviço. O arquivo `.env.example` contém um exemplo mínimo de variável; ele **não** provisiona todo o projeto. Jamais envie credenciais de serviço, tokens de acesso ou dados pessoais ao repositório. Consulte [docs/LOGIN.md](docs/LOGIN.md) para o fluxo de acesso.

## Comandos

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Interface local (Vite, porta 3000) |
| `npm run lint` | Verificação de tipos TypeScript (nome histórico do script, não um ESLint completo) |
| `npm test` | Executa **todos** os arquivos `tests/*.test.{ts,tsx,mjs}` em processos isolados |
| `npm run build` | Gera `dist/` |
| `npm run preview` | Inspeciona localmente o build Vite |
| `npm run check` | Tipos + testes + build em sequência |
| `node scripts/run-tests.mjs accounts` | Exemplo de filtro pelo nome de teste (substitua por um termo existente) |

Se falhar uma validação, consulte o erro real. **Não** ignore a falha removendo o teste ou desativando uma regra de acesso.

## Arquitetura e manutenção

- **`src/App.tsx`**: composição principal, navegação e estado de operações;
- **`src/components/`**: telas e formulários; **`src/components/accounts/`**: partes independentes do gerenciamento de acesso;
- **`src/services/`**: Firebase, login, Firestore, Google Sheets, preferências e estado compartilhado;
- **`src/utils/`**: cálculos, comentários, relatórios e funções puras;
- **`src/content/`**: políticas e textos institucionais;
- **`src/types/`**: tipos compartilhados;
- **`functions/index.js`**: operações privilegiadas executadas pelo Firebase Admin SDK, nunca pelo navegador;
- **`firestore.rules`**: regras de acesso do banco;
- **`tests/`**: regressão funcional e verificações estruturais;
- **`.github/workflows/`**: CI e publicações Firebase.

Leia o [mapa de arquitetura e dependências](docs/ARQUITETURA_E_MODULOS.md), que identifica os pontos de entrada de cada funcionalidade.

## Login com usuário e senha (sem e-mail pessoal)

Além do login com Google ou e-mail, administradores podem criar identidades por **nome de usuário** em **Usuários e departamentos → Criar acesso com usuário e senha**. A senha provisória é gerada exclusivamente pelo backend Firebase e deve ser trocada no primeiro login; a recuperação ocorre por redefinição administrativa, não por e-mail. Consulte [fluxo seguro de login por usuário](docs/LOGIN_POR_USUARIO.md) para requisitos, riscos e **ordem obrigatória de publicação das regras do Firestore, Cloud Functions e frontend**.

## Zoho Sheet — OAuth 2.0 (somente leitura)

Em **Configurações → Importação de dados**, administradores podem conectar uma conta Zoho Sheet com autorização OAuth 2.0, verificar a conexão, consultar uma aba por link/ID e desconectar. A primeira versão exibe uma prévia de até 100 registros e **não sincroniza nem grava dados** no Firestore ou na Zoho. A troca de tokens ocorre exclusivamente no backend Firebase, usando secrets e credenciais criptografadas. Antes de usar é necessário configurar o cliente OAuth e publicar as Cloud Functions e o frontend. Veja o [guia de configuração Zoho Sheet](docs/ZOHO_SHEET_OAUTH.md).

## Usuários e segurança

O administrador pode criar um convite **antes de existir conta Firebase Authentication**. O convidado cria/usa sua identidade Google ou e-mail/senha e confirma o e-mail. O FLOWTASK somente concede acesso após vínculo de autorização, perfil/departamento ativos e ciência da política exigida. A autenticação não substitui a autorização do servidor.

Operações administrativas como exclusão de identidades dependem de Firebase Cloud Functions publicadas e respectivas permissões de serviço. Regras Firestore também precisam estar publicadas em produção. Não abra coleções com regras globais permissivas.

Leituras recomendadas:
- [Login e autorização](docs/LOGIN.md)
- [Gerenciamento e exclusões](docs/GERENCIAMENTO_ACESSOS_E_EXCLUSAO.md)
- [Políticas e aceite](docs/POLICY_ACCEPTANCE_DEPLOY.md)
- [Política de segurança](SECURITY_POLICY.md) e [Privacidade](PRIVACY_POLICY.md)

## Logotipo animado e imagem selecionada do computador

Clique no ícone do FLOWTASK no topo do menu lateral, mesmo no celular, para **selecionar uma imagem do PC** (PNG, JPG ou WebP), visualizar a prévia ou restaurar o original. A mesma marca animada é utilizada no login e na área autenticada e respeita a preferência por movimento reduzido. A imagem é guardada **somente no navegador atual** — não é enviada ao Firebase e não altera os relatórios PDF. Veja [manual do logotipo animado](docs/LOGO_ANIMADO_E_IMAGEM_LOCAL.md).

## Parcelas, calculadora e IPTU por exercício

O cadastro e a edição de cancelamentos administrativos permitem conferir **parcelas em atraso** contra **parcelas da notificação administrativa**, exigindo ao menos uma coincidência de número e valor. Campos monetários oferecem calculadora por ícone (Enter insere a soma no campo escolhido). O IPTU possui tabela por exercício com colunas **IPTU, LIXO e CIP**; relatórios não repetem linhas vazias nem lançamentos detalhados no resumo final. Veja [guia de parcelas, calculadora, IPTU e relatórios](docs/PARCELAS_CALCULADORA_IPTU_RELATORIOS.md).

## CPF e CNPJ formatados durante a digitação

Os campos de documento do titular e do beneficiário em acordos exibem a máscara automaticamente: **CPF** `000.000.000-00` e **CNPJ** `00.000.000/0000-00`. O sistema também aceita **CNPJ alfanumérico** em novos cadastros (ex.: `00.000.000/E08G-12`). Os documentos preexistentes são formatados apenas para exibição, sem migração do Firestore. Consulte [documentação de CPF/CNPJ](docs/CPF_CNPJ_FORMATACAO.md).

## Testes e integração contínua

O workflow [Verificar compilação FLOWTASK](.github/workflows/verify-build.yml) executa verificações em `push` e `pull_request` para `main`. Os testes de regressão são detectados automaticamente pelo script `scripts/run-tests.mjs`; adicionar um arquivo `tests/novoRecurso.test.ts` inclui-o na suíte sem editar dezenas de comandos.

Os testes unitários e de renderização não substituem testes de ponta a ponta no navegador, verificações no emulador Firebase e avaliação manual do Cloudflare. Verifique fluxos de permissões e cálculos financeiros com casos reais controlados, nunca com dados privados de produção.

## Publicação

**Frontend (Cloudflare):** `npm run build` gera `dist/`. O arquivo `wrangler.jsonc` configura o Worker `flowtask` para servir `./dist` e fallback de SPA. Configure a integração do projeto Cloudflare à branch desejada ou publique explicitamente via ferramenta autorizada (por exemplo, Wrangler configurado pelo responsável). **O workflow de compilação não publica automaticamente o site.**

**Firestore Rules:** execute o workflow manual/por alteração [Publicar regras Firestore FLOWTASK](.github/workflows/deploy-firestore-rules.yml) ou publique com `firebase deploy --only firestore:rules --project <PROJETO_AUTORIZADO>` mediante credenciais adequadas. Erros IAM 403 não se resolvem alterando regras para permitir tudo.

**Cloud Functions:** execute [Publicar convites Firebase](.github/workflows/deploy-firebase-functions.yml) (workflow manual) ou publicação supervisionada. São necessárias permissões e ativação das APIs e eventuais requisitos de faturamento do projeto. Uma alteração em `functions/index.js` não entra em vigor só por ser enviada ao GitHub.

**Sempre confira individualmente:** commit na branch, testes GitHub Actions, versão efetivamente implantada no Cloudflare, publicação das regras e funções no Firebase. Não equipare build aprovado a deploy concluído.

## Sistema Corrente — consistência global

O **[Sistema Corrente](docs/MODO_CORRENTE.md)** complementa o Castelo de Cartas e o Sistema Âncora. O [mapa de contratos](docs/CONSISTENCY_MAP.json) relaciona fontes únicas de dados, telas consumidoras, teste e políticas de manutenção. A ferramenta `npm run check:consistency` verifica automaticamente os vínculos conhecidos; `node scripts/check-global-consistency.mjs --impact src/components/NotesView.tsx` ajuda a identificar outros módulos que devem ser revisados.

Um guardião conservador em `src/utils/globalContrastGuard.ts` examina **campos e botões visíveis**: quando a cor calculada do fundo é confiável e o contraste do texto é insuficiente, aplica uma cor legível temporária e reversível. Não modifica cálculos, dados, permissões ou comentários. Cenários com imagens, sobreposições e cores indeterminadas precisam de revisão visual.

As telas de processos já recebem o estado compartilhado do `src/App.tsx`, com persistência autorizada pelo Firestore. **Ao acrescentar um campo**, preserve o tipo em `ProcessTask`, a captura/edição, a persistência e os consumidores relevantes (relatórios, comentários, PDFs, planilhas etc.); o sistema não adiciona campos novos automaticamente em todos esses lugares. As notas permanecem privadas do navegador. Instruções para agentes não garantem que ferramentas externas as leiam, nem criam um agente que edita o repositório permanentemente.

## Contribuição por desenvolvedores e ferramentas de IA

**[AGENTS.md](AGENTS.md) é o guia principal**, com o *Sistema Castelo de Cartas* (análise de dependências, mínimo impacto, testes e rastreabilidade). Para trabalhar em qualquer assistente:

1. Leia [AGENTS.md](AGENTS.md) e [docs/GUIA_PARA_FERRAMENTAS_DE_IA.md](docs/GUIA_PARA_FERRAMENTAS_DE_IA.md).
2. Localize a funcionalidade no [mapa de arquitetura](docs/ARQUITETURA_E_MODULOS.md).
3. Reproduza o problema ou escreva um teste, preserve contratos e faça mudança pequena.
4. Execute `npm run check`, reporte erros e separe o estado dos ambientes.
5. Se mexer em autenticação, financeiro ou produção, trate as dependências e autorizações como parte da tarefa.

Arquivos com ponteiros por ferramenta: [GitHub Copilot](.github/copilot-instructions.md), [Claude](CLAUDE.md), [Gemini](GEMINI.md). **Essas instruções não são criptografia, não garantem execução/leitura automática por todos os agentes e não substituem segurança de backend.**

## Licenças, privacidade e responsabilidade

Respeite os direitos sobre código e componentes de terceiros. Antes de redistribuir o repositório, confira o licenciamento efetivamente concedido pelo titular e as dependências. Não use dados de clientes em issues, commits, prints ou fixtures. O FLOWTASK não deve ser considerado validado para uso em produção apenas porque uma compilação passou.

## Consulta automática por Venda e código da Obra

No cadastro de processos, digite **Venda** e **Obra**. A busca automática usa apenas o **código da obra**: `A5`, `A3`, `A4`, `P4` e outros códigos cadastrados. Se a opção estiver escrita como `JARDIM DOS IPÊS III (A5)` ou `A5 — ARAGUAÍNA/TO · JARDIM DOS IPÊS III (A5)`, o FLOWTASK extrai **`A5`** para consultar a planilha. Essa normalização é compartilhada por Zoho Sheet e Google Sheets em `src/services/saleWorkMatching.ts`.

A consulta exige que a **Venda (ou Chave)** e o **código da obra** estejam na **mesma linha**. Mesmo que a venda `4504` esteja em duas obras diferentes, somente a linha com a obra solicitada será aceita; resultados repetidos ou ausentes bloqueiam o preenchimento. Uma obra pode estar na coluna `Cód. obra` ou entre parênteses no campo `Obra`. O formulário exibe o código efetivamente consultado e, quando possível, a origem dos dados.

**Fonte de dados:** a Zoho Sheet vinculada à categoria tem prioridade; se nenhuma Zoho estiver vinculada, utiliza a planilha cadastral Google configurada com token válido. A aplicação não troca silenciosamente de fonte após erro, não lê informações de contas sem permissão e não importa CPF/CNPJ, telefone ou e-mail. Alterações de código, venda ou categoria invalidam a correspondência anterior. A consulta não modifica a planilha.

**Diagnóstico:** se o registro não for encontrado mesmo com código correto, confira em Configurações → Importação de dados a categoria, link, aba e linha de cabeçalho. A API Zoho atual possui um limite de resultados por consulta; planilhas extensas podem exigir paginação/endpoint de busca dedicado. Um commit no GitHub não garante que a versão publicada do FLOWTASK já tenha sido atualizada.


## Sistema Corrente — Chave Obra + Venda na Zoho Sheet

**Identificador único da linha:** `CÓD. OBRA + VENDA`. Exemplo: Obra `A4` e venda `5656` originam **`A45656`**. Se o formulário receber a chave completa, não repete o código. O arquivo `src/services/zohoSyncKey.ts` fornece o cálculo e as verificações. A busca cadastral (`src/services/saleWorkMatching.ts`) prioriza a coluna `Chave` e rejeita divergências com `Cód. obra` e `Venda`; só usa colunas separadas quando não existe `Chave`.

**Avanço de etapa:** depois de o Firestore confirmar a movimentação, o FLOWTASK aciona `src/services/zohoStageSync.ts`. A integração Zoho usa a planilha vinculada à categoria, procura **exatamente uma linha** na coluna `Chave`, confere a coluna `STATUS DO PROCESSO` ou `STATUS DO PROCESSO DE DISTRATO` configurada e atualiza **apenas essa célula** via `worksheet.records.update`. Chave ausente, repetida, etapa inválida, falta de permissão ou concorrência geram erro visível em notificações. Firestore permanece a origem das etapas; **Firestore e Zoho não oferecem transação distribuída**. Se o Firestore salvar e a Zoho não confirmar, o usuário pode reenviar a etapa manualmente em **Configurações → Importação de dados → Zoho Sheet** sem criar outra movimentação.

**Exportação fiel ao Zoho:** o botão **Exportar CSV na estrutura original da Zoho** lê novamente a planilha vinculada e preserva **nome, ordem e quantidade das colunas e linhas retornadas**; atualiza a coluna de status na cópia exportada com a etapa atual dos processos cuja Chave corresponde. Não cria colunas, não recria processos, não envia o CSV à Zoho e não exporta uma leitura marcada como truncada. Metadados internos da API, como `row_index`, não são considerados colunas reais. Outros formatos de backup do FLOWTASK permanecem independentes.

**Preparação para uso:** publicar `cloudflare/zoho-worker/src/index.js` no Worker Zoho da conta e **desconectar/conectar a Zoho** para conceder `ZohoSheet.dataAPI.READ,ZohoSheet.dataAPI.UPDATE`. A gravação está restrita a administradores ativos que tenham a conexão OAuth autorizada; se um usuário sem essa autorização avançar a etapa, o Firestore será atualizado, mas a Zoho exigirá que um administrador reenvie o status pela tela de integração. Os vínculos da Zoho permanecem armazenados neste navegador (até que uma configuração compartilhada autorizada seja implantada). O Worker de produção não é publicado só porque um commit do GitHub ou seus testes passaram.

**Segurança:** não há inclusão/exclusão de linhas pela sincronização de etapas. O Worker exige Firebase válido, conta administradora, departamento e políticas ativos, origem CORS exata, Chave alfanumérica não vazia, uma única linha e uma coluna de status explicitamente permitida. Antes de atualizar verifica o status anterior e exige exatamente uma linha atualizada, sem enviar arquivos, dados pessoais ou valores financeiros.

## Notas sincronizadas entre dispositivos

Em **Workspace → Blocos de notas**, as notas são armazenadas no **Cloud Firestore** sob `flowtaskUserNotes/{uid}/notes/{noteId}` e atualizadas por `onSnapshot`. Criação, edição de título ou conteúdo, cores e exclusão são sincronizadas entre sessões autenticadas **da mesma conta FLOWTASK**, sem necessidade de exportar ou recarregar. Cada documento de nota é independente, e alterações de texto são enviadas após breve pausa; campos diferentes não são sobrescritos por uma gravação do cartão inteiro.

**Privacidade:** `firestore.rules` permite leitura e gravação apenas ao proprietário ativo da nota (`uid == request.auth.uid`). Outra conta, mesmo administradora, não pode ler notas particulares de terceiros. Não confundir com compartilhamento de notas entre a equipe, que não está habilitado.

**Migração:** notas salvas na versão antiga (`flowtask_calendar_notes_v1`) ficam preservadas neste navegador e são importadas **somente após confirmação** do usuário. O armazenamento antigo não identifica seu autor; por isso é necessário conferir a autoria antes de importar. O botão `Importar minhas notas antigas para esta conta` não substitui notas que já estejam no Firestore.

**Ativação na produção:** é necessário publicar a versão atualizada do frontend **e as regras de segurança** (`firebase deploy --only firestore:rules` no projeto Firebase autorizado). O GitHub Actions atual apenas compila e testa; não publica automaticamente as regras nem o aplicativo. Em caso de falta de conexão ou regras ausentes, a tela indica que a sincronização não está confirmada. As notas não usam Zoho Sheet.
