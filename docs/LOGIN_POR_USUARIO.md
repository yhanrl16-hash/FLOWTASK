# FLOWTASK — login com nome de usuário e senha (sem e-mail do usuário)

## Como funciona

**O usuário não precisa fornecer e-mail pessoal.** O administrador provisiona um nome de usuário exclusivo (de 4 a 32 caracteres, somente letras a-z, números, traço e sublinhado; começa por letra), nome completo, departamento, perfil e permissões.

O Firebase Authentication exige um identificador do tipo e-mail para autenticação por senha. Para viabilizar a experiência sem e-mail, o sistema gera internamente um identificador **não entregável**, no formato `ftu-<usuario>@login.flowtask.invalid`. Ele **não representa um e-mail real**, não recebe mensagens, não é uma caixa postal e não é mostrado como credencial ao usuário. Não o utilize para comunicação, notificações, recuperação automática ou cadastro externo.

O backend (`functions/index.js`) usa Firebase Admin SDK para criar esse identificador e definir `emailVerified:true` apenas para liberar a identidade interna provisionada por administrador; isto **não significa verificação de propriedade de um endereço de e-mail real**. O login comum com Google/e-mail e sua verificação de e-mail continuam separados. Dados financeiros permanecem protegidos pelas regras de acesso do Firestore.

## Fluxo inicial

1. Administrador com login verificado, perfil ativo, departamento ativo e política de privacidade aceita abre **Usuários e departamentos → Criar acesso com usuário e senha (sem e-mail)**.
2. Informa nome, usuário, perfil não administrador, departamento e permissões. O backend valida novamente; não é possível criar administrador por esse método.
3. Firebase Authentication cria uma identidade única e uma **senha temporária aleatória**, que é exibida **uma única vez** na sessão do administrador. O backend não armazena senha em Firestore, logs ou documentos.
4. O administrador encaminha as credenciais por um canal protegido, verificando quem é o destinatário. Não publique senhas em capturas de tela, questões de suporte nem documentos de processo.
5. Na tela de login, o usuário informa **nome de usuário** (não e-mail) e senha temporária. Firebase Authentication valida o segredo.
6. Antes de poder consultar dados, o aplicativo exige uma nova senha de 12 a 128 caracteres, com maiúscula, minúscula, número e símbolo. A Cloud Function `completeUsernamePasswordChange` troca o segredo e desativa a restrição `ft_password_change_required`.
7. O usuário entra novamente com a nova senha. Somente então o aplicativo permite continuar com o fluxo de ciência das políticas, departamento e permissões.
8. Depois do acesso, o menu **Minha conta → Alterar minha senha** permite trocar a senha com reautenticação pela senha atual.

## Esquecimento e recuperação

Não existe recuperação por e-mail nesse método. O usuário solicita ao administrador uma **redefinição de senha** na lista de usuários; o servidor gera uma senha temporária, revoga refresh tokens existentes e exige nova senha no próximo acesso. O administrador deve confirmar a identidade do solicitante antes de entregar a senha.

A revogação de refresh tokens do Firebase Authentication **não invalida imediatamente todos os ID tokens já emitidos**; em condições normais, um token já obtido pode continuar válido até expirar. Para desligamento imediato, **desative o perfil** e teste as regras Firestore no ambiente de produção. Não use redefinição de senha como substituto da revogação de permissões.

## Segurança e limitações

- Login com nome de usuário **não é login anônimo**: é autenticação individual com senha mantida pelo Firebase.
- O backend é obrigatório para criação, redefinição e primeira troca; o navegador nunca possui credenciais administrativas do Firebase.
- Nomes de usuário são únicos no **Firebase Authentication**, usando identidade interna determinística; uma identidade artificial indevidamente reservada pode exigir investigação/limpeza administrativa. Não conceda acesso por um e-mail interno desconhecido.
- Firebase Authentication fornece mecanismos nativos de proteção contra tentativas abusivas, mas **não substitui** uma política de monitoramento, limites de rede e bloqueio para ambientes de maior risco.
- Contas antigas **não são convertidas automaticamente**: migrar identidades exigiria avaliação dos UIDs e referências existentes.
- A conta do administrador principal é protegida; cadastros novos por usuário/senha não recebem automaticamente o papel de Administrador.
- Trate a senha provisória como segredo de uso individual. O suporte deve orientar o usuário, nunca solicitar sua senha definitiva.
- A aceitação dos termos é verificada separadamente; o login sozinho não concede autorização de leitura dos processos.

## Publicação supervisionada, por ordem

1. Execute `npm run check` e confira testes de segurança, autenticação, custas e cálculos.
2. **Publique primeiro as novas `firestore.rules`**, que impedem acesso a documentos com `ft_password_change_required:true`. Certifique-se de que o workflow publicou com sucesso. Não libere contas provisórias antes dessa etapa.
3. **Publique as Cloud Functions** `createUsernameAccount`, `resetUsernamePassword` e `completeUsernamePasswordChange` no projeto `flowtask-81d5f`. Elas dependem de Firebase Admin SDK, permissões de Identity Platform/Auth e infraestrutura compatível (potencialmente plano faturável).
4. Publique o frontend no Cloudflare Workers e confira a versão realmente implantada.
5. Use uma **conta de teste não administradora**, verificando criação, duplicidade de nome, senha provisória, bloqueio no Firestore, primeira troca, nova entrada, aceite de política, mudança voluntária, reset administrativo e bloqueio de perfil inativo.

Se qualquer implantação falhar, **não presuma que o recurso está disponível em produção**. O login antigo por e-mail/Google permanece como alternativa para identidades existentes até a migração planejada.

## Alerta financeiro independente

O cadastro e o resumo financeiro mostram alerta informativo quando **a base de restituição é inferior à soma das custas efetivamente lançadas** (custas de cartório, demais custas, custas de IPTU, taxa de lixo e vistoria quando aplicável). A comparação usa centavos e não soma o IPTU principal como se fosse uma custa. O alerta não muda arredondamento, saldos nem autorização de salvamento.
