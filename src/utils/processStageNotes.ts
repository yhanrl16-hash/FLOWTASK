import type {ProcessCategory,ProcessTask,Stage} from '../types';
import {buildSystemApprovalNotes,buildSystemForwardedNote,type SystemApprovalNote,type SystemForwardedNote} from './systemApprovalNotes';
import {buildSystemCorrectionNote,type SystemCorrectionNote} from './systemCorrectionNote';
import {buildSystemPendingNote,type SystemPendingNote} from './systemPendingNote';

export type ProcessStageSystemNote=SystemApprovalNote|SystemForwardedNote|SystemCorrectionNote|SystemPendingNote;
export type NoteDistratoFilter='all'|ProcessCategory;
export const NOTE_DISTRATO_OPTIONS:readonly NoteDistratoFilter[]=['all','Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'];

/** Filtra apenas a projeção da nota, antes da contagem, numeração e impressão. */
export function buildProcessStageNote(kind:ProcessStageSystemNote['kind'],tasks:readonly ProcessTask[],stages:readonly Stage[],filter:NoteDistratoFilter='all'):ProcessStageSystemNote{
 const scoped=filter==='all'?tasks:tasks.filter(task=>task.category===filter);
 if(kind==='correction')return buildSystemCorrectionNote(scoped,stages);
 if(kind==='sent')return buildSystemForwardedNote(scoped,stages);
 if(kind==='pendings')return buildSystemPendingNote(scoped,stages);
 return buildSystemApprovalNotes(scoped,stages)[0];
}
