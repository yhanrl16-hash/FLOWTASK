# FLOWTASK — Política de Privacidade e Proteção de Dados Pessoais

**Atualização:** 5 de dezembro de 2026  
**Situação:** minuta para validação e aprovação pelo controlador dos dados.

> **Atenção:** antes de tornar este documento definitivo, informar a identidade do controlador, o canal de privacidade, a relação real de prestadores, bases legais e prazos de retenção. A inclusão deste arquivo não ativa controles técnicos nem constitui registro de consentimento.

## 1. Identificação e finalidade

O FLOWTASK é uma ferramenta digital de gestão de processos administrativos e imobiliários, incluindo distratos, cancelamentos, acordos, cálculos, pagamentos, documentos e acompanhamento de atividades.

**Controlador de dados:** a definir pela organização que determina as finalidades e os meios do tratamento.  
**Contato para solicitações LGPD:** a definir pelo controlador.  
**Encarregado pelo tratamento, quando aplicável:** a definir conforme o enquadramento legal e regulatório.

A identificação e os contatos acima precisam ser efetivamente preenchidos antes da aprovação deste aviso.

## 2. Dados que podem ser tratados

Conforme as atividades efetivamente utilizadas:
- **Identificação e contato:** nome, código do cliente, CPF/CNPJ, telefone, e-mail, endereço e dados cadastrais;
- **Informações imobiliárias e contratuais:** loteamento, quadra, lote, venda, contrato, situação do imóvel, distrato, cessão e demais documentos;
- **Dados financeiros:** valores pagos, parcelas, retenções, tributos, custas, restituições, inadimplência, simulações e demonstrativos;
- **Registros operacionais:** responsáveis, etapas, comentários, documentos anexados, aprovações e histórico dos processos;
- **Dados de acesso e segurança:** identificadores de conta, perfil, registros de autenticação e atividades, conforme a infraestrutura utilizada.

Informações sensíveis não devem ser solicitadas sem necessidade, finalidade e fundamento jurídico específicos.

## 3. Finalidades do tratamento

Os dados poderão ser utilizados, de acordo com a finalidade efetiva e a base legal aplicável, para:
1. Identificar e administrar clientes, imóveis, contratos e processos;
2. Conferir documentos e realizar cálculos administrativos e financeiros;
3. Acompanhar atividades, aprovar operações e gerar relatórios;
4. Cumprir obrigações legais ou contratuais e exercer direitos;
5. Prevenir acesso indevido, preservar registros de auditoria e responder a incidentes.

Cada operação deverá ter sua base legal documentada pelo controlador. O uso do FLOWTASK **não** implica que todos os tratamentos dependam de consentimento.

## 4. Compartilhamento e fornecedores

Dados poderão ser tratados por fornecedores de hospedagem, autenticação, armazenamento e integrações configuradas pela organização, como Cloudflare, Firebase e serviços de planilhas e arquivos conectados, **quando efetivamente empregados**.

Antes da aprovação definitiva, o controlador deverá identificar os fornecedores envolvidos, revisar contratos, verificar níveis de acesso, finalidades do compartilhamento e possíveis transferências internacionais de dados.

O FLOWTASK não autoriza, por si só, a divulgação irrestrita ou a venda de dados pessoais.

## 5. Segurança e confidencialidade

Devem ser aplicadas medidas proporcionais aos riscos para proteger confidencialidade, integridade e disponibilidade dos dados. Essas medidas incluem proteção de credenciais, controle de acesso, conexões seguras, prevenção de vazamentos, revisão de permissões, auditoria e procedimentos de recuperação, conforme a configuração real.

O repositório possui o utilitário `src/utils/secureEnvelope.ts`, destinado à criptografia autenticada de informações específicas mediante integração apropriada. A presença desse código **não prova criptografia automática de todos os registros armazenados**.

A autenticação, a autorização e os controles efetivos de acesso dependem também das configurações de backend, regras de banco de dados e serviços integrados.

## 6. Conservação, eliminação e backups

A duração do armazenamento dependerá da finalidade, obrigações legais e regulatórias, necessidade de preservação de direitos e critérios documentados de retenção.

Antes da publicação definitiva, a organização deve definir uma matriz de retenção por categoria de dado, abrangendo registros operacionais, auditoria, documentos, exportações e cópias de segurança.

A eliminação, anonimização ou bloqueio deverá observar as hipóteses legais e a capacidade técnica aplicável.

## 7. Direitos dos titulares

Os titulares podem exercer os direitos previstos na Lei nº 13.709/2018, conforme as condições legais, incluindo:
- confirmação da existência de tratamento e acesso aos dados;
- correção de informações incompletas, inexatas ou desatualizadas;
- anonimização, bloqueio ou eliminação quando cabíveis;
- portabilidade, informações sobre compartilhamento e demais direitos aplicáveis;
- oposição, revisão de decisões automatizadas e revogação de consentimento, nas hipóteses legais.

As solicitações deverão ser encaminhadas ao canal oficial do controlador, após sua divulgação. A verificação proporcional da identidade poderá ser necessária para evitar vazamento de informações.

## 8. Cookies, armazenamento local e sessões

A plataforma poderá utilizar tecnologias necessárias à autenticação e ao funcionamento da aplicação, de acordo com os serviços configurados. A organização deverá revisar e divulgar os mecanismos efetivamente utilizados e, quando cabível, oferecer controles para tecnologias não essenciais.

Este documento não afirma que exista análise comportamental ou publicidade direcionada sem a respectiva verificação técnica.

## 9. Incidentes de segurança

Suspeitas de acesso irregular, exposição, alteração ou perda indevida de dados devem ser comunicadas prontamente ao responsável designado.

Cabe ao controlador avaliar medidas de contenção, investigação, preservação de evidências e eventuais comunicações aos titulares e à Autoridade Nacional de Proteção de Dados, observando a legislação e a regulamentação aplicáveis.

## 10. Dados de crianças e adolescentes

Caso surja necessidade de tratamento de dados de crianças ou adolescentes, o controlador deverá avaliar requisitos específicos de proteção e o melhor interesse do titular, antes de habilitar a respectiva operação.

## 11. Atualizações e transparência

Alterações relevantes nesta Política deverão ser divulgadas por meios apropriados. A disponibilização do documento no aplicativo não constitui, isoladamente, mecanismo de coleta de consentimento ou registro de ciência.

## 12. Requisitos complementares de governança

- Proibir utilização particular de cadastros e transmissão a serviços externos de IA sem autorização institucional, necessidade, base legal e avaliação do fornecedor.
- Identificar origem, finalidades, categorias, bases legais, destinatários, transferências internacionais e retenção em matriz aprovada pelo controlador. A transferência internacional exige mecanismo aplicável nos termos da LGPD e da Resolução CD/ANPD nº 19/2024.
- Quando cabível, a confirmação ou acesso aos dados será disponibilizada em formato simplificado imediatamente ou em declaração completa no prazo de até 15 dias, conforme art. 19 da LGPD. Outros direitos observam suas condições e prazos próprios.
- Em incidente com risco ou dano relevante aos titulares, o controlador deverá comunicar a ANPD e os titulares em regra em até três dias úteis do conhecimento, ressalvados prazos específicos aplicáveis (Resolução CD/ANPD nº 15/2024).
- A recusa das condições de uso não elimina direitos dos titulares. A ciência deste aviso não constitui consentimento genérico. O mecanismo de acesso registra a confirmação conjunta por conta, edição e horário do servidor, se confirmada pelo Firestore.
- A aprovação exige confirmação do controlador, canais, bases legais e fluxos reais; nenhum controle meramente descrito é apresentado como implantado.

## 13. Referências

- [Lei Geral de Proteção de Dados Pessoais — Lei nº 13.709/2018](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm)
- [Direitos dos titulares — ANPD](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados-1/direito-dos-titulares)
- `SECURITY_POLICY.md` — Política de Segurança, Uso e Proteção de Informações do projeto.

**Observação:** esta minuta deve ser analisada e aprovada por responsáveis técnicos e jurídicos antes de produzir efeitos como política institucional oficial.
