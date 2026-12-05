/**
 * FLOWTASK — textos institucionais destinados à apresentação ao usuário.
 * Revisar com o responsável pelo tratamento e assessoria jurídica antes da aprovação oficial.
 * Não descreva controles de segurança planejados como se já estivessem implantados.
 */
export interface PolicyTopic {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  clauseNumber?: number;
}
export interface PolicySection {
  id: string;
  title: string;
  description: string;
  shortTitle?: string;
  preamble?: string[];
  declarations?: string[];
  topics: PolicyTopic[];
}

export const POLICY_UPDATED_AT = '05/12/2026';
// Aumentar este identificador quando os termos exigirem nova ciência do usuário.
// Sincronizar o mesmo identificador nas regras do Firestore antes do deploy.
export const POLICY_ACCEPTANCE_VERSION = '2026-12-05-02';

export const FLOWTASK_POLICIES: PolicySection[] = [
  {
    id: 'terms',
    title: "Termo de Adesão, Responsabilidade, Confidencialidade, Segurança da Informação e Uso de Sistema",
    shortTitle: 'Termos de Uso',
    description: 'Documento normativo institucional · Adesão obrigatória · Minuta para aprovação institucional e jurídica',
    preamble: [
  "O presente instrumento estabelece as condições obrigatórias para acesso, utilização, tratamento, armazenamento, compartilhamento e proteção das informações disponibilizadas no ambiente digital FLOWTASK.",
  "A utilização da plataforma está condicionada à manifestação expressa de concordância com as disposições deste instrumento, observadas as normas legais, contratuais e institucionais aplicáveis.",
  "A concessão de acesso ao FLOWTASK constitui autorização restrita de utilização profissional, não conferindo ao usuário direito de propriedade, reprodução, exploração econômica, distribuição ou livre disposição sobre o sistema e suas informações."
],
    declarations: [
  "I. Tive acesso integral ao presente documento;",
  "II. Compreendo as condições e os limites da autorização concedida;",
  "III. Comprometo-me a preservar a confidencialidade, segurança e integridade das informações;",
  "IV. Comprometo-me a utilizar o FLOWTASK exclusivamente para finalidades legítimas e autorizadas;",
  "V. Estou ciente da possibilidade de registro e auditoria das operações, nos limites legais;",
  "VI. Estou ciente das medidas administrativas, contratuais e legais que poderão decorrer de irregularidades comprovadas;",
  "VII. Comprometo-me a comunicar incidentes, falhas e suspeitas de utilização indevida;",
  "VIII. Reconheço que a cessação do acesso não extingue as obrigações de sigilo legalmente aplicáveis;",
  "IX. Concordo com as condições de utilização estabelecidas neste instrumento."
],
    topics: [
      {
        "heading": "Cláusula 1ª — Do objeto e da abrangência",
        "paragraphs": [
          "1.1. Este instrumento disciplina a utilização do FLOWTASK, incluindo seus módulos, funcionalidades, bancos de dados, documentos, integrações, relatórios, mecanismos de automação, códigos, interfaces e recursos tecnológicos.",
          "1.2. Suas disposições aplicam-se a administradores, gestores, colaboradores, prestadores de serviços, desenvolvedores, operadores e demais usuários autorizados, independentemente do nível hierárquico ou perfil de acesso.",
          "1.3. Nenhuma autorização administrativa deverá ser interpretada como permissão irrestrita para utilização dos recursos disponibilizados."
        ],
        "clauseNumber": 1
      },
      {
        "heading": "Cláusula 2ª — Da natureza restrita da autorização",
        "paragraphs": [
          "2.1. O acesso ao FLOWTASK é pessoal, individual, intransferível, limitado às atribuições profissionais e passível de revogação.",
          "2.2. A existência de credenciais válidas não constitui autorização para consultar, modificar, extrair ou utilizar informações estranhas às atribuições do usuário.",
          "2.3. É expressamente vedado aproveitar falhas técnicas, permissões excessivas, inconsistências de configuração ou vulnerabilidades para acessar recursos não autorizados.",
          "2.4. O usuário deverá comunicar imediatamente qualquer concessão indevida de privilégios ou acesso incompatível com suas responsabilidades."
        ],
        "clauseNumber": 2
      },
      {
        "heading": "Cláusula 3ª — Da responsabilidade pelas credenciais",
        "paragraphs": [
          "3.1. O usuário deverá manter suas credenciais sob guarda e controle exclusivos, adotando medidas adequadas para impedir sua utilização por terceiros.",
          "3.2. Constituem infrações:",
          "I. Compartilhar senhas, tokens, códigos de autenticação ou sessões;",
          "II. Permitir que terceiros executem operações utilizando sua identidade;",
          "III. Utilizar credenciais pertencentes a outro usuário;",
          "IV. Manter sessões abertas em equipamentos de acesso compartilhado sem proteção adequada;",
          "V. Ocultar, simular ou falsificar a autoria de operações.",
          "3.3. As operações realizadas mediante uma conta autenticada poderão ser vinculadas aos registros daquela conta para fins de auditoria e investigação, sem prejuízo da apuração da autoria efetiva.",
          "3.4. A suspeita de comprometimento de credenciais deverá ser comunicada imediatamente, ainda que não exista confirmação de acesso indevido."
        ],
        "clauseNumber": 3
      },
      {
        "heading": "Cláusula 4ª — Do sigilo e da confidencialidade",
        "paragraphs": [
          "4.1. São consideradas informações de acesso restrito, quando não legitimamente públicas: dados pessoais e cadastrais de clientes; informações contratuais e imobiliárias; dados financeiros, tributários e patrimoniais; documentos, acordos e processos administrativos; relatórios internos e indicadores operacionais; estratégias, procedimentos e fluxos de trabalho; configurações de segurança; códigos-fonte e documentação técnica protegidos; credenciais e informações de infraestrutura; registros de auditoria, comunicações e históricos.",
          "4.2. O usuário obriga-se a preservar a confidencialidade das informações às quais obtiver acesso em razão de suas atividades.",
          "4.3. A obrigação de sigilo permanece após o desligamento, encerramento contratual, revogação de acesso ou descontinuidade da utilização do FLOWTASK, enquanto subsistir a natureza confidencial da informação e nos limites legais aplicáveis.",
          "4.4. O dever de confidencialidade não impede comunicações legalmente obrigatórias, denúncias legítimas ou o exercício regular de direitos perante autoridades competentes."
        ],
        "clauseNumber": 4
      },
      {
        "heading": "Cláusula 5ª — Da proibição de extração e transferência indevida",
        "paragraphs": [
          "5.1. É expressamente proibida, sem autorização legítima:",
          "I. A extração integral ou parcial de bancos de dados;",
          "II. A realização de exportações em massa;",
          "III. A transferência de documentos para contas pessoais;",
          "IV. O armazenamento de informações em dispositivos ou serviços particulares;",
          "V. A captura de telas para finalidades não autorizadas;",
          "VI. A utilização de dados em ferramentas externas de inteligência artificial;",
          "VII. A comercialização, cessão, distribuição ou disponibilização de informações restritas;",
          "VIII. A manutenção de cópias particulares após a cessação da autorização de acesso.",
          "5.2. A disponibilidade técnica de uma funcionalidade de exportação não representa autorização irrestrita para sua utilização.",
          "5.3. O usuário permanece responsável pela destinação legítima dos arquivos que exportar ou receber, observadas suas atribuições e as responsabilidades institucionais."
        ],
        "clauseNumber": 5
      },
      {
        "heading": "Cláusula 6ª — Da propriedade intelectual e proteção do sistema",
        "paragraphs": [
          "6.1. O código-fonte, identidade visual, elementos gráficos, documentação, materiais originais e demais componentes protegidos do FLOWTASK estão sujeitos aos direitos de seus respectivos titulares e às licenças aplicáveis.",
          "6.2. Salvo autorização expressa ou hipótese legalmente permitida, é vedado:",
          "I. Reproduzir componentes protegidos do sistema;",
          "II. Desenvolver réplicas mediante apropriação indevida de código ou materiais confidenciais;",
          "III. Distribuir, comercializar ou disponibilizar cópias não autorizadas;",
          "IV. Utilizar a identidade visual para simular uma instância oficial;",
          "V. Remover identificações legítimas de autoria ou titularidade;",
          "VI. Utilizar documentação interna ou segredos comerciais para exploração não autorizada;",
          "VII. Apropriar-se indevidamente de componentes protegidos para desenvolvimento de sistemas concorrentes ou derivados.",
          "6.3. O acesso ao FLOWTASK não implica cessão ou transferência de direitos de propriedade intelectual.",
          "6.4. As restrições desta cláusula deverão respeitar as licenças de terceiros, as exceções legais e a titularidade estabelecida pela legislação e pelos instrumentos contratuais aplicáveis."
        ],
        "clauseNumber": 6
      },
      {
        "heading": "Cláusula 7ª — Da integridade das informações",
        "paragraphs": [
          "7.1. O usuário deverá assegurar que os registros sob sua responsabilidade correspondam aos documentos e acontecimentos efetivamente verificados.",
          "7.2. Constituem condutas expressamente proibidas:",
          "I. Inserir informações falsas ou fraudulentas;",
          "II. Adulterar datas, horários, valores ou identificadores;",
          "III. Simular aprovações inexistentes;",
          "IV. Alterar indevidamente etapas ou prazos;",
          "V. Manipular indicadores de produtividade;",
          "VI. Omitir pendências relevantes;",
          "VII. Excluir evidências para impedir investigações;",
          "VIII. Modificar registros de auditoria sem autorização;",
          "IX. Registrar a conclusão de atividades não realizadas.",
          "7.3. Correções legítimas deverão observar os mecanismos autorizados, preservando a rastreabilidade e o histórico das alterações.",
          "7.4. A adulteração intencional de registros poderá ser classificada como infração gravíssima."
        ],
        "clauseNumber": 7
      },
      {
        "heading": "Cláusula 8ª — Das responsabilidades operacionais e financeiras",
        "paragraphs": [
          "8.1. O usuário deverá conferir os dados de origem, documentos, valores, cálculos e demais elementos necessários à regularidade dos processos sob sua responsabilidade.",
          "8.2. Deverão receber atenção especial: cálculos de distratos e restituições; retenções contratuais; débitos tributários; custas administrativas; parcelamentos; valores provisionados; aprovações; encaminhamentos financeiros; documentos e comentários oficiais.",
          "8.3. Nenhum cálculo, relatório, comentário ou resultado automatizado deverá ser considerado definitivamente validado sem a conferência exigida pelo procedimento institucional.",
          "8.4. A identificação de divergências deverá resultar na comunicação ao responsável competente e, quando necessário, na interrupção do encaminhamento até sua regularização."
        ],
        "clauseNumber": 8
      },
      {
        "heading": "Cláusula 9ª — Da inteligência artificial e automações",
        "paragraphs": [
          "9.1. Os recursos de inteligência artificial e automação possuem natureza auxiliar e não substituem a competência profissional ou a responsabilidade pela decisão.",
          "9.2. É vedado utilizar mecanismos automatizados para:",
          "I. Aprovar processos fora das atribuições autorizadas;",
          "II. Contornar verificações obrigatórias;",
          "III. Produzir registros fictícios;",
          "IV. Realizar alterações em massa sem autorização;",
          "V. Transmitir informações confidenciais para serviços não autorizados;",
          "VI. Manipular resultados ou ocultar falhas.",
          "9.3. O usuário deverá verificar a exatidão, pertinência e legitimidade das informações produzidas por ferramentas automatizadas antes de sua utilização oficial."
        ],
        "clauseNumber": 9
      },
      {
        "heading": "Cláusula 10ª — Do monitoramento e da auditoria",
        "paragraphs": [
          "10.1. Para fins legítimos de segurança, integridade operacional, prevenção de irregularidades e prestação de contas, poderão ser registrados, conforme os mecanismos efetivamente implantados: identificação da conta autenticada; data e horário das operações; acessos e eventos de autenticação; alterações de informações; movimentações de processos; aprovações e exclusões; exportações de dados; alterações de permissões; eventos técnicos e ocorrências de segurança.",
          "10.2. Os registros poderão subsidiar auditorias, investigações internas e procedimentos administrativos ou judiciais legalmente cabíveis.",
          "10.3. É proibida qualquer tentativa de desativar, ocultar, adulterar ou comprometer mecanismos de auditoria.",
          "10.4. O monitoramento deverá observar finalidade legítima, necessidade, proporcionalidade, transparência e proteção dos dados pessoais.",
          "10.5. A existência de um registro técnico não constitui, isoladamente, prova definitiva de responsabilidade individual."
        ],
        "clauseNumber": 10
      },
      {
        "heading": "Cláusula 11ª — Da classificação das infrações",
        "paragraphs": [
          "As irregularidades poderão ser classificadas, após avaliação das circunstâncias, conforme os seguintes níveis:",
          "I — INFRAÇÃO LEVE: Descumprimento procedimental de menor gravidade, sem comprometimento relevante da segurança ou integridade das informações.",
          "II — INFRAÇÃO MODERADA: Reincidência de irregularidades, negligência operacional relevante ou descumprimento de obrigações que gere risco aos processos.",
          "III — INFRAÇÃO GRAVE: Compartilhamento indevido de credenciais, acesso irregular, exportação não autorizada ou comprometimento relevante da segurança e da integridade operacional.",
          "IV — INFRAÇÃO GRAVÍSSIMA: Fraude, adulteração intencional de registros, vazamento deliberado de informações, sabotagem, apropriação indevida de dados, exploração maliciosa de vulnerabilidades ou outras condutas capazes de produzir danos substanciais.",
          "A classificação deverá considerar intenção, negligência, reincidência, extensão dos danos, riscos produzidos, circunstâncias e demais elementos pertinentes."
        ],
        "clauseNumber": 11
      },
      {
        "heading": "Cláusula 12ª — Das medidas cautelares e restritivas",
        "paragraphs": [
          "12.1. Diante de indícios fundamentados de irregularidade, comprometimento de conta ou risco relevante, a administração competente poderá adotar medidas proporcionais de contenção.",
          "12.2. Poderão ser aplicadas:",
          "I. Restrição temporária de funcionalidades;",
          "II. Suspensão preventiva de credenciais;",
          "III. Revogação de sessões comprometidas;",
          "IV. Bloqueio de exportações;",
          "V. Redução de privilégios;",
          "VI. Preservação de registros e evidências;",
          "VII. Instauração de procedimento de apuração;",
          "VIII. Revogação definitiva da autorização, quando cabível.",
          "12.3. A adoção de medida cautelar poderá ocorrer antes da conclusão da investigação, quando necessária à contenção de riscos, devendo ser fundamentada e posteriormente revista.",
          "12.4. A medida preventiva não constitui declaração antecipada de culpa."
        ],
        "clauseNumber": 12
      },
      {
        "heading": "Cláusula 13ª — Da responsabilização e reparação de danos",
        "paragraphs": [
          "13.1. O descumprimento deste instrumento poderá ensejar, conforme os fatos, a legislação e os instrumentos aplicáveis:",
          "I. Advertência ou orientação formal;",
          "II. Restrição ou revogação de acesso;",
          "III. Medidas administrativas e disciplinares;",
          "IV. Providências contratuais;",
          "V. Responsabilização civil;",
          "VI. Comunicação às autoridades competentes;",
          "VII. Adoção das medidas judiciais legalmente cabíveis.",
          "13.2. O responsável por conduta ilícita que comprovadamente cause prejuízos poderá ser obrigado a reparar os danos, observados os requisitos legais de responsabilização.",
          "13.3. A apuração poderá considerar prejuízos materiais, custos de recuperação, consequências operacionais e demais danos juridicamente indenizáveis.",
          "13.4. Este instrumento não estabelece descontos salariais automáticos, multas unilaterais, presunção de culpa ou transferência integral dos riscos da organização ao usuário.",
          "13.5. Permanecem assegurados os direitos de defesa, contestação e demais garantias legalmente aplicáveis."
        ],
        "clauseNumber": 13
      },
      {
        "heading": "Cláusula 14ª — Dos incidentes de segurança",
        "paragraphs": [
          "14.1. Qualquer suspeita de incidente deverá ser comunicada imediatamente ao canal institucional competente.",
          "14.2. Incluem-se nessa obrigação: vazamentos ou exposição indevida; perda ou comprometimento de credenciais; exclusão irregular de informações; alterações não autorizadas; falhas de permissões; acessos suspeitos; indisponibilidade relevante; identificação de vulnerabilidades.",
          "14.3. É vedada a ocultação deliberada de incidentes ou a destruição de evidências relacionadas.",
          "14.4. O usuário deverá colaborar legitimamente com os procedimentos de contenção, investigação e recuperação.",
          "14.5. Caberá ao controlador avaliar e realizar as comunicações legalmente exigidas à ANPD e aos titulares afetados, observando os prazos regulamentares aplicáveis."
        ],
        "clauseNumber": 14
      },
      {
        "heading": "Cláusula 15ª — Da proteção de dados pessoais",
        "paragraphs": [
          "15.1. O tratamento de dados pessoais deverá observar a legislação vigente, especialmente a Lei nº 13.709/2018.",
          "15.2. O usuário deverá utilizar somente os dados necessários ao exercício de suas atribuições.",
          "15.3. É proibida a utilização de informações pessoais para interesses particulares, finalidades incompatíveis ou atividades não autorizadas.",
          "15.4. A manifestação de ciência da Política de Privacidade não representa autorização genérica para tratamento de dados pessoais.",
          "15.5. Permanecem preservados os direitos dos titulares e as obrigações legais do controlador e dos demais agentes de tratamento."
        ],
        "clauseNumber": 15
      },
      {
        "heading": "Cláusula 16ª — Do acesso em contingência",
        "paragraphs": [
          "16.1. Os mecanismos de acesso emergencial destinam-se exclusivamente à continuidade das atividades autorizadas durante indisponibilidades ou situações excepcionais.",
          "16.2. A contingência não confere autorização para:",
          "I. Ampliar privilégios;",
          "II. Contornar controles de autenticação;",
          "III. Acessar informações não autorizadas;",
          "IV. Restaurar bases sem autorização;",
          "V. Executar operações incompatíveis com as limitações do ambiente emergencial.",
          "16.3. As obrigações de segurança, sigilo e responsabilidade permanecem integralmente aplicáveis durante a contingência."
        ],
        "clauseNumber": 16
      },
      {
        "heading": "Cláusula 17ª — Do encerramento da autorização",
        "paragraphs": [
          "17.1. Encerrado o vínculo ou cessada a autorização, o usuário deverá interromper imediatamente a utilização dos recursos aos quais não possua mais direito de acesso.",
          "17.2. Deverão ser devolvidos, eliminados ou encaminhados à organização, conforme procedimento autorizado, os materiais e informações restritos que permaneçam sob sua guarda.",
          "17.3. É proibida a manutenção injustificada de cópias particulares, credenciais ou mecanismos alternativos de acesso.",
          "17.4. A cessação da autorização não extingue responsabilidades anteriores nem os deveres de confidencialidade que legalmente subsistam."
        ],
        "clauseNumber": 17
      },
      {
        "heading": "Cláusula 18ª — Da disponibilidade e continuidade",
        "paragraphs": [
          "18.1. O FLOWTASK poderá sofrer interrupções decorrentes de manutenção, atualização, falhas técnicas, indisponibilidade de fornecedores ou eventos externos.",
          "18.2. Não se estabelece garantia absoluta de funcionamento ininterrupto, ausência de falhas ou disponibilidade permanente.",
          "18.3. A indisponibilidade não autoriza o usuário a adotar procedimentos inseguros ou não aprovados.",
          "18.4. Esta cláusula não exclui responsabilidades legalmente atribuíveis aos responsáveis pela operação da plataforma."
        ],
        "clauseNumber": 18
      },
      {
        "heading": "Cláusula 19ª — Da vigência e atualização normativa",
        "paragraphs": [
          "19.1. O presente instrumento produzirá efeitos a partir de sua aprovação, disponibilização e manifestação de adesão, conforme aplicável.",
          "19.2. Alterações relevantes deverão ser identificadas mediante controle de versão e comunicadas aos usuários.",
          "19.3. Quando exigida nova manifestação, o acesso poderá permanecer condicionado à confirmação da edição vigente.",
          "19.4. Os registros históricos de aceite deverão ser preservados conforme critérios legítimos de retenção.",
          "19.5. Nenhuma atualização poderá afastar direitos assegurados pela legislação."
        ],
        "clauseNumber": 19
      },
      {
        "heading": "Cláusula 20ª — Das disposições finais",
        "paragraphs": [
          "20.1. Este instrumento deverá ser interpretado conjuntamente com a Política de Privacidade, a Política de Segurança da Informação e as demais normas institucionais aplicáveis.",
          "20.2. A eventual invalidade de uma disposição não implicará necessariamente a invalidade das demais cláusulas.",
          "20.3. A ausência de aplicação imediata de uma medida diante de determinada irregularidade não representa autorização para sua repetição.",
          "20.4. As disposições deste instrumento deverão observar a legislação brasileira e os direitos legalmente assegurados às partes envolvidas."
        ],
        "clauseNumber": 20
      },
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
