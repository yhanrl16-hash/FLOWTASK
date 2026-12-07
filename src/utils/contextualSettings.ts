import type {NavView,WorkspaceItem} from '../components/Sidebar';
import type {ParameterSection} from '../components/ConfigurationParametersView';

/**
 * Contextual shortcuts to the single existing settings editors.
 * Never clones settings data or relaxes an editor's authorization.
 */
export function contextualSettingsForView(
  view:NavView,
  options:{dashboardTab?:'overview'|'reports'|'intelligence'|'automation';calendarTab?:WorkspaceItem}={},
):readonly ParameterSection[]{
  if(view==='advanced_settings'||view==='accounts'||view==='stage_config'||view==='rules_config')return [];
  if(view==='dashboard')return options.dashboardTab==='reports'
    ? ['report_templates','preferences','appearance']
    : ['appearance','preferences','report_templates'];
  if(view==='calendar'&&(options.calendarTab==='knowledge'||options.calendarTab==='finance'))return [];
  if(view==='calendar')return options.calendarTab==='notes'
    ? ['advanced','preferences']
    : ['preferences','advanced'];
  if(view==='flowcharts')return ['stages','rules','preferences'];
  if(view==='simulation'||view==='comment_generator'||view==='installment_maintenance')
    return ['rules','advanced','preferences'];
  if(view==='payments')return ['rules','preferences','advanced'];
  if(view==='conference'||view==='approvals'||view==='overdue'||view==='correction')return ['stages','preferences','rules'];
  if(view==='archive'||view==='completed')return ['report_templates','advanced','rules'];
  if(view==='audit')return ['audit','preferences'];
  if(view==='about')return ['general','appearance','accounts'];
  if(view==='all_tasks'||view==='my_tasks'||view.startsWith('category:'))
    return ['advanced','stages','rules','imports'];
  return ['advanced','preferences'];
}
