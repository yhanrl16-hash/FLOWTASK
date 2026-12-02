# Gestão Organizacional — primeira entrega
- Cinco subguias: Usuários (contas, solicitações/convites e participantes), Departamentos, Cargos, Perfis de acesso e Auditoria.
- Filtros, criação sob demanda, menu de ações e edição lateral; departamentos exibem membros derivados de contas existentes.
- Cargos são metadados separados das autorizações. Vínculos antigos são preservados ao inativar um cargo; nenhuma conta existente é alterada automaticamente.
- A matriz mostra contagens de permissões do modelo atual, sem propagar ou modificar autorizações. A consulta cadastral exibe timestamps disponíveis, não um histórico completo.
- Fora desta entrega: herança de perfis, exceções, escopo departamental novo, auditoria completa com antes/depois e Protocolos 0/1, integração de cargos com assinaturas, edição em lote.
- Publicar e validar regras Firestore antes de utilizar Cargos. Conferir as cinco guias, criação de contas, solicitações, inativação e proteção do administrador inicial. Verificar que nenhum perfil existente ganha ou perde acesso.
