import type {PendingItem,ProcessTask} from '../types';
import {registeredProcessFolder} from './approvalProcessSummary';

/** Uma única pendência de pasta por processo, independente da etapa ou sessão. */
export const PROCESS_FOLDER_PATH_PENDING_ID='process-folder-path:missing';
export const PROCESS_FOLDER_PATH_KEY='CAMINHO DO PROCESSO';
export const PROCESS_FOLDER_PATH_COMMENT_PREFIX='Caminho do processo: ';

type FolderTask=Pick<ProcessTask,'customFields'|'customFieldLabels'|'comments'> & Partial<Pick<ProcessTask,'archiveMedium'>>;
export const requiresProcessFolderPath=(task:Partial<Pick<ProcessTask,'archiveMedium'>>):boolean=>task.archiveMedium!=='fisico';
export const missingProcessFolderPath=(task:FolderTask):boolean=>requiresProcessFolderPath(task)&&!savedProcessFolderPath(task);

const cleanPath=(value:string|undefined):string=>{
  const path=(value||'').trim();
  const normalized=path.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  return /^(?:-|N[/]?A|NAO CADASTRADO|NAO INFORMADO|SEM CAMINHO|PENDENTE)$/.test(normalized)?'':path;
};

/** Preserva caminhos já importados por campo/label e comentários de processos antigos.
 * Se o campo oficial foi apagado explicitamente, não ressuscita um comentário antigo. */
export function savedProcessFolderPath(task:FolderTask):string{
  // O comentário é a fonte legada, e o primeiro registro do prefixo é o ativo.
  // Limpar o campo pela aba Documentos também substitui esse comentário por vazio.
  const comment=task.comments?.find(row=>row.content.startsWith(PROCESS_FOLDER_PATH_COMMENT_PREFIX));
  const commentPath=cleanPath(comment?.content.slice(PROCESS_FOLDER_PATH_COMMENT_PREFIX.length));
  if(Object.prototype.hasOwnProperty.call(task.customFields||{},PROCESS_FOLDER_PATH_KEY)){
    const value=task.customFields?.[PROCESS_FOLDER_PATH_KEY];
    return (typeof value==='string'?cleanPath(value):'')||commentPath;
  }
  const legacy=registeredProcessFolder(task);
  return cleanPath(legacy)||commentPath;
}

type PendingTask=Pick<ProcessTask,
  'customFields'|'customFieldLabels'|'comments'|'pendings'|'currentAssignee'|'openedAt'|
  'currentStageDeadlineAt'|'currentStageId'|'archiveMedium'
>;

const validDate=(value:string|undefined):value is string=>Boolean(value&&Number.isFinite(Date.parse(value)));

/** Reavalia a exigência no processo corrente, mantendo IDs, outras pendências e histórico.
 * Não permite que "Concluir" substitua o cadastro efetivo do caminho. */
export function synchronizeFolderPathPending<T extends PendingTask>(
  task:T,now=new Date().toISOString()
):T{
  const prior=(task.pendings||[]).find(item=>item.id===PROCESS_FOLDER_PATH_PENDING_ID);
  if(!requiresProcessFolderPath(task)){
    if(!prior||prior.status==='concluida'||prior.status==='cancelada')return task;
    return {...task,pendings:(task.pendings||[]).map(p=>p.id===PROCESS_FOLDER_PATH_PENDING_ID?{...p,status:'cancelada' as const,completedAt:undefined}:p)};
  }
  const hasPath=Boolean(savedProcessFolderPath(task));
  if(!prior&&hasPath)return task;
  const createdAt=validDate(task.openedAt)?task.openedAt:now;
  const deadline=validDate(task.currentStageDeadlineAt)?task.currentStageDeadlineAt:createdAt;
  const entry:PendingItem=prior||{
    id:PROCESS_FOLDER_PATH_PENDING_ID,
    description:'Informar o caminho da pasta / diretório do processo',
    assignee:task.currentAssignee||'A definir',
    createdAt,
    deadline,
    status:'pendente',
    stageId:task.currentStageId,
    stageName:'Documentos',
  };
  const status:PendingItem['status']=hasPath?'concluida':entry.status==='em_andamento'?'em_andamento':'pendente';
  const updated:PendingItem={
    ...entry,
    description:'Informar o caminho da pasta / diretório do processo',
    status,
    completedAt:hasPath?(entry.completedAt||now):undefined,
  };
  const entries=task.pendings||[];
  if(prior&&JSON.stringify(prior)===JSON.stringify(updated))return task;
  return {
    ...task,
    pendings:prior?entries.map(item=>item.id===PROCESS_FOLDER_PATH_PENDING_ID?updated:item)
      :[...entries,updated],
  };
}
