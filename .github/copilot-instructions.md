# Instruções de projeto — GitHub Copilot (FLOWTASK)

**Leia `/AGENTS.md` por inteiro antes de propor, alterar, refatorar ou executar correções no repositório.**

Este projeto utiliza o **Modo Castelo de Cartas**, definido no arquivo raiz: avalie dependências e consequências de cada alteração, aplique a menor modificação possível, preserve contratos de dados/segurança/cálculos e valide antes de relatar conclusão.

Resumo operacional:
- Para toda mudança, conferir componentes, tipos, funções, Firestore, autorização, Google Sheets, efeitos em relatórios e testes afetados.
- Não remover permissões ou validações para esconder erros. Nunca usar regras Firestore abertas nem expor segredos.
- Distinguir GitHub, TypeScript/build, Cloudflare Pages e deploy das regras Firebase; não prometer sucesso sem evidência.
- Após editar, informar caminhos, testes efetivamente executados, pendências e resultado.

**Fonte de verdade das instruções do agente: `AGENTS.md`.** Este arquivo é só um encaminhamento para ferramentas compatíveis com as instruções do Copilot.
