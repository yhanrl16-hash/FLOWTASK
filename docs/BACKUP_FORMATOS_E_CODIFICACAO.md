# Backup, importação e codificação

Acesso administrativo: Configurações → Abrir importação e Google Sheets. Os arquivos locais não exigem conexão Google.

## Exportação

| Opção | Conteúdo |
|---|---|
| JSON completo | Envelope flowtask-process-backup, versão 1, referência da exportação, todos os processos e etapas como referência |
| CSV FLOWTASK — vírgula | Colunas legíveis e JSON completo dividido em células; UTF-8 com BOM no download |
| CSV FLOWTASK — ponto e vírgula | Mesmo conteúdo completo, com separador alternativo para Excel; UTF-8 com BOM |
| Copiar para planilha | TSV já existente, para colar em Google Sheets/Excel |

O backup inclui os campos existentes de cada processo: financeiro, comentários, histórico, aprovações registradas, documentos e metadados da importação. Documentos externos são referências/URLs; o backup não baixa os arquivos desses links. Não inclui contas, credenciais, tokens ou configurações do navegador. As etapas no JSON são referência, sem restauração automática de configurações.

A exportação CSV respeita o limite de partes de JSON por célula e não divide pares Unicode entre células. Isso evita perda de caracteres de quatro bytes ao salvar em UTF-8. Valores numéricos, identificadores, acentos e dados originais permanecem no JSON completo.

## Importação e restauração

O seletor aceita .csv e .json. JSON exige o formato/versionamento do FLOWTASK e UTF-8. CSV permite separador automático, vírgula ou ponto e vírgula, e codificação automática, UTF-8 ou Windows-1252.

- CSV administrativo: prévia das associações, etapa de entrada e preservação dos valores originais por padrão, conforme IMPORTACAO_CSV_ADMINISTRATIVO.md. Até 10.000 linhas por arquivo, com lotes de até 100 processos por confirmação.
- CSV FLOWTASK completo: restaura os campos armazenados nas partes JSON.
- CSV cadastral legado sem JSON completo: inclui somente os dados disponíveis, identificado como cadastral na prévia. Não recupera informações que não constem do arquivo.
- JSON completo: restaura processos do envelope de backup.

Backups completos aceitam até 10.000 registros por arquivo e são incluídos em lotes de até 100 por confirmação. Após cada lote, a prévia mostra os restantes. Processos já existentes são ignorados na prévia e preservados. No commit, novas colisões bloqueiam o lote para atualizar a prévia. Não há exclusão da base nem substituição automática.

Se a etapa original não existe na configuração atual, o administrador escolhe uma etapa operacional substituta antes de confirmar. Somente os registros afetados recebem nova etapa, com novo timer e anotação no histórico; timers anteriores em andamento são encerrados como cancelados. Etapas finais/aprovação/pagamento não são oferecidas como substitutas. Registros com etapa ainda disponível preservam a etapa original.

A gravação é transacional e a mensagem de sucesso aparece depois do commit. A inclusão acrescenta um evento de restauração à auditoria, preservando o histórico original. As regras Firestore existentes continuam obrigatórias; não foram modificadas.

## Acentuação

repairTextEncoding corrige sequências UTF-8 interpretadas como Windows-1252/Latin-1, por exemplo:

| Entrada | Saída |
|---|---|
| CÃ“D. | CÓD. |
| CONFERÃŠNCIA | CONFERÊNCIA |
| INADIMPLÃŠNCIA | INADIMPLÊNCIA |
| DEVOLUÃ‡ÃƒO | DEVOLUÇÃO |
| PUBLICAÃ‡ÃƒO | PUBLICAÇÃO |
| NÂº | Nº |
| João / CONFERÃŠNCIA | João / CONFERÊNCIA |

O reparo atua por sequência, mantém palavras corretas na mesma célula, aceita até quatro passagens para conversões repetidas e preserva espaços/linhas. CSV continua removendo apenas espaços externos conforme o contrato existente. Caracteres já perdidos como � não são adivinhados.

Aplicação: CSV administrativo, reconhecimento do cabeçalho do CSV nativo, leitura do cadastro do Google Sheets e exibição das informações específicas dos processos. Na exibição, chaves/valores armazenados não são regravados. Na leitura cadastral, colisões de cabeçalhos após o reparo bloqueiam a consulta para evitar perda de colunas. As colunas/valores brutos do CSV administrativo permanecem em csvImport.

## Verificação

Testes de codificação: padrões acima, trechos mistos, dupla conversão, UTF-8/Windows-1252/Latin-1, pontuação, números, documentos e proveniência preservados. Testes de backup: round-trip JSON e CSV nos dois separadores, múltiplas partes, fronteira Unicode, validação, seleção de ausentes, etapa substituta, opções de interface e transação simulada (permissão, concorrência, falha atômica e auditoria). Não há importação em base real nesses testes.
