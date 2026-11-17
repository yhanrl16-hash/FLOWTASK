import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {StageManagerModal} from '../src/components/StageManagerModal';
import type {Stage,User} from '../src/types';
import {shouldShowCommissionObservationInStage} from '../src/utils/commissionSaleCancellationObservation';

const stages=[
 {id:'stage-5',name:'Aguardando Aprovação',order:1,isApprovalStage:true,color:'#555',badgeBg:'',badgeText:''},
 {id:'stage-6',name:'Conferência Final',order:2,isApprovalStage:false,color:'#666',badgeBg:'',badgeText:''},
] satisfies Stage[];
const user:User={
 id:'admin',name:'Admin',role:'Administrador',email:'',avatar:'',department:'',
};
const html=renderToStaticMarkup(<StageManagerModal stages={stages} usedStageIds={[]}
 currentUser={user} onClose={()=>{}} onUpdateStages={()=>{}}/>);
assert.match(html,/aria-label="Etapa de aprovação: Aguardando Aprovação"/);
assert.match(html,/aria-label="Etapa de aprovação: Conferência Final"/);
const first=html.match(/<input[^>]*aria-label="Etapa de aprovação: Aguardando Aprovação"[^>]*\/>/);
const second=html.match(/<input[^>]*aria-label="Etapa de aprovação: Conferência Final"[^>]*\/>/);
assert.ok(first&&second,'Cada etapa precisa ter controle de marcação');
assert.match(first[0],/checked=""/);
assert.doesNotMatch(second[0],/checked=""/);
const readOnly=renderToStaticMarkup(<StageManagerModal stages={stages} usedStageIds={[]}
 currentUser={{...user,role:'Visualização'}} onClose={()=>{}} onUpdateStages={()=>{}}/>);
assert.match(readOnly,/aria-label="Etapa de aprovação: Aguardando Aprovação"[^>]*disabled=""/);
assert.equal(shouldShowCommissionObservationInStage({currentStageId:'stage-5'},stages),true);
assert.equal(shouldShowCommissionObservationInStage({currentStageId:'stage-6'},stages),false);
assert.equal(shouldShowCommissionObservationInStage({currentStageId:'stage-5'},stages.map(s=>({...s,isApprovalStage:false}))),false);
const details=readFileSync('src/components/ProcessDetailModal.tsx','utf8');
const manager=readFileSync('src/components/StageManagerModal.tsx','utf8');
assert.match(details,/showCommissionSaleCancellationObservation = shouldShowCommissionObservationInStage\(task, stages\)/);
assert.match(details,/if\(!showCommissionSaleCancellationObservation\|\|!onProcessNotification\)return/,'Observação é enviada somente na etapa configurada');
assert.match(details,/process-commission-observation-/,'Observação disponível pela Central de Notificações');
assert.doesNotMatch(details,/showCommissionNotice/,'Aviso não deve ocupar espaço fixo no processo');
assert.doesNotMatch(details,/showCommissionSaleCancellationObservation = hasCurrentProcessApproval\(/);
assert.match(manager,/onChange=\{event=>setApprovalStage\(stage\.id,event\.target\.checked\)\}/);
assert.match(manager,/onUpdateStages\(updated\)/);
console.log('Observação da venda de comissão: aparece exclusivamente na etapa de aprovação configurada, com checkbox administrativo e sem depender do histórico.');
