# FLOWTASK — protocolo de alteração segura

Este documento complementa AGENTS.md, docs/MODO_ANCORA.md, docs/MODO_CORRENTE.md e docs/ARQUITETURA_E_MODULOS.md. Os arquivos e o código atuais prevalecem sobre exemplos históricos.

## Antes de editar
1. Ler AGENTS.md, os três documentos citados acima e docs/CONSISTENCY_MAP.json.
2. Identificar a solicitação, reproduzir o erro quando possível e anotar comportamento atual e esperado.
3. Localizar a fonte canônica de dados, importações, consumidores, persistência, permissões e testes.
4. Executar `node scripts/check-global-consistency.mjs --impact <arquivo>` para os arquivos afetados.
5. Executar testes relacionados antes da mudança e registrar falhas preexistentes.

## Durante
- Alterar o mínimo necessário; não substituir regras Firestore, integrações ou testes para fazer o CI passar.
- Não alterar fórmulas financeiras, contratos de aprovação, histórico ou acesso sem casos de teste e revisão.
- Não registrar CPF, CNPJ, tokens, dados pessoais ou conteúdo sensível em logs.
- Mudanças de esquema exigem compatibilidade retroativa, plano de migração e rollback de código; rollback de código não reverte dados automaticamente.
- Se uma âncora mudar intencionalmente, solicitar confirmação e atualizar contrato e testes.

## Depois
- Executar `npm run check:consistency`, testes relacionados e `npm run check` quando disponível.
- Verificar falhas do CI; não declarar sucesso quando apenas a compilação passar.
- Informar arquivos alterados, comportamento anterior/novo, evidências, riscos, validações não executadas e link do PR.
- Publicação, migração de dados e alterações de segurança exigem autorização e verificação em ambiente apropriado.

## Critérios de aprovação
- [ ] Fonte canônica e consumidores identificados
- [ ] Impactos e âncoras analisados
- [ ] Testes novos ou existentes cobrem o comportamento alterado
- [ ] Compatibilidade de dados e permissões revisada
- [ ] CI passou ou falhas foram explicitamente documentadas
- [ ] Rollback e limitações registrados
