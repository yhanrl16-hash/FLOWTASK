export const SIMULATION_TABS=[
 {id:'comments',label:'Gerador de comentários'},
 {id:'installments',label:'Manutenção de parcelas'},
 {id:'realtime',label:'Simulador em tempo real'},
 {id:'taxes',label:'Composição proporcional de tributos'},
] as const;
export type SimulationTab=typeof SIMULATION_TABS[number]['id'];
export const isSimulationTab=(value:unknown):value is SimulationTab=>SIMULATION_TABS.some(tab=>tab.id===value);
export function resolveSimulationTab(view:string,saved:unknown):SimulationTab{
 if(view==='comment_generator')return 'comments';
 if(view==='installment_maintenance')return 'installments';
 return isSimulationTab(saved)?saved:'comments';
}

/** Rotas atuais e legadas da mesma ferramenta do Workspace. */
export const isSimulationView=(view:string):boolean=>['simulation','comment_generator','installment_maintenance'].includes(view);
