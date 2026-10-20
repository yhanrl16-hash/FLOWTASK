# Castelos de Cartas — protocolo de estabilidade do FLOWTASK

## Objetivo
Evitar efeito dominó entre módulos, regressões e perda de dados ao modificar funcionalidades. Esta política é um contrato de engenharia; por si só não constitui backup automático, rollback ou isolamento de execução.

## Regras obrigatórias
1. **Mudar o mínimo possível:** delimitar o módulo afetado e não refatorar áreas alheias à demanda. Definir contratos de entrada/saída e preservar compatibilidade.
2. **Dados são independentes da interface:** nunca apagar, recriar, sobrescrever ou migrar coleções Firestore/planilhas para resolver erro de tela. Mudanças de schema exigem migração explícita, reversível e testada.
3. **Preservar identificadores:** manter IDs de processos, usuários, departamentos, permissões, vínculos e referências financeiras. Não alterar regras de cálculo sem testes de casos históricos.
4. **Segurança como fronteira:** verificar permissões no backend/regras do Firestore; UI oculta não é controle de acesso. Usuário desativado não deve acessar dados protegidos. Nunca liberar permissões por padrão diante de falhas.
5. **Alterações incrementais:** cada mudança em branch e PR; antes do merge executar TypeScript, build e testes dos módulos afetados e adjacentes.
6. **Falha segura:** se integração (Sheets, Firebase, GED) falhar, mostrar erro e manter dados anteriores; não gravar listas vazias ou valores padrão sobre dados existentes.
7. **Operações críticas:** usar transações para mudanças relacionadas; registrar auditoria para alterações de permissão e dados financeiros; exigir confirmação para exclusões.
8. **Recuperação:** manter histórico Git para rollback de código; estabelecer backups e restauração testada de Firestore e Sheets separadamente. Git não é backup do banco de dados.
9. **Deploy progressivo:** testar em ambiente isolado com dados fictícios antes de publicar; manter versão anterior disponível para reversão.
10. **Critérios de aceitação:** comprovar que criar/editar processos, relatórios, cálculos, autenticação, convites e integrações existentes continuam funcionando; verificar negação de acesso após revogação.

## Checklist por PR
- [ ] Escopo e módulos impactados descritos
- [ ] Compatibilidade dos dados e migração avaliadas
- [ ] Nenhuma operação destrutiva implícita
- [ ] Autorização e revogação verificadas
- [ ] TypeScript e build aprovados
- [ ] Testes de regressão e cálculo aprovados
- [ ] Plano de reversão e backup definidos
- [ ] Deploy e validação pós-publicação registrados

## Nota
Este documento estabelece a política; implementar enforcement automático requer testes, CI, backup e controles de produção específicos. Nunca declarar dados protegidos ou restauração garantida sem comprovação.
