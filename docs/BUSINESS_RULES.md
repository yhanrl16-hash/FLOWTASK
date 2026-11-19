# FLOWTASK — catálogo de contratos de negócio

Este catálogo é um roteiro de revisão, não uma especificação executável. Validar cada regra no código e com os responsáveis antes de alterar comportamento.

| Domínio | Contrato a verificar | Evidência necessária |
| --- | --- | --- |
| SLA | 48 horas por etapa, conforme calendário de expediente configurado e exceções de etapas | Testes de intervalos, finais de semana, feriados configurados e transições |
| Parcelas e IPTU | Cada parcela mantém número, descrição e valor; totais e descontos devem usar fonte canônica | Casos com parcela 1, descontos, arredondamento e ausência de dados |
| Aprovação | Pendência de data/hora de encaminhamento e remoção do resumo após preenchimento confirmado | Testes de validação, persistência e atualização do resumo |
| Comentário oficial | Valores e dados devem corresponder ao processo; ausência de IPTU deve ser representada explicitamente quando aplicável | Comparação de gerador, visualização e exportação |
| Duplicidades | Preservar prioritariamente registros com histórico e impedir exclusão insegura | Testes de identificação, seleção, auditoria e exclusão |
| Sincronização | Evitar perda de histórico e divergência silenciosa entre Firestore e planilhas | Testes de conflito, repetição, falha de rede e idempotência |
| Permissões | Acesso e edição devem ser validados também no backend e regras Firestore | Testes de papéis e negativas de acesso |

Para cada alteração: registrar a regra exata, a fonte canônica, os consumidores, os testes e o responsável pela validação. Não assumir que a tabela comprova a implementação atual.
