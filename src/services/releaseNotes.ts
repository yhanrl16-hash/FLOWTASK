/** Atualize esta lista e APP_VERSION ao publicar uma nova versão do FLOWTASK. */
export const APP_VERSION = '0.2.1';
export const RELEASE_NOTES = [
  { version: '0.2.1', date: '20/10/2026', changes: ['Merge pull request #21 from yhanlopes23-arch/feature/automatic-semver-releases

Versionamento automático do FLOWTASK a cada atualização'] },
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
