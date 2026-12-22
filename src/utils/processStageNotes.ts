import type {ProcessCategory,ProcessTask,Stage} from '../types';
import {buildSystemApprovalNotes,type SystemApprovalNote} from './systemApprovalNotes';
import {buildSystemConferenceNote,type SystemConferenceNote} from './systemConferenceNote';
import {buildSystemCorrectionNote,type SystemCorrectionNote} from './systemCorrectionNote';
import {buildSystemPendingNote,type SystemPendingNote} from './systemPendingNote';

export type ProcessStageSystemNote=SystemApprovalNote|SystemConferenceNote|SystemCorrectionNote|SystemPendingNote;
export type NoteDistratoFilter='all'|ProcessCategory;
export const NOTE_DISTRATO_OPTIONS:readonly NoteDistratoFilter[]=['all','Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'];

/** Filtra apenas a projeção da nota, antes da contagem, numeração e impressão. */
export function buildProcessStageNote(kind:ProcessStageSystemNote['kind'],tasks:readonly ProcessTask[],stages:readonly Stage[],filter:NoteDistratoFilter='all'):ProcessStageSystemNote{
 const scoped=filter==='all'?tasks:tasks.filter(task=>task.category===filter);
 if(kind==='conference')return buildSystemConferenceNote(scoped,stages);
 if(kind==='correction')return buildSystemCorrectionNote(scoped,stages);
 if(kind==='pendings')return buildSystemPendingNote(scoped,stages);
 return buildSystemApprovalNotes(scoped,stages)[0];
}
