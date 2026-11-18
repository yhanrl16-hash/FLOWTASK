import {exportAllProcessesBackup} from '../services/processBackup';
import {useEffect,useMemo,useRef,useState} from 'react';
import {checkZohoWorkerHealth,ZOHO_REQUIRED_RELEASE,disconnectZohoSheet,extractZohoResourceId,listZohoWorksheets,readZohoSheet,startZohoSheet,zohoSheetStatus} from '../services/zohoSheet';
import type {ZohoRecords} from '../services/zohoSheet';
import type {ProcessTask,Stage} from '../types';
import {downloadZohoCsv,exportSyncedZohoShape,syncProcessStageToZoho} from '../services/zohoStageSync';
import {taskZohoProcessKey} from '../services/zohoSyncKey';
import {ZOHO_EDITABLE_FIELDS,ZOHO_FINANCIAL_FIELDS,getZohoEditSetting,saveZohoEditSetting,permittedZohoColumn,retryZohoMappedProcess} from '../services/zohoEditSync';
import type {EditableProcessField,ZohoEditSetting} from '../services/zohoEditSync';
import {useFormCatalog} from './ConfiguredProcessFields';
import {watchSharedZohoConfigs,saveSharedZohoConfig,saveSharedZohoTarget,saveSharedZohoMapping,cacheSharedZohoConfigs} from '../services/sharedZohoConfigs';
import type {ZohoSharedConfig,ZohoCategory} from '../services/sharedZohoConfigs';

type SheetTarget={category:string;link:string;worksheet:string;headerRow?:number;statusColumn?:'STATUS DO PROCESSO'|'STATUS DO PROCESSO DE DISTRATO'};
const CATEGORY_OPTIONS=['Distrato Unilateral','Distrato Bilateral','Acordo Jurídico'];
const TARGETS_KEY='flowtask_zoho_targets_v1';
const DEFAULT_COLUMN_ORDER="CÓD. OBRA, CHAVE, LOTEAMENTO, VENDA, IDENTIFICADOR, CÓD. CLIENTE, NOME DO CLIENTE, CPF/CNPJ DO CLIENTE, VALOR DO DISTRATO, IPTU EM ABERTO (CLIENTE), ANO REF. IPTU, INADIMPLÊNCIA DESDE, Nº DE PARCELAS, VALOR NOTIF. CARTÓRIO, PUBLICAÇÃO EDITAL, TAXA CARTÓRIO, CARTA COBRANÇA, CUSTAS DE IPTU, STATUS DA VISTORIA, VALOR DA VISTORIA, VISTORIA COM FOTO, TIPO DO DISTRATO, VALOR DAS CUSTAS, VALOR A SER PROVISIONADO, USR. CADASTRO, DATA E HORA QUE O ACORDO FOI FEITO, DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA CONFERÊNCIA), STATUS DO PROCESSO DE DISTRATO, DATA E HORA DA LIBERAÇÃO DO DISTRATO (PARA APROVAÇÃO)., DATA E HORA DA APROVAÇÃO, INSUMO DISTRATO, INSUMO IPTU, DATA E HORA DA ASSISTENTE, N° ASSISTENTE, STATUS DO PROCESSO";
const normalizeColumn=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase().replace(/\s+/g,' ');
const readTargets=():SheetTarget[]=>{
 try{
  const parsed:unknown=JSON.parse(localStorage.getItem(TARGETS_KEY)||'[]');
  return Array.isArray(parsed)?parsed.filter((x):x is SheetTarget=>Boolean(x&&typeof x.category==='string'&&typeof x.link==='string'&&typeof x.worksheet==='string')):[];
 }catch{return [];}
};

/** Consulta e atualiza somente o status da linha identificada por Chave, com OAuth autorizado. */
export function ZohoSheetPanel({tasks=[],stages=[],currentUserId}:{tasks?:ProcessTask[];stages?:Stage[];currentUserId:string}){
 const [status,setStatus]=useState<'checking'|'connected'|'disconnected'|'error'>('checking');
 const [workerCheck,setWorkerCheck]=useState<'checking'|'ready'|'outdated'|'error'>('checking');
 const [workerRelease,setWorkerRelease]=useState('');
 const [workerProblem,setWorkerProblem]=useState('');
 const [targets,setTargets]=useState<SheetTarget[]>(readTargets);
 const [sharedReady,setSharedReady]=useState(false);
 const [sharedError,setSharedError]=useState('');
 const [editDirty,setEditDirty]=useState(false);
 const [targetDirty,setTargetDirty]=useState(false);
 // Referências síncronas: nenhum snapshot externo pode substituir um rascunho digitado.
 const editDirtyRef=useRef(editDirty);
 const targetDirtyRef=useRef(targetDirty);
 const savingRef=useRef(false);
 const activeCategoryRef=useRef(CATEGORY_OPTIONS[0]);
 const sharedConfigsRef=useRef<ZohoSharedConfig[]>([]);
 editDirtyRef.current=editDirty;
 targetDirtyRef.current=targetDirty;
 const markEditDirty=()=>{editDirtyRef.current=true;setEditDirty(true);};
 const markTargetDirty=()=>{targetDirtyRef.current=true;setTargetDirty(true);};
 const clearEditDirty=()=>{editDirtyRef.current=false;setEditDirty(false);};
 const clearTargetDirty=()=>{targetDirtyRef.current=false;setTargetDirty(false);};

 const formCatalog=useFormCatalog();
 const [editSetting,setEditSetting]=useState<ZohoEditSetting>(()=>getZohoEditSetting(CATEGORY_OPTIONS[0]));
 const [activeCategory,setActiveCategory]=useState(CATEGORY_OPTIONS[0]);
 activeCategoryRef.current=activeCategory;
 const [targetLink,setTargetLink]=useState(()=>readTargets().find(x=>x.category===CATEGORY_OPTIONS[0])?.link||'');
 const [targetWorksheet,setTargetWorksheet]=useState(()=>readTargets().find(x=>x.category===CATEGORY_OPTIONS[0])?.worksheet||'');
 const [worksheetChoices,setWorksheetChoices]=useState<string[]>([]);
 const [headerRow,setHeaderRow]=useState(()=>readTargets().find(x=>x.category===CATEGORY_OPTIONS[0])?.headerRow||2);
 const [statusColumn,setStatusColumn]=useState<'STATUS DO PROCESSO'|'STATUS DO PROCESSO DE DISTRATO'>(()=>readTargets().find(x=>x.category===CATEGORY_OPTIONS[0])?.statusColumn||'STATUS DO PROCESSO');
 const [retryTaskId,setRetryTaskId]=useState('');
 const [data,setData]=useState<ZohoRecords|null>(null);
 const [previewPage,setPreviewPage]=useState(0);
 const [columnFilter,setColumnFilter]=useState('');
 const [inspectRow,setInspectRow]=useState<number|null>(null);
 const [columnOrder,setColumnOrder]=useState(DEFAULT_COLUMN_ORDER);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 useEffect(()=>watchSharedZohoConfigs(configs=>{
  try{
   sharedConfigsRef.current=configs;
   cacheSharedZohoConfigs(configs);
   const loadedTargets=readTargets();
   setTargets(loadedTargets);
   // Usar apenas a categoria selecionada e nunca descartar campos em edição ou durante o salvamento.
   const category=activeCategoryRef.current;
   const selected=configs.find(config=>config.category===category);
   if(!targetDirtyRef.current&&!savingRef.current){
    const linked=loadedTargets.find(item=>item.category===category);
    setTargetLink(linked?.link||'');setTargetWorksheet(linked?.worksheet||'');
    setHeaderRow(linked?.headerRow||2);setStatusColumn(linked?.statusColumn||'STATUS DO PROCESSO');
   }
   if(!editDirtyRef.current&&!savingRef.current)
    setEditSetting(selected?.setting||getZohoEditSetting(category));
   setSharedError('');setSharedReady(true);
  }catch(e){setSharedError(e instanceof Error?e.message:'Falha ao carregar vínculos Zoho.');}
 },error=>{setSharedError('Falha ao carregar as configurações compartilhadas: '+error.message);}),[]);
 const selectCategory=(category:string)=>{
  if(busy)return;
  if((editDirty||targetDirty)&&!window.confirm('Há configurações Zoho não salvas. Deseja mudar de categoria e descartar essas alterações?'))return;
  activeCategoryRef.current=category;
  setActiveCategory(category);
  clearEditDirty();clearTargetDirty();
  const shared=sharedConfigsRef.current.find(config=>config.category===category);
  setEditSetting(shared?.setting||getZohoEditSetting(category));
  const existing=shared?.target||targets.find(x=>x.category===category);
  setTargetLink(existing?.link||'');setTargetWorksheet(existing?.worksheet||'');setWorksheetChoices([]);
  setHeaderRow(existing?.headerRow||2);setStatusColumn(existing?.statusColumn||'STATUS DO PROCESSO');setRetryTaskId('');
 };
 const normalizedSetting=():ZohoEditSetting=>({
  ...editSetting,category:activeCategory,
  columns:Object.fromEntries(Object.entries(editSetting.columns)
   .filter(([,column])=>Boolean(column?.trim()))
   .map(([field,column])=>[field,column!.trim()]))
 });
 const saveTarget=async()=>{
  if(!sharedReady||sharedError)return;
  savingRef.current=true;setBusy(true);
  try{
   const resourceId=extractZohoResourceId(targetLink);
   if(status!=='connected')throw Error('Autorize a Zoho antes de validar o link. Depois o sistema verificará a conexão sozinho.');
   const found=await listZohoWorksheets(resourceId);
   if(!found.worksheets.length)throw Error('Nenhuma aba identificada na planilha vinculada.');
   const previous=targets.find(item=>item.category===activeCategory&&item.link===targetLink.trim());
   const categoryToken=activeCategory==='Acordo Jurídico'?'ACORDO':activeCategory==='Distrato Bilateral'?'BILATERAL':'UNILATERAL';
   const candidates=found.worksheets.filter(name=>normalizeColumn(name).includes(categoryToken));
   const automatic=previous&&found.worksheets.includes(previous.worksheet)?previous.worksheet:
     found.worksheets.length===1?found.worksheets[0]:candidates.length===1?candidates[0]:'';
   const selected=automatic||(found.worksheets.includes(targetWorksheet)?targetWorksheet:'');
   if(!selected){
    setWorksheetChoices(found.worksheets);setTargetWorksheet('');
    throw Error('Esta planilha possui várias abas possíveis. Selecione a aba correta para evitar associação de processos de outra categoria.');
   }
   setWorksheetChoices([]);
   let inspected:null|Awaited<ReturnType<typeof readZohoSheet>>=null;
   const rows=previous?.worksheet===selected?[previous.headerRow||2]:[1,2,3];
   for(const candidate of rows){
    const current=await readZohoSheet(resourceId,selected,candidate);
    if(current.columns?.some(column=>normalizeColumn(column)==='CHAVE')){inspected=current;break;}
   }
   if(!inspected)throw Error('A aba escolhida não contém a coluna Chave nas primeiras três linhas de cabeçalho. Vínculo não confirmado.');
   const detectedHeaderRow=inspected.headerRow||rows[0];
   const statusOptions=(['STATUS DO PROCESSO','STATUS DO PROCESSO DE DISTRATO'] as const)
    .filter(column=>inspected?.columns?.some(name=>normalizeColumn(name)===column));
   if(!statusOptions.length)throw Error('Nenhuma coluna de status reconhecida nesta aba. Vínculo não confirmado.');
   const detectedStatusColumn=previous&&statusOptions.includes(previous.statusColumn||'STATUS DO PROCESSO')?
    previous.statusColumn||'STATUS DO PROCESSO':statusOptions.length===1?statusOptions[0]:'STATUS DO PROCESSO';
   const target={category:activeCategory,link:targetLink.trim(),worksheet:selected,headerRow:detectedHeaderRow,statusColumn:detectedStatusColumn};
   const setting=normalizedSetting();
   // Se os dois editores foram alterados, salvar ambos no mesmo documento.
   // Se apenas o vínculo mudou, preservar o mapeamento remoto mais recente.
   const persistedSetting=editDirty
    ?(await saveSharedZohoConfig({category:activeCategory as ZohoCategory,target,setting},currentUserId),setting)
    :await saveSharedZohoTarget(activeCategory as ZohoCategory,target,currentUserId,setting);
   saveZohoEditSetting(persistedSetting);
   setEditSetting(persistedSetting);
   const next=[...targets.filter(x=>x.category!==activeCategory),target];
   localStorage.setItem(TARGETS_KEY,JSON.stringify(next));setTargets(next);
   clearEditDirty();clearTargetDirty();
   setTargetWorksheet(target.worksheet);setHeaderRow(target.headerRow);setStatusColumn(target.statusColumn);
   setError('');setMessage('Vínculo e configurações preservados no Firestore para '+activeCategory+'. Os campos permanecerão ao trocar de aba.');
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar o vínculo compartilhado. Os dados digitados foram preservados.');}
  finally{savingRef.current=false;setBusy(false);}
 };
 const saveEditSettings=async()=>{
  if(!sharedReady||sharedError)return;
  // Se o link também mudou, confirmar tudo junto; nunca trocar o link digitado pelo cache.
  if(targetDirty){await saveTarget();return;}
  savingRef.current=true;setBusy(true);
  try{
   const setting=normalizedSetting();
   const invalid=Object.values(setting.columns).find(name=>name&&!permittedZohoColumn(name));
   if(invalid)throw Error('A coluna '+invalid+' é protegida ou inválida.');
   const savedTarget=await saveSharedZohoMapping(activeCategory as ZohoCategory,setting,currentUserId);
   saveZohoEditSetting(setting);
   setEditSetting(setting);
   clearEditDirty();
   const updatedTargets=targets.filter(x=>x.category!==activeCategory);
   if(savedTarget)updatedTargets.push(savedTarget);
   localStorage.setItem(TARGETS_KEY,JSON.stringify(updatedTargets));
   setTargets(updatedTargets);
   setError('');setMessage('Mapeamento de '+activeCategory+' confirmado no Firestore. '+(setting.enabled&&(!savedTarget||status!=='connected')?'Sincronização pendente de vínculo e/ou OAuth.':'Os dados foram preservados.'));
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar a configuração. Os campos digitados continuam disponíveis.');}
  finally{savingRef.current=false;setBusy(false);}
 };
 const removeTarget=async()=>{
  if(!sharedReady||sharedError)return;
  if(editDirty){setError('Salve primeiro o mapeamento pendente. Remover o vínculo não deve descartar alterações digitadas.');return;}
  savingRef.current=true;setBusy(true);
  try{
   const persistedSetting=await saveSharedZohoTarget(activeCategory as ZohoCategory,null,currentUserId,normalizedSetting());
   saveZohoEditSetting(persistedSetting);setEditSetting(persistedSetting);
   const next=targets.filter(x=>x.category!==activeCategory);
   localStorage.setItem(TARGETS_KEY,JSON.stringify(next));setTargets(next);
   clearTargetDirty();setTargetLink('');setTargetWorksheet('');setWorksheetChoices([]);
   setHeaderRow(2);setStatusColumn('STATUS DO PROCESSO');
   setError('');setMessage('Vínculo removido. Os mapeamentos cadastrados permanecem salvos no Firestore; nenhuma linha Zoho foi excluída.');
  }catch(e){setError(e instanceof Error?e.message:'Não foi possível remover o vínculo compartilhado.');}
  finally{savingRef.current=false;setBusy(false);}
 };
 const columns=useMemo(()=>{if(!data)return [];const keys=data.columns?.length?data.columns:Array.from(new Set(data.records.flatMap(x=>Object.keys(x))));const requested=columnOrder.split(',').map(v=>v.trim()).filter(Boolean);const picked=new Set<string>();const prioritized=requested.map(name=>keys.find(key=>normalizeColumn(key)===normalizeColumn(name))).filter((key):key is string=>Boolean(key)).filter(key=>{if(picked.has(key))return false;picked.add(key);return true;});const ordered=[...prioritized,...keys.filter(key=>!picked.has(key))];return ordered.filter(x=>x.toLowerCase().includes(columnFilter.toLowerCase()));},[data,columnFilter,columnOrder]);
 const shownRows=useMemo(()=>data?.records.slice(previewPage*50,(previewPage+1)*50)||[],[data,previewPage]);
 const verifyWorker=async()=>{
  setWorkerCheck('checking');setWorkerProblem('');
  try{
   const health=await checkZohoWorkerHealth();
   setWorkerRelease(health.release||'Versão desconhecida');
   if(health.release!==ZOHO_REQUIRED_RELEASE){
    setWorkerCheck('outdated');
    setWorkerProblem('API desatualizada no Cloudflare: publique o Worker flowtask-zoho-api. O frontend e o GitHub Actions não publicam esta API.');
   }else setWorkerCheck('ready');
  }catch(e){
   setWorkerCheck('error');
   setWorkerProblem(e instanceof Error?e.message:'Falha ao conferir a versão da API Zoho.');
  }
 };
 const refresh=async()=>{
  try{const state=await zohoSheetStatus();setStatus(state.connected?'connected':'disconnected');}
  catch(e){setStatus('error');setError(e instanceof Error?e.message:'Não foi possível verificar a Zoho.');}
 };
 useEffect(()=>{
  let alive=true;
  void checkZohoWorkerHealth().then(health=>{if(!alive)return;setWorkerRelease(health.release||'Versão desconhecida');setWorkerCheck(health.release===ZOHO_REQUIRED_RELEASE?'ready':'outdated');if(health.release!==ZOHO_REQUIRED_RELEASE)setWorkerProblem('A API publicada não está na mesma versão do FLOWTASK. Publique o Worker Zoho antes de reenviar etapas.');}).catch(e=>{if(alive){setWorkerCheck('error');setWorkerProblem(e instanceof Error?e.message:String(e));}});
  const query=new URLSearchParams(window.location.search);
  const zoho=query.get('zoho');
  if(zoho==='connected'||zoho==='error'){
   if(zoho==='connected')setMessage('Autorização Zoho concluída. A conexão está disponível neste usuário.');
   else setError('Não foi possível concluir a autorização Zoho. Confira a configuração e tente novamente.');
   query.delete('zoho');
   const url=window.location.pathname+(query.toString()?'?'+query.toString():'')+window.location.hash;
   window.history.replaceState(window.history.state,'',url);
  }
  zohoSheetStatus().then(r=>{if(alive)setStatus(r.connected?'connected':'disconnected');})
   .catch(e=>{if(alive){setStatus('error');setError(e instanceof Error?e.message:'Falha na consulta da conexão.');}});
  return ()=>{alive=false;};
 },[]);
 useEffect(()=>{
  let alive=true;
  const check=()=>{void zohoSheetStatus().then(result=>{if(alive)setStatus(result.connected?'connected':'disconnected');})
   .catch(()=>{if(alive)setStatus('error');});};
  const timer=window.setInterval(check,5*60*1000);
  window.addEventListener('focus',check);
  return ()=>{alive=false;window.clearInterval(timer);window.removeEventListener('focus',check);};
 },[]);
 const backup=async()=>{
  setBusy(true);setError('');setMessage('');
  try{const count=await exportAllProcessesBackup();setMessage(`Backup CSV preparado com ${count} processos. Confirme o arquivo na pasta de downloads e mantenha uma cópia segura.`);}
  catch(e){setError(e instanceof Error?e.message:'Falha ao gerar backup.');}
  finally{setBusy(false);}
 };
 const connect=async()=>{
  setError('');setMessage('');setBusy(true);
  try{
   const {url}=await startZohoSheet();
   const next=new URL(url);
   if(next.protocol!=='https:'||!/^accounts\.(?:zoho\.(?:com|eu|in|jp|sa|uk|ae|sg|com\.au|com\.cn)|zohocloud\.ca)$/.test(next.hostname))
    throw Error('O servidor retornou uma página de autorização inválida.');
   window.location.assign(next.toString());
  }catch(e){
   setError(e instanceof Error?e.message:'Não foi possível iniciar a autorização Zoho.');
   setBusy(false);
  }
 };
 const disconnect=async()=>{
  if(!window.confirm('Desconectar sua conta Zoho do FLOWTASK?'))return;
  setBusy(true);setError('');setMessage('');
  try{await disconnectZohoSheet();setStatus('disconnected');setData(null);setMessage('Conta Zoho desconectada.');}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível desconectar.');}
  finally{setBusy(false);}
 };
 const consultSelected=async()=>{
  const item=targets.find(x=>x.category===activeCategory);
  if(!item){setError('Salve o vínculo desta categoria antes de consultar.');return;}
  
  setBusy(true);setError('');setMessage('');setData(null);
  try{
   const response=await readZohoSheet(extractZohoResourceId(item.link),item.worksheet,item.headerRow||2);
   setData(response);setPreviewPage(0);setInspectRow(null);if(response.records.length===0){setMessage('');setError(response.diagnostic||'A Zoho retornou zero registros. Isso não comprova que a planilha esteja vazia. Confira a estrutura da tabela e os logs da API.');}else setMessage('Consulta de '+activeCategory+' concluída: '+response.records.length+' registros encontrados.');
  }catch(e){setError(e instanceof Error?e.message:'Falha ao consultar planilha vinculada.');}
  finally{setBusy(false);}
 };
 const exportOriginal=async()=>{
  setBusy(true);setError('');setMessage('');
  try{
   const result=await exportSyncedZohoShape(activeCategory,tasks,stages);
   downloadZohoCsv(result);
   setMessage('CSV na estrutura original da Zoho: '+result.rows+' linhas, '+result.matched+' etapas espelhadas; cabeçalhos e ordem preservados.');
  }catch(error){setError(error instanceof Error?error.message:'Não foi possível exportar a estrutura Zoho.');}
  finally{setBusy(false);}
 };
 const retryStage=async()=>{
  const task=tasks.find(t=>t.id===retryTaskId&&t.category===activeCategory);
  if(!task){setError('Selecione um processo da categoria para reenviar a etapa.');return;}
  setBusy(true);setError('');setMessage('');
  try{
   const editEnabled=getZohoEditSetting(task.category).enabled;
   const result=editEnabled?await retryZohoMappedProcess(task,stages):await syncProcessStageToZoho(task,stages);
   if(result.kind==='no-target')throw Error('Esta categoria não tem planilha Zoho vinculada.');
   if(result.kind==='disabled')throw Error('Ative a configuração automática para reenviar todos os campos.');
   const label=editEnabled?'colunas '+('columns'in result?(result.columns||[]).join(', '):''):'status '+('stage'in result?result.stage:'');
   setMessage('Chave '+result.key+' • '+label+' • '+(result.kind==='updated'?'alteração confirmada na Zoho.':'Zoho já tinha esses valores.'));
  }catch(error){setError(error instanceof Error?error.message:'Não foi possível atualizar a etapa na Zoho.');}
  finally{setBusy(false);}
 };
 return <section aria-labelledby="zoho-sheet-heading" className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
  {sharedError&&<p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900">{sharedError}. A configuração compartilhada não foi confirmada.</p>}
  {!sharedReady&&!sharedError&&<p role="status">Carregando configurações Zoho compartilhadas…</p>}
  <div className="flex flex-wrap items-center justify-between gap-2">
   <div><h2 id="zoho-sheet-heading" className="text-lg font-extrabold text-blue-950">Zoho Sheet — OAuth 2.0</h2>
    <p className="text-xs text-slate-600">Conexão do administrador · consulta por Chave (Obra + Venda), atualização de etapa e exportação no formato da planilha.</p></div>
   <span role="status" className="rounded-full border px-3 py-1 text-xs font-semibold text-slate-700">
    {status==='checking'?'Verificando…':status==='connected'?'Conectado':status==='disconnected'?'Não conectado':'Verificação indisponível'}
   </span>
  </div>
  <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
    <h3 className="text-sm font-bold text-amber-950">Backup de todos os processos</h3>
    <p className="text-xs text-amber-900">Exporte os processos do Firestore para um arquivo CSV compatível com planilhas. A última coluna contém o JSON completo de cada processo, incluindo comentários, anexos referenciados, histórico e informações financeiras. Os arquivos físicos de anexos não são incluídos.</p>
    <button type="button" disabled={busy} onClick={()=>void backup()} className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Exportar backup completo (CSV)</button>
    <p className="text-xs text-amber-900">Esse download exige acesso ao banco e não envia dados automaticamente ao Zoho. Guarde o arquivo em local restrito devido aos dados pessoais.</p>
  </div>
  <p className="text-sm text-slate-700">Autorize o FLOWTASK a consultar planilhas na sua conta Zoho. Seus tokens ficam protegidos no servidor. O banco principal continua sendo o Firebase Firestore.</p>
  <div className="flex flex-wrap gap-2">
   {status!=='connected'&&<button type="button" disabled={busy||status==='checking'} onClick={()=>void connect()} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Conectar Zoho Sheet</button>}
   {status==='connected'&&<button type="button" disabled={busy} onClick={()=>void disconnect()} className="rounded-lg border border-rose-400 px-4 py-2 text-sm font-semibold text-rose-700 disabled:opacity-50">Desconectar Zoho</button>}
   <button type="button" disabled={busy} onClick={()=>void refresh()} className="rounded-lg border px-4 py-2 text-sm text-slate-700 disabled:opacity-50">Verificar conexão</button>
  <button type="button" disabled={busy||workerCheck==='checking'} onClick={()=>void verifyWorker()} className="rounded-lg border border-indigo-400 px-4 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50">Verificar Worker publicado</button>
  </div>
  <div role="status" aria-live="polite" className="rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs text-slate-800">
   <strong>Diagnóstico da API Zoho:</strong> {workerCheck==='ready'?'Worker atualizado e com rotas anunciadas.':workerCheck==='checking'?'Conferindo a versão efetivamente publicada.':workerCheck==='outdated'?'Worker desatualizado.':'Não foi possível confirmar a versão publicada.'}
   {workerRelease&&<p>Release publicada: <code>{workerRelease}</code></p>}
   {workerProblem&&<p className="font-semibold text-amber-900">{workerProblem}</p>}
   <p>Conexão OAuth e Worker atualizado são verificações diferentes. Nenhuma delas, isoladamente, comprova permissão de escrita na planilha.</p>
  </div>
  <div className="space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-4">
   <h3 className="text-sm font-bold text-indigo-950">Planilhas por tipo de processo</h3>
   <p className="text-xs text-slate-700">Salve somente o link da planilha. O sistema identifica a aba e seus cabeçalhos, e a vinculação será compartilhada pelo Firestore. Nenhum dado é alterado pela conexão.</p>
   <label className="block text-sm font-semibold text-slate-800">Tipo de processo
    <select value={activeCategory} disabled={busy} onChange={e=>selectCategory(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm">
     {CATEGORY_OPTIONS.map(cat=><option key={cat} value={cat}>{cat}</option>)}
    </select>
   </label>
   <label className="block text-sm font-semibold text-slate-800">Link da planilha Zoho
    <input value={targetLink} onChange={e=>{markTargetDirty();setTargetLink(e.target.value);setTargetWorksheet('');setWorksheetChoices([]);}}
      placeholder="https://sheet.zoho.com/sheet/open/..." className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-sm"/>
    <span className="mt-1 block text-xs font-normal text-slate-600">Abas, cabeçalhos e coluna da etapa são identificados automaticamente pelo link. A primeira autorização Zoho exige sua confirmação.</span>
   </label>
   {worksheetChoices.length>1&&<label className="block text-sm font-semibold text-amber-900">Várias abas encontradas: escolha a correspondente a {activeCategory}
     <select value={targetWorksheet} onChange={e=>{markTargetDirty();setTargetWorksheet(e.target.value);}}
      className="mt-1 w-full rounded-lg border border-amber-400 bg-white p-2 text-sm">
      <option value="">Selecione a aba correta</option>
      {worksheetChoices.map(name=><option value={name} key={name}>{name}</option>)}
     </select>
    </label>}
   {targets.some(x=>x.category===activeCategory)&&<p className="text-xs text-indigo-950">Aba identificada: <strong>{targets.find(x=>x.category===activeCategory)?.worksheet}</strong> · cabeçalho {headerRow} · coluna de etapa {statusColumn}</p>}
   <div className="flex flex-wrap gap-2">
    <button type="button" disabled={busy||!sharedReady||Boolean(sharedError)} onClick={()=>void saveTarget()} className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white">Salvar vínculo</button>
    {targets.some(x=>x.category===activeCategory)&&<button type="button" disabled={busy||!sharedReady||Boolean(sharedError)} onClick={()=>void removeTarget()} className="rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700">Remover vínculo</button>}
    {status==='connected'&&<button type="button" disabled={busy} onClick={()=>void consultSelected()} className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50">Consultar registros da planilha vinculada</button>}
   </div>
   {status==='connected'&&targets.some(x=>x.category===activeCategory)&&<div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 space-y-2">
    <h4 className="text-sm font-bold text-emerald-950">Chave Obra + Venda · sincronização com o FLOWTASK</h4>
    <p className="text-xs text-emerald-950">Ao avançar uma etapa, o FLOWTASK localizará a linha pela coluna Chave (ex.: A45656) e modificará apenas o campo de status configurado. Para uma exportação, a ordem e os nomes originais das colunas serão mantidos.</p>
    <div className="flex flex-wrap gap-2">
     <button type="button" disabled={busy} onClick={()=>void exportOriginal()} className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">Exportar CSV na estrutura original da Zoho</button>
     <select value={retryTaskId} onChange={e=>setRetryTaskId(e.target.value)} aria-label="Selecionar processo para reenviar à Zoho" className="rounded-lg border p-2 text-xs">
      <option value="">Selecione um processo para reenviar</option>
      {tasks.filter(t=>t.category===activeCategory).map(task=>{let key='';try{key=taskZohoProcessKey(task);}catch{/* cadastro sem chave não pode ser atualizado */}return <option key={task.id} value={task.id} disabled={!key}>{task.processNumber} — {key||'SEM CHAVE'} — {task.clientName}</option>;})}
     </select>
     <button type="button" disabled={busy||!retryTaskId} onClick={()=>void retryStage()} className="rounded-lg border border-emerald-700 px-3 py-2 text-xs font-bold text-emerald-950 disabled:opacity-50">Reenviar dados mapeados / etapa pela Chave</button>
    </div>
   </div>}
   <section aria-label="Sincronização automática de cada alteração com a Zoho Sheet" className="rounded-xl border-2 border-teal-400 bg-teal-50 p-4 space-y-3 text-teal-950">
    <div>
     <h4 className="font-bold text-base">Sincronização automática de alterações — Sistema Corrente</h4>
     <p className="text-xs leading-5">Ao salvar qualquer alteração de processo, o FLOWTASK localiza a linha por <strong>Chave = Obra + Venda</strong> e escreve apenas os campos que você mapear aqui, depois que o Firestore confirmar o salvamento. A mudança de etapa também é sincronizada na coluna de status configurada. Nunca substitui linhas inteiras nem cria novas vendas.</p>
    </div>
    {(editDirty||targetDirty)&&<p role="status" className="rounded border border-amber-300 bg-amber-50 p-2 text-xs font-semibold text-amber-950">Alterações não salvas. Use Salvar vínculo ou Salvar configuração de sincronização; as informações serão gravadas juntas quando ambos tiverem mudanças.</p>}
    <label className="inline-flex items-center gap-2 text-sm font-bold">
     <input type="checkbox" checked={editSetting.enabled} onChange={e=>{markEditDirty();setEditSetting(prev=>({...prev,enabled:e.target.checked}));}}/>
     Ativar edição automática na Zoho para {activeCategory}
    </label>
    <p className="text-xs">Preencha os nomes <strong>exatos</strong> das colunas da planilha ou escolha uma coluna vista na prévia. Campos não mapeados nunca serão alterados. Colunas de identidade (Chave, Venda, Obra), dados pessoais e valores financeiros ficam protegidos até existir uma regra própria.</p>
    <datalist id="zoho-editable-columns">{(data?.columns||[]).filter(permittedZohoColumn).map(column=><option key={column} value={column}/>)}</datalist>
    <div className="grid gap-3 sm:grid-cols-2">
     {([...Object.entries(ZOHO_EDITABLE_FIELDS),
        ...formCatalog.fields.filter(field=>field.active&&(!field.categories.length||field.categories.includes(activeCategory as typeof field.categories[number]))&&
          field.kind!=='number'&&!/CPF|CNPJ|TELEFONE|CELULAR|EMAIL|SENHA|TOKEN|DOCUMENTO|CHAVE|VALOR|IPTU|CUSTAS|SALDO/i.test(field.label))
          .map(field=>['customFields.extra:'+field.id,field.label])
        ] as [EditableProcessField,string][]).map(([field,label])=><label key={field} className="text-xs font-semibold">
       {label} <span className="font-normal opacity-70">→ coluna Zoho</span>
       <input aria-label={'Coluna Zoho de '+label} list="zoho-editable-columns" value={editSetting.columns[field]||''}
        onChange={e=>{markEditDirty();setEditSetting(prev=>({...prev,columns:{...prev.columns,[field]:e.target.value}}));}}
        placeholder="Não sincronizar" maxLength={110}
        className="mt-1 block w-full rounded-lg border border-teal-300 bg-white p-2 text-sm text-slate-950"/>
      </label>)}
    </div>
     <details className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-xs text-amber-950">
      <summary className="cursor-pointer font-bold">Valores financeiros e cálculos — mapeamento de referência (sem escrita automática)</summary>
      <p className="my-2">Associe também os valores financeiros digitados no cadastro às colunas da Zoho. O vínculo é salvo como referência, mas NÃO grava valores financeiros na planilha nem sobrescreve saldos existentes.</p>
      <div className="grid gap-3 sm:grid-cols-2">
       {(Object.entries(ZOHO_FINANCIAL_FIELDS) as [keyof typeof ZOHO_FINANCIAL_FIELDS,string][]).map(([field,label])=><label key={field} className="font-semibold">
        {label} <span className="font-normal">→ coluna Zoho</span>
        <input aria-label={'Coluna Zoho de '+label} list="zoho-all-columns" value={editSetting.financialColumns?.[field]||''}
         onChange={e=>{markEditDirty();setEditSetting(prev=>({...prev,financialColumns:{...prev.financialColumns,[field]:e.target.value}}));}}
         placeholder="Sem correspondência" maxLength={110}
         className="mt-1 block w-full rounded-lg border border-amber-400 bg-white p-2 text-sm text-slate-950"/>
       </label>)}
      </div>
     </details>
     <datalist id="zoho-all-columns">{(data?.columns||[]).map(column=><option key={column} value={column}/>)}</datalist>
    <div className="rounded-lg border border-teal-300 bg-white p-3 text-xs leading-5">
     <strong>Etapa do processo:</strong> usa sempre a coluna de status selecionada acima ({statusColumn}); não precisa repetir esse mapeamento.
     <p>Configure e salve cada categoria separadamente. As preferências são armazenadas no Firestore ao clicar em Salvar; cada usuário ainda deve autorizar o OAuth.</p>
    </div>
    <button type="button" disabled={busy||!sharedReady||Boolean(sharedError)} onClick={()=>void saveEditSettings()}
      className="rounded-lg bg-teal-800 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Salvar configuração de sincronização</button>
   </section>
   <div className="space-y-1">{CATEGORY_OPTIONS.map(category=><p key={category} className="text-xs text-slate-700"><strong>{category}:</strong> {targets.some(x=>x.category===category)?'Vínculo configurado neste navegador':'Não configurado'}</p>)}</div>
  </div>
  {status!=='connected'&&targets.length>0&&<p className="text-xs font-semibold text-amber-700">Para consultar as planilhas cadastradas, conecte sua conta Zoho acima e confira o status da autorização.</p>}
  {busy&&<p role="status" className="text-sm text-indigo-700">Processando solicitação…</p>}
  {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
  {message&&<p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
  {data&&<div className="space-y-2">
   <h3 className="font-semibold text-blue-950">Prévia da aba: {data.worksheet} ({data.records.length} registros)</h3>
   {data.truncated&&<p className="text-xs text-amber-800">Limite de segurança: 5.000 registros por consulta. Para volumes maiores, será necessária navegação no servidor.</p>}
   <div className="flex flex-wrap items-center gap-3"><label className="text-xs font-semibold">Filtrar colunas <input value={columnFilter} onChange={e=>setColumnFilter(e.target.value)} className="ml-2 rounded border p-2" placeholder="Nome da coluna"/></label><span className="text-xs text-slate-600">{columns.length} colunas · registros em ordem da linha original</span></div>
   <details className="rounded border border-slate-300 bg-white p-3 text-slate-900"><summary className="cursor-pointer text-xs font-semibold">Organizar colunas e conferir dados</summary>
    <label className="mt-2 block text-xs">Ordem padrão das 35 colunas (editável, separadas por vírgula)<input value={columnOrder} onChange={e=>setColumnOrder(e.target.value)} className="mt-1 w-full rounded border p-2 text-sm" placeholder="CÓD. OBRA, CHAVE, LOTEAMENTO, VENDA"/></label>
    <p className="mt-1 text-xs text-slate-600">A ordem de colunas nesta visualização é independente da ordem física da Zoho. Nenhum valor ou cabeçalho é alterado na planilha.</p>
   </details>
   {!data.records.length?<p className="text-sm text-slate-600">Nenhum registro encontrado nesta aba.</p>:
   <div className="max-h-[470px] overflow-auto rounded-lg border">
    <table className="min-w-full border-collapse text-xs">
     <thead className="sticky top-0 bg-slate-100"><tr><th className="border bg-slate-100 p-2 text-slate-900">Linha</th>{columns.map(c=><th scope="col" key={c} className="whitespace-nowrap border border-slate-300 bg-slate-100 p-2 text-left text-slate-900">{c}</th>)}</tr></thead>
     <tbody>{shownRows.map((row,index)=><tr key={previewPage*50+index} className="bg-white even:bg-slate-50"><td className="sticky left-0 border bg-white p-2"><button type="button" className="font-bold text-blue-700 underline" onClick={()=>setInspectRow(previewPage*50+index)}>{String(row.row_index??previewPage*50+index+1)}</button></td>
      {columns.map(col=><td key={col} className="max-w-[240px] whitespace-pre-wrap break-words border border-slate-200 p-2 text-slate-900">{String(row[col]??'')}</td>)}
     </tr>)}</tbody>
    </table>
   </div>}
   {inspectRow!==null&&data.records[inspectRow]&&<section className="space-y-2 rounded border border-indigo-300 bg-white p-3 text-slate-900"><div className="flex items-center justify-between"><h4 className="text-sm font-bold">Conferência da linha {String(data.records[inspectRow].row_index??inspectRow+1)}</h4><button type="button" className="text-xs underline" onClick={()=>setInspectRow(null)}>Fechar</button></div><p className="text-xs text-slate-600">Todos os campos que a API devolveu para esta linha, sem reorganizar valores:</p><dl className="grid gap-2 sm:grid-cols-2">{Object.entries(data.records[inspectRow]).map(([key,value])=><div key={key} className="border-b pb-1"><dt className="text-xs font-semibold">{key}</dt><dd className="break-words text-xs">{String(value??'')}</dd></div>)}</dl></section>}
   {data.records.length>50&&<div className="flex items-center gap-3"><button type="button" disabled={previewPage===0} onClick={()=>setPreviewPage(v=>Math.max(0,v-1))} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Anterior</button><span className="text-xs">Página {previewPage+1} de {Math.ceil(data.records.length/50)}</span><button type="button" disabled={(previewPage+1)*50>=data.records.length} onClick={()=>setPreviewPage(v=>v+1)} className="rounded border px-3 py-1 text-xs disabled:opacity-40">Próxima</button></div>}
  </div>}
  <p className="text-xs text-amber-800">A conexão Zoho utiliza Cloudflare Workers Free, não Firebase Cloud Functions. Publique o código OAuth do Worker, execute o esquema D1 e configure os Secrets. Não informe Client Secret ou refresh token aqui.</p>
 </section>;
}