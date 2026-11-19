# FLOWTASK — validação de release e reversão

## Antes da publicação
- Identificar commit, branch, artefato, ambiente e versão atual.
- Verificar testes de tipos, consistência, regressão, build e cenários de negócio afetados.
- Conferir regras Firestore e Cloud Functions separadamente do frontend.
- Confirmar autorizações e existência de plano de migração, quando necessário.

## Reversão
1. Interromper novas publicações e registrar o incidente.
2. Identificar o último commit/artefato validado.
3. Reverter por novo commit ou mecanismo de implantação autorizado, evitando force push em main.
4. Validar login, acesso, processos, histórico, valores e sincronização após reversão.
5. Se houve escrita ou migração de dados, avaliar recuperação separadamente: reverter frontend não restaura Firestore.
6. Registrar o resultado e comunicar riscos remanescentes.

Nunca executar exclusão massiva, restauração de banco ou deploy automático sem autorização explícita e plano validado.
