# Backup de processos no Google Drive

## Ativação
Acesse Configurações → Planilhas, Zoho e importação → Google Drive · Backup de processos. Somente administradores ativos, com departamento e aceite oficiais confirmados no Firestore, podem gerar o backup integral. Confirme que a conta Google é autorizada pela organização, autorize o escopo drive.file usando a mesma identidade autenticada e gere a primeira cópia integral. A Google Drive API precisa estar habilitada no projeto OAuth utilizado. Não é necessário modificar regras de segurança do Firebase.

## Estrutura
- FLOWTASK - BACKUP (pasta privada criada pelo aplicativo, no Meu Drive).
- Versao_<data-UTC>_<sufixo> (uma pasta para cada execução).
- processo-<ID>-<hash>.json (documento inteiro de flowtaskProcesses, inclusive task e metadados).
- manifesto-completo.json (criado por último, com IDs dos arquivos, hashes SHA-256, quantidade, horário de captura, versão anterior e IDs removidos em relação à versão anterior).

Uma versão incremental contém os documentos alterados e referencia os arquivos já gravados para os documentos inalterados. Não exclua manualmente pastas ou arquivos de versões antigas que sejam referenciados por manifestos posteriores. Os manifestos contêm o conjunto completo dos processos daquela captura, mesmo quando a pasta contém somente arquivos alterados.

## Atualização e segurança
A atualização manual ou automática usa o snapshot existente confirmado pelo servidor, sem consultar novamente a coleção de processos. São feitas verificações pontuais de autorização no Firestore antes do envio. Snapshots locais, com gravações pendentes, inconsistentes ou vazios não produzem backup. A execução automática, habilitada expressamente, verifica alterações a cada cinco minutos com o app aberto, visível, online e autorização válida. A autorização fica apenas em memória; ao reconectar, o primeiro backup será integral. A execução com erro não publica o manifesto de conclusão e preserva os arquivos anteriores; podem restar arquivos de tentativa incompleta. Não há compartilhamento automático, exclusão nem restauração automática.

Os arquivos são cópias dos dados oficiais e podem conter dados pessoais e financeiros. Use somente conta aprovada pela empresa e mantenha a pasta privada. O Drive tem cotas próprias de armazenamento e API. O backup inclui metadados e referências de anexos, não o conteúdo dos arquivos externos. O hash é registrado na criação, não é uma auditoria posterior de todos os bytes já armazenados.

## Recuperação
Identifique um manifesto completo e confira suas referências e hashes antes de recuperar. Uma pasta sem manifesto completo não é um backup concluído. A recuperação deve ser analisada e importada pelo procedimento oficial de validação; este recurso não altera a base oficial, não concede acesso a processos em contingência e não disponibiliza restauração de permissões. Preferências visuais e configurações compartilhadas não fazem parte deste backup de processos; seus mecanismos existentes permanecem separados.

## Homologação
Verificar em conta de teste autorizada: consentimento OAuth, criação privada de pasta, documentos completos, atualização incremental, revogação de acesso, falha de upload, limite de armazenamento e integridade do manifesto. Testar sem consumir dados reais indevidamente.
