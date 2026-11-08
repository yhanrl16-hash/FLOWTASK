# Guia de colaboração com IAs e desenvolvedores — FLOWTASK

Esta página organiza uma rotina reproduzível para ChatGPT, Codex, Copilot, Claude, Gemini e outras ferramentas capazes de editar este repositório. **Primeiro leia [AGENTS.md](../AGENTS.md)**; ele contém as regras e os riscos do projeto. O uso deste guia não dá permissão para realizar mudanças fora da tarefa solicitada.

## Sistema Corrente: revisão transversal

Leia [MODO_CORRENTE.md](MODO_CORRENTE.md) e [CONSISTENCY_MAP.json](CONSISTENCY_MAP.json) junto de `AGENTS.md`. Ao modificar dados ou corrigir uma tela, procure todos os consumidores relevantes e ocorrências semelhantes. Execute `node scripts/check-global-consistency.mjs --impact <arquivo>` antes da edição, e `npm run check:consistency` após a alteração. **Não é uma IA autônoma ou garantia de ausência de defeitos.**

## Prompt curto de entrada

> Estou trabalhando no repositório `yhanlopes23-arch/FLOWTASK`, branch e commit atuais. Leia AGENTS.md e docs/ARQUITETURA_E_MODULOS.md. Identifique dependências antes de alterar. Preserve regras de autorização, Firebase, dados de clientes e cálculos financeiros. Faça mudanças pequenas, com teste reproduzindo o problema; execute npm run check; informe arquivo, commit, testes e status **separado** de GitHub/Cloudflare/Firebase. Não publique produção ou modifique regras de segurança sem autorização específica.

## Protocolo C-A-S-T-E-L-O

1. **Contextualizar**: reproduzir cenário, campos e comportamento esperado.
2. **Analisar dependências**: localizar pontos de entrada, serviços, dados persistidos, testes e consumidores.
3. **Separar riscos**: identificar segurança, dinheiro, privacidade, fluxos de autenticação e efeitos na interface.
4. **Testar hipótese**: reproduzir bug com teste ou demonstrar causa.
5. **Editar minimamente**: componentes de visualização separados dos serviços; tipagem explícita em interfaces públicas.
6. **Localizar regressões**: `npm run check`, logs completos do CI e teste manual de integração quando apropriado.
7. **Oferecer rastreabilidade**: informar exatamente o que mudou e a situação real de publicação.

## Regras práticas

- Use caminhos reais e verifique os arquivos atuais; não adivinhe componentes por screenshots.
- Para nova funcionalidade, registre o teste em `tests/*.test.ts(x)` ou `.mjs`; o `npm test` os descobre automaticamente.
- Em componentes React, prefira arquivos com responsabilidade clara, funções pequenas e props tipadas.
- Ao mover JSX, **preserve** callbacks, `disabled`, mensagens de erro, `aria-*`, confirmações e lógica assíncrona.
- Nunca confiar em validações somente visuais: usar Firestore e backend para regras de acesso.
- Para funções administrativas, confirme separadamente deploy de `functions/index.js`.
- Não inserir tokens, chaves privadas ou dados pessoais em exemplos ou testes.
- Evite reformatar o projeto inteiro no mesmo commit de uma correção pequena.
- Guarde instruções de projeto principalmente em `AGENTS.md`; `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md` apontam para ele e não criam regras concorrentes.

## Verificações e resultado esperado

```bash
npm install --no-audit --no-fund
npm run lint          # TypeScript
npm test              # testes de regressão autodetectados
npm run build         # bundle Vite
npm run check         # executa as três etapas acima
```

O GitHub Actions executa as mesmas etapas. Se um comando falhar, investigar a causa; não desabilitar o teste ou reduzir validações para obter verde.

## Como comunicar uma entrega

- Resultado e comportamento esperado;
- arquivos criados ou modificados e responsabilidades;
- comando/teste e resultado efetivamente observado;
- URL de commit ou PR;
- status de compilação e publicações (**GitHub ≠ Cloudflare ≠ Firestore ≠ Cloud Functions**);
- pendências e riscos conhecidos.

## O que este guia não faz

Documentos destinados a agentes não protegem o código de cópia, não são criptografia, não garantem que toda IA leia automaticamente os arquivos e não autorizam o acesso a dados de produção.
