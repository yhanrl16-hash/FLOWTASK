import type {DocumentItem,DocumentMedium,ProcessTask} from '../types';
export function documentMediumLabel(medium:DocumentMedium|undefined):string{
 return medium==='fisico'?'Físico':medium==='digital'?'Digital':'Não informado';
}
export function documentMediumSummary(task:Pick<ProcessTask,'documents'>):string{
 const documents=task.documents||[];
 if(!documents.length)return 'Sem documentos cadastrados';
 const physical=documents.filter(d=>d.medium==='fisico').length;
 const digital=documents.filter(d=>d.medium==='digital').length;
 const unknown=documents.length-physical-digital;
 return [physical?'Físico: '+physical:'',digital?'Digital: '+digital:'',unknown?'Não informado: '+unknown:''].filter(Boolean).join(' | ');
}
export function documentMediumInventory(task:Pick<ProcessTask,'documents'>):string{
 const documents=task.documents||[];
 return documents.length?documents.map(d=>(d.name?.trim()||'Documento sem nome')+' — '+documentMediumLabel(d.medium)).join('\n'):'Sem documentos cadastrados';
}
export function createPhysicalDocument(input:{id:string;name:string;notes:string;actor:string;stageName:string;at:string}):DocumentItem{
 const name=input.name.trim();
 if(!name)throw Error('Informe o nome do documento físico.');
 return {id:input.id,name,medium:'fisico',fileType:'fisico',size:'',uploadedAt:input.at,uploadedBy:input.actor,stageName:input.stageName,version:1,notes:input.notes.trim()||undefined,versionHistory:[{version:1,uploadedAt:input.at,uploadedBy:input.actor,stageName:input.stageName,size:'',notes:'Registro de documento físico; sem arquivo digital anexado.'}]};
}

export function processArchiveMediumLabel(task:Pick<ProcessTask,'archiveMedium'>):string{
 return documentMediumLabel(task.archiveMedium);
}

/** A exclusão se refere ao formato do processo, não aos anexos individuais. */
export function allowsFinanceArchiveProtocol(task:Pick<ProcessTask,'archiveMedium'>):boolean{
 return task.archiveMedium!=='digital';
}
