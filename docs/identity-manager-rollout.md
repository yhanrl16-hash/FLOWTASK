# Identity Manager — implantação e validação

## Funcional nesta entrega
- Central reorganizada com os editores existentes de contas, solicitações, convites, participantes sem login, departamentos, cargos e matriz de permissões.
- Visão geral consultada no servidor, sem zeros provisórios; presença por aba, sem atribuir presença à autenticação ou dispositivo.
- Simulação de permissões cadastrais existentes; não constitui autorização de operação.
- Alterações de contas feitas no novo editor: revisão, justificativa, concorrência por updatedAt, confirmação, transação e histórico imutável com reversão em rascunho (protocolos 0/1).
- Planejamento documental compartilhado de hierarquia, perfis, escopo, alçadas, delegação, distribuição, segregação e segurança. Versionamento, justificativa, restauração e detecção de publicação concorrente. Não tem efeito no motor de autorização.

## Antes do merge
Executar build, testes existentes e validação do Firebase Emulator. Não publicar frontend antes das regras novas; nenhuma migração de privilégios é necessária.

### Casos obrigatórios
1. Admin ativo e com aceite: abre todos os painéis, consulta registros reais; conta inativa/não admin não pode acessar planejamento nem histórico.
2. Alterar cargo protegido: só cargo e updatedAt mudam; registrar evento com autor autenticado e timestamp do servidor. Tentar desativar administrador principal deve falhar. Não permitir que administrador remova a própria função administrativa.
3. Editar permissões de outra conta, cancelar e conferir ausência de alterações. Confirmar com justificativa e conferir conta, convite e evento na mesma transação. Falha em qualquer escrita não deve salvar parcialmente.
4. Dois administradores com mesma versão de conta: a segunda publicação deve falhar. Reversão prepara nova edição e não apaga histórico.
5. Negar leitura e escrita de planejamento/histórico a conta comum; negar update/delete de eventos e versões. Testar valores divergentes de before/after em escrita direta.
6. Publicar plano documental, restaurar versão anterior, publicar outra versão simultaneamente e testar conflito. Nenhuma política planejada deve ampliar ou restringir permissões reais.
7. Verificar aprovação, pausa de SLA, transferência, ações pelo assistente, pagamento, arquivo, login, convite, recuperação de senha e exportação com as permissões existentes.
8. Presença: somente registros não expirados; falha de conexão não produz contagens fictícias.

## Próximas integrações operacionais (não entregues)
- Perfis reutilizáveis com herança, permitir/negar, precedência de negação e escopos efetivos; regras de leitura/escrita Firestore e endpoints/callables consistentes, inclusive IA, planilhas e exportações.
- Metadados de funções/hierarquia com integridade referencial, ciclos e substituições; matriz de alçadas vinculada a valores/tipos reais e aprovação dupla.
- Delegações limitadas à autoridade do delegante, data de expiração validada no servidor e revogação; roteamento integrado à fila, disponibilidade e capacidade reais.
- Segregação de funções por identidade e histórico de processo, com validação de transições.
- Sessões autenticadas: revogação, dispositivos, limites, horários, reautenticação e MFA conforme Firebase Auth; não confundir registro de presença com sessão de autenticação.
- Trilha abrangendo criação, convite, departamento, bloqueio, exclusão e alterações por serviços externos; proteção contra desativação do último administrador em todos os caminhos; revisão global e restauração controlada. Os protocolos aqui registram somente operações explicitamente abrangidas.
- Cobertura automatizada de cada nova regra no backend antes de ativá-la. Não aplicar alçadas ou limites fictícios.
