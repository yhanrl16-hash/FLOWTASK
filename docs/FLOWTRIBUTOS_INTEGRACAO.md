# FlowTributos — integração piloto (protocolo v1)

## Instalação e uso

1. Atualize a extensão independente para v0.22.0, na pasta já carregada no Chrome/Edge; recarregue a extensão. O ZIP é distribuído separadamente; não integra o build do FLOWTASK.
2. Entre no FLOWTASK com perfil de administrador e abra Workspace → FlowTributos.
3. Abra o painel lateral do FlowTributos na própria página HTTPS do FLOWTASK, clique em **Vincular página atual** e conceda acesso ao domínio específico. Confirme apenas em uma página confiável.
4. Clique em Conectar extensão. Informe CCI ou intervalo (até 500) e confirme a consulta autorizada.
5. A extensão abre uma aba do portal de Porto Nacional e uma aba executora própria. Mantenha as duas abertas. O painel lateral pode ser fechado.
6. A central acompanha o estado, últimos 30 imóveis e log técnico, com atualização a cada 2,5 s. Exporte o relatório JSON do lote completo ou cancele a consulta.
7. Caso a página do FLOWTASK seja recarregada, vincule novamente a mesma aba. Desvincule ao encerrar o trabalho.

## Arquitetura e segurança

A extensão injeta o bridge apenas na página explicitamente autorizada. O vínculo está limitado a origem, aba e documento, na sessão do navegador. O protocolo permite PING, START_QUERY, START_BATCH, GET_PROGRESS, GET_REPORT e CANCEL_QUERY. Não há comandos de execução arbitrária, pagamento ou emissão remota. O relatório local integral permanece na extensão; a comunicação omite os campos de nome e documento do titular. CCI e endereço também podem ser dados pessoais: use somente consultas autorizadas e proteja as exportações.

A interface é inicialmente restrita a administradores do FLOWTASK. Essa verificação de interface não substitui autorização no servidor nem autenticação da extensão: scripts da página vinculada podem chamar o canal. Não vincule páginas não confiáveis. Não há alterações nas regras Firestore ou gravação automática em processos. A extensão não usa credenciais Firebase. O motor usa uma aba executora local (não um service worker persistente), preservando a trava exclusiva e o controlador de lote anterior. O fechamento do navegador ou da aba executora interrompe o motor; resultados já salvos permanecem locais. CAPTCHA e bloqueios do portal exigem normalização legítima. 

## Validação antes da publicação

- Executar npm run check no repositório.
- Instalar v0.22 e testar vínculo na origem real, reconexão, cancelamento e navegação para outra página.
- Consultar um CCI autorizado e um intervalo curto com imóveis com/sem débitos; comparar com o portal.
- Fechar o painel lateral sem fechar a aba executora; confirmar continuidade.
- Verificar que outra aba/documento não consegue consultar os dados e que nome/CPF/CNPJ não são transmitidos.

Ainda não há integração automática com Controle de Tributos, permissões granulares do Identity Manager, associação a processos, emissão/download de boletos ou validação ao vivo no portal. Essas etapas dependem de revisão e confirmação dos resultados e do modelo de dados.
