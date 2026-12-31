# Alertas judiciais pelo Gmail

**Mantenha o projeto no plano Spark para trabalhar sem faturamento.** Não é necessário vincular uma conta de cobrança, contratar provedor, ativar Cloud Build ou publicar Cloud Functions. O consumo do Firestore é compartilhado com o restante do Flowtask. Se as cotas forem atingidas, as operações poderão parar. Confira diariamente a execução e mantenha uma conferência humana independente dos prazos judiciais.

## Instalação por um administrador

1. Confirme a publicação do frontend e de firestore.rules. No GitHub, a integração na main dispara a publicação das regras quando elas mudam. Confira o resultado. Não execute o fluxo de convites do Firebase para instalar os alertas.
2. Use a conta Google verificada que será a remetente. Ela precisa ser administradora ativa do Flowtask e ter acesso IAM de leitura e escrita de documentos no Firestore do projeto flowtask-81d5f. O perfil da interface sozinho não confere esse acesso. Utilize uma conta autorizada pela empresa. O script privado usa o token temporário do Google para acessar o Firestore e a API Gmail para enviar pelo alias já confirmado flowtask.admin@gmail.com, sem ler a caixa de entrada.
3. Em **Configurações → Parâmetros**, pesquise **Gmail** e abra **Cadastros, modelos e integrações**. Clique em **Configurar alertas por e-mail**. Confira o remetente, preencha Para com um destinatário controlado e salve com **Ativar envio automático** desmarcado.
4. Abra **Conectar conta Google** e crie um [projeto privado](https://script.google.com/home/projects/create) com a mesma conta. Não compartilhe o projeto nem publique um app da Web. No ícone de engrenagem, habilite a exibição do manifesto appsscript.json. Volte ao editor, substitua o manifesto e o conteúdo de Código.gs usando os dois botões de cópia no painel. O código gerado durante o build inclui a lógica compartilhada de parcelas.
5. Salve e execute **instalarFlowtask** uma vez. Confira as permissões e autorize. O script verifica a conta e configura uma rotina a cada minuto. Se houver erro 403, confirme o acesso ao Firestore e a disponibilidade da API Firestore para o projeto do script. Não conceda acesso a pessoas externas.
6. No Flowtask, clique em **Atualizar conexão e histórico**. Confira remetente, horário e cota. Use **Enviar e-mail de teste**. A confirmação coloca uma mensagem com dados fictícios na fila por até 15 minutos. As instruções adicionais e os endereços digitados são reais. Atualize o painel após o próximo ciclo e confira a caixa de entrada. Teste antes de incluir destinatários definitivos.
7. Configure os endereços, inclusive CC e CCO, e o horário de Araguaína. Cada endereço consome uma unidade da cota. Habilite os reenvios desejados e só então ative e salve.

## Funcionamento e limites

A agenda permite uma única data ou uma verificação diária com início opcional, no horário de Araguaína. A execução ocorre na primeira verificação disponível a partir da hora e minuto definidos. O Google pode atrasar os acionadores. Uma data única vencida não dispara no dia seguinte.

Para **agendar somente as parcelas marcadas**, atualize o Código.gs do projeto privado, execute **instalarFlowtask** e atualize a conexão. Ative o envio, escolha **Uma única vez**, informe data e horário futuros, marque as parcelas e use **Confirmar seleção e agendar envio**. Confira imóveis, prazos e destinatários na confirmação. Cada programação substitui a anterior. A seleção aceita até 200 parcelas, inclusive vencidas ou com prazo superior a dez dias. Uma programação sem seleção continua sujeita à janela de zero a dez dias.

A caixa verde indica a programação salva enquanto a conexão está confirmada e o horário ainda não chegou. A prévia de cinco minutos e a fila imediata de quinze minutos não limitam a duração da agenda. Confira o histórico após o horário. A rotina revalida as parcelas, ignora alterações nos dados selecionados e registra quantas continuam aptas. Confira cada lote para verificar a aceitação pelo Gmail. A atualização não reativa agendamentos antigos.

Ao abrir a programação, a lista mostra os acordos sem referência de pagamento. **Somente consulta** reúne os processos sem primeira parcela apta, incluindo cadastros incompletos e encerrados. Cada pagamento identifica empreendimento, loteamento, quadra, lote e sublote quando disponível. Confira os imóveis antes de confirmar.

**Atualizar lista** consulta a base e agrupa as primeiras parcelas de restituição e honorários de qualquer prazo, inclusive vencidas, mesmo sem aprovação. Selecione apenas as parcelas desejadas. É possível reenviar com nova confirmação. Cada parcela informa seu prazo em dias corridos. Fora da janela de zero a dez dias, o envio manual preserva o alerta automático futuro. Dentro da janela, ele reserva o aviso correspondente para evitar duplicação. **Enviar agora** exige revisar os endereços e confirmar os dados reais. A prévia vale por cinco minutos. O comando é processado na próxima execução, expira em 15 minutos e independe do envio automático. Alterações dos parâmetros salvos invalidam o pedido. O teste continua separado e usa dados fictícios.

A mesma combinação de Para, CC e CCO recebe um resumo em ordem de vencimento. Um processo incluído tardiamente recebe o aviso inicial dentro da janela. Os lembretes opcionais de sete, cinco, três e um dia têm rotas próprias e valem no dia exato. Na coincidência com um lembrete, a rota do lembrete prevalece e a parcela também fica registrada para o aviso inicial. A rotina não envia novas cópias do mesmo aviso a cada dia.

Antes do envio, a rotina relê a configuração e o processo. O número de pagamento válido, a baixa e o cancelamento impedem o disparo. Referências antigas sem vínculo precisam identificar uma parcela sem ambiguidade. O registro por processo, parcela, data e antecedência impede repetição. Após uma interrupção com status de reserva ou falha, confira o Gmail antes de reenviar manualmente. O histórico comprova a tentativa e a aceitação pelo serviço, sem comprovar a entrega.

Os administradores consultam até 30 registros no painel. Os documentos ficam em flowtaskGmail, separados dos processos. Aplique a política de retenção da empresa aos endereços e ao histórico. O script não grava em processos, contas ou departamentos.

**Para pausar**, clique em Desativar agora. Um teste já solicitado é independente da ativação. Para remover o agendamento, execute desconectarFlowtask no projeto privado e confira a lista de acionadores. Ao atualizar o código, substitua Código.gs no mesmo projeto e execute instalarFlowtask novamente. O merge não atualiza cópias privadas do Apps Script.

## Teste com dados reais

Após abrir **Configurar alertas por e-mail**, use **Teste com dados reais**. Os limites de vencimento são inclusivos, em dias corridos de Araguaína. Para um prazo exato, informe o mesmo valor em **De** e **Até**. Campos vazios retiram os limites. Zero indica vencimento hoje e números negativos incluem parcelas vencidas. **Aprovados hoje** considera a data efetiva da aprovação, independentemente da data de vencimento. **Sem aprovação efetiva** inclui todos os acordos ainda sem registro válido.

A consulta mantém a regra da primeira parcela sem número de pagamento. Selecione de uma a 50 parcelas, confira cliente, empreendimento, vencimento e valor e informe um único destinatário autorizado. O teste envia dados reais, sem CC ou CCO. Apenas o assunto identifica o teste com [TESTE]. A seleção expira em cinco minutos para confirmação e o pedido expira em 15 minutos na fila. Se uma parcela mudar entre a consulta e a execução, a rotina cancela o teste inteiro. Consulte o histórico antes de repetir. O teste não altera a agenda nem consome as reservas dos alertas oficiais.

### Programados e histórico

No workspace, **Programados** consulta a configuração salva e as primeiras parcelas aptas ao abrir a aba ou clicar em **Atualizar**. A previsão considera o início, o horário de Brasília, o vencimento e os lembretes ativos. Agrupa destinos iguais por data e exclui reservas já gravadas. Não há limite de meses para vencimentos futuros. O executor revalida os dados antes de enviar. Após o horário previsto, consulte **Histórico** para verificar o resultado.

**Limpar histórico** oculta os registros até o último horário exibido para a conta no navegador atual. **Restaurar histórico** volta a mostrar os últimos 30 registros. A limpeza preserva as reservas contra duplicidade, os agendamentos e os registros no servidor.

**Aguardando a janela de 10 dias** mostra as primeiras parcelas pendentes antes da entrada na janela, inclusive com a automação desativada ou em envio único. A entrada ocorre dez dias corridos antes do vencimento. O próximo envio aparece apenas quando a programação salva contempla a parcela. O filtro de data considera tanto a entrada quanto o envio previsto. A consulta não cria reservas nem dispara mensagens.
