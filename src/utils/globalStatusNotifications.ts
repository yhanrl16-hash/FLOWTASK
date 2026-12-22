import type {NotificationItem} from '../types';

/** Estado operacional canônico apresentado somente na Central de Notificações. */
export interface GlobalNoticeState {
  firestoreError:string;
  firestoreReady:boolean;
  pendingWrites:number;
  stageError:string;
  stagesReady:boolean;
  assigneeUnavailable:boolean;
  assigneeMessage:string;
  googleSheetsEnabled:boolean;
  googleSheetsMessage:string;
  auditError?:string;
  localCacheWarning?:string;
}
const id=(key:string)=>'system-status:'+key;

/** Não se baseia na visualização atual: um aviso operacional nunca fica
 * restrito à Dashboard ou perdido ao trocar de aba. */
export function buildGlobalStatusNotices(
  state:GlobalNoticeState,
  at=new Date().toISOString(),
):NotificationItem[]{
  const notices:NotificationItem[]=[];
  const add=(key:string,title:string,message:string,severity:NotificationItem['severity'],
    pinned=false)=>{
    if(!message.trim())return;
    notices.push({
      id:id(key),
      taskId:'',
      processNumber:'SISTEMA',
      type:'assignment',
      title,message,createdAt:at,read:false,severity,pinned,
    });
  };

  if(state.firestoreError){
    add('firestore-error','Firestore: falha de sincronização',state.firestoreError,'error',true);
  }else if(state.pendingWrites>0){
    add('firestore-progress','Firestore: gravação em andamento',
      `Sincronizando ${state.pendingWrites} processo(s) com o Firestore. Aguarde a confirmação antes de fechar esta página.`,'info');
  }else if(!state.firestoreReady){
    add('firestore-connection','Firestore: conectando',
      'Conectando à base compartilhada de processos…','info');
  }
  if(state.stageError){
    add('stages-error','Firestore: etapas indisponíveis',
      state.stageError+' Confira se as regras atualizadas do Firestore foram publicadas.','error',true);
  }else if(!state.stagesReady){
    add('stages-connection','Firestore: conectando etapas',
      'Confirmando catálogo compartilhado de etapas no Firestore…','info');
  }
  if(state.assigneeUnavailable){
    add('assignee-rules','Responsáveis: configuração indisponível',
      state.assigneeMessage+' A autenticação e as permissões para alterar processos continuam obrigatórias.',
      'warning',true);
  }
  if(state.googleSheetsEnabled){
    const warning=state.googleSheetsMessage.startsWith('Atenção');
    add('google-sheets','Google Sheets: estado da integração',
      state.googleSheetsMessage,warning?'warning':'info',warning);
  }
  if(state.localCacheWarning){
    add('local-cache','Armazenamento local: cópia indisponível',
      state.localCacheWarning+' O aplicativo continua conectado conforme o status do Firestore. Não limpe os dados do navegador; aguarde a confirmação das gravações pendentes antes de sair.','warning',true);
  }
  if(state.auditError){
    add('audit-error','Auditoria: registro indisponível',state.auditError,'error',true);
  }
  return notices;
}

/** Atualiza status pelo mesmo ID sem duplicar eventos nem apagar outras
 * notificações. Mensagens corrigidas desaparecem; falhas ainda ativas permanecem
 * fixadas, mesmo depois de usar "Marcar lidas". */
export function reconcileGlobalStatusNotices(
  existing:NotificationItem[],active:NotificationItem[],
):NotificationItem[]{
  const activeMap=new Map(active.map(item=>[item.id,item]));
  const previousMap=new Map(existing.map(item=>[item.id,item]));
  const fresh=active.map(item=>{
    const previous=previousMap.get(item.id);
    if(previous&&previous.title===item.title&&previous.message===item.message&&
       previous.severity===item.severity&&previous.pinned===item.pinned){
      return previous;
    }
    return item;
  });
  const other=existing.filter(item=>!item.id.startsWith('system-status:')&&!/^(?:zoho-|process-zoho-status-)/i.test(item.id));
  const next=[...fresh,...other];
  return next.length===existing.length&&next.every((item,index)=>item===existing[index])
    ?existing:next;
}
