/** Atualize esta lista e APP_VERSION ao publicar uma nova versão do FLOWTASK. */
export const APP_VERSION = '0.2.4';
export const RELEASE_NOTES = [
  { version: '0.2.4', date: '20/10/2026', changes: ['Merge pull request #23 from yhanlopes23-arch/fix/cartorio-custas-admin-sheets-20261020

fix: separar custas cartorárias e restringir vínculo do Sheets ao administrador'] },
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
