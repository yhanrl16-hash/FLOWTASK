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

## Segurança da distribuição

O repositório GitHub é **privado**. Nenhuma credencial GitHub ou Firebase entra no frontend; textos completos dos PRs, diffs e e-mails não são copiados para o catálogo.

**O histórico é entregue por documentos do Firestore protegidos por `active()` nas regras**, com somente `get` autorizado a contas FLOWTASK validadas, ativas, de departamento ativo e com política aceita. Não há permissão para `list` ou mutação do catálogo pelo navegador. O Firebase Admin SDK, em CI, publica as atualizações após autenticação com segredo de serviço.

O carregamento usa um **índice de geração** e blocos imutáveis de PRs/commits. Os blocos são escritos antes de publicar o índice, evitando leituras que misturam gerações diferentes. Uma geração anterior é retida temporariamente para leitores concorrentes.

**Nunca publique `flowtask-history.json` nem `flowtask-history-status.json` em `public/` ou `dist/`.** A página de login não protege recursos estáticos. Os dados temporários de geração ficam em `.history-build/`, que é ignorada pelo Git.

Se uma versão anterior do site já publicou o arquivo estático, exclua-o do deploy e invalide eventuais caches CDN antes de considerar a informação inacessível a terceiros. O controle por Firestore não apaga cópias públicas anteriores.

## Atualização automática e requisitos

O workflow `.github/workflows/update-github-history.yml`, executado no push para `main`, diariamente ou manualmente:

1. Obtém o histórico completo do Git e consulta o GitHub com `secrets.GITHUB_TOKEN`.
2. Gera `.history-build/flowtask-history.json` e valida consistência, TypeScript, testes e build usando `npm run check`.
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
