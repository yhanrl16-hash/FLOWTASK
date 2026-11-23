import {loadOfficialFormulas} from '../services/officialFormulaSettings';
import {loadAdvancedSettings} from '../services/advancedSettings';
import {loadFormCatalog} from '../services/formCatalog';
import type {ProcessDiagnosticConfigurationSnapshot} from './processDiagnosticTabs';

/** Captura apenas parâmetros financeiros/identificadores que podem afetar
 * o resultado de um diagnóstico. Credenciais, textos de comentários,
 * dados de titulares e objetos de integração não são exportados.
 * Leitura local; NÃO afirma que a configuração foi publicada no Firestore.
 */
export function captureProcessDiagnosticConfiguration(at=new Date()):ProcessDiagnosticConfigurationSnapshot{
 const snapshot:ProcessDiagnosticConfigurationSnapshot={
  origin:'configurações ativas neste navegador (ou padrões do aplicativo)',
  capturedAt:at.toISOString(),
 };
 try{
  snapshot.officialFormulas=loadOfficialFormulas().map(f=>({
   id:f.id,steps:f.steps.map(step=>({field:step.field,operator:step.operator})),
  }));
 }catch{/* Leitura pode não estar disponível; campo ficará ausente. */}
 try{
  const advanced=loadAdvancedSettings();
  snapshot.advancedRuleIds=advanced.rules.map(rule=>rule.id).slice(0,100);
  snapshot.advancedRules=advanced.rules.slice(0,100).map(rule=>({
   id:rule.id,left:rule.left,operation:rule.operation,right:rule.right,
  }));
  const ids=[
   ...Object.keys(advanced.financialTemplates||{}),
   ...Object.keys(advanced.generatorTemplates||{}),
   ...Object.keys(advanced.municipalTemplates||{}),
  ];
  snapshot.customizedModelIds=[...new Set(ids)].slice(0,100);
 }catch{/* Configuração não informada, sem inventar valores. */}
 try{
  const active=loadFormCatalog().costTypes.filter(type=>type.active).slice(0,150);
  snapshot.activeCostTypeIds=active.map(type=>type.id);
  snapshot.activeCostTypes=active.map(type=>({
   id:type.id,group:type.group,calculationMode:type.calculationMode,
  }));
 }catch{/* Catálogo pode estar indisponível. */}
 try{
  const storage=typeof localStorage==='undefined'?null:localStorage.getItem('distratoflow_calc_settings');
  if(storage){
   const candidate=JSON.parse(storage) as Record<string,unknown>;
   const retention=candidate.defaultRetentionPercentage,rate=candidate.defaultIptuAdminRate;
   const days=candidate.maxInspectionDays,round=candidate.residualCentInstallmentRule;
   if(typeof retention==='number'&&Number.isFinite(retention)&&retention>=0&&retention<=100&&
    typeof rate==='number'&&Number.isFinite(rate)&&rate>=0&&rate<=100&&
    typeof days==='number'&&Number.isInteger(days)&&days>0&&days<=3650&&
    (round==='last_installment'||round==='first_installment')){
    snapshot.calcSettings={
     defaultRetentionPercentage:retention,defaultIptuAdminRate:rate,
     maxInspectionDays:days,residualCentInstallmentRule:round,
    };
   }
  }
 }catch{/* Dados locais inválidos não devem ser copiados ao log. */}
 return snapshot;
}
