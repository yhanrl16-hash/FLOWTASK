import type {SimulationTab} from './simulationNavigation';
import type { NavView } from '../components/Sidebar';

// Only fixed section/action codes are shared. Never include client data or form values.
export const PRESENCE_LOCATIONS = {
  dashboard: 'Dashboard',
  calendar: 'Calendário',
  flowcharts: 'Fluxogramas',
  all_tasks: 'Processos',
  my_tasks: 'Minhas tarefas',
  correction:'Processos em correção',
  overdue: 'Processos vencidos',
  conference: 'Processos em conferência',
  approvals: 'Aprovação',
  payments: 'Controle de pagamento',
  completed: 'Finalizados',
  reports: 'Relatórios',
  installment_maintenance: 'Manutenção de parcelas',
  comment_generator: 'Gerador de comentários',
  audit: 'Auditoria',
  about: 'Sobre o FLOWTASK',
  settings_general: 'Configurações · Geral',
  settings_navigation:'Configurações · Navigation Studio',
  settings_appearance: 'Configurações · Aparência e cores',
  settings_preferences: 'Configurações · Preferências administrativas',
  settings_report_templates: 'Configurações · Modelos de relatórios',
  settings_accounts: 'Configurações · Usuários e departamentos',
  settings_rules: 'Regras e cálculos / Simulador',
  settings_stages: 'Configurações · Etapas dos processos',
  settings_audit: 'Configurações · Auditoria',
  settings_imports: 'Configurações · Importação de dados',
  task_view: 'Visualizando processo',
  task_edit: 'Editando processo',
  task_create: 'Criando processo',
  task_stage: 'Alterando etapa de processo',
  task_transfer: 'Transferindo processo',
  stage_manager: 'Gerenciando etapas',
  google_sheets: 'Google Sheets',
} as const;

export type PresenceLocation = keyof typeof PRESENCE_LOCATIONS;
export type PresenceSettingsTab = 'navigation' | 'appearance' | 'general' | 'preferences' | 'report_templates' | 'accounts' | 'rules' | 'stages' | 'audit' | 'imports';

export function isPresenceLocation(value: unknown): value is PresenceLocation {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PRESENCE_LOCATIONS, value);
}

export function presenceLocationLabel(value: unknown): string {
  return isPresenceLocation(value) ? PRESENCE_LOCATIONS[value] : 'Localização não informada';
}

export function resolvePresenceLocation(state: {
  currentView: NavView;
  settingsTab: PresenceSettingsTab;
  simulationTab?:SimulationTab;
  showGoogleSheetsModal?: boolean;
  showStageManagerModal?: boolean;
  showNewTaskModal?: boolean;
  editingTask?: boolean;
  transferringTask?: boolean;
  changingStage?: boolean;
  viewingTask?: boolean;
}): PresenceLocation {
  // Follow the modal stacking order in App: the last rendered modal is on top.
  if (state.showGoogleSheetsModal) return 'google_sheets';
  if (state.showStageManagerModal) return 'stage_manager';
  if (state.transferringTask) return 'task_transfer';
  if (state.changingStage) return 'task_stage';
  if (state.editingTask) return 'task_edit';
  if (state.showNewTaskModal) return 'task_create';
  if (state.viewingTask) return 'task_view';
  if(state.currentView==='simulation')return state.simulationTab==='installments'?'installment_maintenance':(state.simulationTab==='realtime'||state.simulationTab==='taxes')?'settings_rules':'comment_generator';
  if (['advanced_settings', 'accounts', 'rules_config', 'stage_config'].includes(state.currentView)) {
    const location = `settings_${state.settingsTab}`;
    return isPresenceLocation(location) ? location : 'settings_general';
  }
  return isPresenceLocation(state.currentView) ? state.currentView : 'dashboard';
}
