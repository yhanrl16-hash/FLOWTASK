import React from 'react';

const sections = [
  {
    title: '1. Segurança da informação e acesso',
    paragraphs: [
      'O FLOWTASK destina-se ao gerenciamento de processos e informações operacionais. O acesso aos dados e às funcionalidades restritas deve ocorrer exclusivamente por usuários autorizados, observando os perfis de permissão definidos pela administração.',
      'É vedado compartilhar credenciais, tentar contornar controles de acesso, utilizar sessões de terceiros ou explorar vulnerabilidades. Suspeitas de incidentes devem ser comunicadas ao administrador responsável.',
    ],
  },
  {
    title: '2. Proteção de dados pessoais e confidencialidade',
    paragraphs: [
      'Dados cadastrais, financeiros, contratuais e documentos de clientes devem ser utilizados somente para finalidades profissionais legítimas, observando a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018) e as orientações da organização responsável pelo tratamento.',
      'Não é permitido extrair, compartilhar, divulgar ou reutilizar dados de clientes fora das finalidades autorizadas. Exportações, relatórios e cópias devem ser armazenados e transmitidos por meios aprovados.',
    ],
  },
  {
    title: '3. Reprodução, replicação e propriedade intelectual',
    paragraphs: [
      'A identidade visual, os textos, os elementos originais, a documentação e o código do FLOWTASK estão sujeitos aos direitos dos respectivos titulares e às licenças aplicáveis. A reprodução, clonagem, redistribuição, comercialização ou publicação de versões derivadas exige o cumprimento dessas licenças e, quando aplicável, autorização do titular.',
      'A disponibilização da interface na internet não constitui autorização automática para copiar o sistema, acessar integrações privadas ou utilizar dados protegidos. As licenças de bibliotecas e componentes de terceiros permanecem válidas.',
    ],
  },
  {
    title: '4. Criptografia, integridade e responsabilidade',
    paragraphs: [
      'O projeto dispõe de um utilitário de criptografia autenticada AES-256-GCM para uso específico mediante integração. O tráfego publicado deve utilizar HTTPS/TLS; segredos e verificações de autorização devem permanecer protegidos no servidor.',
      'A presença deste termo ou do arquivo de criptografia não significa que todos os dados já estejam criptografados, nem impede tecnicamente a cópia dos arquivos públicos da interface. Os controles de segurança precisam ser configurados e testados em cada serviço utilizado.',
    ],
  },
];

export const AboutAppView: React.FC = () => (
  <main className="mx-auto max-w-4xl space-y-5">
    <header className="rounded-xl border bg-white p-6">
      <h1 className="text-2xl font-extrabold text-blue-950">Sobre o FLOWTASK</h1>
      <p className="mt-3 text-sm text-slate-600">Sistema de gestão de processos de distrato imobiliário, cancelamentos administrativos, acordos jurídicos, conferências e acompanhamento operacional.</p>
    </header>
    <section className="rounded-xl border bg-white p-6 space-y-3">
      <h2 className="text-lg font-bold text-blue-950">Autoria e créditos</h2>
      <p className="text-sm text-slate-700"><strong>FLOWTASK | Sistema Inteligente de Gestão de Processos</strong></p>
      <p className="text-sm text-slate-700">O FLOWTASK é um sistema idealizado e desenvolvido por <strong>Yhan Lopes</strong>, com apoio de ferramentas de Inteligência Artificial (IA) no planejamento, desenvolvimento, aprimoramento e implementação de funcionalidades.</p>
      <p className="text-sm text-slate-700"><strong>Idealização, concepção funcional e regras de negócio:</strong> Yhan Lopes.</p>
      <p className="text-sm text-slate-700"><strong>Desenvolvimento e implementação:</strong> Yhan Lopes, com assistência de Inteligência Artificial. <strong>Apoio tecnológico:</strong> ChatGPT, da OpenAI.</p>
      <p className="text-sm text-slate-700">A utilização de Inteligência Artificial como ferramenta de apoio não implica, por si só, transferência da autoria humana do projeto para a tecnologia utilizada.</p>
      <p className="text-xs text-slate-500">© 2026 Yhan Lopes. Direitos reservados sobre os elementos de sua titularidade, respeitadas as licenças aplicáveis.</p>
    </section>
    <section className="rounded-xl border border-indigo-200 bg-white p-6 space-y-4">
      <div>
        <h2 className="text-lg font-bold text-blue-950">Termo de Política de Segurança, Proteção de Dados e Reprodução</h2>
        <p className="mt-2 text-sm text-slate-600">Diretrizes de uso responsável do FLOWTASK publicado online. Este texto não substitui a política interna aprovada, uma licença de software ou orientação jurídica especializada.</p>
      </div>
      {sections.map(section => (
        <article key={section.title} className="border-t border-slate-200 pt-4 space-y-2">
          <h3 className="text-sm font-bold text-indigo-900">{section.title}</h3>
          {section.paragraphs.map(paragraph => <p key={paragraph} className="text-sm leading-6 text-slate-700">{paragraph}</p>)}
        </article>
      ))}
      <div className="border-t border-slate-200 pt-4">
        <h3 className="text-sm font-bold text-indigo-900">5. Ciência e disposições gerais</h3>
        <p className="mt-2 text-sm leading-6 text-slate-700">O uso do sistema deve observar as normas internas, as permissões concedidas e a legislação vigente. Esta política pode ser atualizada pelo responsável pelo projeto, mediante comunicação apropriada aos usuários.</p>
        <p className="mt-2 text-xs text-slate-500">Documento de referência: SECURITY_POLICY.md, disponível no repositório do projeto. A inclusão deste termo não equivale a um mecanismo de aceite eletrônico.</p>
      </div>
    </section>
  </main>
);
