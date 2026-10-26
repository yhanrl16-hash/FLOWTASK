# Participantes sem login e responsáveis por função

O cadastro é operacional e independente das contas Firebase. Não cria login, senha, convite, e-mail ou papel de acesso. Um participante indicado para aprovação não registra decisão nem ganha permissão para aprovar.

## Uso

1. Administrador: Configurações → Usuários e departamentos → Participantes sem login.
2. Informe nome, departamento e, opcionalmente, funções. Sem funções fixas, a pessoa pode ser indicada explicitamente na função desejada de um processo.
3. Para usar os exemplos fornecidos, clique em Cadastrar exemplos: Janayna, Yhan e Wilson. A ação preserva exemplos já existentes.
4. No processo, abra Resumo ou Dados do cliente → Responsáveis por função. Selecione montagem, conferência, aprovação e responsável financeiro e salve.
5. Posteriormente, em Editar / vincular, selecione uma conta real ativa. A indicação de participante mantém o mesmo ID; o vínculo não altera permissões, departamento ou papel dessa conta.

| Nome | Função inicial | Departamento |
|---|---|---|
| Janayna | Aprovação | Diretoria & Controladoria |
| Yhan | Conferência | Conferência & Escrituração |
| Wilson | A definir | Atendimento & Contratos |

Não há responsável financeiro predefinido. Participantes podem ser desativados sem apagar referências históricas. A seleção histórica que já estava num processo pode permanecer; uma nova indicação de pessoa desativada é recusada.

## Persistência e autorização

Diretório compartilhado: flowtaskParticipants/{participantId}. Campos: id, name, department, functions, active, linkedUserId, createdAt, createdBy e updatedAt. Funções permitidas: montagem, conferencia, aprovacao e financeiro. A conta vinculada fica em linkedUserId, vazio quando não houver login.

Leitura exige conta ativa e política aceita. Criação/edição exige administrador real e esquema restrito, sem chaves de perfil ou permissão. Vínculo não vazio exige conta ativa em flowtaskAccounts. Exclusão é negada; usa-se desativação.

O processo guarda workflowParticipants com ID, nome e departamento de cada indicação. A atribuição relê o processo e os participantes numa transação, conserva financeiro, etapa e decisões, e acrescenta auditoria do operador autenticado. Não usa o nome fictício como autor da operação. Salvar um formulário aberto antes da indicação não apaga as indicações ou sua auditoria registradas por outra sessão. Alterações futuras no vínculo são feitas no diretório; snapshots históricos do processo não são reescritos em massa.

O backup de processos preserva workflowParticipants e seus nomes/departamentos. O diretório e os vínculos de contas não são restaurados por um backup de processos.

## Ativação das regras no Firebase

Esta entrega adiciona apenas o bloco de flowtaskParticipants em firestore.rules; as regras de acesso existentes permanecem. O deploy de frontend no Cloudflare não publica regras Firestore.

Após integrar o PR, publique o arquivo firestore.rules no projeto Firebase do FLOWTASK. Pelo console: Firestore Database → Regras → substituir pelo conteúdo atualizado do arquivo e Publicar. Alternativa em ambiente autenticado e com o projeto correto: firebase deploy --only firestore:rules. Não é necessário criar coleção ou cadastrar documentos manualmente: o primeiro cadastro faz isso após as regras estarem publicadas.

Sem essa publicação, o diretório pode retornar permission-denied e os botões de cadastro ficam desabilitados. Esta sessão não publicou regras nem criou participantes na base real.

Validação: unidade/renderização dos exemplos, funções e ausência de senha; transações simuladas de cadastro, vínculo real sem alterar conta, indicação, ator da auditoria, concorrência, exclusão e falha atômica; inspeção estrutural das regras. Não foi usado emulador de regras nem escrita em produção.
