import {jsPDF} from 'jspdf';
import {APP_VERSION} from '../services/releaseNotes';

export const INPI_REGISTRATION_URL='https://www.gov.br/pt-br/servicos/solicitar-o-registro-de-programa-de-computador';
export const SOFTWARE_LAW_URL='https://www.planalto.gov.br/ccivil_03/leis/l9609.htm';
export const AUTHORSHIP_DOCUMENTS=[
 {id:'authorship',title:'Declaração de autoria, concepção e desenvolvimento',filename:'FLOWTASK_Declaracao_de_Autoria.pdf',description:'Identificação do idealizador e registro de suas contribuições, para revisão e assinatura.'},
 {id:'memorial',title:'Memorial descritivo de software',filename:'FLOWTASK_Memorial_Descritivo.pdf',description:'Descrição institucional da finalidade, arquitetura, funcionalidades e evolução documentada.'},
] as const;
export type AuthorshipDocumentId=typeof AUTHORSHIP_DOCUMENTS[number]['id'];
type Section={heading:string;paragraphs:string[]};
const declaration:Section[]=[
 {heading:'01. Identificação e objeto',paragraphs:['Eu, Yhan Lopes, declaro, para os fins cabíveis e sob minha responsabilidade após assinatura, minha atuação na idealização e concepção funcional do FLOWTASK, plataforma de gestão de distratos, cancelamentos administrativos, acordos jurídicos e demais processos operacionais.']},
 {heading:'02. Contribuições e desenvolvimento',paragraphs:['Minha contribuição compreende a definição da proposta funcional, organização de fluxos de trabalho, requisitos, critérios operacionais, estruturas de acompanhamento e direcionamento das melhorias do sistema. O desenvolvimento e o aprimoramento contam com auxílio de ferramentas de inteligência artificial, incluindo o ChatGPT, da OpenAI, além de componentes e serviços de terceiros.']},
 {heading:'03. Direitos e limites da declaração',paragraphs:['Esta declaração identifica contribuições de concepção e desenvolvimento, sem afirmar titularidade patrimonial exclusiva. São ressalvados contratos, vínculos profissionais, direitos de terceiros e licenças aplicáveis, inclusive o disposto no artigo 4º da Lei nº 9.609/1998.','A declaração possui natureza particular e institucional. Não constitui registro do INPI, certificação por autoridade pública, cessão de direitos ou prova conclusiva de titularidade. Sua formalização depende de revisão e assinatura pelo declarante.']},
];
const memorial:Section[]=[
 {heading:'01. Identificação e finalidade',paragraphs:['FLOWTASK é uma plataforma de gestão de processos administrativos, com foco em distratos, cancelamentos administrativos, acordos jurídicos e demais processos operacionais. Idealização e concepção funcional: Yhan Lopes, conforme identificação institucional do sistema.']},
 {heading:'02. Escopo funcional',paragraphs:['Cadastro e acompanhamento de processos; etapas, responsáveis, prioridades e prazos; revisão e pendências; aprovações; controle de pagamentos e parcelas; arquivo e remessas; relatórios, comentários e histórico de alterações.','O ambiente também reúne configurações de identidade, navegação e aparência, bem como painéis de acompanhamento e recursos de integração. A disponibilidade efetiva dos recursos depende da versão e das permissões concedidas.']},
 {heading:'03. Arquitetura e tecnologias',paragraphs:['Interface web desenvolvida com React, TypeScript e Vite. Firebase Authentication e Firestore compõem a infraestrutura de autenticação e armazenamento compartilhado. A publicação utiliza Cloudflare, e há integração com serviços de planilhas. O código-fonte é mantido em repositório versionado.','Esta descrição não inclui credenciais, dados de clientes, detalhes de infraestrutura restrita ou uma cópia do código-fonte.']},
 {heading:'04. Evolução e manutenção',paragraphs:['O desenvolvimento e aprimoramento utilizam ferramentas de inteligência artificial, incluindo o ChatGPT, da OpenAI. A evolução é documentada em histórico de versões e alterações técnicas. Os métodos Castelo de Cartas, Âncora e Corrente orientam a análise de dependências, preservação de correções e consistência entre módulos.','A versão indicada corresponde à versão declarada pelo aplicativo. O presente memorial não certifica a integridade do código-fonte, a execução de testes ou a situação de publicação de cada funcionalidade.']},
 {heading:'05. Titularidade e documentação complementar',paragraphs:['Devem ser preservados contratos, licenças de terceiros, registros de contribuições e demais evidências pertinentes. A autoria intelectual e a titularidade patrimonial devem ser verificadas separadamente, considerando a Lei nº 9.609/1998 e os vínculos aplicáveis.','Este memorial institucional não substitui o registro de programa de computador perante o INPI, nem a Declaração de Veracidade específica exigida no procedimento de registro.']},
];

export function buildAuthorshipDocument(id:AuthorshipDocumentId,issuedAt:Date=new Date()):jsPDF{
 const info=AUTHORSHIP_DOCUMENTS.find(item=>item.id===id);
 if(!info)throw new Error('Documento institucional desconhecido.');
 const doc=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true});
 const w=doc.internal.pageSize.getWidth(),h=doc.internal.pageSize.getHeight(),margin=20,bodyWidth=w-2*margin;
 const date=issuedAt.toLocaleDateString('pt-BR',{timeZone:'America/Araguaina'});
 const sections=id==='authorship'?declaration:memorial;
 doc.setProperties({title:info.title+' - FLOWTASK',subject:'Documento institucional particular',creator:'FLOWTASK',author:'FLOWTASK'});
 let y=0;
 const header=()=>{
  doc.setFillColor(15,29,48);doc.rect(0,0,w,29,'F');
  doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(20);doc.text('FLOWTASK',margin,13);
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('DOCUMENTAÇÃO INSTITUCIONAL',margin,21);
  doc.setDrawColor(18,151,150);doc.setLineWidth(1);doc.line(margin,33,w-margin,33);
  y=43;
 };
 const ensure=(height:number)=>{if(y+height>h-23){doc.addPage();header();}};
 const paragraph=(value:string)=>{doc.setFont('helvetica','normal');doc.setFontSize(10);const lines=doc.splitTextToSize(value,bodyWidth) as string[];for(const line of lines){ensure(5);doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(40,51,65);doc.text(line,margin,y);y+=5;}y+=3;};
 header();
 doc.setTextColor(15,29,48);doc.setFont('helvetica','bold');doc.setFontSize(15);
 const titles=doc.splitTextToSize(info.title.toLocaleUpperCase('pt-BR'),bodyWidth) as string[];
 doc.text(titles,margin,y);y+=titles.length*7+3;
 doc.setFontSize(10);doc.setFont('helvetica','normal');doc.setTextColor(72,88,107);
 doc.text('Idealização: Yhan Lopes  |  Versão do aplicativo: '+APP_VERSION,margin,y);y+=6;
 doc.text('Emissão: '+date+'  |  '+(id==='authorship'?'Minuta não assinada':'Memorial institucional'),margin,y);y+=10;
 for(const section of sections){
  ensure(22);doc.setFont('helvetica','bold');doc.setFontSize(11);doc.setTextColor(11,100,105);doc.text(section.heading,margin,y);y+=7;
  section.paragraphs.forEach(paragraph);y+=3;
 }
 if(id==='authorship'){
  ensure(27);y+=12;doc.setDrawColor(72,88,107);doc.setLineWidth(.25);doc.line(margin,y,w-margin,y);y+=5;
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(15,29,48);doc.text('Yhan Lopes - Declarante',margin,y);y+=5;
  doc.setFont('helvetica','normal');doc.setFontSize(9);doc.text('Assinatura a ser realizada após revisão do documento.',margin,y);
 }
 const n=doc.getNumberOfPages();
 for(let p=1;p<=n;p++){doc.setPage(p);doc.setDrawColor(203,213,225);doc.setLineWidth(.2);doc.line(margin,h-18,w-margin,h-18);doc.setTextColor(72,88,107);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.text('Documento particular - não emitido pelo INPI',margin,h-12);doc.text(p+' / '+n,w-margin,h-12,{align:'right'});}
 return doc;
}
export function downloadAuthorshipDocument(id:AuthorshipDocumentId){
 const info=AUTHORSHIP_DOCUMENTS.find(item=>item.id===id);
 if(!info)throw new Error('Documento institucional desconhecido.');
 buildAuthorshipDocument(id).save(info.filename);
}
