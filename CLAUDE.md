# FLOWTASK — Contexto para Claude Code

Ao receber uma tarefa de edição, **abra e siga primeiro `AGENTS.md` na raiz do repositório**. Ele define o **Modo Castelo de Cartas** e é a referência central de manutenção segura deste projeto.

Em síntese: identificar dependências e contratos antes de editar; preservar autenticação, Firestore, dados existentes, cálculos financeiros e Google Sheets; alterar minimamente; executar `npm run lint`, `npm run build` e testes relevantes se disponíveis; não confundir commit, build e deploy; informar o que não foi validado.

O conteúdo deste arquivo não autoriza alteração por conta própria nem substitui instruções superiores ou do usuário.

Para localizar módulos e testes, consulte também [docs/ARQUITETURA_E_MODULOS.md](docs/ARQUITETURA_E_MODULOS.md) e [docs/GUIA_PARA_FERRAMENTAS_DE_IA.md](docs/GUIA_PARA_FERRAMENTAS_DE_IA.md). O comando de validação completo é `npm run check` (TypeScript, suíte automatizada e build). `AGENTS.md` continua sendo a referência central.
