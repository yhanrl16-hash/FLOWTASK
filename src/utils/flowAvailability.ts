export type FlowSyncState={
 processesReady:boolean;processError:string;stagesReady:boolean;stageError:string;
 pendingWrites:number;scheduleReady:boolean;scheduleError:string;
 saturdayReady:boolean;saturdayError:string;
};
export function flowAvailability(state:FlowSyncState){
 const dataReady=state.processesReady&&!state.processError&&state.stagesReady&&!state.stageError&&state.pendingWrites===0;
 const clockReady=state.scheduleReady&&!state.scheduleError&&state.saturdayReady&&!state.saturdayError;
 return {dataReady,clockReady,slaReady:dataReady&&clockReady};
}
export function flowSyncChecks(s:FlowSyncState){
 const status=(ready:boolean,error:string)=>error?'Falha':ready?'Confirmado':'Aguardando servidor';
 return [
  {label:'Processos',status:status(s.processesReady,s.processError),detail:s.processError},
  {label:'Etapas',status:status(s.stagesReady,s.stageError),detail:s.stageError},
  {label:'Gravações',status:s.pendingWrites>0?'Pendentes':'Sem pendências',detail:s.pendingWrites>0?s.pendingWrites+' processo(s) aguardando confirmação. Não feche a página se houver edição não salva.':''},
  {label:'Expediente SLA',status:status(s.scheduleReady,s.scheduleError),detail:s.scheduleError},
  {label:'Acessos de sábado',status:status(s.saturdayReady,s.saturdayError),detail:s.saturdayError},
 ];
}

/** Preserve denied access as a real failure; do not replace it with an empty confirmed collection. */
export function saturdayAccessFailure(error:unknown,operation:'read'|'register'='read'):string{
 const e=error as {code?:unknown;message?:unknown}|null;
 const denied=e?.code==='permission-denied'||e?.code==='firestore/permission-denied'||(typeof e?.message==='string'&&/missing or insufficient permissions/i.test(e.message));
 if(denied)return 'Firestore recusou '+(operation==='read'?'a leitura':'o registro')+' de flowtaskSlaSaturdayAccesses (permission-denied). O administrador deve conferir se as regras atuais do repositório foram publicadas no projeto Firebase correto e se a conta permanece ativa. Reconectar não concede permissões.';
 return 'Não foi possível '+(operation==='read'?'confirmar':'registrar')+' o acesso excepcional de sábado. '+(typeof e?.message==='string'?e.message:'Confira a conexão e tente novamente.');
}
