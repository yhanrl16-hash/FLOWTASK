import type {ProcessCategory} from '../types';

type Emblem = {src:string;label:string};

const EMBLEMS: Record<ProcessCategory,Emblem> = {
  'Distrato Unilateral': {src:'/process-emblems/unilateral.webp',label:'Distrato Unilateral — Cancelamento Administrativo'},
  'Distrato Bilateral': {src:'/process-emblems/bilateral.webp',label:'Distrato Bilateral'},
  'Acordo Jurídico': {src:'/process-emblems/juridico.webp',label:'Acordo Jurídico'},
};

/** Derivado da categoria confirmada; não cria nem modifica dados do processo. */
export function getProcessCategoryEmblem(category:unknown):Emblem|undefined {
  switch(category){
    case 'Distrato Unilateral':
    case 'Distrato Bilateral':
    case 'Acordo Jurídico':
      return EMBLEMS[category];
    default:
      return undefined;
  }
}
