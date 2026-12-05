# FLOWTASK Guardian

## Estado seguro inicial
O Worker separado não importa Firebase, não tem bindings de banco operacional nem credenciais do Google. Todos os endpoints retornam 503 até a configuração de ACCESS_AUD e GUARDIAN_ALLOWED_EMAILS; após configuração, exigem JWT RS256 válido do Access, audiência, emissor, expiração e lista de e-mails autorizados. Não habilitar sem política Access aprovada para o hostname inteiro; desativar previews. A política não pôde ser criada pela conexão atual.

## Backup
Configurações > Importação de dados > Guardian: vincular pasta existente, confirmar autorização OAuth do próprio aplicativo, habilitar gatilho e executar o primeiro backup. O conector ChatGPT/Drive não concede automaticamente autorização ao FLOWTASK. A pasta previamente criada é privada e o manifesto inicial não é um snapshot válido. Cada arquivo de processos inclui data, contagem, SHA-256 e todos os dados de cada documento processado, sem binários anexados. O intervalo mínimo é 15 minutos e o gatilho depende de sessão administrativa aberta e snapshot confirmado. Não há gatilho autônomo de servidor nesta versão.

## Consulta
Após autorização, abra a pasta no Drive com conta que possua acesso explícito, baixe um snapshot confirmado e selecione-o na interface Guardian. O leitor trabalha em memória, valida formato, contagem, IDs, data e checksum (não autentica a origem), pesquisa e exibe o JSON em texto sem executar HTML. Nenhuma escrita operacional ou restauração é permitida. A busca automática no Drive durante a contingência exige OAuth independente previamente autorizado; não reutilizar tokens do Firebase nem publicar o Drive.

## Validação
Antes de disponibilizar: testar negação anônima, JWT ausente/inválido/expirado, sessão de 2h, conta fora da lista, política de revogação, escopo privado do Drive, backup integral, duplicidade, falhas de rede, snapshot inválido, primeiro backup e retomada normal com as permissões oficiais. Configurar a política manualmente pelo painel Cloudflare Access. Não alterar as regras Firestore existentes.
