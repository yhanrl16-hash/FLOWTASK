# Convites por texto e link — implementação parcial

O administrador pode solicitar à Cloud Function `generateSecureInvitation` um token individual de 256 bits e receber um texto pronto para copiar e encaminhar manualmente (e-mail, chat ou outro meio). **Não há envio automático** nem necessidade de Resend.

- Token armazenado apenas como SHA-256; validade de 48 horas; uso único.
- A função `redeemSecureInvitation` exige usuário autenticado no Firebase com e-mail verificado e igual ao destinatário.
- Perfil, departamento e permissões são definidos pelo administrador no servidor.
- A tela de Gestão de Usuários oferece cópia da mensagem e do link.

## Antes de disponibilizar em produção

1. Configurar e publicar Firebase Cloud Functions, instalar dependências em `functions/` e confirmar que a URL pública configurada no backend (`https://flowtask.yhanrl16.workers.dev/`) continua correta.
2. **Implementar a tela de ativação**: ler o parâmetro `invite` da URL, permitir login/cadastro por e-mail e senha, aguardar verificação de e-mail e chamar `redeemSecureInvitation`. Atualmente o link ainda não ativa a conta pela interface.
3. Adaptar o fluxo legado de `claimAccount` e as regras `firestore.rules` para impedir caminhos alternativos de cadastro, e proteger a coleção `flowtaskSecureInvitations` contra acesso direto.
4. Adicionar limites de frequência, App Check, revogação/reemissão e testes de autorização e concorrência.
5. Conferir se o projeto Firebase configurado no frontend é o mesmo das Cloud Functions.

**Status:** PR em rascunho; não está pronto para implantação ou uso real de convites.
