import type {NavView,WorkspaceItem} from '../components/Sidebar';
import {PARAMETER_SECTIONS,type ParameterSection} from '../components/ConfigurationParametersView';
import {SIMULATION_TABS,isSimulationView,type SimulationTab} from './simulationNavigation';

export type NavigationHeading={section:string;parent?:string;title:string;description:string};
const views:Partial<Record<NavView,NavigationHeading>>={
 dashboard:{section:'Início',title:'Dashboard',description:'Visão geral dos processos e das atividades.'},
 all_tasks:{section:'Processos',title:'Todos os processos',description:'Cadastro e acompanhamento dos processos registrados.'},
 my_tasks:{section:'Processos',title:'Minhas Tarefas',description:'Processos pendentes atribuídos a você.'},
 correction:{section:'Processos em Correção',title:'Processos em correção',description:'Regularização, reconferência e histórico de devoluções.'},
 overdue:{section:'Processos',title:'Processos Vencidos',description:'Acompanhamento dos prazos e das etapas com SLA vencido.'},
 conference:{section:'Processos em conferência',title:'Processos em conferência',description:'Acompanhe os processos na etapa de conferência.'},
 approvals:{section:'Aprovação',title:'Aprovação',description:'Acompanhe os processos pendentes de envio, enviados e aprovados.'},
 payments:{section:'Fluxo operacional',title:'Controle de Pagamento',description:'Acompanhamento dos processos e pagamentos.'},
 completed:{section:'Processos',title:'Concluídos',description:'Acompanhamento de processos concluídos.'},
 archive:{section:'Fluxo operacional',title:'Arquivo',description:'Consulta ao arquivo unificado dos processos.'},
 calendar:{section:'Workspace',title:'Calendário',description:'Compromissos e eventos operacionais.'},
 flowcharts:{section:'Workspace',title:'Fluxogramas',description:'Visualização dos fluxos de processos.'},
 reports:{section:'Relatórios',title:'Relatórios',description:'Consultas e relatórios do FLOWTASK.'},
 audit:{section:'Configurações',title:'Auditoria',description:'Eventos e registros de auditoria.'},
 about:{section:'Configurações',title:'Sobre o FLOWTASK',description:'Informações e termos do sistema.'},
};
const settingsLabels:Record<string,string>={
 general:'Configurações gerais',appearance:'Design Studio',navigation:'Navigation Studio',
 preferences:'Preferências administrativas',report_templates:'Modelos de relatórios',
 accounts:'Usuários e departamentos',rules:'Regras e cálculos',
 stages:'Etapas dos processos',audit:'Auditoria',imports:'Importação de dados',
 advanced:'Cadastros, modelos e integrações',
};
export function resolveNavigationHeading(
 view:NavView,
 options:{dashboardTab?:'overview'|'reports'|'intelligence'|'automation';processTab?:'list'|'queue';overdueTab?:'list'|'risk';calendarTab?:WorkspaceItem;simulationTab?:SimulationTab;settingsTab?:string;parameterSection?:ParameterSection}={}
):NavigationHeading{
 if(view==='dashboard'&&options.dashboardTab==='intelligence')
  return {section:'Dashboard',title:'Analytics avançado',description:'Indicadores históricos de qualidade, retrabalho, aprovação e SLA.'};
 if(view==='dashboard'&&options.dashboardTab==='automation')return {section:'Dashboard',title:'Automações',description:'Regras pessoais de destaque e sinalização operacional.'};
 if(view==='all_tasks'&&options.processTab==='queue')return {section:'Processos',parent:'Todos os processos',title:'Fila inteligente',description:'Ordem sugerida de trabalho e previsão de conclusão.'};
 if(view==='overdue'&&options.overdueTab==='risk')return {section:'Processos',parent:'Processos Vencidos',title:'Flow Risk',description:'Riscos dos processos ativos, inclusive antes do vencimento.'};
 if(view==='dashboard'&&options.dashboardTab==='reports')
  return {section:'Dashboard',title:'Relatórios e gráficos',description:'Indicadores operacionais, gráficos, análises e exportações dos processos.'};
 if(view==='reports')return {section:'Dashboard',title:'Relatórios e gráficos',description:'Indicadores operacionais e relatórios do FLOWTASK.'};
 if(view==='calendar'&&options.calendarTab==='finance')
  return {section:'Workspace',title:'Informações',description:'Dados cadastrais de empresas e obras, responsáveis financeiros e coordenação de Contas a Pagar.'};
 if(view==='calendar'&&options.calendarTab==='knowledge')
  return {section:'Workspace',title:'FlowKnowledge',description:'Central de conhecimento, ciência e desenvolvimento profissional.'};
 if(view==='calendar'&&options.calendarTab==='notes')
  return {section:'Workspace',title:'Notas',description:'Anotações e registros compartilhados.'};
 if(isSimulationView(view)){
  const active=view==='comment_generator'?'comments':view==='installment_maintenance'?'installments':options.simulationTab||'comments';
  const tab=SIMULATION_TABS.find(item=>item.id===active);
  return {section:'Workspace',parent:'Simulação',title:tab?.label||'Simulação',description:'Ferramentas de simulação do FLOWTASK.'};
 }
 if(['advanced_settings','rules_config','accounts','stage_config'].includes(view)){
  const tab=view==='accounts'?'accounts':view==='rules_config'?'rules':view==='stage_config'?'stages':options.settingsTab||'parameters';
  const id=tab==='parameters'?options.parameterSection||'advanced':tab;
  const selected=PARAMETER_SECTIONS.find(item=>item.id===id);
  return {section:'Configurações',title:selected?.title||settingsLabels[id]||'Parâmetros',description:'Central de Configurações do FLOWTASK.'};
 }
 if(view.startsWith('category:')){
  let category=view.slice('category:'.length);
  try{category=decodeURIComponent(category);}catch{/* Preservar o texto original em identificador legado. */}
  return {section:'Processos',title:category||'Categoria de processos',description:'Processos agrupados conforme a configuração de etapas.'};
 }
 return views[view]||{section:'FLOWTASK',title:'Processos',description:'Navegação do sistema.'};
}
