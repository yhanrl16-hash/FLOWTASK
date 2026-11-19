# FLOWTASK — Memória de erros de lógica e cálculo

**Leitura obrigatória por editores humanos e agentes com acesso ao repositório.** Referência: `docs/KNOWN_LOGIC_CALCULATION_ERRORS.json` (fonte estruturada, versionada no Git). Este guia complementa `AGENTS.md`, `docs/MODO_ANCORA.md`, `docs/MODO_CORRENTE.md` e o mapa de consistência.

## Objetivo
Centralizar os erros já encontrados, hipóteses, regras de cálculo, testes e decisões para reduzir reincidência. **Não é telemetria de produção, banco de logs automático nem memória garantida de qualquer assistente.** Um agente que não lê arquivos do repositório pode ignorá-lo. O registro armazena **regras e diagnósticos sanitizados**, nunca CPF, CNPJ, clientes, endereços, tokens, identificadores internos ou logs brutos.

## Procedimento antes de QUALQUER alteração de código
1. Abrir `AGENTS.md` e este guia; consultar o JSON e buscar por módulo/termo/tipo de problema.
2. Consultar o código real e os testes relacionados, as âncoras e a origem do dado (Firestore, ProcessTask, importação, comentário ou cálculo).
3. Reproduzir a falha ou registrar a incerteza; separar erro de fórmula, dado ausente, regra legítima e conflito de sincronização.
4. Se o arquivo afetado constar em `sources`, conferir o `expected`, executar os testes em `tests` e criar/ajustar teste de regressão antes de modificar a lógica.
5. **Nunca alterar cálculos monetários só para desaparecer um alerta.** Não modificar dados históricos ou comentários manuais automaticamente.

## Procedimento ao detectar um erro novo
1. Criar item com ID único (`CALC-NNN`, `LOGIC-NNN`, `SYNC-NNN`), `domain`, `status`, `symptom`, `rootCause` (indicar hipótese quando não comprovada), `expected`, `sources`, `tests`, `relatedPRs` e `safety`.
2. **Adicionar ao menos um teste existente ou novo** que proteja o contrato; registrar exemplos sintéticos sem dados de clientes.
3. Se o erro ainda não estiver reproduzido, usar `em_investigacao`; uma correção apenas enviada ao GitHub é `correcao_proposta`. Só usar `corrigido_verificado` após CI e, quando pertinente, validação funcional confirmada.
4. Atualizar registros relacionados se houver mudança consciente de regra e explicar impacto em Resumo, PDFs, comentários, restituição, planilhas, Firestore e histórico.
5. Executar `npm run check:consistency`, `npm test` e `npm run check` quando possível. Não alterar testes apenas para aceitarem regressões.
6. Abrir PR com causa raiz, risco, testes, evidências e vínculo dos IDs do registro. Revisão humana é exigida para fórmulas e reconciliação de dados reais.

## Regras protegidas de referência
- **IPTU:** por exercício, usar data de cálculo inclusiva, divisor informado (360, 365, 366 ou válido), responsabilidade tributária por ano da venda, sem duplicar custos e taxas.
- **Custas:** distinguir custas integrais obrigatórias de receitas avulsas com `discountFromRefund`; não inferir que o checkbox controla toda rubrica.
- **Restituição:** usar centavos, não descontar duas vezes, discriminar IPTU e custas nas parcelas corretas; provisionado final nunca negativo e saldo contábil negativo somente em auditoria.
- **Comentários/PDF:** fonte canônica única, prévia atual vs. texto histórico salvo; nunca substituir edição manual sem confirmação.
- **Revisão:** reabertura explícita de pendência prevalece sobre checkbox antigo; marcar conferência não equivale a resolver bloqueio.
- **Concorrência:** só mesclar itens de ID estável quando diferentes; conflito real no mesmo campo precisa de revisão.
- **Auditoria:** registrar mudanças efetivas; sem eventos fictícios, sem limpar o histórico existente.
- **Importação:** prévia não deve incluir identidade duplicada e não altera registros já cadastrados.

## Como validar o registro
- `node scripts/check-known-errors.mjs`: valida IDs, estados, campos, caminhos e testes existentes.
- `npm test`: inclui `tests/knownErrorsRegistry.test.mjs` no fluxo existente.
- O validador **não verifica se o bug foi corrigido**: os testes de cada registro e o CI continuam sendo essenciais.
