/**
 * FLOWTASK — textos institucionais destinados à apresentação ao usuário.
 * Revisar com o responsável pelo tratamento e assessoria jurídica antes da aprovação oficial.
 * Não descreva controles de segurança planejados como se já estivessem implantados.
 */
export interface PolicyTopic {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}
export interface PolicySection {
  id: string;
  title: string;
  description: string;
  topics: PolicyTopic[];
}

export const POLICY_UPDATED_AT = '22/10/2026';
// Aumentar este identificador quando os termos exigirem nova ciência do usuário.
// Sincronizar o mesmo identificador nas regras do Firestore antes do deploy.
export const POLICY_ACCEPTANCE_VERSION = '2026-10-22-01';

export const FLOWTASK_POLICIES: PolicySection[] = [
  {
    id: 'security',
    title: 'Política de Segurança',
    description: 'Confidencialidade, acesso autorizado e proteção técnica',
    topics: [
      {
        heading: 'Objetivo e princípios',
        paragraphs: [
          'O FLOWTASK é uma aplicação de gestão de processos administrativos e imobiliários. A segurança das informações deve observar confidencialidade, integridade, disponibilidade, autenticidade e rastreabilidade, com medidas proporcionais aos riscos envolvidos.',
          'Esta política descreve obrigações e diretrizes. Sua publicação não comprova, por si só, que todos os mecanismos técnicos mencionados foram implantados.',
        ],
      },
      {
        heading: 'Identidade, acesso e responsabilidades',
        paragraphs: [
          'Somente pessoas autorizadas devem acessar os registros restritos. As permissões precisam ser definidas conforme a necessidade da atividade, revistas periodicamente e revogadas quando cessar a autorização.',
        ],
        bullets: [
          'Não compartilhar senhas, códigos de recuperação, tokens ou sessões autenticadas.',
          'Não tentar ultrapassar permissões, consultar registros de terceiros sem necessidade legítima ou explorar vulnerabilidades.',
          'Comunicar imediatamente suspeitas de perda de acesso, conta comprometida ou exposição indevida de dados.',
          'Administradores devem utilizar proteção reforçada para contas e operações de maior risco, quando implementada.',
        ],
      },
      {
        heading: 'Criptografia, segredos e integridade',
        paragraphs: [
          'As comunicações da aplicação publicada devem ocorrer por conexões seguras. Chaves privadas, segredos de integração e credenciais administrativas não devem ficar expostos no código enviado ao navegador.',
          'O projeto contém um utilitário para criptografia autenticada AES-256-GCM de informações específicas; ele não significa que todos os processos, documentos ou bancos de dados estejam criptografados automaticamente. O emprego efetivo depende da integração e de testes próprios.',
          'Verificações de autorização para operações críticas devem ocorrer em serviços confiáveis no servidor; ocultar elementos da interface ou minificar JavaScript não substitui essas verificações.',
        ],
      },
      {
        heading: 'Auditoria, continuidade e melhorias',
        paragraphs: [
          'Operações relevantes, como alterações de permissões, exclusões e exportações, poderão ser registradas quando houver finalidade legítima e transparência. Os registros devem ter acesso restrito e retenção compatível com sua finalidade.',
          'Backups, recuperação de dados, atualização de dependências, monitoramento e resposta a incidentes devem integrar o processo de segurança da organização responsável.',
        ],
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Proteção de Dados e LGPD',
    description: 'Política de privacidade, dados tratados e direitos dos titulares',
    topics: [
      {
        heading: 'Quem trata os dados e como entrar em contato',
        paragraphs: [
          'O FLOWTASK é uma ferramenta utilizada para organizar informações de processos. A organização que determina as finalidades e os meios do tratamento deverá ser identificada como controladora conforme o contexto de utilização.',
          'Identificação do controlador, contato de privacidade e dados do encarregado, quando aplicável: pendentes de confirmação pelo responsável pela operação. Esses dados devem ser publicados antes da aprovação definitiva deste aviso de privacidade.',
        ],
      },
      {
        heading: 'Categorias de dados pessoais',
        paragraphs: [
          'Conforme a atividade cadastrada, poderão ser tratados nome, identificador de cliente, CPF/CNPJ, telefone, e-mail, endereço, informações sobre imóveis e vendas, documentos contratuais, histórico financeiro, situação de inadimplência, solicitações, comentários e informações necessárias ao andamento de distratos e acordos.',
          'Dados de identificação de usuários, permissões, registros técnicos de sessão e operações administrativas também poderão ser tratados conforme os serviços de autenticação e auditoria efetivamente utilizados.',
          'Dados pessoais sensíveis não devem ser solicitados sem necessidade justificada, finalidade específica e fundamento jurídico adequado.',
        ],
      },
      {
        heading: 'Finalidades e bases legais',
        paragraphs: [
          'As finalidades podem abranger cadastro, conferência contratual, acompanhamento e aprovação de processos, cálculos, simulações, comunicações operacionais, elaboração de relatórios, cumprimento de obrigações legais, exercício regular de direitos e segurança do ambiente.',
          'A base legal deve ser definida e documentada pelo controlador para cada atividade de tratamento, podendo variar segundo o caso concreto. O uso do sistema não pressupõe que todos os tratamentos se baseiem em consentimento.',
        ],
      },
      {
        heading: 'Compartilhamento, integrações e armazenamento',
        paragraphs: [
          'O FLOWTASK pode operar com serviços de hospedagem, autenticação, armazenamento e integrações configuradas pela organização, a exemplo de Cloudflare, Firebase e planilhas conectadas. O compartilhamento efetivo dependerá das configurações e permissões adotadas.',
          'A organização responsável deve avaliar contratos, localização do tratamento, eventual transferência internacional, necessidades de acesso e medidas de segurança dos prestadores envolvidos.',
          'Os prazos de conservação, critérios de arquivamento, procedimentos de exclusão e políticas de backup devem ser definidos por categoria de dado, observadas as exigências legais e contratuais pertinentes. Não há prazo universal de exclusão para todos os registros.',
        ],
      },
      {
        heading: 'Direitos dos titulares de dados',
        paragraphs: [
          'Nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018), os titulares podem solicitar, conforme as condições legais aplicáveis, confirmação do tratamento, acesso, correção, informações sobre compartilhamento, anonimização, bloqueio ou eliminação nas hipóteses cabíveis, portabilidade e revisão de decisões exclusivamente automatizadas quando aplicável.',
          'As solicitações deverão ser encaminhadas ao canal de privacidade indicado pelo controlador, que poderá realizar verificação proporcional de identidade para evitar divulgação indevida de informações.',
        ],
      },
      {
        heading: 'Armazenamento local e tecnologias de sessão',
        paragraphs: [
          'O navegador poderá armazenar informações técnicas necessárias para autenticação, preferências ou continuidade da utilização, conforme os mecanismos realmente configurados. Tecnologias de análise, rastreamento ou cookies não essenciais, caso venham a ser adotadas, deverão receber informação específica e controles adequados.',
        ],
      },
    ],
  },
  {
    id: 'ip',
    title: 'Propriedade Intelectual e Replicação',
    description: 'Autoria, licenças e limites de reprodução',
    topics: [
      {
        heading: 'Direitos e titularidade',
        paragraphs: [
          'A identidade visual, a documentação, os textos originais e o código-fonte do FLOWTASK devem respeitar os direitos de seus titulares e as licenças aplicáveis. A titularidade efetiva deve ser avaliada à luz de contratos, relações de trabalho e demais normas pertinentes.',
          'O desenvolvimento assistido por inteligência artificial não elimina obrigações relativas a direitos de terceiros ou licenças de componentes utilizados.',
        ],
      },
      {
        heading: 'Uso e reprodução de componentes protegidos',
        paragraphs: [
          'Não é permitido utilizar credenciais, dados privados, integrações restritas ou identidade visual para simular uma instância oficial do FLOWTASK, obter acesso indevido ou induzir terceiros a erro.',
          'A reprodução, distribuição, alteração ou exploração de componentes protegidos deverá observar a licença correspondente ou a autorização do titular, quando exigida. Esta política não revoga direitos previstos em lei nem modifica licenças de código aberto.',
        ],
      },
      {
        heading: 'Limitações técnicas de proteção',
        paragraphs: [
          'Uma aplicação web disponibiliza HTML, CSS e JavaScript ao navegador. Esses arquivos podem ser examinados e parcialmente reproduzidos; portanto, não existe garantia técnica de impossibilidade de clonagem da interface.',
          'A proteção das informações e operações privadas depende de controles efetivos de autenticação e autorização no backend, gestão de segredos, verificação de permissões e medidas de segurança adequadas.',
        ],
      },
    ],
  },
  {
    id: 'terms',
    title: 'Termos de Uso e Responsabilidades',
    description: 'Condutas esperadas e utilização profissional',
    topics: [
      {
        heading: 'Utilização legítima',
        paragraphs: [
          'O FLOWTASK destina-se às atividades administrativas e contratuais autorizadas pela organização. O usuário deve inserir informações verdadeiras e pertinentes, conferir cálculos e documentos antes de decisões e respeitar as permissões concedidas.',
        ],
        bullets: [
          'É vedado utilizar a aplicação para finalidades ilícitas, discriminatórias ou incompatíveis com as atividades autorizadas.',
          'É vedada a extração sistemática de cadastros ou relatórios sem autorização, inclusive por ferramentas automatizadas.',
          'Documentos exportados devem ser compartilhados somente com destinatários legítimos, pelos canais apropriados.',
          'Qualquer erro de cálculo, divergência cadastral ou suspeita de uso indevido deve ser comunicado ao responsável pelo processo ou administrador.',
        ],
      },
      {
        heading: 'Cálculos, documentos e decisões',
        paragraphs: [
          'Simulações financeiras, relatórios e comentários gerados pelo sistema servem de apoio operacional e devem ser conferidos por responsáveis competentes antes de aprovação, comunicação ao cliente ou execução de pagamentos.',
          'A responsabilidade pelos lançamentos e pelas decisões adotadas seguirá a legislação, as atribuições profissionais e os contratos aplicáveis. Esta política não afasta direitos legalmente assegurados aos usuários ou titulares.',
        ],
      },
      {
        heading: 'Medidas diante do descumprimento',
        paragraphs: [
          'Condutas incompatíveis com as regras de segurança e uso poderão ser apuradas e resultar em restrição de acesso e outras providências administrativas, contratuais ou legais cabíveis, observando proporcionalidade, competência e garantias aplicáveis.',
        ],
      },
    ],
  },
  {
    id: 'incidents',
    title: 'Incidentes e Transparência',
    description: 'Notificação, atendimento e evolução das políticas',
    topics: [
      {
        heading: 'Comunicação de incidentes',
        paragraphs: [
          'Suspeitas de acesso indevido, vazamento, alteração não autorizada, perda de documentos, comprometimento de credenciais ou indisponibilidade relevante devem ser comunicadas sem demora ao administrador ou canal oficial designado pela organização.',
          'A equipe responsável deverá avaliar o ocorrido, conter riscos, preservar evidências, corrigir as causas e verificar a necessidade de comunicação aos titulares e à Autoridade Nacional de Proteção de Dados, conforme as regras aplicáveis.',
        ],
      },
      {
        heading: 'Transparência e solicitações',
        paragraphs: [
          'A organização responsável deverá informar aos titulares, de maneira clara, os canais de atendimento, o controlador de dados, as finalidades do tratamento e os procedimentos de solicitação de direitos.',
          'O sistema não deve divulgar publicamente informações internas de segurança cuja exposição aumente o risco de ataques, sem prejuízo do dever de transparência exigido pela legislação.',
        ],
      },
      {
        heading: 'Atualizações e ciência',
        paragraphs: [
          'Este documento poderá ser revisado em razão de mudanças técnicas, administrativas ou legais. Alterações relevantes devem ser comunicadas pelos canais adequados.',
          'A exibição desta política no aplicativo não registra, por si só, o aceite eletrônico de um usuário; qualquer registro de ciência dependerá de funcionalidade específica, com informações adequadas sobre sua finalidade.',
        ],
      },
      {
        heading: 'Documentos e referências',
        paragraphs: [
          'Esta apresentação deve ser interpretada em conjunto com a Política de Segurança do repositório, as obrigações contratuais, as licenças do software e as orientações internas efetivamente aprovadas.',
          'Referências normativas: Lei nº 13.709/2018 (LGPD) e Lei nº 9.609/1998 (proteção de programas de computador), sem prejuízo das demais normas aplicáveis.',
        ],
      },
    ],
  },
];
