# Seleção e encaminhamento para Arquivo e Financeiro

Nas listas de processos, selecione as caixas das linhas ou dos cartões Kanban. A seleção geral considera somente os resultados visíveis. Alterar filtros remove da seleção os processos ocultados. O painel discrimina os números dos processos, destino (Arquivo Geral, Depto Financeiro ou ambos) e demanda/observações. O botão **Encaminhar selecionados** registra até 50 processos por operação, com os mesmos controles de edição existentes.

A remessa é salva em `task.remittances` e no histórico de auditoria do processo com lote, autor, data, destino e observações. Não troca o responsável, não altera etapas, não conclui nem arquiva automaticamente. O filtro por destino permite consultar demandas encaminhadas; o relatório de remessas inclui os encaminhados e os arquivados. Os detalhes do processo apresentam o histórico das demandas.

A gravação é uma transação Firestore: relê todos os processos, preserva dados atuais, rejeita o lote inteiro se um processo não existir e não recria itens excluídos. Tentativas repetidas do mesmo lote não duplicam registros. O salvamento normal também preserva remessas e respectivos registros de auditoria criados em outra sessão. A interface só confirma após a gravação. A guia pode ser baixada depois, usando somente o lote escolhido; falha no PDF não desfaz nem oculta a gravação.

Não há envio de e-mail ou Slack. A demanda fica registrada no FLOWTASK e na guia de protocolo; as regras de acesso existentes continuam sendo aplicadas pelo Firestore. Não foi criada coleção nova nem alterada regra de segurança.

## Formulário de baixa de custas

O gerador preserva os blocos da referência fornecida: cabeçalho e logo configurada, local/data, empresa/cliente/motivo/venda, duas colunas (Administradora e Obras) separadas pelo bloco cinza, total, assinaturas, data da baixa e conta de controle. Exclui IPTU em aberto/proporcional/pendente e outras receitas municipais em aberto. Custas de IPTU registradas no quadro anual entram como custas. Vistoria continua excluída em distrato bilateral.

Descrições longas e muitos lançamentos geram folhas de continuação, com subtotais por folha e total geral na última; nenhuma linha é cortada silenciosamente. O gerador puro permite renderizar PDFs de teste sem baixar dados reais.

## Diagnóstico de execução pulada

No commit `eaa4a519`, o job de build do GitHub (execução 40346443870) teve testes com falha e, por isso, o passo Compilar aplicação ficou `skipped`. O teste de comentários oficiais continha uma expectativa antiga que ignorava a identificação inicial já adotada no comentário CAPYS e duas afirmações contraditórias sobre a data de inadimplência ausente. Foram corrigidas as expectativas sem alterar a narrativa do aplicativo.

O job de versão (execução 40346443875) também falhou: o script manteve a versão por falta de aprovação de release, mas o workflow tentou fazer commit de uma árvore sem mudanças. Agora ele termina normalmente quando não há mudanças preparadas. A aprovação de release não foi concedida nem contornada.

Esses são diagnósticos comprovados do GitHub. Não houve acesso aos logs privados de build do Cloudflare; uma ocorrência específica de `skipped` nesse painel requer o registro da própria execução. Os workflows de CI não publicam o frontend automaticamente. Merge, CI, versão e deploy são etapas independentes.

Validação: `npm run check` aprovado, 48/48 testes (incluindo a regra por ano da venda) e build; PDFs de teste renderizados para inspeção. Os testes de persistência usam um Firestore simulado e não substituem uma homologação autenticada em produção.

Esta entrega incorpora o commit do PR #34 para preservar a regra por ano da venda no formulário revisado. Assim, integrar esta entrega também incorpora aquela alteração anterior.
