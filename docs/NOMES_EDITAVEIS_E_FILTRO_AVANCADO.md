# Nomes editáveis, redefinição e filtro avançado

## Edição e padrão

No processo aberto, use **Editar nome e número** → **Salvar nomes**. A tela de edição geral também permite alterar ambos os campos. O nome livre permanece ao salvar outros dados ou restaurar um backup; editar dados de cliente/imóvel não redefine o nome automaticamente.

**Redefinir padrão deste processo** monta o título com os dados salvos: `ID: código - CLIENTE - QD quadra LT lote - EMPRESA`, sem LTDA no título. O cadastro completo da empresa é preservado. Salve primeiro alterações de cliente/imóvel para utilizá-las na redefinição.

O identificador padrão é guardado ao editar. Redefinir restaura esse número, se disponível; registros antigos recebem a sequência PROC do ano, sem repetir identificadores. A contagem não é reiniciada em 0001 para cada processo. O ID interno do documento, anexos, histórico, finanças e participantes permanecem preservados. Alterações de identificação são auditadas com o operador autenticado. Outra aba não pode sobrescrever uma identificação modificada depois de sua abertura.

Administrador: em **Todos os Processos e Tarefas**, use **Redefinir padrão de todos**. A operação abrange toda a base, em lotes de até 100, mantendo números oficiais únicos e atribuindo sequência aos demais. Em falha entre lotes, os anteriores podem estar concluídos; repetir é seguro. O botão anterior em Importar CSV / backup continua disponível.

## Acrescentar regra no Firestore

Para editar números com reserva contra duplicidade, acrescente o bloco abaixo **dentro de `/databases/{database}/documents`, antes da regra final que nega os demais acessos**. Não apague nem substitua outras regras. Se o bloco já existir, não o duplique. São usadas as funções `active()` e `processWriter()` existentes no projeto.

```javascript
  match /flowtaskProcessNumbers/{numberId} {
   allow read: if active();
   allow create,update: if processWriter('edit')
    && request.resource.data.keys().hasOnly(['processId','processNumber'])
    && request.resource.data.keys().hasAll(['processId','processNumber'])
    && request.resource.data.processNumber==numberId
    && numberId.matches('^[A-Z0-9][A-Z0-9._-]{0,79}$')
    && request.resource.data.processId is string
    && getAfter(/databases/$(database)/documents/flowtaskProcesses/$(request.resource.data.processId)).data.task.processNumber==numberId
    && (!exists(/databases/$(database)/documents/flowtaskProcessNumbers/$(numberId)) || resource.data.processId==request.resource.data.processId);
   allow delete: if false;
  }
```

A regra `flowtaskProcessSequences/{yearId}` já fornecida para a numeração sequencial também precisa estar publicada. Cloudflare não publica regras do Firebase. A coleção de reservas é criada automaticamente na primeira operação; não precisa ser criada manualmente. Alterar apenas o nome, mantendo o número atual, usa a regra de processos existente. Regras não foram publicadas nem operações executadas em dados reais durante este desenvolvimento.

## Parâmetros para filtro avançado

Em **Simulação → Gerador de Comentários**, escolha **PARÂMETROS — CONSULTA DE FILTRO AVANÇADO**. Selecione o padrão e informe os valores, por exemplo 4935 e 4936, em linhas separadas ou separados por espaço, vírgula ou ponto e vírgula no modo numérico. O resultado padrão é:

```text
( Dados_Proc.Num_Proc = 4935 ) OR ( Dados_Proc.Num_Proc = 4936 )
```

Em **Configurações → Cálculos e textos → Padrões de consulta**, cadastre ou edite nome, campo, cláusula com `[CAMPO]` e `[VALOR]`, ligação OR/AND e tipo numérico/texto. Clique em **Salvar configurações**. Os padrões seguem o armazenamento existente dessas configurações, neste navegador. Configurações antigas recebem o novo padrão automaticamente.

Valores repetidos entram uma vez, em ordem de entrada. O modo numérico não arredonda identificadores nem transforma um código PROC em número de outro sistema. No modo texto, use linha/vírgula/ponto e vírgula para separar valores; aspas simples são escapadas. Até 1000 valores por expressão. A ferramenta gera e copia texto, sem executar consulta ou modificar dados no sistema consultado.

Validação automatizada inclui expressão exata, padrões antigos/customizados, duplicados, inteiros longos e zeros, OR/AND, aspas, entradas inválidas e renderização. Identificação tem testes de edição, redefinição individual/global, concorrência de reservas, contador por ano, falha atômica, preservação financeira e nomes livres. Testes usam simulações de transações; não substituem validação em um Firebase publicado.

## Cópia sempre disponível

Os botões Copiar comentário, Copiar texto, Copiar nome do arquivo e Copiar filtro ficam habilitados independentemente do preenchimento ou avisos. Copiam o conteúdo existente da prévia. Se não há conteúdo gerado, o clique apresenta uma mensagem e não copia a orientação da tela. Validações continuam sendo exibidas para conferência; a ferramenta de filtros não executa entradas inválidas.

## Registrar processos já concluídos

No cadastro novo, marque **Marcar como concluído**. No processo aberto, use o botão de mesmo nome. É necessário haver uma etapa final configurada (o cadastro padrão possui Finalizado). O registro passa para essa etapa e a contagem de prazo operacional e de vistoria é encerrada. Não é exigida uma nova data de foto ou o preenchimento das parcelas de notificação para registrar um processo já concluído; validações financeiras dos valores efetivamente informados continuam valendo.

O registro manual não cria aprovação nem quitação. Mantém custos, foto original, receitas, histórico anterior e decisões efetivamente cadastradas. Ficam registrados o operador e o momento em que a conclusão foi informada, sem inventar a data em que a aprovação aconteceu fora do sistema. Timers ativos são encerrados sem aferição histórica de prazo; não são classificados artificialmente como concluídos no prazo ou com atraso. Registros com conclusão manual não entram no cálculo da média de tempo aferido do responsável.

Processos concluídos deixam de exibir vistoria vencida na lista, Kanban, painel e dashboard. O PDF informa ausência de contagem para o processo concluído. Se o processo for reaberto pelas ações de etapa existentes, a checagem de prazo volta a valer. A conclusão é idempotente e usa releitura transacional; outra aba antiga não deve reabrir o processo ao salvar alterações comuns. Essa opção utiliza as regras de processos existentes, sem nova coleção ou regra adicional.
