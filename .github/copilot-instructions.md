# Instruções de projeto — GitHub Copilot (FLOWTASK)

**Leia `/AGENTS.md` por inteiro antes de propor, alterar, refatorar ou executar correções no repositório.**

Este projeto utiliza o **Modo Castelo de Cartas**, definido no arquivo raiz: avalie dependências e consequências de cada alteração, aplique a menor modificação possível, preserve contratos de dados/segurança/cálculos e valide antes de relatar conclusão.

Resumo operacional:
- Para toda mudança, conferir componentes, tipos, funções, Firestore, autorização, Google Sheets, efeitos em relatórios e testes afetados.
- Não remover permissões ou validações para esconder erros. Nunca usar regras Firestore abertas nem expor segredos.
- Distinguir GitHub, TypeScript/build, Cloudflare Pages e deploy das regras Firebase; não prometer sucesso sem evidência.
- Após editar, informar caminhos, testes efetivamente executados, pendências e resultado.

**Fonte de verdade das instruções do agente: `AGENTS.md`.** Este arquivo é só um encaminhamento para ferramentas compatíveis com as instruções do Copilot.

Para localizar módulos e testes, consulte também [docs/ARQUITETURA_E_MODULOS.md](../docs/ARQUITETURA_E_MODULOS.md) e [docs/GUIA_PARA_FERRAMENTAS_DE_IA.md](../docs/GUIA_PARA_FERRAMENTAS_DE_IA.md). O comando de validação completo é `npm run check` (TypeScript, suíte automatizada e build). `AGENTS.md` continua sendo a referência central.

## Modo Corrente: consistência de todos os módulos

**Leia [docs/MODO_CORRENTE.md](../docs/MODO_CORRENTE.md) e [docs/CONSISTENCY_MAP.json](../docs/CONSISTENCY_MAP.json) antes de alterar código.** Pesquise todos os consumidores do dado, verifique padrões equivalentes de bug e mantenha fontes únicas, evitando soluções divergentes entre abas. Rode `npm run check:consistency` e testes. O protocolo não autoriza mudanças autônomas perigosas.

## Memória de erros de lógica e cálculo

**Antes de editar, consulte [docs/REGISTRO_ERROS_LOGICA_CALCULO.md](../docs/REGISTRO_ERROS_LOGICA_CALCULO.md) e `docs/KNOWN_LOGIC_CALCULATION_ERRORS.json`.** Compare o bug com as ocorrências já registradas e execute os testes vinculados. Ao corrigir ou descobrir falhas, atualize o catálogo com causa, comportamento e teste de regressão, sem dados de usuários; uma mudança no GitHub não comprova validação em produção.
