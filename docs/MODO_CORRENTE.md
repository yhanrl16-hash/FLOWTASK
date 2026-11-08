# FLOWTASK — Sistema Corrente (consistência global)

> **Estado:** protocolo de manutenção + verificações automatizadas + proteção conservadora de contraste em execução. Complementa, sem substituir, [Sistema Castelo de Cartas](../AGENTS.md) e [Sistema Âncora](MODO_ANCORA.md).
>
> **Finalidade:** fazer uma alteração ser considerada no aplicativo inteiro, como um sistema integrado, sem repetir lógicas incompatíveis entre telas.

## Prompt obrigatório de entrada para agentes com acesso ao repositório

> **Você está alterando o FLOWTASK. Antes de escrever, leia `AGENTS.md`, `docs/MODO_CORRENTE.md`, `docs/MODO_ANCORA.md`, `docs/CONSISTENCY_MAP.json` e `docs/ARQUITETURA_E_MODULOS.md`.**
>
> Identifique o dado/campo, a fonte de verdade, **todas** as telas, formulários, filtros, comentários, relatórios, exports, integrações e testes que o consomem. Se encontrar um bug (ex.: texto branco sobre fundo branco), procure a **classe de defeitos equivalentes** em outros componentes, crie/atualize regras e testes reutilizáveis; não conserte apenas um exemplo da imagem. Preserve contratos financeiros, sincronização, auditoria, versões anteriores, segurança e permissões. Não invente atualização de produção nem apague dados. Valide `npm run check` e reporte o que foi ou não verificado.

Este prompt é uma regra do repositório que ferramentas de IA e colaboradores devem consultar. **Não existe mecanismo que obrigue toda IA externa a ler arquivos**; ferramentas com suporte a instruções de repositório podem segui-las. O script de consistência no CI verifica contratos estáticos, mas não pode garantir obediência de um modelo.

## O ciclo C-O-R-R-E-N-T-E

1. **C — Compreender a mudança:** confirmar campo, origem, papel do usuário, fluxo afetado e comportamento final esperado.
2. **O — Observar o sistema inteiro:** buscar usos no repositório, dependências indiretas, datas/valores, status e estados compartilhados. Não deduzir comportamento só pelo print.
3. **R — Rastrear fonte única:** identificar se a informação pertence a `ProcessTask`, configurações, usuários, etapas ou notas. **Nunca criar um segundo armazenamento contraditório** para o mesmo dado.
4. **R — Reproduzir variações do defeito:** depois de encontrar um problema de contraste em Notas, verificar inputs, textareas, selects, botões, overlays, modo escuro/claro, estados vazios, loading e responsividade. Depois de adicionar informação em Processo, conferir consumidores do mesmo campo.
5. **E — Executar correção reutilizável:** priorizar utilitário, componente ou regra compartilhada em vez de remendos por tela. Limitar correções automáticas ao que é tecnicamente seguro e reversível.
6. **N — Não quebrar âncoras:** conferir `docs/MODO_ANCORA.md`, autorização, Firestore, comentários manuais, dados históricos, cálculo monetário, SLA e regressões.
7. **T — Testar cadeia completa:** teste unitário, testes de consumidores, testes de renderização, verificação de consistência, TypeScript e build. Não remover teste para esconder erro.
8. **E — Explicar evidências:** informar commit, validações efetivas, pontos ainda não cobertos, e distinguir GitHub/build/deploy/ambiente real.

## Uma fonte de verdade — a “mente única”

| Informação | Fonte canônica | Consumidores que devem refletir atualização |
| --- | --- | --- |
| Processo, número, cliente, obra, lote, responsável, valores, `customFields` | `ProcessTask` em `src/types/index.ts`; estado `tasks` em `src/App.tsx`; sincronização autorizada por `src/services/sharedProcesses.ts` | Modal de cadastro/edição, detalhe, lista, dashboard, fluxograma, comentários, PDF, histórico e integrações (conforme campo) |
| Etapas | `src/services/sharedStages.ts` e estado de etapas do aplicativo | Painéis, listas, fluxograma, transições, contagem e SLA |
| Responsáveis e regras de distribuição | `src/services/processAssigneeSettings.ts` | Cadastro, transferências, responsáveis, telas de configuração e filtros |
| Modelos de comentário e substituições | `src/services/advancedSettings.ts` | Geradores, simuladores, modelos e relatórios, respeitando textos manuais |
| Notas particulares | `src/services/sharedNotes.ts` e documentos `flowtaskUserNotes/{uid}/notes/{noteId}` no Firestore | Notas sincronizadas em tempo real somente nos dispositivos da **mesma conta**. Blocos antigos em `flowtask_calendar_notes_v1` exigem importação consentida, sem sobrescrever dados remotos |

**Ao acrescentar um novo campo em processos:** primeiro defina seu tipo, validação, default e compatibilidade de dados antigos; depois atualize captura, persistência e consumidores **pertinentes ao campo**. Campos de cadastro que precisam aparecer em comentários/modelos devem ser mapeados em `src/services/advancedSettings.ts` (`VARIABLES` / `getVariable`); `customFields` também suporta `cadastro.<nome>` para variáveis importadas. Não injete informações sensíveis onde não são necessárias.

As abas **não são bancos separados**: recebem dados do mesmo estado `tasks`; o Firestore fornece snapshots para instâncias autorizadas. Isso não significa que qualquer nova propriedade surgirá automaticamente em todos os formulários, documentos ou integrações: cada consumidor precisa do mapeamento e teste correspondente.

## Tratamento de erro semelhante — contraste

- **Camada 1, fonte:** cada formulário deve preferir cores CSS centralizadas e estados acessíveis, com contraste mínimo de 4,5:1 para texto comum, conforme WCAG AA; texto grande tem regra diferente e deve ser avaliado à parte.
- **Camada 2, correção segura em execução:** `src/utils/globalContrastGuard.ts`, iniciado por `src/main.tsx`, procura nos **controles interativos visíveis** (input, textarea, select, button) uma relação ilegível entre texto e fundo **determinável**. Só nesses casos muda temporariamente a tinta para clara/escura, preservando o valor original para restauração. Não edita dados, CSS do usuário nem regras de negócio.
- **Camada 3, prevenção:** testes específicos de contraste, nota colorida e consistência; o CI falha em regressões codificadas.
- **Limite:** imagens, gradientes e superfícies de transparência não determinável não recebem cores adivinhadas. Outros problemas visuais (posicionamento, tamanho, sobreposição) exigem diagnóstico e testes visuais; não há IA autônoma corrigindo todas as telas silenciosamente.

## Lista de verificação para nova informação no FLOWTASK

Para cada mudança, verifique: **tipo/schema → formulário → atualização/validação → persistência Firestore → state compartilhado → listagem/filtros → detalhe → cálculo/SLA → templates/comentários → exportação/PDF/planilha → permissões → auditoria → testes**. Marque explicitamente “não aplicável” para os elos que não usam o campo. O mapa `docs/CONSISTENCY_MAP.json` documenta vínculos que o script consegue verificar.

## Automatização e limites

- `npm run check:consistency` verifica arquivos de referência, módulos canônicos e contratos estáticos da nota e do guardião de contraste.
- `npm run check` roda a verificação, TypeScript, testes e build; o workflow de CI também roda o verificador.
- Quando encontrar uma inconsistência fora da correção segura de contraste, o comportamento correto é **diagnosticar/alertar e criar testes**, não sobrescrever automaticamente cálculos, autenticação, dados ou comentários.
- **Este sistema não executa trabalhos em segundo plano nem monitora o site após o término da conversa.** Para auditoria contínua seriam necessários monitoramento e autorizações adicionais.

## Exemplo prático

**Relato:** “Na nota amarela o título tem fundo escuro e texto ilegível.”

**Aplicação do Sistema Corrente:** corrigir campo e textarea na origem, auditar controles em todas as outras telas, centralizar uma verificação de contraste, acrescentar regressão e informar o status. Não mudar todos os cartões do aplicativo para amarelo, nem apagar estilos já aprovados.

**Novo dado:** “Acrescente cidade do empreendimento ao processo.”

**Aplicação:** decidir o local canônico do campo, obter a cidade de configurações cadastradas, persistir/validar, atualizar detalhes, relatórios/comentários em que a cidade é necessária, teste de importação/exportação e permissão. Não criar uma cidade diferente em cada aba nem presumir cidade sem cadastro.
