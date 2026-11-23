# Histórico técnico do FLOWTASK — PRs, commits e rastreabilidade

## Onde consultar

**Sobre o FLOWTASK → Histórico de alterações**. A aba original **Informações e políticas** continua intacta, inclusive a verificação de ciência das políticas. O histórico técnico não substitui o registro oficial de versões de src/services/releaseNotes.ts.

## Fonte de verdade e precisão

O catálogo \`public/flowtask-history.json\` reúne:
- **Pull requests** abertos, fechados sem mesclagem e mesclados, paginando a API GitHub para não parar nos primeiros 100. Para cada PR consulta também o endpoint individual, que possui data/hora de criação, atualização, fechamento e merge, autor, branches, SHAs, quantidade de commits, arquivos alterados, linhas adicionadas e removidas. Não infere um merge a partir de uma simples data de fechamento.
- **Commits** de todas as referências Git disponibilizadas no clone, via \`git log --all\`: SHA, assunto, autor, committer, data/hora de autoria e de commit, pais e eventual número de PR citado na mensagem. O gerador compara a quantidade de registros válidos com \`git rev-list --count --all\`.
- **Cobertura** da coleta: o arquivo informa se a cópia Git não é rasa e se a API retornou todas as páginas de PRs. Dados incompletos são explicitamente marcados, nunca substituídos por valores imaginados.

A guia aplica **America/Araguaina (UTC−3)** nas datas/hora. A data de criação de PR, a data de merge, o registro de commit, a revisão, a aprovação de CI e a **publicação no Cloudflare** são eventos diferentes. Nenhuma data de PR/commit comprova que a mudança esteja ativa em produção.

> Uma alteração feita fora do Git, um commit de referência já apagada ou um histórico de outro repositório não podem ser recuperados apenas a partir deste catálogo. O escopo é o repositório conectado \`yhanrl16-hash/FLOWTASK\`.

## Geração e atualização

1. **Toda compilação** chama \`node scripts/generate-github-history.mjs\` antes do Vite. Sem token, preserva o catálogo de PRs verificado anteriormente e lê o histórico Git disponível localmente, informando eventual limitação de profundidade.
2. O workflow \`.github/workflows/update-github-history.yml\` roda em atualizações de **main**, diariamente e manualmente. Ele busca todos os branches acessíveis, consulta os PRs com o \`GITHUB_TOKEN\` do GitHub Actions e executa \`npm run check\` antes de persistir o catálogo atualizado.
3. O workflow grava \`public/flowtask-history-status.json\` com contagens, cobertura e extremos cronológicos para auditoria rápida. A atualização por bot não dispara um ciclo infinito de workflows.

Execução local autenticada para diagnóstico, sem publicar tokens ou dados no log:

\`\`\`bash
GITHUB_TOKEN=SEU_TOKEN_AUTORIZADO node scripts/generate-github-history.mjs --require-github
node tests/githubHistory.test.mjs
node tests/githubHistoryCatalog.test.mjs
npm run check
\`\`\`

Nunca versionar a credencial. **GitHub Actions aprovado não significa publicação do site**; o responsável deve verificar a implantação no Cloudflare.

## Segurança e limitação da distribuição

O GitHub informa que o repositório é **privado**. Por isso, o catálogo exportado evita corpos de PRs, diffs, e-mails, tokens e conteúdos de arquivos; para revisão integral, o usuário deve abrir o PR ou commit com as permissões necessárias no GitHub.

**Atenção:** o arquivo em \`public/\` é um recurso estático do frontend e **pode ser acessado diretamente sem login**, mesmo que a guia só apareça após autenticação. Títulos de PRs, mensagens de commits, autores e nomes de branches são metadados técnicos e devem ser revisados quanto à confidencialidade antes da publicação. Se for necessário restringir inclusive esses metadados, esta distribuição por arquivo público **não deve ser implantada** sem substituir a entrega por um endpoint autenticado que valide o usuário no servidor. A autenticação visual do React não protege um JSON estático.
