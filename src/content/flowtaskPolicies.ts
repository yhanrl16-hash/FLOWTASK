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

export const POLICY_UPDATED_AT = '05/12/2026';
// Aumentar este identificador quando os termos exigirem nova ciência do usuário.
// Sincronizar o mesmo identificador nas regras do Firestore antes do deploy.
export const POLICY_ACCEPTANCE_VERSION = '2026-12-05-01';

export const FLOWTASK_POLICIES: PolicySection[] = [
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
      {"heading":"1. Acesso pessoal e limites da autorização","paragraphs":["A autorização é individual, restrita à função e à finalidade profissional atribuída. O usuário não adquire direito de acesso a todos os cadastros em razão de possuir uma conta. É obrigatório encerrar a sessão em equipamentos compartilhados e comunicar imediatamente mudanças de função ou desligamento que afetem o acesso."],"bullets":["É proibido emprestar contas, utilizar identidade de terceiros, ocultar autoria de atos ou aprovar operações fora da competência atribuída.","É proibido contornar controles de acesso, inclusive mediante integrações, scripts, modo de contingência ou restauração de cópias."]},
      {"heading":"2. Sigilo profissional e uso de informações","paragraphs":["Cadastros, contratos, documentos financeiros, comentários, relatórios e registros de acesso devem ser tratados como informações restritas, salvo autorização formal ou obrigação legal. O dever de confidencialidade subsiste após o encerramento do acesso, nos limites legais e contratuais."],"bullets":["Não enviar dados para e-mail pessoal, mensageiros, armazenamento particular ou serviços externos de inteligência artificial sem autorização institucional e avaliação de proteção de dados.","Não fotografar telas, copiar bases, exportar em massa, divulgar credenciais ou reutilizar informações para finalidade particular sem autorização legítima.","Não utilizar registros reais em demonstrações, testes ou solicitações técnicas quando dados sintéticos ou anonimizados forem suficientes."]},
      {"heading":"3. Integridade, conferência e rastreabilidade","paragraphs":["O usuário deve verificar a identificação do cliente e imóvel, os documentos de origem e os valores antes de concluir, aprovar, encaminhar ou exportar processos. A automação não substitui a conferência profissional exigida. Erros devem ser corrigidos por procedimento autorizado, preservando histórico e evidências."],"bullets":["Não inserir registros falsos, adulterar datas ou aprovações, omitir divergências relevantes, excluir evidências ou manipular registros de auditoria.","Não realizar pagamentos, alterações de titularidade ou comunicações externas apenas com base em uma sugestão automática não conferida."]},
      {"heading":"4. Apuração, suspensão e responsabilização","paragraphs":["Diante de risco concreto de acesso irregular ou incidente, a administração competente poderá restringir preventivamente o acesso pelo tempo necessário à contenção e à apuração. A medida deve ser proporcional, documentada e revista quando cessar o risco.","Eventual responsabilidade administrativa, disciplinar, contratual, civil ou penal depende das circunstâncias, da legislação, da competência e do procedimento aplicável. Não há multa automática, presunção de culpa ou renúncia a direitos por meio do aceite."]},
      {"heading":"5. Disponibilidade, contingência e encerramento","paragraphs":["A plataforma pode sofrer manutenção ou indisponibilidade. A contingência deve utilizar somente meios autorizados, sem contornar autenticação ou ampliar acesso aos dados. Não se garante continuidade ininterrupta ou ausência absoluta de falhas.","A recusa das condições de uso impede o ingresso na plataforma; não extingue direitos do titular, obrigações legais de conservação ou canais de atendimento. A ciência da política de privacidade não equivale a autorização irrestrita de tratamento."]},
    ],
  },
  {
    id: 'privacy',
    title: 'Política de Privacidade e Proteção de Dados',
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
      {"heading":"Princípios e minimização","paragraphs":["O tratamento deve observar finalidade, adequação, necessidade, transparência, qualidade dos dados, segurança, prevenção, não discriminação e prestação de contas. Dados de clientes, usuários e demais titulares não devem ser utilizados para finalidades incompatíveis com as informadas."]},
      {"heading":"Base legal por finalidade e origem dos dados","paragraphs":["Os dados podem ser recebidos de cadastros fornecidos por titulares, registros contratuais, documentos, usuários autorizados e integrações institucionais. A origem e a legitimidade de cada conjunto devem ser verificadas pelo controlador.","A execução contratual, obrigações legais, exercício regular de direitos e interesse legítimo, quando cabíveis, podem fundamentar operações distintas. O interesse legítimo exige avaliação de necessidade e salvaguardas; consentimento, quando efetivamente exigido, deve ser específico, livre, informado e revogável. O controlador deverá aprovar a matriz real de finalidade, categoria, origem, base legal, destinatários e retenção antes da vigência definitiva."]},
      {"heading":"Integrações, inteligência artificial e transferência internacional","paragraphs":["O uso de serviços de planilha, arquivos, calendário, hospedagem, autenticação ou assistentes de IA somente deve ocorrer nas configurações autorizadas e necessárias. A transmissão de dados pessoais a um serviço de IA exige avaliação prévia de finalidade, base legal, necessidade, condições do fornecedor e medidas de proteção; não se presume que dados reais sejam enviados ou usados para treinamento.","Quando houver transferência internacional, o controlador deve identificar os fluxos, destinatários e países ou regiões pertinentes e demonstrar o mecanismo aplicável, conforme a LGPD e a Resolução CD/ANPD nº 19/2024. A presença de um fornecedor no código não comprova transferência efetiva nem conformidade."]},
      {"heading":"Direitos, atendimento e decisões automatizadas","paragraphs":["O titular poderá exercer os direitos previstos na LGPD, incluindo informação sobre eventual recusa de consentimento e suas consequências, revogação quando aplicável, oposição nas hipóteses legais e peticionamento perante a ANPD, sem prejuízo dos demais direitos.","A confirmação ou acesso aos dados pode ocorrer em formato simplificado imediatamente ou por declaração completa no prazo legal de até 15 dias, conforme o art. 19 da LGPD. Outros pedidos seguem os prazos e condições aplicáveis. A verificação de identidade deve ser proporcional e não criar obstáculos indevidos.","Decisões exclusivamente automatizadas que afetem interesses do titular estão sujeitas ao direito de revisão previsto no art. 20. O controlador deve oferecer informações claras sobre critérios e procedimentos, ressalvados os segredos comercial e industrial nos termos legais."]},
      {"heading":"Retenção, cópias de segurança e dados de menores","paragraphs":["A conservação após o término do tratamento depende das hipóteses legais aplicáveis. A exclusão de uma interface não implica eliminação imediata de todas as cópias; o controlador deverá estabelecer prazos e procedimentos seguros para backups, exportações, restauração e descarte.","O tratamento de dados de crianças e adolescentes, quando necessário, deverá atender ao melhor interesse e às condições legais pertinentes. Não se autoriza coleta indiscriminada de dados sensíveis ou de menores."]},
    ],
  },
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
      {"heading":"Controles obrigatórios e exportações","paragraphs":["Aplicar menor privilégio, revisar autorizações, segregar funções críticas quando cabível, proteger dispositivos e impedir armazenamento de credenciais em locais não autorizados. Exportações, backups e integrações devem seguir as mesmas restrições de acesso e retenção dos dados de origem."],"bullets":["Não desativar controles de segurança para contornar falhas operacionais.","Não restaurar backups nem executar operações administrativas sem autorização e procedimento apropriado.","A administração deve documentar revisões, revogações, testes de recuperação e medidas de contenção conforme os recursos efetivamente implantados."]},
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
      {"heading":"Instâncias, cópias e uso indevido","paragraphs":["É vedada a criação ou distribuição de instâncias que usem indevidamente marca, credenciais, dados restritos ou identidade institucional para enganar usuários. Acesso ao sistema não concede licença para explorar componentes protegidos fora das autorizações aplicáveis. Direitos legais, licenças de terceiros e titularidade decorrente de contratos permanecem preservados."]},
    ],
  },
  {
    id: 'incidents',
    title: 'Incidentes, Transparência e Vigência',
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
        heading: 'Atualizações e registro de ciência',
        paragraphs: [
          'Este documento poderá ser revisado em razão de mudanças técnicas, administrativas ou legais. Alterações relevantes devem ser comunicadas pelos canais adequados.',
          'A mera exibição do documento não constitui aceite. O fluxo de acesso registra a manifestação eletrônica quando confirmada pelo servidor, conforme a configuração publicada.',
        ],
      },
      {
        heading: 'Documentos e referências',
        paragraphs: [
          'Esta apresentação deve ser interpretada em conjunto com a Política de Segurança do repositório, as obrigações contratuais, as licenças do software e as orientações internas efetivamente aprovadas.',
          'Referências normativas: Lei nº 13.709/2018 (LGPD) e Lei nº 9.609/1998 (proteção de programas de computador), sem prejuízo das demais normas aplicáveis.',
        ],
      },
      {"heading":"Prazo de comunicação e evidências","paragraphs":["O usuário deve informar imediatamente ao canal institucional suspeitas de incidentes, sem publicar dados ou evidências em canais não autorizados. A administração deve preservar evidências com acesso restrito, investigar e registrar as decisões de contenção e recuperação.","Nos incidentes com dados pessoais que possam acarretar risco ou dano relevante aos titulares, cabe ao controlador comunicar a ANPD e os titulares, em regra, em até três dias úteis do conhecimento do incidente, ressalvados prazos específicos aplicáveis, conforme a Resolução CD/ANPD nº 15/2024."]},
      {"heading":"Vigência, ciência e controle de edição","paragraphs":["A versão de política aprovada deve ser identificada e disponibilizada integralmente. Alterações materiais exigem comunicação destacada e, para condições de uso revisadas, nova manifestação quando aplicável. Os registros anteriores de ciência devem ser preservados conforme os critérios de retenção.","O registro eletrônico do aceite identifica conta autenticada, edição e horário do servidor, quando confirmado pelo mecanismo existente. A ciência da política de privacidade não substitui consentimento específico nem outras bases legais."]},
    ],
  },
];
