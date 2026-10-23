# FLOWTASK — Data e processo de pagamento + usuários online

## 1. Dados de pagamento independentes por parcela

A tabela de **Abatimentos efetivos**, dentro do **Resumo final de receitas
e restituição**, possui agora quatro colunas compactas:

| Parcela | Data de pagamento | Processo de pagamento | Valor |
| --- | --- | --- | --- |
| 1ª — IPTU com taxa administrativa | Editável | Editável | Calculado |
| 2ª — Soma das custas | Editável | Editável | Calculado |
| Última — Provisionado do cliente | Editável | Editável | Calculado |

Cada parcela tem um **campo de data próprio** e uma **referência administrativa
de pagamento própria**, lado a lado dentro da linha, em vez de um par
de campos compartilhado abaixo da tabela.

Os metadados são armazenados em `ProcessTask.paymentAllocations`:
`iptu`, `costs` e `provisioned`, cada qual contendo `paymentDate`
(`YYYY-MM-DD`) e `paymentProcessNumber` (até 80 caracteres).

Os campos antigos `paymentDate` e `paymentProcessNumber` continuam
compatíveis com o saldo do cliente (última parcela). Processos antigos
preenchidos antes desta alteração exibem sua informação apenas na
última linha, sem replicar a mesma data para IPTU e custas.

**Regras preservadas:**
- Campos opcionais: não exigem data e não modificam cálculo.
- Datas de pagamento são referências informadas pelo operador,
  **não confirmação de quitação**, comprovante bancário ou vencimento.
- O vencimento do Provisionado e as datas dos lançamentos adicionais
  permanecem independentes.
- IPTU, custas, retenção, parcelas adicionais e Provisionado são
  calculados pelas rotinas financeiras existentes, sem alterações.
- As referências acompanham processos novos, editados e salvos
  administrativamente, assim como os relatórios PDF do resumo.

Arquivos:
- `src/utils/paymentAllocations.ts` — tipagem, compatibilidade e edição isolada.
- `src/components/FinancialSummary.tsx` — campos por parcela.
- `NewProcessModal.tsx`, `EditProcessModal.tsx`,
  `AdministrativeCancellationOverview.tsx` e `CancelamentoAdminTab.tsx`
  — edição e persistência.
- `src/utils/appendFinancialSummary.ts` — relatório PDF.

## 2. Presença de usuários online

A aplicação atual usa **Cloud Firestore** em vez de exigir a ativação de
um novo banco Realtime Database. O Firebase publica um registro por sessão
(aba/janela) em `flowtaskPresenceSessions`:

- atualização aproximada a cada **25 segundos**;
- um usuário é considerado online se seu último heartbeat é de até
  **90 segundos**, com tempo de expiração ainda válido;
- várias abas do mesmo usuário contam como **uma pessoa**;
- ao encerrar a aba normalmente, o frontend tenta excluir o registro;
- em quedas de energia/rede, o indicador cai para offline depois de
  aproximadamente 90 segundos sem atualização;
- o painel no cabeçalho exibe nome, departamento e perfil de usuários
  cuja presença esteja vigente;
- os registros não incluem IP, token, e-mail, dados de processos ou
  páginas acessadas;
- sem permissão do Firestore, o painel mostra **Presença indisponível**
  em vez de declarar falsamente zero usuários online.

A presença por Firestore é **aproximada**, não equivale ao `onDisconnect()`
do Firebase Realtime Database. Não usar esse indicador como prova de
horário de trabalho, auditoria de presença ou monitoramento disciplinar.

### Implantação necessária

1. Publicar o frontend atualizado no Cloudflare Pages, verificando antes
   os testes e o build.
2. Publicar **também** `firestore.rules` no projeto Firebase correto,
   mantendo as regras de acesso ao cadastro, processos, aceites e demais
   coleções. As novas regras incluem `flowtaskPresenceSessions`.
3. Confirmar com dois usuários autenticados e autorizados, incluindo duas
   abas do mesmo usuário, saída e perda de conexão.
4. Para eliminar documentos antigos fisicamente, configurar no Firebase
   Firestore uma política de **TTL** para a coleção
   `flowtaskPresenceSessions` usando o campo `expiresAt` (timestamp).
   A exclusão por TTL é assíncrona e pode gerar cobranças conforme o plano.
   A interface já ignora documentos vencidos mesmo antes dessa exclusão.

**Regras e segurança:** somente usuários autenticados com perfil ativo,
departamento ativo e aceitação de política vigente podem consultar a
presença. Cada sessão só pode ser escrita/excluída por seu proprietário;
os timestamps de atividade são validados pelo servidor nas regras.

**Atenção:** publicar código no GitHub ou no Cloudflare **não** altera as
Firestore Security Rules. Se o deploy de regras falhar com HTTP 403 do
Google Cloud, corrija IAM e publique normalmente. Consulte
`docs/POLICY_ACCEPTANCE_DEPLOY.md`.

## 3. Validação

```bash
npm run lint
npx tsx tests/financialSummary.test.tsx
npx tsx tests/presenceStatus.test.ts
npm run build
```

Os testes cobrem renderização da data/referência sem alterar o Provisionado,
deduplicação de abas, expiração de sessão, entradas inválidas e limite
de inatividade. O teste real de permissões requer um Firebase emulado ou
um ambiente autorizado de homologação.
