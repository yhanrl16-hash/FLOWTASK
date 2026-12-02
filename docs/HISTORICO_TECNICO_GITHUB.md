# Histórico técnico do FLOWTASK — rastreabilidade privada

## Onde consultar

**Sobre o FLOWTASK → Histórico de alterações**. A guia preserva a área original de **Informações e políticas**, inclusive o fluxo de aceite. Não substitui o versionamento de `src/services/releaseNotes.ts`.

## Coleta desde o início e fonte dos dados

O índice privado é composto de:
- **Pull requests:** todos os PRs retornados por paginação completa da API GitHub, incluindo abertos, fechados e mesclados. Cada PR é consultado individualmente para obter número, título, autor, datas/horas de criação, atualização, fechamento e merge, base/head, SHA, número de commits, total de arquivos e linhas adicionadas/removidas.
- **Commits:** `git log --all` de todas as referências disponíveis no checkout, com SHA, título, autor, committer, datas/horas de autoria e commit, pais e PR citado na mensagem. O total é confrontado com `git rev-list --count --all`.
- **Cobertura:** marca explícita quando o checkout é raso ou quando a consulta à API do GitHub não foi completada; nenhuma data ausente é inventada.

Os horários da guia são convertidos para **America/Araguaina (UTC−3)**. Merge, commit, revisão, build e **deploy** não são eventos equivalentes. O histórico não demonstra que um recurso foi implantado no Cloudflare.

Referências Git já apagadas e mudanças fora do Git são impossíveis de reconstruir a partir deste repositório. O escopo confirmado é `yhanrl16-hash/FLOWTASK`.

## Revisão abrangente das alterações técnicas

O catálogo agora permite auditar **todas as referências acessíveis no Git** e os **PRs retornados pela paginação completa da API GitHub**, incluindo:
- número e título do PR; estado (aberto, fechado, mesclado), autor, branch de origem/destino, SHA, número de commits, arquivos e alterações de linhas quando informados oficialmente;
- datas/horas reais de criação, atualização, fechamento e mesclagem de PRs (quando aplicáveis);
- SHA, mensagem, autor, committer, datas de autoria/commit e pais de cada commit;
- **quantidade de caminhos modificados por commit** e exemplos dos caminhos, extraídos por `git log --all --root --diff-merges=first-parent --name-only`. Commits de merge usam diferença do primeiro pai, sem inventar mudanças;
- vinculação de caminhos aos PRs apenas quando há evidência no grafo do Git (commit com referência ao PR ou SHA de merge). Para PRs sem vínculo confirmado, indicar **escopo não identificado**, ainda que as contagens de arquivos da API existam;
- busca por descrição/SHA/caminho, filtros por data, situação de PR e **área técnica classificada pelos caminhos de arquivos**.

**Precisão:** os caminhos exibidos são limitados aos 24 primeiros por registro para respeitar o limite do Firestore. As contagens completas de arquivos são mantidas quando disponíveis; uma lista resumida **não** significa que só 24 arquivos mudaram. A classificação por nome de arquivo é informativa e **não comprova a correção funcional**. Metadados de GitHub não equivalem à revisão de cada linha do diff. A UI indica ausência ou incompletude de evidência.

**Limite histórico:** alterações locais nunca enviadas, referências apagadas sem commits alcançáveis e eventos externos ao Git não podem ser reconstruídos. A coleta integral significa somente todas as referências do clone e todos os PRs devolvidos pela API autorizada no momento da geração.

## Recuperação de atualização bloqueada

O workflow de histórico estava exigindo `npm run check` como condição única antes de publicar o catálogo. Esse comando também inclui testes de módulos independentes (processos, CSV, comentários, regras). As falhas gerais podem persistir sem afetar a coleta de metadados, deixando o histórico inteiro sem publicação.

O workflow agora **continua executando `npm run check` e sinaliza suas falhas**, mas exige separadamente, como condição **bloqueante** para a publicação do histórico:
1. consistência global;
2. TypeScript;
3. testes de parser, catálogo, autorização e escopo de arquivos do histórico;
4. build do frontend.

Assim, uma falha de outro módulo continua visível no CI e **não é apresentada como sucesso de build geral**, mas deixa de impedir a publicação de metadados auditáveis que passaram nas próprias verificações. Se alguma validação obrigatória, credencial ou permissão falhar, a publicação permanece bloqueada.

### Condições externas que ainda precisam ser cumpridas

- O segredo `FIREBASE_SERVICE_ACCOUNT_FLOWTASK` deve existir e autorizar escrita no projeto Firebase correto; este documento **não** permite inferir se o segredo está configurado.
- A regra `match /flowtaskGithubHistory/{documentId}` com `allow get: if active();` deve estar **publicada**, não somente presente no repositório.
- É necessário concluir o workflow do histórico em `main` (push, agenda ou acionamento manual) e confirmar o arquivo `docs/GITHUB_HISTORY_STATUS.json` gerado após sucesso.
- A ausência de comprovante ou de índice no Firestore deve permanecer visível como indisponibilidade — **nunca servir o histórico privado como asset estático público ou consultar API GitHub privada diretamente do frontend**.

## Segurança da distribuição

O repositório GitHub é **privado**. Nenhuma credencial GitHub ou Firebase entra no frontend; textos completos dos PRs, diffs e e-mails não são copiados para o catálogo.

**O histórico é entregue por documentos do Firestore protegidos por `active()` nas regras**, com somente `get` autorizado a contas FLOWTASK validadas, ativas, de departamento ativo e com política aceita. Não há permissão para `list` ou mutação do catálogo pelo navegador. O Firebase Admin SDK, em CI, publica as atualizações após autenticação com segredo de serviço.

O carregamento usa um **índice de geração** e blocos imutáveis de PRs/commits. Os blocos são escritos antes de publicar o índice, evitando leituras que misturam gerações diferentes. Uma geração anterior é retida temporariamente para leitores concorrentes.

**Nunca publique `flowtask-history.json` nem `flowtask-history-status.json` em `public/` ou `dist/`.** A página de login não protege recursos estáticos. Os dados temporários de geração ficam em `.history-build/`, que é ignorada pelo Git.

Se uma versão anterior do site já publicou o arquivo estático, exclua-o do deploy e invalide eventuais caches CDN antes de considerar a informação inacessível a terceiros. O controle por Firestore não apaga cópias públicas anteriores.

## Atualização automática e requisitos

O workflow `.github/workflows/update-github-history.yml`, executado no push para `main`, diariamente ou manualmente:

1. Obtém o histórico completo do Git e consulta o GitHub com `secrets.GITHUB_TOKEN`.
2. Gera `.history-build/flowtask-history.json`, **executa a suíte geral e registra eventuais falhas**. A publicação só prossegue se as validações obrigatórias do histórico (consistência, TypeScript, testes específicos e build) forem aprovadas.
3. Instala o Firebase Admin SDK no diretório `functions/`.
4. Publica o catálogo na coleção `flowtaskGithubHistory` com `secrets.FIREBASE_SERVICE_ACCOUNT_FLOWTASK`, cuja conta deve ter acesso de escrita ao Firestore do projeto **flowtask-81d5f**.
5. Somente após sucesso registra as contagens e a geração confirmada em `docs/GITHUB_HISTORY_STATUS.json`. Não envia conteúdo privado do catálogo ao GitHub como asset público.

**Publicação obrigatória:** as regras de `firestore.rules` que autorizam leitura da coleção devem ser efetivamente publicadas no projeto Firebase antes de os usuários acessarem a guia. O projeto utiliza workflow separado para publicação das regras, e edição no GitHub não equivale a deploy.

**Auditoria:** o comprovante de sincronização registra contagens, cobertura, estados de PRs, carimbo de publicação, projeto Firebase e identificador da geração. Se estiver ausente ou desatualizado, não presuma que o banco foi sincronizado.

## Testes

- `node tests/githubHistory.test.mjs`: parser, datas/timezones, estados dos PRs e remoção de duplicatas.
- `node tests/githubHistoryCatalog.test.mjs`: validade do catálogo gerado, cobertura, links, datas, unicidade e ausência de corpos de PRs/diffs.
- `npm run check`: consistência, TypeScript, toda a suíte automatizada e compilação.

Para uma execução local autenticada de geração, use credenciais em variável de ambiente; **nunca registre, cole ou faça commit de tokens ou chaves**.

Uma falha de rede, permissão ou sincronização exibe erro na guia. O sistema **não substitui a falha por um histórico público desprotegido**.

## Resumo de alterações e exportação para revisão (novembro de 2026)

Na guia **Sobre o FLOWTASK → Histórico de alterações** existe também **Resumo do que foi alterado**, baseado nos títulos e datas de merge dos PRs do catálogo privado autorizado. A classificação de áreas vem dos caminhos de arquivos de cada mudança. Títulos e áreas são evidência de trabalho registrado no Git, **não equivalem a verificação funcional**.

A área **Relatório de alterações e logs para o editor de código** oferece:

- **Baixar relatório + logs (TXT):** relatório legível contendo resumo por PR, datas e autores, status aberto/mesclado/fechado, SHAs, arquivos, log de commits, referências do GitHub e um roteiro de conferência funcional, testes e integrações.
- **Baixar logs estruturados (JSON):** dados exatos dos metadados de PRs e commits do mesmo catálogo, com proveniência e indicadores explícitos de lacunas de validação, para ferramentas de análise.
- Escopo **Todo o catálogo disponível** (padrão) ou **Resultados dos filtros atuais**, incluindo PRs ligados aos commits quando identificados. A exportação inclui **todos** os registros do escopo, independentemente da paginação visual.

Os arquivos são gerados **localmente no navegador de quem já possui leitura autorizada do histórico no Firestore**. Não são publicados em um link público e não devem conter tokens, e-mails ou corpos de PRs. O usuário decide com quem compartilhar; por se tratar de metadados de repositório privado, **encaminhar somente a editores autorizados**.

Os "logs" incluídos são **logs de alterações do Git (commits/PRs)**. O catálogo atual **não inclui logs reais de execução do navegador, erros Firestore nem saída de GitHub Actions**. O documento deve identificá-los como **não anexados**; um editor deve consultar Actions e registrar testes, datas, resultado, ambiente, commit e implantação. Não inventar sucesso, nem afirmar que todas as funcionalidades foram testadas.

Para investigar um processo específico, complementar com **Processo → Logs técnicos para editor → Baixar log da aba atual / todas as abas**, respeitando privacidade. Esse arquivo é distinto do histórico do repositório.

Fontes e testes: `src/components/GitHistoryView.tsx`, `src/utils/githubHistoryEditorReport.ts`, `tests/githubHistoryEditorReport.test.ts`. O catálogo depende do workflow existente de publicação do Firestore, que pode apresentar atraso ou indisponibilidade. Nenhum arquivo é gerado se o catálogo não tiver sido carregado.

## Protocolos 0 e 1

O painel e as exportações passam a incluir o registro explícito e sanitizado de cada solicitação, quando declarado no formato de [Protocolos 0 e 1](PROTOCOLOS_0_1.md). Somente o bloco validado é coletado; o corpo completo do PR e diffs continuam excluídos. Ausências permanecem identificadas, e o registro não demonstra validação funcional, CI ou implantação. O catálogo é uma fotografia das declarações atuais, não um diário imutável.
