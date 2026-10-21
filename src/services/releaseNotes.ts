/** Atualize esta lista e APP_VERSION ao publicar uma nova versão do FLOWTASK. */
export const APP_VERSION = '0.2.38';
export const RELEASE_NOTES = [
  { version: '0.2.38', date: '21/10/2026', changes: ['feat: allow choosing any available process payment or financial comment template'] },
  { version: '0.2.37', date: '21/10/2026', changes: ['fix: close nested JSX conditions in installment maintenance process comments'] },
  { version: '0.2.36', date: '21/10/2026', changes: ['feat: show comment save feedback in FLOWTASK process comment editor'] },
  { version: '0.2.35', date: '21/10/2026', changes: ['fix: remove extra closing parenthesis from installment comment map JSX'] },
  { version: '0.2.34', date: '21/10/2026', changes: ['fix: close JSX fragment in installment maintenance process details'] },
  { version: '0.2.33', date: '21/10/2026', changes: ['feat: show linked process details and official comments in installment maintenance'] },
  { version: '0.2.32', date: '21/10/2026', changes: ['fix: preserve comment edit permissions from parent handler'] },
  { version: '0.2.31', date: '21/10/2026', changes: ['fix: rebuild standard comment actions with cancel, regenerate and safe history insertion'] },
  { version: '0.2.30', date: '21/10/2026', changes: ['feat: calculate installment maintenance from unit installment value or total amount'] },
  { version: '0.2.29', date: '20/10/2026', changes: ['use admin-configured Google Sheets source for fresh process cadastro lookup'] },
  { version: '0.2.28', date: '20/10/2026', changes: ['feat: admin-only Google cadastral source setup and live connection test'] },
  { version: '0.2.27', date: '20/10/2026', changes: ['security: restrict spreadsheet mapping configuration actions to admins'] },
  { version: '0.2.26', date: '20/10/2026', changes: ['configure Google Sheets as lookup source and Zoho Sheet as mapped export destination'] },
  { version: '0.2.25', date: '20/10/2026', changes: ['clarify Zoho and Google mapping is read-only cadastral lookup, not process storage'] },
  { version: '0.2.24', date: '20/10/2026', changes: ['feat: use same configurable headers for Zoho Sheet and Google Sheets'] },
  { version: '0.2.23', date: '20/10/2026', changes: ['feat: configurable Zoho Sheet column mapping and CSV export'] },
  { version: '0.2.22', date: '20/10/2026', changes: ['feat: replace simulated document upload with real Google Drive attachment'] },
  { version: '0.2.21', date: '20/10/2026', changes: ['fix: inline confirmation and visible errors for user removal'] },
  { version: '0.2.20', date: '20/10/2026', changes: ['feat: admin-confirmed removal of user profile and invitation'] },
  { version: '0.2.19', date: '20/10/2026', changes: ['feat: atomic removal of FLOWTASK access and invitation by owner'] },
  { version: '0.2.18', date: '20/10/2026', changes: ['feat: Gmail API invitation sender with fresh admin authorization and scoped OAuth'] },
  { version: '0.2.17', date: '20/10/2026', changes: ['fix: escape multiline release note to restore production build'] },
  { version: '0.2.16', date: '20/10/2026', changes: ['Merge pull request #26 from yhanlopes23-arch/fix/free-admin-invitations-20261020\n\nConvites gratuitos exclusivos para administradores (Firebase Spark)'] },
  { version: '0.2.15', date: '20/10/2026', changes: ['chore: versão 0.2.13 comentários financeiros'] },
  { version: '0.2.13', date: '20/10/2026', changes: ['11 modelos financeiros e históricos contábeis selecionáveis com preenchimento automático, campos pendentes editáveis e valor por extenso.'] },
  { version: '0.2.14', date: '20/10/2026', changes: ['feat: adicionar 11 modelos financeiros com preenchimento por processo e valor por extenso'] },
  { version: '0.2.13', date: '20/10/2026', changes: ['chore: atualizar versão FLOWTASK 0.2.12 para convites'] },
  { version: '0.2.12', date: '20/10/2026', changes: ['Convites: painel de histórico e revogação segura pelo administrador.', 'Backend: validações adicionais de permissões e bloqueio de convite administrativo.'] },
  { version: '0.2.12', date: '20/10/2026', changes: ['feat: listar e revogar convites com validação administrativa no backend'] },
  { version: '0.2.11', date: '20/10/2026', changes: ['fix: autenticar Firebase deploy com google-github-actions/auth e validar JSON'] },
  { version: '0.2.10', date: '20/10/2026', changes: ['ci: permitir deploy manual das funções de convite via GitHub Actions'] },
  { version: '0.2.9', date: '20/10/2026', changes: ['fix: diagnóstico de geração de convites no app publicado'] },
  { version: '0.2.8', date: '20/10/2026', changes: ['fix: reparar strings multilinha inválidas nas notas 0.2.6 e 0.2.7'] },
  { version: '0.2.7', date: '20/10/2026', changes: ['PR #25: convites seguros por token e link no FLOWTASK.'] },
  { version: '0.2.6', date: '20/10/2026', changes: ['PR #24: base de convites com token seguro e ativação verificada.'] },
  { version: '0.2.5', date: '20/10/2026', changes: ['fix: corrigir string inválida nas notas da versão 0.2.4'] },
  { version: '0.2.4', date: '20/10/2026', changes: ['PR #23: separação das custas cartorárias e restrição do vínculo do Sheets ao administrador.'] },
  { version: '0.2.3', date: '20/10/2026', changes: ['Login Google e acesso ao Sheets unificados na mesma conta.', 'Renovação de autorização sem trocar usuário e desconexão do Sheets sem encerrar a sessão.'] },
  { version: '0.2.2', date: '20/10/2026', changes: ['Merge pull request #22 from yhanlopes23-arch/feature/animated-access-validation\n\nAnimação de entrada durante validação de acesso ao FLOWTASK'] },
  { version: '0.2.1', date: '20/10/2026', changes: ['Versionamento automático do FLOWTASK a cada atualização'] },
  { version: '0.2.0', date: '20/10/2026', changes: [
    'Nova área Sobre o FLOWTASK com informações e histórico de versões.',
    'Versão exibida ao lado do nome do aplicativo.',
    'Diretrizes de autorização e integração de funcionalidades documentadas.'
  ] },
  {
    version: '0.1.0',
    date: '20/10/2026',
    changes: [
      'Exibição do número da versão e do histórico de atualizações na área de informações do aplicativo.',
      'Canal de contato por e-mail para sugestões, dúvidas e comunicação de erros.',
      'Relatórios gerenciais com indicadores de processos, produtividade e prazos.',
      'Acompanhamento e edição de processos administrativos e jurídicos.'
    ]
  }
] as const;
