# FLOWTASK — Rascunhos ao alternar abas e regras atuais do Firebase

## Como funcionam os rascunhos

O FLOWTASK preserva dados **ainda não enviados ao banco** durante a navegação
pela aplicação, usando `sessionStorage` (armazenamento da sessão do navegador).

Isso é preferível a cookies para formulários: cookies têm limite reduzido,
seriam enviados ao servidor em requisições e não devem conter os dados
contratuais/financeiros dos clientes.

Os rascunhos estão identificados pelo **UID da conta autenticada**, pela
área do sistema e pelo campo; têm validade máxima de **8 horas**.

### Áreas cobertas

- Cadastrar processo: dados cadastrais, cálculos, parcelas, notas, informações
  de IPTU/custas e referências de pagamento;
- Editar processo: dados gerais, sub-abas de conferência/pagamento e valores;
- Detalhes do processo: comentários em preparação, pendências, notas e seleção de sub-aba;
- Cancelamento administrativo: quadro-resumo e conferência detalhada;
- Gerador de Comentários: modelo, variáveis manuais, textos, confirmações e parcelas;
- Simulador Interativo de Cálculos em Tempo Real: valores, retenção, descontos, datas, parcelas, provisionado e receitas de IPTU; os resultados são recalculados ao retornar, sem gravar processos;
- Taxa de troca de titularidade: campos de comentário contábil e nome do arquivo;
- Navegação: visão principal e sub-aba de configurações.

Ações deliberadas:
- **Fechar/Cancelar** mantém o rascunho no navegador daquela aba.
- **Salvar processo** descarta o rascunho após confirmação do caminho de
  salvamento disponível. Na criação, exige confirmação do Firestore.
- **Descartar rascunho** apaga os dados locais daquele formulário.
- **Sair da conta** apaga os rascunhos da conta autenticada naquela aba.
- **Trocar de usuário** não carrega os rascunhos de outro UID.
- **Após 8 horas** os campos deixam de ser restaurados.

### Limitações e cuidados

O `sessionStorage` está disponível apenas para a aba/sessão atual; não
sincroniza automaticamente entre computadores, celulares ou abas independentes.
Também pode ser apagado pelo navegador ou por mecanismos de privacidade.
**Não substitui o botão Salvar nem o armazenamento efetivo de processos no
Firestore.** A restauração pode trazer dados anteriores que devem ser
reconferidos pelo operador.

As informações da sessão **não são criptografadas de ponta a ponta** pelo
utilitário AES-256-GCM do FLOWTASK. Scripts com acesso à mesma origem podem
inspecioná-las; nunca armazene senhas, tokens de login ou outras credenciais
nesses rascunhos. Em dispositivos compartilhados, recomenda-se sair da conta
e fechar a aba.

Arquivos de implementação:
- `src/hooks/useSessionDraftState.ts`
- `src/components/NewProcessModal.tsx`
- `src/components/EditProcessModal.tsx`
- `src/components/ProcessDetailModal.tsx`
- `src/components/AdministrativeCancellationOverview.tsx`
- `src/components/CancelamentoAdminTab.tsx`
- `src/components/CommentGeneratorView.tsx`
- `src/components/RealTimeSimulatorView.tsx`
- `src/components/MunicipalTitleFeeGenerator.tsx`
- `src/App.tsx`

## Última regra do Firestore

A regra completa e atual está no arquivo:

**[firestore.rules](../firestore.rules)**

O arquivo foi revisado para conter somente uma ocorrência de cada coleção
principal. Ele exige autenticação com e-mail verificado, cadastro e
departamento ativos, ciência/aceite da versão publicada da política e
permite presença online com registros de sessão próprios.

A gravação local dos rascunhos **não exige adicionar coleções ou permissões
ao Firestore**.

### Publicação

1. Acesse o Firebase Console do projeto `flowtask-81d5f`.
2. Vá a **Firestore Database → Regras**.
3. Confira o arquivo `firestore.rules` deste repositório e eventuais
   regras de produção que não estejam versionadas no GitHub.
4. Publique a regra integral ou realize o deploy automatizado
   `firebase deploy --only firestore:rules --project flowtask-81d5f`.
5. Teste o aceite da política e o painel de usuários online com contas
   legítimas em um ambiente de homologação antes de levar a produção.

**Aviso:** a publicação das regras é independente do Cloudflare Pages.
Execuções anteriores do GitHub Actions falharam com HTTP 403 na consulta da
API Service Usage; a conta de serviço precisa das permissões adequadas
para concluir a publicação. Não substitua as regras por
`allow read, write: if true`.

O arquivo de regras aqui fornecido é o **mais recente salvo no repositório**;
não representa automaticamente a configuração já aplicada ao Firebase.
