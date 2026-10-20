# Convites seguros por e-mail — implementação em andamento

Backend inicial em `functions/index.js`:

- `sendSecureInvitation`: exige administrador ativo, valida departamento/permissões, gera token aleatório de 256 bits, guarda somente SHA-256, validade de 48 horas e envia o link via Resend.
- `redeemSecureInvitation`: exige login Firebase com e-mail verificado **igual** ao e-mail do convite; consome o token e cria o perfil em uma transação.
- Tokens não são armazenados em texto puro; convites usados ou expirados não são aceitos.

## Pendências obrigatórias antes de produção

1. Configurar projeto Firebase com Cloud Functions, plano compatível, instalar dependências de `functions/` e definir os secrets `RESEND_API_KEY` e `INVITE_FROM_EMAIL`; verificar o domínio remetente no Resend.
2. Configurar `FLOWTASK_PUBLIC_URL` com URL pública HTTPS correta.
3. Implementar no cliente o envio do convite via callable e o fluxo de ativação do link, login e verificação do e-mail; não ativar esta funcionalidade antes disso.
4. Migrar/desabilitar o mecanismo anterior de `flowtaskInvitations` nas regras e na interface após testes, evitando caminhos alternativos de autorização.
5. Publicar regras que neguem qualquer acesso direto do cliente a `flowtaskSecureInvitations`, mantendo escrita exclusiva do Admin SDK.
6. Adicionar App Check, limites de frequência, revogação/reenvio, tratamento de falhas do provedor e testes de concorrência/expiração; nunca registrar tokens em logs.
7. Conferir limites, cobrança e regras do provedor de e-mail. Sem o envio configurado, não haverá convite real.

**Status:** base do backend apenas, ainda não integrada nem implantada. Não mesclar como recurso pronto.
