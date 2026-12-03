import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {StageManagerModal} from '../src/components/StageManagerModal';
import type {Stage} from '../src/types';
import type {AccountProfile} from '../src/services/accessPolicy';
import {shouldShowCommissionObservationInStage} from '../src/utils/commissionSaleCancellationObservation';

const stages=[
 {id:'stage-5',name:'Aguardando Aprovação',order:1,isApprovalStage:true,color:'#555',badgeBg:'',badgeText:''},
 {id:'stage-6',name:'Conferência Final',order:2,isApprovalStage:false,color:'#666',badgeBg:'',badgeText:''},
] satisfies Stage[];
// O editor atual abre o painel de fluxos e permite editar uma etapa por vez.
const user:AccountProfile={id:'admin',name:'Admin',role:'Administrador',email:'admin@example.com',avatar:'',department:'Gestão Geral',departmentId:'initial-0',active:true,createdAt:'2026-01-01',updatedAt:'2026-01-01'};
const html=renderToStaticMarkup(<StageManagerModal stages={stages} usedStageIds={[]} currentUser={user} onClose={()=>{}} onUpdateStages={async()=>{}}/>);
assert.match(html,/Biblioteca de etapas/);
assert.match(html,/Aguardando Aprovação/);
assert.match(html,/Conferência Final/);
const readOnly=renderToStaticMarkup(<StageManagerModal stages={stages} usedStageIds={[]} currentUser={{...user,role:'Visualização'}} onClose={()=>{}} onUpdateStages={async()=>{}}/>);
assert.match(readOnly,/Somente administradores ativos/);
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
assert.match(manager,/checked=\{selected\.isApprovalStage===true\}/);
assert.match(manager,/patch\(\{isApprovalStage:e\.target\.checked\}\)/);
assert.match(manager,/const canEdit=isAdmin&&!busy&&!stale/);
assert.match(manager,/fieldset disabled=\{!canEdit\}/);
assert.match(manager,/onUpdateStages\(draft,baseline,reason\.trim\(\)\)/);
console.log('Observação da venda de comissão: aparece exclusivamente na etapa de aprovação configurada, com checkbox administrativo e sem depender do histórico.');
