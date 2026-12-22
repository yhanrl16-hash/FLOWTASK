import type {ProcessTask} from '../types';
import {registrationUserNoteLine} from './processRegistrationUser';

export type SystemNotePurpose='ready'|'sent'|'correction'|'pendings';
/** Campos de identificação autorizados para cada finalidade da nota.
 * A leitura não altera o cadastro nem o conteúdo de notas manuais. */
export const systemNoteShowsFolderPath=(kind:SystemNotePurpose)=>kind==='ready';
export function systemNoteRegistrationLine(kind:SystemNotePurpose,task:ProcessTask){
 return kind==='correction'?registrationUserNoteLine(task):'';
}
