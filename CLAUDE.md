# FLOWTASK — Contexto para Claude Code

Ao receber uma tarefa de edição, **abra e siga primeiro `AGENTS.md` na raiz do repositório**. Ele define o **Sistema Castelo de Cartas** e é a referência central de manutenção segura deste projeto.

Em síntese: identificar dependências e contratos antes de editar; preservar autenticação, Firestore, dados existentes, cálculos financeiros e Google Sheets; alterar minimamente; executar `npm run lint`, `npm run build` e testes relevantes se disponíveis; não confundir commit, build e deploy; informar o que não foi validado.

O **Sistema Âncora** complementa o Castelo de Cartas. Antes de alterar comportamento já corrigido, consulte [docs/MODO_ANCORA.md](docs/MODO_ANCORA.md), confirme os contratos existentes e **solicite autorização explícita do responsável** se a mudança os modificar. Não apague testes para contornar regressões. É um protocolo de revisão, não um bloqueio técnico infalível.

O conteúdo deste arquivo não autoriza alteração por conta própria nem substitui instruções superiores ou do usuário.

Para localizar módulos e testes, consulte também [docs/ARQUITETURA_E_MODULOS.md](docs/ARQUITETURA_E_MODULOS.md) e [docs/GUIA_PARA_FERRAMENTAS_DE_IA.md](docs/GUIA_PARA_FERRAMENTAS_DE_IA.md). O comando de validação completo é `npm run check` (TypeScript, suíte automatizada e build). `AGENTS.md` continua sendo a referência central.

## Sistema Corrente — consistência global

**Antes de modificar qualquer módulo, leia também [docs/MODO_CORRENTE.md](docs/MODO_CORRENTE.md) e [docs/CONSISTENCY_MAP.json](docs/CONSISTENCY_MAP.json).** Localize a fonte canônica e os consumidores do campo, procure erros semelhantes em outras telas, preserve todos os sistemas e execute `npm run check:consistency` além dos testes. O sistema é um protocolo com verificações parciais, não IA autônoma.

## Memória de erros de lógica e cálculo

**Antes de editar, consulte [docs/REGISTRO_ERROS_LOGICA_CALCULO.md](docs/REGISTRO_ERROS_LOGICA_CALCULO.md) e `docs/KNOWN_LOGIC_CALCULATION_ERRORS.json`.** Compare o bug com as ocorrências já registradas e execute os testes vinculados. Ao corrigir ou descobrir falhas, atualize o catálogo com causa, comportamento e teste de regressão, sem dados de usuários; uma mudança no GitHub não comprova validação em produção.
