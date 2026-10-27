# Nome e numeração dos processos

O nome padrão para cadastro e importação administrativa é: `ID: código do cliente - NOME DO CLIENTE - QD quadra LT lote - EMPRESA`. Letras são maiúsculas, espaços são normalizados, zeros e quadras alfanuméricas são preservados. O sufixo LTDA é omitido somente no título; a razão social cadastral fica intacta. Informações ausentes não são inventadas. Venda e categoria continuam nos campos próprios.

Novos processos recebem `PROC-AAAA-0001`, `PROC-AAAA-0002` etc. O ano vem do momento da inclusão, no fuso America/Araguaina, inclusive para CSV e backup. A sequência é reservada no Firestore na mesma transação que cria o lote. O número apresentado antes da confirmação é uma previsão; o definitivo vem da gravação. Duas sessões compartilham o contador, e uma falha não consome números. Números excluídos não são reutilizados depois que o contador foi inicializado. A primeira reserva considera o maior número oficial já existente no ano. A reserva exige conexão, sem fallback local. Após publicar, recarregue todas as abas para que usem a nova rotina.

A chave administrativa, por exemplo A52407, permanece em csvImport.key, campos adicionais e linha original. Ela não é mais o identificador PROC. A identificação anterior de novos processos/backup fica na auditoria de padronização. As verificações de duplicidade por chave e ID permanecem ativas.

## Processos já cadastrados

Administrador: **Importar CSV / backup → Aplicar padrão aos processos existentes**. A operação organiza os antigos por data de abertura e ID, reconsulta cada documento e altera somente nome, número e auditoria. Mantém números oficiais válidos e únicos, atribui a próxima sequência aos demais e registra a identificação anterior. É executada em lotes de até 100; se algum lote falhar, os anteriores podem estar confirmados. Repetir é seguro e não renumera os processos já padronizados. Valores, histórico original, aprovações e participantes são preservados.

Não há renumeração automática em massa ao abrir a página. Processos editados conservam o identificador atual do servidor, inclusive quando uma aba antiga ficou aberta durante a padronização. O nome e o identificador podem ser editados explicitamente. Nomes personalizados são preservados ao salvar outros campos e ao restaurar backups. Use os botões de redefinição individual ou global para recuperar o padrão a partir dos dados salvos. Veja [Nomes editáveis e filtro avançado](NOMES_EDITAVEIS_E_FILTRO_AVANCADO.md).

## Firebase: publicar antes de usar

A coleção `flowtaskProcessSequences/{ano}` requer o novo bloco de **firestore.rules**. Publique o arquivo completo atualizado no console Firebase → Firestore Database → Regras → Publicar, ou pelo CLI no projeto correto (`firebase deploy --only firestore:rules`). Cloudflare publica o frontend, mas não publica essas regras. Não é necessário criar manualmente a coleção. A regra exige usuário ativo autorizado, contador inteiro que nunca diminui e proíbe exclusão. Sem o novo bloco, a criação/importação informa erro de permissão e não registra sucesso.

Validação automatizada inclui lote concorrente simulado, falha atômica, não reutilização, atualização histórica com releitura, preservação financeira e idempotência. Não substitui validação em um Firebase publicado.
