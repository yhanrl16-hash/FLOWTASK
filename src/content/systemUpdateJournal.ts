/** Registro sanitizado de recuperação: cada PR aparece somente uma vez.
 * Não equivale à confirmação de deploy ou de testes de todas as alterações. */
export type SystemUpdate={id:string;pr:number;title:string;date:string;includedInBuild:boolean};
export const RECOVERED_UPDATES:readonly SystemUpdate[]=[
 {id:'pr:837',pr:837,title:'Previsão de e-mails antes da janela de dez dias',date:'2026-12-31',includedInBuild:false},
 {id:'pr:836',pr:836,title:'Menu completo no celular com a barra do computador preservada',date:'2026-12-31',includedInBuild:false},
 {id:'pr:835',pr:835,title:'E-mails programados e limpeza reversível do histórico',date:'2026-12-31',includedInBuild:false},
 {id:'pr:834',pr:834,title:'Desempenho da lista de processos, sincronização, relógio e abertura de telas',date:'2026-12-31',includedInBuild:false},
 {id:'pr:833',pr:833,title:'Workspace com programação de e-mails judiciais, seleção e histórico',date:'2026-12-31',includedInBuild:false},
 {id:'pr:832',pr:832,title:'Agenda judicial simplificada com atalho de dez minutos e confirmação da seleção',date:'2026-12-31',includedInBuild:false},
 {id:'pr:831',pr:831,title:'Motivo do bloqueio e preservação da seleção na agenda judicial',date:'2026-12-31',includedInBuild:false},
 {id:'pr:830',pr:830,title:'Programação única de parcelas judiciais selecionadas em qualquer prazo',date:'2026-12-30',includedInBuild:false},
 {id:'pr:829',pr:829,title:'Confirmação em verde das parcelas na fila de envio judicial',date:'2026-12-30',includedInBuild:false},
 {id:'pr:812',pr:812,title:'Alerta de caminho pendente na aba Documentos',date:'2026-12-23',includedInBuild:false},
 {id:'pr:732',pr:732,title:'Remoção dos vínculos e da integração Zoho',date:'2026-12-10',includedInBuild:true},
 {id:'pr:733',pr:733,title:'Workspace: informações de empresas e responsáveis financeiros',date:'2026-12-10',includedInBuild:true},
 {id:'pr:734',pr:734,title:'Salvamento de comentários sem duplicidade e filtros recolhíveis',date:'2026-12-10',includedInBuild:true},
 {id:'pr:735',pr:735,title:'Correção de compilação após remoção do Zoho',date:'2026-12-10',includedInBuild:true},
 {id:'pr:736',pr:736,title:'Seleção de IPTU, taxas e demais lançamentos no gerador de comentários',date:'2026-12-10',includedInBuild:true},
 {id:'pr:737',pr:737,title:'Distribuição compacta dos campos do gerador de comentários',date:'2026-12-10',includedInBuild:true},
 {id:'pr:738',pr:738,title:'Correção do destaque de vistoria em processos concluídos',date:'2026-12-10',includedInBuild:true},
 {id:'pr:739',pr:739,title:'Persistência dos responsáveis financeiros e correção das regras Firestore',date:'2026-12-10',includedInBuild:true},
 {id:'pr:740',pr:740,title:'Correção de falsos conflitos ao salvar textos e pagamentos',date:'2026-12-10',includedInBuild:true},
 {id:'pr:741',pr:741,title:'Histórico único de atualizações e tempo médio de conclusão',date:'2026-12-10',includedInBuild:false},
 {id:'pr:742',pr:742,title:'Calculadora monetária em janela visível com fundo sólido',date:'2026-12-10',includedInBuild:false},
 {id:'pr:743',pr:743,title:'Custas de IPTU com edição de valor no painel de custas administrativas',date:'2026-12-10',includedInBuild:false},
 {id:'pr:744',pr:744,title:'FlowTax: composição de custas, abas coloridas e importação para o processo',date:'2026-12-10',includedInBuild:false},
 {id:'pr:745',pr:745,title:'Cancelamento ADM: menus suspensos, recolhidos e expansíveis',date:'2026-12-10',includedInBuild:false},
 {id:'pr:746',pr:746,title:'Custas de IPTU separadas do proporcional e da taxa administrativa',date:'2026-12-10',includedInBuild:false},
 {id:'pr:749',pr:749,title:'Dashboard: continuidade da rolagem e otimização gráfica',date:'2026-12-11',includedInBuild:false},
 {id:'pr:750',pr:750,title:'Pendências de exportação, ID integral e notas amplas sem novos bloqueios após aprovação',date:'2026-12-11',includedInBuild:false},
 {id:'pr:751',pr:751,title:'Bloqueios cadastrais: dispensa de pendência após aprovação efetiva',date:'2026-12-11',includedInBuild:false},
 {id:'pr:753',pr:753,title:'Exportação: CHAVE automática, campos opcionais, zeros e referência única de pagamento',date:'2026-12-11',includedInBuild:false},
 {id:'pr:752',pr:752,title:'FLOWREPORT: seleção de informações na exportação individual',date:'2026-12-11',includedInBuild:false},
 {id:'pr:754',pr:754,title:'Pendências de exportação: preenchimento direto nas fontes do processo',date:'2026-12-11',includedInBuild:false},
 {id:'pr:755',pr:755,title:'Temas sazonais exclusivos do ambiente autenticado',date:'2026-12-12',includedInBuild:false},
 {id:'pr:756',pr:756,title:'Globo holográfico ao lado do formulário de login',date:'2026-12-12',includedInBuild:false},
 {id:'pr:757',pr:757,title:'Relatórios PDF compactos com melhor aproveitamento de página',date:'2026-12-12',includedInBuild:false},
 {id:'pr:763',pr:763,title:'Exportação: dispensa de vistoria, benfeitoria, aprovação e distratos zerados',date:'2026-12-14',includedInBuild:false},
 {id:'pr:778',pr:778,title:'Dashboard como página inicial após abertura e recarga',date:'2026-12-17',includedInBuild:false},
 {id:'pr:779',pr:779,title:'Exportação diária XLSX para pasta local com substituição do arquivo',date:'2026-12-18',includedInBuild:false},
 {id:'pr:780',pr:780,title:'Agenda com número do processo no início do título, etapa e prioridade',date:'2026-12-19',includedInBuild:false},
 {id:'pr:787',pr:787,title:'Venda SPE como modalidade padrão dos processos',date:'2026-12-21',includedInBuild:false},
 {id:'pr:781',pr:781,title:'Emblemas por tipo de processo na lista e no detalhe',date:'2026-12-21',includedInBuild:false},
 {id:'pr:782',pr:782,title:'Cores distintas para percentual, desconto e saldo de retenções',date:'2026-12-21',includedInBuild:false},
 {id:'pr:783',pr:783,title:'Nota automática dos processos em correção com pendências identificadas',date:'2026-12-21',includedInBuild:false},
 {id:'pr:786',pr:786,title:'Filtro por tipo de distrato, altura integral e aprovação sem caminho',date:'2026-12-21',includedInBuild:false},
 {id:'pr:784',pr:784,title:'Notas automáticas por aba e usuário de cadastro',date:'2026-12-21',includedInBuild:false},
 {id:'pr:785',pr:785,title:'Bloqueios cadastrais exclusivos da obra B1',date:'2026-12-21',includedInBuild:false},
 {id:'pr:788',pr:788,title:'Notas de correção sem caminho da pasta',date:'2026-12-21',includedInBuild:false},
 {id:'pr:789',pr:789,title:'Comentários oficiais: débitos da empresa sem soma',date:'2026-12-21',includedInBuild:false},
 {id:'pr:790',pr:790,title:'Dashboard: encaminhamentos para aprovação por dia',date:'2026-12-21',includedInBuild:false},
 {id:'pr:791',pr:791,title:'Nota de pendências gerais de volta à Central de Notas',date:'2026-12-21',includedInBuild:false},
 {id:'pr:792',pr:792,title:'Otimização da janela de cadastro e verificação de duplicidades',date:'2026-12-21',includedInBuild:false},
 {id:'pr:793',pr:793,title:'Acordo jurídico: Tela de Aditivo independente e Excel por processo',date:'2026-12-21',includedInBuild:false},
 {id:'pr:803',pr:803,title:'Notas de pendentes de aprovação: caminho do processo em vez do usuário',date:'2026-12-22',includedInBuild:false},
 {id:'pr:807',pr:807,title:'Notas de conferência, correção e aprovação na Central e nas abas correspondentes',date:'2026-12-22',includedInBuild:false},
 {id:'pr:808',pr:808,title:'Notas automáticas exclusivas do Workspace e listas sem cartões laterais',date:'2026-12-22',includedInBuild:false},
 {id:'pr:809',pr:809,title:'Correção da abertura do FLOWTASK quando o cache local excede a quota',date:'2026-12-22',includedInBuild:false},
 {id:'pr:810',pr:810,title:'Recuperação de versão atual na falha de armazenamento e validação cadastral',date:'2026-12-22',includedInBuild:false},
 {id:'pr:814',pr:814,title:'Alertas judiciais por parcela sem número de pagamento com CC, CCO e envio de teste',date:'2026-12-30',includedInBuild:false},
 {id:'pr:815',pr:815,title:'Publicação separada do painel judicial e diagnóstico de acesso',date:'2026-12-30',includedInBuild:false},
 {id:'pr:816',pr:816,title:'Alertas judiciais pelo Gmail com teste, cópias e controle da cota no Apps Script',date:'2026-12-30',includedInBuild:false},
 {id:'pr:817',pr:817,title:'Correção da sintaxe do Código.gs exportado para o Gmail',date:'2026-12-30',includedInBuild:false},
 {id:'pr:818',pr:818,title:'Carregamento do painel Gmail após atualizações do Flowtask',date:'2026-12-30',includedInBuild:false},
 {id:'pr:819',pr:819,title:'Copyright nos e-mails de teste e nos alertas judiciais',date:'2026-12-30',includedInBuild:false},
 {id:'pr:820',pr:820,title:'Remetente institucional verificado para alertas judiciais pelo Gmail',date:'2026-12-30',includedInBuild:false},
 {id:'pr:821',pr:821,title:'Aviso Não Responda e endereço dedicado para respostas aos alertas',date:'2026-12-30',includedInBuild:false},
 {id:'pr:822',pr:822,title:'Aviso judicial da primeira parcela com orientação para a Planilha do Zoho Mail',date:'2026-12-30',includedInBuild:false},
 {id:'pr:823',pr:823,title:'Agenda por minuto, prévia e envio agrupado de alertas judiciais em até dez dias',date:'2026-12-30',includedInBuild:false},
 {id:'pr:824',pr:824,title:'Consulta de acordos por prazo e aprovação com teste de dados reais selecionados',date:'2026-12-30',includedInBuild:false},
 {id:'pr:825',pr:825,title:'Validação de acentos e motivo do cancelamento no teste real de e-mail',date:'2026-12-30',includedInBuild:false},
 {id:'pr:826',pr:826,title:'Mesmo corpo de e-mail nos testes e nos avisos oficiais de pagamentos judiciais',date:'2026-12-30',includedInBuild:false},
 {id:'pr:827',pr:827,title:'Envio manual de acordos por seleção em qualquer prazo e dias até cada pagamento',date:'2026-12-30',includedInBuild:false},
 {id:'pr:828',pr:828,title:'Acordos sem número de pagamento na programação e identificação de cada imóvel nos e-mails',date:'2026-12-30',includedInBuild:false},
];
type HistoryEntry={number:number;title:string;state:string;base:string;mergedAt:string|null};
export type BuildUpdate={pr:number;date:string};
export function mergeSystemUpdates(history:readonly HistoryEntry[],built:readonly BuildUpdate[],recovered:readonly SystemUpdate[]=RECOVERED_UPDATES):SystemUpdate[]{
 const rows=new Map<number,SystemUpdate>();
 for(const update of recovered)rows.set(update.pr,update);
 for(const item of built){
  if(!Number.isSafeInteger(item.pr)||item.pr<=0)continue;
  const prior=rows.get(item.pr);
  rows.set(item.pr,{id:'pr:'+item.pr,pr:item.pr,title:prior?.title||'Atualização integrada — PR #'+item.pr,date:prior?.date||item.date,includedInBuild:true});
 }
 for(const item of history){
  if(item.state!=='merged'||item.base!=='main'||!Number.isSafeInteger(item.number)||item.number<=0)continue;
  const prior=rows.get(item.number);
  rows.set(item.number,{id:'pr:'+item.number,pr:item.number,title:prior?.title&&prior.title!=='Atualização integrada — PR #'+item.number?prior.title:item.title||prior?.title||'Atualização integrada',date:item.mergedAt||prior?.date||'',includedInBuild:prior?.includedInBuild??false});
 }
 return [...rows.values()].sort((a,b)=>(Date.parse(b.date)||0)-(Date.parse(a.date)||0)||b.pr-a.pr);
}
