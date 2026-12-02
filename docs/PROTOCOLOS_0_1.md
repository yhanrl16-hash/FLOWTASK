# FLOWTASK — Protocolos 0 e 1: rastreabilidade por solicitação

Complementam Castelo de Cartas, Âncora, Corrente e Memória de Erros. Não substituem autorização, testes, auditoria de processos, nem comprovam deploy.

## Protocolo 0 — registro da solicitação (antes de editar)
- Crie um identificador único e estável no formato FT-AAAAMMDD-<sufixo alfanumérico> e mantenha-o em PRs relacionados.
- Registre resumo técnico sanitizado do pedido, escopo, comportamento esperado e o que não deve mudar. Uma solicitação por PR; desdobramentos podem compartilhar o ID.
- Abra PR em rascunho quando possível; identifique o editor pelo autor do PR. Não invente data original, autoria ou solicitação não documentada.
- Preserve o pedido original no histórico; uma solicitação posterior que o altera recebe novo ID e referencia o PR anterior.

## Protocolo 1 — prestação de contas (depois de editar)
- Liste cada alteração efetivamente realizada, inclusive inclusões, modificações, remoções, desfazimentos, restaurações e itens não executados, com antes, depois e motivo.
- Registre também mudanças feitas e desfeitas na mesma solicitação, em ordem. Nunca omita um desfazimento por não existir no diff final.
- Para desfazer/restaurar trabalho anterior, informe o PR de origem (quando conhecido); se desconhecido, use null e explique a ausência.
- Não sobrescreva o registro de um PR anterior para representar uma nova solicitação. Use novo PR e relacione a origem. O corpo de PR pode ser editado no GitHub; o catálogo é um instantâneo, não um diário imutável.
- Preencha o estado de validação real; resultados declarados pelo editor não equivalem ao CI, merge ou produção.
- Use no corpo do PR um único bloco delimitado exatamente por FLOWTASK-PROTOCOL-V1:BEGIN e FLOWTASK-PROTOCOL-V1:END, cada marcador em linha própria. Exemplo ilustrativo (não é um registro real):

```text
FLOWTASK-PROTOCOL-V1:BEGIN
{"id":"FT-20261202-EXEMPLO","request":"Ajustar exibição de um campo","scope":"Interface; preservar valores e permissões","expected":"Exibir informação já existente","changes":[{"action":"alterado","before":"Campo oculto","after":"Campo visível","reason":"Solicitação do responsável","previousPr":null}],"validation":"nao_executada","notes":"Aguardando CI"}
FLOWTASK-PROTOCOL-V1:END
```

Ações: adicionado, alterado, removido, desfeito, restaurado, nao_executado. Validação: aprovada, falhou, parcial, nao_executada. Até 12 eventos por PR; desdobre em PRs associados se necessário. Campos textuais de 1 a 240 caracteres; notes pode ser vazio. Resumos técnicos apenas: nunca CPF/CNPJ, e-mail, nomes de clientes, endereço, tokens, links privados ou logs brutos. A validação de formato e filtros básicos não garantem anonimização; o editor é responsável por sanitizar o conteúdo.

## Relatório no FLOWTASK
Sobre o FLOWTASK → Histórico de alterações → Protocolos 0 e 1. Usa o mesmo catálogo privado no Firestore, sem criar armazenamento paralelo. A geração lê somente o bloco explicitamente marcado e validado, não copia o corpo inteiro do PR. PRs sem declaração válida ficam identificados como sem registro, sem inferência por título ou linhas removidas. O relatório TXT/JSON existente inclui os registros das solicitações no escopo exportado. A existência de uma declaração não prova que o editor executou todos os itens, nem que um desfazimento chegou à produção.

O catálogo depende da sincronização autorizada já existente do GitHub Actions. Edições locais não registradas e PRs antigos sem bloco não podem ser reconstruídos automaticamente. Nenhuma automação obriga ferramentas externas a ler instruções ou a registrar ações.
