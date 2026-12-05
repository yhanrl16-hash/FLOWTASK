export const knowledgeCategories = ['Ambiente profissional','Saúde e bem-estar','Comportamento organizacional','Desenvolvimento profissional','Ética e governança','Boas práticas','Dicionário corporativo'] as const;
export type KnowledgeCategory=typeof knowledgeCategories[number];
export type KnowledgeArticle={id:string;category:KnowledgeCategory;title:string;kind:'Estudo científico'|'Guia conceitual';summary:string;application:string;limitations:string;sources:readonly {label:string;url:string}[]};

export const knowledgeArticles:readonly KnowledgeArticle[]=[
 {id:'headphones',category:'Ambiente profissional',title:'Fones de ouvido no ambiente de trabalho',kind:'Estudo científico',
 summary:'Pesquisas sobre música no trabalho sugerem possíveis benefícios de humor e conforto. Experimentos com cancelamento ativo de ruído em escritórios encontraram melhora na percepção de privacidade e conforto acústico, sem ganho cognitivo demonstrado nos testes realizados.',
 application:'Considere a natureza da atividade, a preferência individual, a comunicação com colegas e a segurança. Em tarefas de leitura e linguagem, prefira silêncio ou avalie alternativas sem letras.',
 limitations:'Os estudos não justificam uma regra universal de autorização ou proibição. Resultados de testes e percepções individuais não são equivalentes à produtividade real.',
 sources:[{label:'Lesiuk (2005) · Música e desempenho no trabalho',url:'https://doi.org/10.1177/0305735605050650'},{label:'Haake (2011) · Música em escritórios',url:'https://doi.org/10.1177/1029864911398065'},{label:'Mueller et al. (2022) · Cancelamento ativo de ruído',url:'https://doi.org/10.3389/fbuil.2022.962462'},{label:'Cheah et al. (2022) · Revisão sistemática de música e cognição',url:'https://doi.org/10.1177/20592043221134392'}]},
 {id:'breaks',category:'Saúde e bem-estar',title:'Micropausas e recuperação mental',kind:'Estudo científico',
 summary:'Uma revisão sistemática com meta-análise encontrou pequenos benefícios das micropausas para vigor e redução de fadiga, sem efeito global significativo sobre desempenho.',
 application:'Planeje pausas compatíveis com a atividade e com as regras aplicáveis, sem transformar o descanso em uma meta individual.',
 limitations:'Os efeitos variam conforme o tipo de atividade e pausa; não estabelece uma duração obrigatória nem substitui orientação de saúde ocupacional.',
 sources:[{label:'Albulescu et al. (2022) · Revisão sistemática e meta-análise',url:'https://doi.org/10.1371/journal.pone.0272460'}]},
 {id:'psychological-safety',category:'Comportamento organizacional',title:'Segurança psicológica nas equipes',kind:'Estudo científico',
 summary:'Segurança psicológica é a percepção compartilhada de que a equipe permite assumir riscos interpessoais. O estudo de Edmondson com 51 equipes encontrou associação com comportamentos de aprendizagem.',
 application:'Crie espaço para perguntas, dúvidas e comunicação de erros sem humilhação, preservando responsabilidades e confidencialidade.',
 limitations:'Associação observada não garante causalidade em todos os ambientes; não é uma avaliação psicológica de colaboradores.',
 sources:[{label:'Edmondson (1999) · Psychological Safety and Learning Behavior in Work Teams',url:'https://doi.org/10.2307/2666999'}]},
 {id:'feedback',category:'Desenvolvimento profissional',title:'Feedback construtivo',kind:'Guia conceitual',summary:'Feedback é uma conversa sobre comportamentos observáveis, expectativas e possibilidades de desenvolvimento.',application:'Descreva a situação, o comportamento e seus efeitos; ouça a outra pessoa e combine próximos passos.',limitations:'Sugestão educativa, não roteiro obrigatório nem avaliação individual.',sources:[]},
 {id:'ethics',category:'Ética e governança',title:'Confidencialidade e responsabilidade profissional',kind:'Guia conceitual',summary:'Informações internas devem ser tratadas de acordo com a finalidade, a necessidade de acesso e as regras aplicáveis.',application:'Evite compartilhar informações de terceiros sem autorização; utilize os canais institucionais.',limitations:'Este guia não substitui a política interna, o encarregado de dados ou orientação jurídica.',sources:[]},
 {id:'communication',category:'Boas práticas',title:'Comunicação e acordos de convivência',kind:'Guia conceitual',summary:'Acordos de convivência tornam explícitas as expectativas de disponibilidade, respeito e comunicação.',application:'Combine sinais de disponibilidade, canais para urgências e períodos de concentração sem impor preferências pessoais.',limitations:'Proposta para discussão, não norma institucional aprovada.',sources:[]},
 {id:'glossary',category:'Dicionário corporativo',title:'Autonomia, cultura e segurança psicológica',kind:'Guia conceitual',summary:'Autonomia: margem de decisão dentro das responsabilidades. Cultura organizacional: valores e práticas compartilhados. Segurança psicológica: percepção de que é possível falar e perguntar sem humilhação.',application:'Use os conceitos para compreender o ambiente profissional e discutir melhorias.',limitations:'Definições introdutórias, não instrumentos de diagnóstico.',sources:[{label:'Edmondson (1999) · Segurança psicológica',url:'https://doi.org/10.2307/2666999'}]},
];
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').trim();
export function filterKnowledge(query:string,category:KnowledgeCategory|'all',studiesOnly=false){
 const tokens=normalize(query).split(/\s+/).filter(Boolean);
 return knowledgeArticles.filter(article=>(category==='all'||article.category===category)&&(!studiesOnly||article.kind==='Estudo científico')&&tokens.every(token=>normalize([article.title,article.category,article.summary,article.application,article.limitations,...article.sources.map(source=>source.label)].join(' ')).includes(token)));
}
