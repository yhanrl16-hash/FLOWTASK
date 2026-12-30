# Alertas de pagamentos judiciais

A automação começa desligada. Apenas administradores verificados e ativos, vinculados a departamento ativo, podem consultar os endereços e o histórico, testar e configurar o envio. O servidor usa o Firestore, sem depender do navegador.

## Publicação

1. Avalie o tratamento dos dados pelo Resend com a empresa e valide o domínio do remetente. A mensagem real inclui nome do cliente, obra, identificador, parcela, valor e data.
2. No projeto Firebase de destino, configure o segredo RESEND_API_KEY com `firebase functions:secrets:set RESEND_API_KEY`. Defina JUDICIAL_MAIL_FROM em functions/.env com o endereço verificado. Não versionar credenciais. O deploy automático de frontend não publica as funções.
3. Na raiz, execute `npm install --prefix functions` com dependências de desenvolvimento e `firebase deploy --only functions:manageJudicialAlerts,functions:runJudicialAlerts`. O predeploy empacota a mesma fonte de parcelas da interface. Confirme o agendamento e as permissões para Cloud Scheduler e Secret Manager. Publique também o frontend.
4. Em Configurações avançadas, abra Automações • Pagamentos judiciais. Ainda com o envio desativado, preencha Para e, se necessário, CC e CCO. Use destinatários controlados e clique em Enviar e-mail de teste. A confirmação dispara uma mensagem real com processo fictício e as orientações digitadas. Confira as caixas e a ausência de CCO nos cabeçalhos visíveis. A aceitação pelo provedor não comprova entrega.
5. Revise os endereços, marque Ativar envio automático e salve. O prazo inicial é 10 dias corridos. Os reenvios de 7, 5, 3 e 1 dia são opcionais e independentes. O servidor confere o horário a cada hora cheia em Araguaína. Não há envio retroativo para prazos perdidos.

## Operação e reversão

A rotina lê acordos judiciais ativos, por parcela do requerente ou dos honorários. Sem classificação explícita, vale o padrão judicial do cadastro jurídico. Referências antigas sem vínculo são usadas quando a parcela é única ou o vencimento distingue uma única parcela. Revise vínculos ambíguos antes de ativar. O número geral do Flowtask não é o número do pagamento.

As tentativas ficam em flowtaskAutomations/judicial/history, com endereços, horário e situação. A tela mostra as últimas 30. Defina a política interna de retenção antes de ativar. A reserva por documento, origem, data e antecedência evita duplicações. A rotina relê a configuração e a parcela na reserva. Alterações após a reserva não recolhem e-mails em trânsito.

Para interromper, use Desativar agora ou pause o agendador no projeto. Reverter o frontend isoladamente mantém a rotina no servidor. Nenhum processo financeiro precisa de migração ou reversão.

## Publicação manual pelo GitHub Actions

Em Publicar convites Firebase, selecione o escopo antes de executar.

- **painel** publica apenas manageJudicialAlerts sem acesso à chave. Use apenas na instalação inicial. Salvar com envio desativado é permitido. Este modo não substitui nem desliga um agendador já publicado.
- **alertas** publica o painel completo e a rotina agendada. Requer JUDICIAL_MAIL_FROM nas variáveis do repositório e RESEND_API_KEY no Secret Manager do projeto Firebase.
- **todas** publica também os demais serviços do projeto.

Se o painel retornar 404, confira o resultado da execução e o projeto de destino. Ao testar com uma requisição de leitura sem sessão, a função publicada deve rejeitar a autenticação.
