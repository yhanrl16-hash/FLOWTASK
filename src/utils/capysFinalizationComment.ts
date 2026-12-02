import type {ProcessTask} from '../types';
import {buildFinalHandoffComment} from './finalHandoffComment';
/** Sugestão CAPYS — mesma fonte da conclusão e da remessa. */
export function buildCapysFinalizationComment(task:ProcessTask):string{return buildFinalHandoffComment(task);}
