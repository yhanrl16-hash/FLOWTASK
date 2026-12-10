import './workspaceTabs.css';
import {CorrespondenceProtocolView} from './components/CorrespondenceProtocolView';
import {manualClearanceNotices,reconcileManualClearanceNotices} from './utils/manualClearanceNotices';
import {paymentCalendarDay as manualAlertCalendarDay} from './utils/paymentDataValidation';
import {findDuplicateProcesses,formatDuplicateProcessMessage} from './utils/processDuplicateGuard';
import {recordTechnicalEvent,classifyTechnicalFailure} from './utils/technicalLogs';
import {effectiveInspectionPendings} from './utils/reviewPendings';
import {validateRemittanceDay} from './utils/processRemittance';
import type {ArchiveDispatchExpectation} from './utils/archiveDispatchReversal';
import type {FinanceDispatchExpectation,FinanceQueueAction} from './utils/financeDispatchActions';
import {missingUnilateralFinancialRequirements,isFormalFinalStage} from './utils/unilateralFinancialFinalization';
import {FinanceDispatchView} from './components/FinanceDispatchView';
import {financeDispatchBuckets} from './utils/financeDispatch';
import {ARCHIVE_NAVIGATION_TABS,getArchiveNavigationBuckets,archiveNavigationBucket,type ArchiveNavigationTab} from './utils/archiveNavigation';
import {afterApproval,ensurePostApprovalPendings,assertArchiveRequirements,explicitlyInArchive,missingArchiveRequirements,needsStageRecall,isArchiveStage,isPaymentCompletionStage,paymentSchedulingRequirements} from './utils/postApprovalRequirements';
import {useWallpaperSource} from './hooks/useWallpaperSource';
import {validRemoteWallpaper,normalizeWallpaperCredit,PROVIDER_NAMES} from './utils/wallpaperProviders';
import {approvalTimeComments} from './utils/approvalTimeComment';
import {buildApprovalDecision} from './utils/processApprovalDecision';
import {savedReviewForwardingOffer} from './utils/reviewForwardingStage';
import {APPROVAL_NAVIGATION_TABS,getApprovalNavigationBuckets,type ApprovalNavigationTab} from './utils/approvalNavigation';
import {PaymentEntriesSummary} from './components/ProcessPaymentEntries';
import {PaymentCenter} from './components/PaymentCenter';
import {synchronizeMaintenanceToAdmin} from './utils/maintenanceAdminSynchronization';
import {adminChangesConfirmed} from './utils/adminSaveConfirmation';
import {appendStageTransitionComment,stageTransitionSuggestion} from './utils/stageTransitionComment';
import {watchWorkflowParticipants,readWorkflowParticipantsFromServer} from './services/workflowParticipants';
import type {WorkflowParticipant} from './utils/workflowParticipants';
import {SearchableSelect} from './components/SearchableSelect';
import {correctCompanyWorkRecords} from './services/companyWorkCorrection';
import {restoreStandardTaskNames,standardizeExistingProcesses} from './services/processIdentity';
import {syncProcessStageToZoho} from './services/zohoStageSync';
import {syncNewProcessToZoho} from './services/zohoProcessInsert';
import type {ZohoSyncStatus} from './services/zohoSyncStatus';
import {syncZohoEditedProcess,getZohoEditSetting} from './services/zohoEditSync';
import {importAssociatedCsvProcesses,importNewBackupProcesses} from './services/administrativeCsvImport';
import {SimulationView} from './components/SimulationView';
import {applySimulationSourceValue,addSimulationSourceItem,simulationValueSources} from './utils/simulationValueSources';
import type {SimulationNewItem} from './utils/simulationValueSources';
import {appendGeneratedCommentBatch} from './utils/generatedCommentBatch';
import {planMunicipalPayment,type MunicipalPaymentDraft} from './utils/municipalPaymentSave';
import {paymentExcessIncrease} from './utils/paymentBudget';
import {processPaymentSources} from './utils/processPaymentSources';
import {resolveSimulationTab,isSimulationView} from './utils/simulationNavigation';
import type {SimulationTab} from './utils/simulationNavigation';
import { processNumberExists } from './utils/processNumber';
import {getMyPendingTasks} from './utils/myPendingTasks';
import {getProcessesInNavigationGroup,getOverdueProcesses,type ProcessNavigationGroup} from './utils/processNavigationCounts';
import {approvalLocalDateTimeToIso,hasApprovalForwardingDateTime,isAwaitingApprovalForwarding,synchronizeApprovalForwardingPending} from './utils/approvalForwardingPending';
import { canEditProcess, authorizeProcessAction } from './services/accessPolicy';
import {AccessGate,useAccess} from './components/AccessGate';
import {AccountManagementView} from './components/AccountManagementView';
import {readArchiveReportSignatures} from './services/archiveReportIdentity';
import {getExportFile,subscribeExportFile} from './utils/exportDownload';
import type {ExportFile} from './utils/exportDownload';
import {buildGlobalStatusNotices,reconcileGlobalStatusNotices} from './utils/globalStatusNotifications';
import {
 buildDuplicateAuditSnapshot,periodicDuplicateAuditDue,validateDuplicateDeletion,
 DUPLICATE_AUDIT_ENABLED_KEY,DUPLICATE_AUDIT_SNAPSHOT_KEY,DUPLICATE_AUDIT_DISMISSED_KEY,
 type DuplicateAuditSnapshot,
} from './utils/periodicDuplicateAudit';

import { NewFeaturesProvider } from './components/NewBadge';
import {TechnicalLogCapture,TechnicalLogsPanel,useTechnicalFailure} from './components/TechnicalLogsPanel';
import {GuardianBackupPanel,useGuardianBackup} from './components/GuardianBackupPanel';
import {PersonDirectoryProvider} from './components/PersonDirectoryContext';
import {LatestUpdateNotice} from './components/LatestUpdateNotice';
import React, { useState, useEffect, useRef } from 'react';
import {regularizeSharedPostApproval,recordSharedEffectiveApproval,recordSharedAnalysisStart,watchSharedProcesses,advanceSharedProcesses,forwardSharedProcesses,reverseSharedArchiveDispatches,changeSharedFinanceQueue,saveSharedProcess,deleteSharedProcess,migrateLocalProcesses,clearSharedProcesses} from './services/sharedProcesses';
import {
  ProcessTask,
  Stage,
  User,
  NotificationItem,
} from './types';
import {
  INITIAL_STAGES,
  MOCK_USERS,
  INITIAL_TASKS,
  INITIAL_NOTIFICATIONS,
} from './data/mockData';
import { calculateProcessSLA, SLA_MS, isTaskSlaExempt, isStageAfterApproval, isTaskClosed, isTaskCanceled, isStageSlaEnabled } from './utils/sla';
import {addWorkingMs,calculateWorkingMsBetween,saturdayAccessKey,setSlaSaturdayAccesses,type SlaWorkSchedule} from './utils/slaWorkSchedule';
import {saturdayAccessFailure} from './utils/flowAvailability';
import {watchSlaWorkSchedule,saveSlaWorkSchedule,watchSlaSaturdayAccesses,registerSlaSaturdayAccess} from './services/slaWorkSchedule';
import { Navbar } from './components/Navbar';
import {AccountSessionPanel} from './components/AccountSessionPanel';
import {NavigationPageHeader} from './components/NavigationPageHeader';
import {HoloGlobe} from './components/holograms/HoloGlobe';
import {ContextualSettingsDrawer} from './components/ContextualSettingsDrawer';
import {CardTransparencyControl,CardTransparencyDialog} from './components/CardTransparencyControl';
import {pagePaletteScope,pagePaletteKey,readPagePalette,writePagePalette,normalizePagePalette,effectivePagePalette,type PagePalette} from './utils/pagePalette';
import {StagePendingSettings} from './components/StagePendingSettings';
import {PARAMETER_SECTIONS} from './components/ConfigurationParametersView';
import { Sidebar, NavView,getSidebarItems,type WorkspaceItem } from './components/Sidebar';
import { FlowKnowledgeView } from './components/FlowKnowledgeView';
import { PaymentResponsibilitiesView } from './components/PaymentResponsibilitiesView';
import { NavigationStudio } from './components/NavigationStudio';
import {readNavigation,saveNavigation,normalizeNavigation,navigationKey,primaryNavigationId,type NavigationPrefs} from './utils/navigationStudio';
import {correctionProcesses,correctionHistory,type CorrectionTab} from './utils/correctionNavigation';
import { readSidebarOrder } from './utils/sidebarOrder';
import {navigationProcessLists,navigationGroupCount} from './utils/navigationGroupCounts';
import {stageDockLists,DOCK_DESTINATIONS,type DockRoute} from './utils/stageDockRouting';
import {StageDockRoutingSettings,StageDockQueue} from './components/StageDockRoutingSettings';
import {FlowtaskBrandSettings} from './components/FlowtaskBrandSettings';
import { resolvePresenceLocation } from './utils/presenceLocation';
import { OperationsCenter } from './components/OperationsCenter';
import {FlowIntelligenceView,type FlowIntelligenceSection} from './components/FlowIntelligenceView';
import {LayoutThemeSettings,loadLayoutColors,LAYOUT_COLORS_KEY,DEFAULT_LAYOUT_COLORS,validWallpaper} from './components/LayoutThemeSettings';
import type {LayoutColors} from './components/LayoutThemeSettings';
import {normalizeDesignTheme,designTheme} from './utils/designStudioThemes';
import {persistThemePreview,type ThemePreview} from './utils/designStudioPreview';
import {SeasonalAppearance, useSeasonalAppearance} from './components/SeasonalAppearance';
import {activeSeason, seasonalWallpaperUrl} from './utils/seasonalThemes';
import { CalendarView } from './components/CalendarView';
import { NotesView } from './components/NotesView';
import { ProcessListView } from './components/ProcessListView';
import { ProcessDetailModal } from './components/ProcessDetailModal';
import {resolveProcessPriority} from './utils/processPriority';
import { NewProcessModal } from './components/NewProcessModal';
import {oppositeSaleModality} from './utils/processDuplication';
import { StageChangeModal } from './components/StageChangeModal';
import {watchProcessAssigneeRules} from './services/processAssigneeSettings';
import {applyProcessAssigneeRule,PROCESS_ASSIGNEE_CATEGORIES,selectConfiguredAssignee,buildAssigneeDirectory} from './utils/processAssigneeRouting';
import type {ProcessAssigneeRules} from './utils/processAssigneeRouting';
import {ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE,isAssigneeConfigPending,isAssigneeConfigUnavailable} from './utils/assigneeRulesAvailability';
import {isPaymentSchedulingStage} from './utils/paymentStageHandoff';
import {savedPaymentContext} from './utils/stageRecordedContext';
import type {PaymentStageDetails} from './utils/paymentStageHandoff';
import { TransferModal } from './components/TransferModal';
import { StageManagerModal } from './components/StageManagerModal';
import { ReportsView } from './components/ReportsView';
import {watchAuditEnabled,setAuditEnabled,watchAuditEvents,recordAuditEvent,watchArchivedProcesses} from './services/sharedAudit';
import type {AuditEvent,ArchivedProcess} from './services/sharedAudit';
import {watchSpreadsheetPolicies,saveSpreadsheetPolicies,canSheetRead,canSheetWrite} from './services/spreadsheetPolicies';
import type {SheetPolicy,SheetMode,SheetPurpose} from './services/spreadsheetPolicies';
import { AuditLogView } from './components/AuditLogView';
import { SystemPreferencesView } from './components/SystemPreferencesView';
import {ConfigurationParametersView,type ParameterSection} from './components/ConfigurationParametersView';
import { AboutAppView } from './components/AboutAppView';
import { exitAccount } from './services/accountAccess';
import { AdvancedSettingsView } from './components/AdvancedSettingsView';
import {SettingsBackupPanel} from './components/SettingsBackupPanel';
import {DriveProcessBackupPanel} from './components/DriveProcessBackupPanel';
import {useDriveProcessBackup} from './hooks/useDriveProcessBackup';
import type {ConfirmedProcessBackup} from './utils/driveProcessBackup';
import { BlankReportTemplateSettings } from './components/BlankReportTemplateSettings';
import { CommentGeneratorView } from './components/CommentGeneratorView';
import { EditProcessModal } from './components/EditProcessModal';
import { RulesAndCalcConfigView } from './components/RulesAndCalcConfigView';
import { User as FirebaseUser } from 'firebase/auth';
import { clearSessionDraftScope, readSessionDraft, useSessionDraftState, writeSessionDraft } from './hooks/useSessionDraftState';
import { auth, initAuth, googleSignIn, disconnectSheets } from './services/googleAuth';
import { syncAllTasksToSpreadsheet } from './services/googleSheets';
import { GoogleSheetsModal } from './components/GoogleSheetsModal';
import {ZohoSheetPanel} from './components/ZohoSheetPanel';
import {watchSharedZohoConfigs,cacheSharedZohoConfigs} from './services/sharedZohoConfigs';
import {auditSavedZohoSheets,ZOHO_SHEET_AUDIT_INTERVAL_MS,ZOHO_SHEET_AUDIT_ENABLED_KEY} from './services/zohoSheetAudit';
import type {ZohoAuditTarget} from './services/zohoSheetAudit';
import type {ZohoAuditSnapshot} from './utils/zohoSheetAudit';
import { synchronizeSafely,preserveFirestoreWorkflowState } from './services/safeSheetSync';
import {watchSharedStages,saveSharedStages} from './services/sharedStages';
import {addArchiveFinanceStage,isArchiveFinanceStage} from './utils/archiveStageCatalog';
import {validateStageCatalogDraft} from './utils/flowDesignerCatalog';

export function App() {
  const [savedLayoutColors,setSavedLayoutColors] = useState<LayoutColors>(loadLayoutColors);
  const [themePreview,setThemePreview] = useState<ThemePreview|null>(null);
  const [compareSavedTheme,setCompareSavedTheme] = useState(false);
  const [themeNotice,setThemeNotice] = useState('');
  const [cardPaletteOpen,setCardPaletteOpen]=useState(false);
  const globalLayoutColors=themePreview&&!compareSavedTheme?themePreview.value:savedLayoutColors;
  const [slaWorkSchedule,setSlaWorkSchedule]=useState<SlaWorkSchedule>({workingDays:[1,2,3,4,5],intervals:[{start:'08:00',end:'12:00'},{start:'13:00',end:'18:00'}]});
  const [slaScheduleReady,setSlaScheduleReady]=useState(false);
  const [flowScheduleRetry,setFlowScheduleRetry]=useState(0);
  const [saturdayAccessReady,setSaturdayAccessReady]=useState(false);
  const [slaScheduleError,setSlaScheduleError]=useState('');
  useEffect(()=>watchSlaWorkSchedule(value=>{setSlaWorkSchedule(value);setSlaScheduleReady(true);setSlaScheduleError('');},error=>{setSlaScheduleError(error.message);setSlaScheduleReady(false);}),[flowScheduleRetry]);
  const handleSaveSlaSchedule=async(value:SlaWorkSchedule)=>{await saveSlaWorkSchedule(value,currentUser.id);setSlaWorkSchedule(value);};
  const previewLayoutColors=(colors:LayoutColors,protocol:0|1=0)=>{
    const safe=normalizeDesignTheme({...colors,wallpaper:validWallpaper(colors.wallpaper)?colors.wallpaper:undefined},DEFAULT_LAYOUT_COLORS);
    setThemePreview(JSON.stringify(safe)===JSON.stringify(savedLayoutColors)?null:{value:safe,protocol});
    setCompareSavedTheme(false);setThemeNotice('');
  };
  const discardThemePreview=()=>{setThemePreview(null);setCompareSavedTheme(false);setThemeNotice('Prévia descartada. Tema salvo restaurado.');};
  const applyThemePreview=()=>{
    if(!themePreview)return;
    try{
      const result=persistThemePreview(localStorage,LAYOUT_COLORS_KEY,savedLayoutColors,themePreview);
      setSavedLayoutColors(themePreview.value);setThemePreview(null);setCompareSavedTheme(false);
      setThemeNotice(result.historySaved?'Tema salvo neste navegador.':'Tema salvo, mas não foi possível registrar o histórico local.');
    }catch{setThemeNotice('Não foi possível salvar neste navegador. A prévia continua ativa; tente novamente ou descarte.');}
  };
  const access=useAccess();
  const [tasks, setTasks] = useState<ProcessTask[]>(() => {
    const saved = localStorage.getItem('gestaofluxo_tasks');
    if (saved !== null) {
      try {
        const parsed: ProcessTask[] = JSON.parse(saved);
        return Array.isArray(parsed) ? parsed : [];
      } catch (e) {
        return [];
      }
    }
    return [];
  });
  const [stages, setStages] = useState<Stage[]>(() => {
    const saved = localStorage.getItem('gestaofluxo_stages');
    if (saved !== null) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return INITIAL_STAGES;
      }
    }
    return INITIAL_STAGES;
  });
  const [sharedConnectionRevision,reconnectShared]=useState(0);
  useEffect(()=>{const online=()=>reconnectShared(v=>v+1);window.addEventListener('online',online);return ()=>window.removeEventListener('online',online);},[]);
  const [sharedStagesReady,setSharedStagesReady]=useState(false);
  const [sharedStagesExists,setSharedStagesExists]=useState(false);
  const [sharedStagesError,setSharedStagesError]=useState('');
  const stageSaveQueue=useRef<Promise<void>>(Promise.resolve());
  useEffect(()=>{
    return watchSharedStages(remote=>{
      setSharedStagesReady(true);
      setSharedStagesError('');
      setSharedStagesExists(remote!==null);
      if(remote){
        setStages(previous=>{
          if(JSON.stringify(previous)!==JSON.stringify(remote)){
            try{
              if(!localStorage.getItem('gestaofluxo_stages_pre_shared_backup')){
                localStorage.setItem('gestaofluxo_stages_pre_shared_backup',JSON.stringify(previous));
              }
            }catch{ /* Local backup unavailable. */ }
          }
          return remote;
        });
      }
    },error=>{setSharedStagesReady(false);setSharedStagesError('Falha ao carregar as etapas compartilhadas: '+error.message);});
  },[sharedConnectionRevision]);
  const [transferParticipants,setTransferParticipants]=useState<WorkflowParticipant[]>([]);
  const [participantDirectoryError,setParticipantDirectoryError]=useState('');
  const [participantDirectoryReady,setParticipantDirectoryReady]=useState(false);
  const [participantDirectoryRefreshing,setParticipantDirectoryRefreshing]=useState(false);
  const participantRevision=useRef(0),participantRefreshRequest=useRef(0);
  useEffect(()=>watchWorkflowParticipants(items=>{participantRevision.current++;setTransferParticipants(items);setParticipantDirectoryReady(true);setParticipantDirectoryError('');},e=>{participantRevision.current++;setParticipantDirectoryReady(false);setParticipantDirectoryError(e.message);},true),[]);
  const refreshParticipantDirectory=async()=>{
    const request=++participantRefreshRequest.current,revision=participantRevision.current;
    setParticipantDirectoryRefreshing(true);
    try{const items=await readWorkflowParticipantsFromServer();if(request===participantRefreshRequest.current&&revision===participantRevision.current){setTransferParticipants(items);setParticipantDirectoryReady(true);setParticipantDirectoryError('');}}
    catch(e){if(request===participantRefreshRequest.current&&revision===participantRevision.current){setParticipantDirectoryReady(false);setParticipantDirectoryError(e instanceof Error?e.message:String(e));}}
    finally{if(request===participantRefreshRequest.current)setParticipantDirectoryRefreshing(false);}
  };
  const users=access.users;
  const assigneeDirectory=buildAssigneeDirectory(users,transferParticipants);
  const [assigneeRules,setAssigneeRules]=useState<ProcessAssigneeRules>({});
  const [assigneeRulesLoaded,setAssigneeRulesReady]=useState(false);
  const assigneeRulesReady=assigneeRulesLoaded&&participantDirectoryReady;
  const [assigneeRulesError,setAssigneeRulesError]=useState('');
  useEffect(()=>watchProcessAssigneeRules(
    rules=>{setAssigneeRules(rules);setAssigneeRulesReady(true);setAssigneeRulesError('');},
    error=>{setAssigneeRulesReady(false);setAssigneeRulesError(error.message);}
  ),[]);
  const assigneeRulesPending=isAssigneeConfigPending(assigneeRulesReady,assigneeRulesError||participantDirectoryError);
  const assigneeRulesUnavailable=isAssigneeConfigUnavailable(assigneeRulesReady,assigneeRulesError||participantDirectoryError);
  const assigneeRoutingNote=assigneeRulesUnavailable?'Configuração de responsáveis indisponível; responsável atual preservado.':'';
  const currentUser=access.profile;
  const [saturdayAccessRevision,setSaturdayAccessRevision]=useState(0);
  const [saturdayAccessError,setSaturdayAccessError]=useState('');
  useEffect(()=>{setSlaSaturdayAccesses([]);},[currentUser.id]);
  useEffect(()=>{
    let active=true,registeredDay:string|null=null,posting=false;
    setSaturdayAccessReady(false);
    const stop=watchSlaSaturdayAccesses(()=>{if(active){setSaturdayAccessRevision(v=>v+1);setSaturdayAccessReady(true);setSaturdayAccessError('');}},error=>{if(active){setSaturdayAccessReady(false);setSaturdayAccessError(saturdayAccessFailure(error,'read'));}});
    const register=async()=>{
      if(!active||posting||!navigator.onLine||document.visibilityState!=='visible'||auth.currentUser?.uid!==currentUser.id)return;
      const now=new Date(),day=saturdayAccessKey(now);
      if(!day||registeredDay===day)return;
      posting=true;
      try{await registerSlaSaturdayAccess(currentUser.id,now);registeredDay=day;}
      catch(error){if(active){setSaturdayAccessReady(false);setSaturdayAccessError(saturdayAccessFailure(error,'register'));}}
      finally{posting=false;}
    };
    const check=()=>{void register();};
    check();const timer=window.setInterval(check,60_000);
    window.addEventListener('online',check);document.addEventListener('visibilitychange',check);
    return()=>{active=false;stop();window.clearInterval(timer);window.removeEventListener('online',check);document.removeEventListener('visibilitychange',check);};
  },[currentUser.id,flowScheduleRetry]);
  const assignedByCategory=Object.fromEntries(PROCESS_ASSIGNEE_CATEGORIES.flatMap(category=>{
    const target=assigneeRulesReady?selectConfiguredAssignee(category,assigneeRules,assigneeDirectory):null;
    return target?[[category,{id:target.id,name:target.name,department:target.department}]]:[];
  }));
  const [auditEnabled,setAuditEnabledState]=useState(false);
  const [auditEvents,setAuditEvents]=useState<AuditEvent[]>([]);
  const [archivedProcesses,setArchivedProcesses]=useState<ArchivedProcess[]>([]);
  const [auditError,setAuditError]=useState('');
  const [duplicateAuditEnabled,setDuplicateAuditEnabled]=useState(
   ()=>localStorage.getItem(DUPLICATE_AUDIT_ENABLED_KEY)!=='false'
  );
  const [duplicateAuditSnapshot,setDuplicateAuditSnapshot]=useState<DuplicateAuditSnapshot|null>(()=>{
   try{
    const saved=localStorage.getItem(DUPLICATE_AUDIT_SNAPSHOT_KEY);
    const parsed=saved?JSON.parse(saved) as DuplicateAuditSnapshot:null;
    return parsed&&typeof parsed.checkedAt==='string'&&typeof parsed.fingerprint==='string'&&
      typeof parsed.pairCount==='number'?parsed:null;
   }catch{return null;}
  });
  const [duplicateAuditDismissed,setDuplicateAuditDismissed]=useState(
   ()=>localStorage.getItem(DUPLICATE_AUDIT_DISMISSED_KEY)||''
  );
  const runDuplicateAudit=(items:ProcessTask[])=>{
   const result=buildDuplicateAuditSnapshot(items);
   setDuplicateAuditSnapshot(result);
   try{localStorage.setItem(DUPLICATE_AUDIT_SNAPSHOT_KEY,JSON.stringify(result));}catch{/* storage unavailable */}
   return result;
  };
  const toggleDuplicateAudit=(enabled:boolean)=>{
   setDuplicateAuditEnabled(enabled);
   try{localStorage.setItem(DUPLICATE_AUDIT_ENABLED_KEY,String(enabled));}catch{/* storage unavailable */}
   if(enabled&&sharedReady&&!sharedError)runDuplicateAudit(tasks);
  };
  const dismissDuplicateAudit=()=>{
   const fingerprint=duplicateAuditSnapshot?.fingerprint||'';
   setDuplicateAuditDismissed(fingerprint);
   try{localStorage.setItem(DUPLICATE_AUDIT_DISMISSED_KEY,fingerprint);}catch{/* storage unavailable */}
  };
  useEffect(()=>{
    const stopSettings=watchAuditEnabled(setAuditEnabledState,e=>setAuditError(e.message));
    const stopEvents=watchAuditEvents(setAuditEvents,e=>setAuditError(e.message));
    const stopArchived=watchArchivedProcesses(setArchivedProcesses,e=>setAuditError(e.message));
    return ()=>{stopSettings();stopEvents();stopArchived();};
  },[]);
  const recordProcessAudit=(task:ProcessTask,action:string,previousValue:string,newValue:string,details='')=>{
    if(!auditEnabled||INITIAL_TASKS.some(example=>example.id===task.id))return;
    recordAuditEvent({taskId:task.id,processNumber:task.processNumber,user:currentUser.name,action,previousValue,newValue,timestamp:new Date().toISOString(),details}).catch(e=>{setAuditError(e.message);window.alert('Falha ao registrar auditoria: '+e.message);});
  };
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [exportFile,setExportFile]=useState<ExportFile|null>(getExportFile);
  useEffect(()=>subscribeExportFile(setExportFile),[]);
  // Notificações do mesmo processo não se repetem a cada abertura.
  const handleProcessNotification = React.useCallback((incoming:NotificationItem) => {
    setNotifications(previous => {
      const existing = previous.find(item => item.id === incoming.id);
      if (existing && existing.title === incoming.title &&
          existing.message === incoming.message && existing.severity === incoming.severity) {
        return previous;
      }
      return [incoming, ...previous.filter(item => item.id !== incoming.id)];
    });
  }, []);
  const [zohoSyncStatus,setZohoSyncStatus]=useState<Record<string,ZohoSyncStatus>>({});
  const [zohoConfigError,setZohoConfigError]=useState('');
  const [zohoConfigRevision,setZohoConfigRevision]=useState(0);
  useEffect(()=>watchSharedZohoConfigs(
    configs=>{
      try{cacheSharedZohoConfigs(configs);setZohoConfigError('');setZohoConfigRevision(revision=>revision+1);}
      catch(error){setZohoConfigError('Não foi possível carregar os vínculos Zoho: '+(error instanceof Error?error.message:String(error)));}
    },
    error=>setZohoConfigError('Configurações Zoho compartilhadas indisponíveis: '+error.message),
  ),[]);

  const [savedNavigation,setSavedNavigation]=useState(()=>readNavigation(currentUser.id,readSidebarOrder(currentUser.id)));
  const [navigationPreview,setNavigationPreview]=useState<NavigationPrefs|null>(null);
  const [navigationProtocol,setNavigationProtocol]=useState<0|1>(0);
  const [navigationNotice,setNavigationNotice]=useState('');
  useEffect(()=>{setSavedNavigation(readNavigation(currentUser.id,readSidebarOrder(currentUser.id)));setNavigationPreview(null);setNavigationProtocol(0);setNavigationNotice('');},[currentUser.id]);
  const navigation=navigationPreview??savedNavigation;
  const previewNavigation=(p:NavigationPrefs,protocol:0|1=navigationProtocol)=>{setNavigationPreview(normalizeNavigation(p));setNavigationProtocol(protocol);setNavigationNotice('');};
  const discardNavigation=()=>{setNavigationPreview(null);setNavigationProtocol(0);setNavigationNotice('Prévia de navegação descartada.');};
  const applyNavigation=()=>{if(!navigationPreview)return;try{const history=saveNavigation(currentUser.id,savedNavigation,navigationPreview,navigationProtocol);setSavedNavigation(navigationPreview);setNavigationPreview(null);setNavigationProtocol(0);setNavigationNotice(history?'Navegação salva.':'Navegação salva; histórico local indisponível.');}catch{setNavigationNotice('Não foi possível salvar. A prévia continua ativa.');}};
  const toggleNavigation=()=>previewNavigation({...navigation,sidebar:navigation.sidebar==='dock'?'expanded':typeof window!=='undefined'&&window.matchMedia('(max-width:850px)').matches?(navigation.sidebar==='floating'?'compact':'floating'):(navigation.sidebar==='compact'?'expanded':'compact')});
  const [correctionTab,setCorrectionTab]=useSessionDraftState<CorrectionTab>(currentUser.id,'app-navigation','correctionTab','waiting');
  const [currentView, setCurrentView] = useSessionDraftState<NavView>(currentUser.id,'app-navigation','currentView','dashboard');
  const [approvalNavigationTab,setApprovalNavigationTab]=useSessionDraftState<ApprovalNavigationTab>(currentUser.id,'app-navigation','approvalNavigationTab','pending');
  const [approvalBatchSelection,setApprovalBatchSelection]=useState<string[]>([]);
  const approvalTab=APPROVAL_NAVIGATION_TABS.some(tab=>tab.id===approvalNavigationTab)?approvalNavigationTab:'pending';
  const [archiveNavigationTab,setArchiveNavigationTab]=useSessionDraftState<ArchiveNavigationTab>(currentUser.id,'app-navigation','archiveNavigationTab','pending');
  const [dispatchDestination,setDispatchDestination]=useState<'archive'|'finance'>('archive');
  const [archiveModelEditorOpen,setArchiveModelEditorOpen]=useState(false);
  const [archivePreviewId,setArchivePreviewId]=useState('');
  const archiveTab=archiveNavigationTab==='pending'?'pending':'sent';
  // O listener global de participantes já fornece snapshots confirmados do servidor.
  // Não reler a coleção inteira a cada troca de subguia do Arquivo; a atualização
  // manual e a releitura dos responsáveis na emissão do PDF continuam disponíveis.
  // Somente estado de navegação; Dashboard e Relatórios continuam usando tasks/stages canônicos.
  const [dashboardTab,setDashboardTab]=useSessionDraftState<'overview'|'reports'|'intelligence'|'automation'>(currentUser.id,'app-navigation','dashboardTab','overview');
  const [processTab,setProcessTab]=useSessionDraftState<'list'|'queue'>(currentUser.id,'app-navigation','processTab','list');
  const [overdueTab,setOverdueTab]=useSessionDraftState<'list'|'risk'>(currentUser.id,'app-navigation','overdueTab','list');
  const [dashboardMoveControls,setDashboardMoveControls]=useSessionDraftState<boolean>(currentUser.id,'dashboard-layout','showMoveControls',true);
  const [dashboardSettingsOpen,setDashboardSettingsOpen]=useState(false);
  useEffect(()=>{
    if(currentView==='reports'){
      setDashboardTab('reports');
      setCurrentView('dashboard');
    }
  },[currentView]);
  const [simulationTab,setSimulationTab]=useSessionDraftState<SimulationTab>(currentUser.id,'app-navigation','simulationTab','comments');
  useEffect(()=>{
    if(currentView==='comment_generator'||currentView==='installment_maintenance'){
      setSimulationTab(resolveSimulationTab(currentView,simulationTab));
      setCurrentView('simulation');
    }
  },[currentView]);
  // One confirmation per authenticated browser session, resilient to screen remounts.
  const [aboutTermsConfirmed,setAboutTermsConfirmed]=useState(
    ()=>readSessionDraft(currentUser.id,'about-flowtask','terms-confirmed',false),
  );
  const confirmAboutTerms=()=>{
    // Persist synchronously so an auth/profile refresh cannot reopen the dialog.
    writeSessionDraft(currentUser.id,'about-flowtask','terms-confirmed',true);
    setAboutTermsConfirmed(true);
  };
  const [showBrandSettings,setShowBrandSettings]=useState(false);
  const [workspaceIntegrated,setWorkspaceIntegrated]=useSessionDraftState(currentUser.id,'app-navigation','workspaceIntegrated',false);
  const [workspaceSplit,setWorkspaceSplit]=useSessionDraftState(currentUser.id,'app-navigation','workspaceSplit',62);
  const [calendarTab,setCalendarTab]=useSessionDraftState<WorkspaceItem>(currentUser.id,'app-navigation','calendarTab','calendar');
  const [inlineSettingsOpen,setInlineSettingsOpen]=useState(false);
  const [calendarSettingsOpen,setCalendarSettingsOpen]=useState(false);
  const [settingsTab, setSettingsTab] = useSessionDraftState<'parameters' | 'general' | 'appearance' | 'navigation' | 'session' | 'accounts' | 'rules' | 'stages' | 'audit' | 'imports' | 'preferences' | 'report_templates'>(currentUser.id,'app-navigation','settingsTab','parameters');
  // A navegação legada continua válida, mas Parâmetros reúne os mesmos editores.
  // A migração altera apenas o endereço da interface, jamais os registros locais ou Firestore.
  const [parameterSection,setParameterSection]=useSessionDraftState<ParameterSection>(currentUser.id,'app-navigation','parameterSection','advanced');
  const effectiveSettingsTab=settingsTab==='parameters'?parameterSection:settingsTab;

  // Google Sheets & Authentication States
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [linkedSpreadsheetId, setLinkedSpreadsheetId] = useState<string | null>(() => {
    return localStorage.getItem('gestaofluxo_sheets_id') || null;
  });
  const [linkedSpreadsheetTitle, setLinkedSpreadsheetTitle] = useState<string | null>(() => {
    return localStorage.getItem('gestaofluxo_sheets_title') || null;
  });
  const [autoSync, setAutoSync] = useState<boolean>(() => {
    return localStorage.getItem('gestaofluxo_sheets_autosync') === 'true';
  });
  const [showGoogleSheetsModal, setShowGoogleSheetsModal] = useState(false);
  const [sheetPolicies,setSheetPolicies]=useState<SheetPolicy[]>([]);
  const [sheetPoliciesReady,setSheetPoliciesReady]=useState(false);
  const [sheetPoliciesError,setSheetPoliciesError]=useState('');
  const [sheetDraftId,setSheetDraftId]=useState('');
  const [sheetDraftName,setSheetDraftName]=useState('');
  const [sheetDraftPurpose,setSheetDraftPurpose]=useState<SheetPurpose>('clients');
  const [sheetDraftMode,setSheetDraftMode]=useState<SheetMode>('read');
  useEffect(()=>watchSpreadsheetPolicies(p=>{setSheetPolicies(p);setSheetPoliciesReady(true);setSheetPoliciesError('');},e=>{setSheetPoliciesError(e.message);setSheetPoliciesReady(false);}),[]);
  const activeSheetPolicy=sheetPolicies.find(p=>p.id===linkedSpreadsheetId);
  const sheetReadAllowed=sheetPoliciesReady&&canSheetRead(activeSheetPolicy);
  const sheetWriteAllowed=sheetPoliciesReady&&canSheetWrite(activeSheetPolicy);
  const saveSheetPolicy=async()=>{
    if(currentUser.role!=='Administrador'||!sheetPoliciesReady)return;
    const id=sheetDraftId.trim().match(/\/spreadsheets\/d\/([\w-]+)/)?.[1]||sheetDraftId.trim();
    if(!id||!sheetDraftName.trim()){window.alert('Informe o ID ou link da planilha e sua identificação.');return;}
    const next=[...sheetPolicies.filter(p=>p.id!==id),{id,name:sheetDraftName.trim(),purpose:sheetDraftPurpose,mode:sheetDraftMode}];
    try{await saveSpreadsheetPolicies(next);setSheetDraftId('');setSheetDraftName('');}catch(e){window.alert('Falha ao salvar permissões: '+String(e));}
  };

  // The Firestore listener is authoritative. Local data is retained separately until an admin imports it.
  const [sharedReady,setSharedReady]=useState(false);
  const [sharedError,setSharedError]=useState('');
  const [confirmedBackupTasks,setConfirmedBackupTasks]=useState<ProcessTask[]|null>(null);
  const [confirmedDriveBackupSource,setConfirmedDriveBackupSource]=useState<ConfirmedProcessBackup|null>(null);
  const driveProcessBackup=useDriveProcessBackup(currentUser,confirmedDriveBackupSource);
  const guardianBackup=useGuardianBackup(currentUser.id,currentUser.active&&currentUser.role==='Administrador',confirmedBackupTasks,sharedReady&&!sharedError);
  const [zohoAudit,setZohoAudit]=useState<ZohoAuditSnapshot|null>(null);
  const [zohoAuditBusy,setZohoAuditBusy]=useState(false);
  const [zohoAuditAutomatic,setZohoAuditAutomatic]=useState(()=>localStorage.getItem(ZOHO_SHEET_AUDIT_ENABLED_KEY)!=='false');
  const [zohoAuditDismissed,setZohoAuditDismissed]=useState('');
  const zohoAuditRunning=useRef(false);
  const zohoAuditTasks=useRef(tasks);
  const zohoAuditStages=useRef(stages);
  zohoAuditTasks.current=tasks;
  zohoAuditStages.current=stages;
  const runZohoAudit=async()=>{
   if(currentUser.role!=='Administrador'||!sharedReady||sharedError||!sharedStagesReady||zohoAuditRunning.current)return;
   zohoAuditRunning.current=true;
   setZohoAuditBusy(true);
   try{
    let targets:ZohoAuditTarget[]=[];
    try{
     const stored:unknown=JSON.parse(localStorage.getItem('flowtask_zoho_targets_v1')||'[]');
     if(Array.isArray(stored))targets=stored.filter((item):item is ZohoAuditTarget=>
       Boolean(item&&typeof item.category==='string'&&typeof item.link==='string'&&typeof item.worksheet==='string'&&item.worksheet));
    }catch{/* Cache ilegível: consulta sem vínculos, nunca usa outra planilha. */}
    setZohoAudit(await auditSavedZohoSheets(zohoAuditTasks.current,zohoAuditStages.current,targets));
   }catch(error){
    setZohoAudit({checkedAt:new Date().toISOString(),connection:'error',sections:[],
     message:'Falha na conferência: '+(error instanceof Error?error.message:String(error)),fingerprint:'error'});
   }finally{zohoAuditRunning.current=false;setZohoAuditBusy(false);}
  };
  const toggleZohoAudit=(enabled:boolean)=>{
   setZohoAuditAutomatic(enabled);
   try{localStorage.setItem(ZOHO_SHEET_AUDIT_ENABLED_KEY,String(enabled));}catch{/* browser sem armazenamento */}
   if(enabled)void runZohoAudit();
  };
  const dismissZohoAudit=()=>setZohoAuditDismissed(zohoAudit?.fingerprint||'');
  useEffect(()=>{
   if(!zohoAuditAutomatic||!sharedReady||sharedError||!sharedStagesReady||currentUser.role!=='Administrador')return;
   void runZohoAudit();
   const timer=window.setInterval(()=>void runZohoAudit(),ZOHO_SHEET_AUDIT_INTERVAL_MS);
   return ()=>window.clearInterval(timer);
  },[zohoAuditAutomatic,sharedReady,sharedError,sharedStagesReady,currentUser.id,currentUser.role,zohoConfigRevision]);

  useEffect(()=>{
   if(!duplicateAuditEnabled||!sharedReady||sharedError)return;
   const maybeRun=()=>{
    let cached:DuplicateAuditSnapshot|null=null;
    try{
     const raw=localStorage.getItem(DUPLICATE_AUDIT_SNAPSHOT_KEY);
     cached=raw?JSON.parse(raw) as DuplicateAuditSnapshot:null;
    }catch{/* invalid cache; run */}
    if(periodicDuplicateAuditDue(cached))runDuplicateAudit(tasks);
   };
   maybeRun();
   const timer=window.setInterval(maybeRun,60*1000);
   return ()=>window.clearInterval(timer);
  },[duplicateAuditEnabled,sharedReady,sharedError,tasks]);

  const [migrationDone,setMigrationDone]=useState(false);
  const remoteBaseline=useRef<Map<string,string>>(new Map());
  const skipRemoteWrite=useRef(true);
  const pendingProcessWrites=useRef<Map<string,ProcessTask>>(new Map());
  // Snapshot que o editor realmente viu antes da alteração (não o snapshot mais recente).
  const pendingProcessBases=useRef<Map<string,ProcessTask>>(new Map());
  const processWriteQueues=useRef<Map<string,Promise<void>>>(new Map());
  const adminSaveWaiters=useRef<Map<string,Array<{before:unknown;expected:unknown;reviewCommentId?:string;officialComments?:ProcessTask['comments'];distratoBefore?:unknown;distratoExpected?:unknown;resolve:(confirmed:boolean)=>void;reject:(error:Error)=>void}>>>(new Map());
  const approvalForwardingSaveWaiters=useRef<Map<string,Array<{expected:string|undefined;resolve:(confirmed:boolean)=>void;reject:(error:Error)=>void}>>>(new Map());
  const resolveAdminSave=(id:string,confirmed:ProcessTask|null)=>{
    const waiters=adminSaveWaiters.current.get(id)||[];
    adminSaveWaiters.current.delete(id);
    for(const waiter of waiters)waiter.resolve(Boolean(confirmed&&(JSON.stringify(waiter.before)===JSON.stringify(waiter.expected)||adminChangesConfirmed(waiter.before,waiter.expected,confirmed.adminCancellationData||null))&&
      (!waiter.reviewCommentId||confirmed.comments.some(comment=>comment.id===waiter.reviewCommentId))&&
      (!waiter.officialComments||waiter.officialComments.every(expected=>confirmed.comments.some(comment=>comment.id===expected.id&&comment.content===expected.content)))&&
      (waiter.distratoExpected===undefined||adminChangesConfirmed(waiter.distratoBefore,waiter.distratoExpected,confirmed.distratoData))));
  };
  const rejectAdminSave=(id:string,cause:unknown)=>{
    const error=cause instanceof Error?cause:new Error(String(cause));
    const waiters=adminSaveWaiters.current.get(id)||[];
    adminSaveWaiters.current.delete(id);
    for(const waiter of waiters)waiter.reject(error);
  };
  const zohoWriteQueues=useRef<Map<string,Promise<void>>>(new Map());
  const [processSyncPending,setProcessSyncPending]=useState(0);
  const recallRunning=useRef(false);
  const lastRecallSignature=useRef('');
  const [recallNotice,setRecallNotice]=useState('');
  useEffect(()=>{
    if(currentUser.role!=='Administrador'||!currentUser.active||!sharedReady||!sharedStagesReady||sharedError||sharedStagesError||processSyncPending>0||recallRunning.current)return;
    const candidates=tasks.filter(t=>needsStageRecall(t,stages));
    if(!candidates.length){lastRecallSignature.current='';return;}
    const signature=JSON.stringify([stages.map(s=>[s.id,s.order,s.name,s.sidebarGroup,s.sidebarGroups,s.isFinal,s.isPaymentStage,s.isCanceled]),candidates.map(t=>[t.id,t.currentStageId,t.currentStageStartedAt,missingArchiveRequirements(t)]).sort()]);
    if(signature===lastRecallSignature.current)return;
    lastRecallSignature.current=signature;recallRunning.current=true;
    setRecallNotice('Regularização automática das etapas em execução.');
    void regularizeSharedPostApproval(stages,currentUser,true).then(rows=>{const failures=rows.filter(r=>!r.ok);setRecallNotice('Recuos confirmados: '+rows.filter(r=>r.message.startsWith('Recuo registrado:')).length+' | Falhas: '+failures.length+(failures.length?' — '+failures.map(r=>r.id+': '+r.message).join(' | '):''));}).catch(error=>setRecallNotice('Falha na regularização automática: '+String(error))).finally(()=>{recallRunning.current=false;});
  },[tasks,stages,currentUser.id,currentUser.role,currentUser.active,sharedReady,sharedStagesReady,sharedError,sharedStagesError,processSyncPending]);
  const [sheetSyncStatus,setSheetSyncStatus]=useState('');
  const [sheetHydrated,setSheetHydrated]=useState(false);
  // Fonte única dos avisos operacionais. Nenhum banner global é montado nas páginas.
  // O alerta de conflito permanece fixado na Central enquanto o erro estiver ativo.
  useEffect(()=>{
    const googleSheetsMessage=sheetSyncStatus||(
      !accessToken?'Google Sheets: autorize a conta para carregar e sincronizar os processos.':
      !linkedSpreadsheetId?'Google Sheets: vincule uma planilha de processos.':
      !sheetReadAllowed||!sheetWriteAllowed?'Google Sheets: conceda permissão Consulta e edição para a planilha.':
      'Aguardando carregamento inicial do Google Sheets...'
    );
    const active=buildGlobalStatusNotices({
      firestoreError:sharedError,firestoreReady:sharedReady,pendingWrites:processSyncPending,
      stageError:sharedStagesError,stagesReady:sharedStagesReady,
      zohoConfigError,assigneeUnavailable:assigneeRulesUnavailable,
      assigneeMessage:ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE,
      googleSheetsEnabled:autoSync&&currentUser.role==='Administrador',
      googleSheetsMessage,auditError,
    });
    setNotifications(previous=>reconcileGlobalStatusNotices(previous,active));
  },[
    sharedError,sharedReady,processSyncPending,sharedStagesError,sharedStagesReady,
    zohoConfigError,assigneeRulesUnavailable,autoSync,currentUser.role,
    sheetSyncStatus,accessToken,linkedSpreadsheetId,sheetReadAllowed,sheetWriteAllowed,auditError,
  ]);
  const clearingShared=useRef(false);
  const syncGeneration=useRef(0);
  const syncBusy=useRef(false);
  const deletedIds=useRef<Set<string>>(new Set());
  const creatingIds=useRef<Set<string>>(new Set());
  const initialLocal=useRef<ProcessTask[]>(tasks);
  const [legacyCount]=useState(()=>initialLocal.current.length);
  useEffect(()=>{
    try{
      if(!localStorage.getItem('gestaofluxo_tasks_pre_firestore_backup')){
        localStorage.setItem('gestaofluxo_tasks_pre_firestore_backup',JSON.stringify(initialLocal.current));
      }
    }catch{/* Falha de armazenamento local não impede a conexão com o banco. */}
    const unsubscribe=watchSharedProcesses(remote=>{
      remoteBaseline.current=new Map(remote.map(t=>[t.id,JSON.stringify(t)]));
      // A remote deletion must never be interpreted as a new local process.
      for(const id of deletedIds.current)if(!remoteBaseline.current.has(id))deletedIds.current.delete(id);
      skipRemoteWrite.current=true;
      setTasks(remote.map(task=>pendingProcessWrites.current.get(task.id)||task).concat([...pendingProcessWrites.current.values()].filter(task=>!remote.some(row=>row.id===task.id)&&!deletedIds.current.has(task.id))));
      setSharedReady(true);
      setSharedError('');
    },err=>{setSharedError('Erro ao acessar processos compartilhados: '+err.message);setSharedReady(false);},setConfirmedBackupTasks,setConfirmedDriveBackupSource);
    return unsubscribe;
  },[sharedConnectionRevision]);
  useEffect(()=>{
    if(clearingShared.current)return;
    if(!sharedReady||skipRemoteWrite.current){skipRemoteWrite.current=false;return;}
    const changed=tasks.filter(t=>!deletedIds.current.has(t.id)&&!creatingIds.current.has(t.id)&&remoteBaseline.current.get(t.id)!==JSON.stringify(t));
    if(!changed.length)return;
    for(const task of changed){
      const existing=remoteBaseline.current.has(task.id);
      if(!pendingProcessBases.current.has(task.id)){
        const original=remoteBaseline.current.get(task.id);
        if(original)pendingProcessBases.current.set(task.id,JSON.parse(original) as ProcessTask);
      }
      pendingProcessWrites.current.set(task.id,task);
      setProcessSyncPending(pendingProcessWrites.current.size);
      const prior=processWriteQueues.current.get(task.id)||Promise.resolve();
      const next=prior.catch(()=>{}).then(async()=>{
        // Serialize writes per process and retain the latest local edit until confirmed.
        const candidate=pendingProcessWrites.current.get(task.id);
        if(!candidate)return;
        const previousJson=remoteBaseline.current.get(task.id);
        const previousStage=previousJson?JSON.parse(previousJson).currentStageId as string|undefined:undefined;
        // Firestore concilia campos alterados com a versão atual, sem substituir
        // valores de outras abas ou dispositivos por um snapshot antigo.
        const baseForReview=pendingProcessBases.current.get(task.id);
        const reviewChanged=Boolean(existing&&JSON.stringify(baseForReview?.adminCancellationData?.conferenceData||null)!==
          JSON.stringify(candidate.adminCancellationData?.conferenceData||null));
        const committed=await saveSharedProcess(candidate,existing,currentUser.name,baseForReview,{stages});
        // Somente a confirmação transacional do Firestore libera o feedback de sucesso ADM.
        if(adminSaveWaiters.current.has(candidate.id)){
          const confirmed=Boolean(committed&&adminSaveWaiters.current.get(candidate.id)?.some(waiter=>
            (JSON.stringify(waiter.before)===JSON.stringify(waiter.expected)||adminChangesConfirmed(waiter.before,waiter.expected,committed.adminCancellationData||null))&&
            (!waiter.officialComments||waiter.officialComments.every(expected=>committed.comments.some(comment=>comment.id===expected.id&&comment.content===expected.content)))&&
            (waiter.distratoExpected===undefined||adminChangesConfirmed(waiter.distratoBefore,waiter.distratoExpected,committed.distratoData))));
          setNotifications(prev=>[{
            id:'admin-save-'+candidate.id+'-'+Date.now(),taskId:candidate.id,
            processNumber:candidate.processNumber,type:'stage_change',
            title:confirmed?'Dados administrativos salvos':'Dados administrativos requerem conferência',
            message:confirmed
              ?'O Firestore confirmou a gravação dos dados administrativos do processo '+candidate.processNumber+'.'
              :'O Firestore concluiu uma gravação, mas houve divergência na conciliação dos dados administrativos. Confira os campos antes de continuar.',
            createdAt:new Date().toISOString(),read:false,severity:confirmed?'success':'warning',
          },...prev]);
        }
        resolveAdminSave(candidate.id,committed||null);
        const forwardingWaiters=approvalForwardingSaveWaiters.current.get(candidate.id)||[];
        if(forwardingWaiters.length){
          approvalForwardingSaveWaiters.current.delete(candidate.id);
          for(const waiter of forwardingWaiters){
            waiter.resolve(Boolean(committed&&committed.approvalForwardedAt===waiter.expected));
          }
        }
        if(committed){
          pendingProcessBases.current.set(task.id,committed);
          remoteBaseline.current.set(task.id,JSON.stringify(committed));
        }
        if(reviewChanged&&JSON.stringify(committed?.adminCancellationData?.conferenceData||null)===
          JSON.stringify(candidate.adminCancellationData?.conferenceData||null)){
          setNotifications(prev=>[{
            id:'review-saved-'+candidate.id+'-'+Date.now(),
            taskId:candidate.id,processNumber:candidate.processNumber,type:'stage_change',
            title:'Revisão salva com sucesso',
            message:'O Firestore confirmou os dados da revisão do processo '+candidate.processNumber+'.',
            createdAt:new Date().toISOString(),read:false,severity:'success'
          },...prev]);
        }
        if(reviewChanged&&JSON.stringify(committed?.adminCancellationData?.conferenceData||null)!==
          JSON.stringify(candidate.adminCancellationData?.conferenceData||null)){
          setNotifications(prev=>[{
            id:'review-conflict-'+candidate.id+'-'+Date.now(),
            taskId:candidate.id,processNumber:candidate.processNumber,type:'stage_change',
            title:'Revisão requer conferência',
            message:'A gravação foi concluída, mas os dados da revisão foram reconciliados com outra edição. Reabra e confira antes de prosseguir.',
            createdAt:new Date().toISOString(),read:false,severity:'warning'
          },...prev]);
        }
        // O Firestore confirmou o processo. Só agora sincronizamos alterações mapeadas
        // na linha Zoho identificada por Chave = Obra + Venda. Serializar por processo
        // para que uma edição anterior nunca ultrapasse uma edição posterior.
        if(existing&&previousJson){
          const previous=JSON.parse(previousJson) as ProcessTask;
          const autoEnabled=getZohoEditSetting(candidate.category).enabled;
          const stageChanged=Boolean(previousStage&&previousStage!==candidate.currentStageId);
          const zohoPending=candidate.customFields?.['Conferência da planilha']==='Pendente';
          if(zohoPending){
            setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'not-configured',
              message:'Cadastro manual: conferência da planilha pendente. Nenhuma gravação Zoho foi solicitada.'}}));
          }else if(autoEnabled||stageChanged){
            setZohoSyncStatus(prev=>({...prev,[candidate.id]:{
              state:'syncing',message:'Firestore confirmado. Aguardando confirmação da Zoho para Chave Obra + Venda.'
            }}));
            const before=zohoWriteQueues.current.get(task.id)||Promise.resolve();
            const zohoJob=before.catch(()=>{}).then(async()=>{
              if(autoEnabled){
                const result=await syncZohoEditedProcess(previous,candidate,stages);
                if(result.kind==='no-change'||result.kind==='disabled'){
                  setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'not-configured',message:'Nenhuma alteração mapeada para enviar à Zoho.'}}));
                  return;
                }
                if(result.kind==='no-target')throw Error('Nenhuma planilha Zoho vinculada à categoria '+candidate.category+'.');
                setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'confirmed',key:result.key,stage:stages.find(s=>s.id===candidate.currentStageId)?.name,confirmedAt:new Date().toISOString(),message:result.kind==='updated'?'A Zoho confirmou atualização das colunas mapeadas.':'A Zoho confirmou que os campos já estavam atualizados.'}}));
                setNotifications(prev=>[{id:'zoho-edit-'+candidate.id+'-'+Date.now(),taskId:candidate.id,
                  processNumber:candidate.processNumber,type:'stage_change',
                  title:result.kind==='updated'?'Zoho: alterações sincronizadas':'Zoho: dados já atualizados',
                  message:'Chave '+result.key+' • colunas '+(result.columns||[]).join(', ')+' • confirmação recebida da Zoho.',
                  createdAt:new Date().toISOString(),read:false,severity:'success'},...prev]);
              }else if(stageChanged){
                const result=await syncProcessStageToZoho(candidate,stages);
                if(result.kind==='no-target'){
                  setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'not-configured',message:'Não há planilha vinculada à categoria.'}}));
                  return;
                }
                setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'confirmed',key:result.key,stage:result.stage,confirmedAt:new Date().toISOString(),message:result.kind==='updated'?'Etapa atualizada e confirmada pela Zoho.':'A Zoho confirmou que a etapa já estava atualizada.'}}));
                setNotifications(prev=>[{id:'zoho-sync-'+candidate.id+'-'+Date.now(),taskId:candidate.id,
                  processNumber:candidate.processNumber,type:'stage_change',
                  title:result.kind==='updated'?'Zoho: etapa sincronizada':'Zoho: etapa já atualizada',
                  message:'Chave '+result.key+' • '+result.stage+' • sincronização confirmada na planilha.',
                  createdAt:new Date().toISOString(),read:false,severity:'success'},...prev]);
              }
            }).catch(error=>{
              setZohoSyncStatus(prev=>({...prev,[candidate.id]:{state:'error',message:error instanceof Error?error.message:String(error)}}));
              setNotifications(prev=>[{id:'zoho-sync-error-'+candidate.id+'-'+Date.now(),taskId:candidate.id,
                processNumber:candidate.processNumber,type:'stage_change',
                title:'Zoho: alteração não sincronizada',
                message:'O processo foi salvo no Firestore, mas a Zoho não confirmou a alteração por Chave Obra+Venda: '+
                  (error instanceof Error?error.message:String(error))+
                  '. Confira Configurações → Importação de dados e faça o reenvio.',
                createdAt:new Date().toISOString(),read:false,severity:'warning'},...prev]);
            });
            zohoWriteQueues.current.set(task.id,zohoJob);
          }else{
            // Uma tentativa anteriormente bloqueada pelo Firestore não pode
            // continuar aparecendo como pendência depois de uma gravação válida.
            setZohoSyncStatus(prev=>prev[candidate.id]?.state==='blocked'
              ?{...prev,[candidate.id]:{state:'not-configured',
                message:'Firestore confirmado. Nenhuma alteração exige sincronização Zoho nesta operação.'}}
              :prev);
          }
        }
        if(pendingProcessWrites.current.get(task.id)===candidate){
          pendingProcessWrites.current.delete(task.id);
          pendingProcessBases.current.delete(task.id);
          setProcessSyncPending(pendingProcessWrites.current.size);
          setSharedError('');
          // Exibir imediatamente o resultado reconciliado, mesmo se o onSnapshot
          // chegou durante a gravação e foi ocultado pela edição otimista.
          if(committed&&JSON.stringify(committed)!==JSON.stringify(candidate)){
            skipRemoteWrite.current=true;
            setTasks(previous=>previous.map(item=>item.id===candidate.id?committed:item));
          }
        }
      }).catch(err=>{
        if(adminSaveWaiters.current.has(task.id))setNotifications(prev=>[{
          id:'admin-save-failed-'+task.id+'-'+Date.now(),taskId:task.id,
          processNumber:task.processNumber,type:'stage_change',
          title:'Falha ao salvar dados administrativos',
          message:'O Firestore não confirmou a gravação administrativa. Confira permissões e erro de sincronização; não descarte os campos digitados.',
          createdAt:new Date().toISOString(),read:false,severity:'warning'
        },...prev]);
        rejectAdminSave(task.id,err);
        const forwardingWaiters=approvalForwardingSaveWaiters.current.get(task.id)||[];
        approvalForwardingSaveWaiters.current.delete(task.id);
        for(const waiter of forwardingWaiters)waiter.reject(err instanceof Error?err:new Error(String(err)));
        const reviewAttempted=JSON.stringify(pendingProcessBases.current.get(task.id)?.adminCancellationData?.conferenceData||null)!==
          JSON.stringify(pendingProcessWrites.current.get(task.id)?.adminCancellationData?.conferenceData||null);
        if(reviewAttempted)setNotifications(prev=>[{
          id:'review-save-failed-'+task.id+'-'+Date.now(),
          taskId:task.id,processNumber:task.processNumber,type:'stage_change',
          title:'Falha ao salvar revisão',
          message:'O Firestore não confirmou a revisão. A alteração permanece nesta sessão; verifique o erro de sincronização antes de sair.',
          createdAt:new Date().toISOString(),read:false,severity:'warning'
        },...prev]);
        // Falha na gravação da fonte canônica não é erro da API Zoho.
        // Não inicia reenvio externo nem classifica como sincronização Zoho falha.
        const firestoreReason=err instanceof Error?err.message:String(err);
        setZohoSyncStatus(prev=>({...prev,[task.id]:{
          state:'blocked',
          message:'O Firestore não confirmou a gravação do processo. Zoho não foi acionada para esta alteração. Motivo no Firestore: '+firestoreReason
        }}));
        setSharedError('Falha ao sincronizar o processo '+task.processNumber+' com o Firestore: '+(err instanceof Error?err.message:String(err))+'. Alteração mantida nesta sessão; não feche a página antes de resolver.');
      });
      processWriteQueues.current.set(task.id,next);
    }
  },[tasks,sharedReady]);
  const importLegacy=async()=>{
    if(currentUser.role!=='Administrador')return;
    if(localStorage.getItem('flowtask_shared_clear_completed_at')){window.alert('Importação de processos antigos bloqueada após a limpeza compartilhada. Para recuperar dados, utilize um procedimento de restauração deliberado.');return;}
    const backup=localStorage.getItem('gestaofluxo_tasks_pre_firestore_backup');
    const legacy:ProcessTask[]=backup?JSON.parse(backup):[];
    if(!legacy.length){window.alert('Não há processos locais para importar neste navegador.');return;}
    // Um backup antigo pode conter as fixtures do projeto. Não permitir que
    // o botão de importação as copie à base compartilhada, nem parcialmente.
    if(legacy.some(row=>INITIAL_TASKS.some(example=>example.id===row.id))){
      window.alert('Backup contém processos de demonstração. A importação integral foi bloqueada; verifique a origem dos registros antes de importar dados reais.');
      return;
    }
    if(!window.confirm('Importar '+legacy.length+' processos deste navegador para o Firestore? Os registros compartilhados existentes não serão substituídos.'))return;
    try{
      const result=await migrateLocalProcesses(legacy);
      setMigrationDone(true);
      window.alert('Importação concluída: '+result.added+' incluídos; '+result.skipped+' já existentes. Backup local preservado.');
    }catch(err){window.alert('Falha na importação. Backup preservado. '+(err instanceof Error?err.message:String(err)));}
  };

  // Persist tasks & stages in localStorage
  useEffect(() => {
    if(sharedReady)localStorage.setItem('gestaofluxo_tasks', JSON.stringify(tasks));
  }, [tasks,sharedReady]);

  useEffect(() => {
    localStorage.setItem('gestaofluxo_stages', JSON.stringify(stages));
  }, [stages]);

  // Auth state listener
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setFirebaseUser(user);
        setAccessToken(token);
      },
      () => {
        // Firebase may still be signed in after a reload; only Sheets authorization is missing.
        setFirebaseUser(auth.currentUser);
        setAccessToken(null);
      }
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const [now, setNow] = useState<Date>(new Date());
  const manualAlertDay=manualAlertCalendarDay(now);
  useEffect(()=>{
    if(!sharedReady||!sharedStagesReady||sharedError||sharedStagesError||processSyncPending>0)return;
    const active=manualClearanceNotices(tasks,stages,new Date(manualAlertDay+'T12:00:00-03:00'));
    setNotifications(previous=>reconcileManualClearanceNotices(previous,active));
  },[tasks,stages,manualAlertDay,sharedReady,sharedStagesReady,sharedError,sharedStagesError,processSyncPending]);
  const seasonalAppearance = useSeasonalAppearance(currentUser.id);
  const scheduledSeason = activeSeason(now, seasonalAppearance.settings);
  const displayedSeason = seasonalAppearance.hidden ? undefined : scheduledSeason;
  const workspaceWallpaper = useWallpaperSource(seasonalWallpaperUrl(displayedSeason, import.meta.env.BASE_URL) ?? globalLayoutColors.wallpaper);
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [globalSearchOpen,setGlobalSearchOpen]=useState(false);

  const [selectedTask, setSelectedTask] = useState<ProcessTask | null>(null);
  const [processPaletteTab,setProcessPaletteTab]=useState<{taskId:string;tab:string}|null>(null);
  const [minimizedProcessIds,setMinimizedProcessIds]=useState<string[]>([]);
  useEffect(()=>{setMinimizedProcessIds([]);},[currentUser.id]);
  const minimizeProcess=(task:ProcessTask)=>{
    setMinimizedProcessIds(ids=>ids.includes(task.id)?ids:[...ids,task.id]);
    setSelectedTask(null);
    setCommentRequestedTab(undefined);
  };
  const restoreMinimizedProcess=(id:string)=>{
    const task=tasks.find(row=>row.id===id);
    if(!task){setMinimizedProcessIds(ids=>ids.filter(value=>value!==id));return;}
    setMinimizedProcessIds(ids=>ids.filter(value=>value!==id));
    setCommentRequestedTab(undefined);
    setSelectedTask(task);
  };
  useEffect(()=>{
    if(selectedTask)setMinimizedProcessIds(ids=>ids.filter(id=>id!==selectedTask.id));
  },[selectedTask?.id]);
  useEffect(()=>{
    if(sharedReady&&!sharedError)setMinimizedProcessIds(ids=>ids.filter(id=>tasks.some(task=>task.id===id)));
  },[tasks,sharedReady,sharedError]);
  const [commentRequestedTab,setCommentRequestedTab]=useState<'cliente'|'distrato'|'acordo'|'admin'|'pagamento'|'maintenance'|'aprovacao'|undefined>();
  const [taskForStageChange, setTaskForStageChange] = useState<ProcessTask | null>(null);
  const [taskForTransfer, setTaskForTransfer] = useState<ProcessTask | null>(null);
  const [taskForEdit, setTaskForEdit] = useState<ProcessTask | null>(null);
  const [editDraftRevision,setEditDraftRevision]=useState(0);
  const openProcessEditor=(task:ProcessTask)=>{
    if(!canEditProcess(currentUser)){window.alert('Edição restrita. Solicite permissão ao administrador.');return;}
    const latest=tasks.find(row=>row.id===task.id)||task;
    setTaskForEdit(latest);setSelectedTask(latest);setCommentRequestedTab('cliente');
  };
  useEffect(()=>{if(taskForEdit&&selectedTask?.id!==taskForEdit.id)setTaskForEdit(null);},[selectedTask?.id,taskForEdit?.id]);
  const [showNewTaskModal, setShowNewTaskModal] = useState(false);
  const [duplicateSource,setDuplicateSource]=useState<ProcessTask|null>(null);
  const [showStageManagerModal, setShowStageManagerModal] = useState(false);

  const [customFilter, setCustomFilter] = useState<{ key: string; value: string } | undefined>(undefined);

  const syncSheet = async (currentTasks: ProcessTask[], automatic=false): Promise<number> => {
    if (!linkedSpreadsheetId || !accessToken) throw new Error('Conecte a conta Google e vincule uma planilha.');
    if (!sheetReadAllowed || !sheetWriteAllowed) throw new Error('A planilha exige permissão Consulta e edição.');
    if (currentUser.role !== 'Administrador' || clearingShared.current) throw new Error('Somente administradores podem sincronizar a base.');
    if (syncBusy.current) throw new Error('Outra sincronização está em andamento. Aguarde a conclusão.');
    syncBusy.current=true;
    const generation=syncGeneration.current;
    setSheetSyncStatus('Sincronizando processos com Google Sheets...');
    try {
      const result=await synchronizeSafely(accessToken,linkedSpreadsheetId,currentTasks,stages,currentUser.name);
      if(generation!==syncGeneration.current||clearingShared.current)throw new Error('Sincronização cancelada: a base foi alterada.');
      // A consulta externa pode terminar depois de uma mudança de etapa local.
      // Preservar a versão operacional mais recente também nesse intervalo.
      setTasks(previous=>{
        const latestById=new Map(previous.map(task=>[task.id,task]));
        return result.tasks.map(row=>{
          const latest=latestById.get(row.id);
          return latest?preserveFirestoreWorkflowState(latest,row):row;
        });
      });
      setSheetHydrated(true);
      setSheetSyncStatus('Google Sheets sincronizado: '+result.tasks.length+' processos.');
      return result.tasks.length;
    } catch(err) {
      const msg=err instanceof Error?err.message:String(err);
      setSheetSyncStatus('Atenção: sincronização interrompida. '+msg);
      if(!automatic)throw err;
      return 0;
    } finally {syncBusy.current=false;}
  };
  const handleSafeSync=()=>syncSheet(tasks);

  // On opening an authorized session, reconcile the remote spreadsheet before enabling auto writes.
  useEffect(()=>{
    setSheetHydrated(false);
    if(!sharedReady||!autoSync||!linkedSpreadsheetId||!accessToken||!sheetReadAllowed||!sheetWriteAllowed||currentUser.role!=='Administrador')return;
    void syncSheet(tasks,true);
  },[sharedReady,autoSync,linkedSpreadsheetId,accessToken,sheetReadAllowed,sheetWriteAllowed,currentUser.role]);

  // Serialize automatic synchronization, never silently overwrite concurrent changes.
  const triggerAutoSyncIfEnabled = (currentTasks: ProcessTask[]) => {
    if (autoSync && sheetHydrated && !syncBusy.current && linkedSpreadsheetId && accessToken && sheetReadAllowed && sheetWriteAllowed && currentUser.role==='Administrador' && !clearingShared.current) {
      void syncSheet(currentTasks,true);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setFirebaseUser(res.user);
        setAccessToken(res.accessToken);
        const newNotif: NotificationItem = {
          id: `notif-auth-${Date.now()}`,
          taskId: '',
          processNumber: 'GOOGLE',
          type: 'assignment',
          title: 'Google Conectado com Sucesso',
          message: `Conectado como ${res.user.displayName || res.user.email}. Permissão do Google Sheets ativada!`,
          createdAt: new Date().toISOString(),
          read: false,
          severity: 'success',
        };
        setNotifications((prev) => [newNotif, ...prev]);
      }
    } catch (err: any) {
      const message = err?.message || 'Não foi possível concluir a autenticação com o Google.';
      const newNotif: NotificationItem = {
        id: `notif-auth-err-${Date.now()}`,
        taskId: '',
        processNumber: 'GOOGLE',
        type: 'assignment',
        title: 'Aviso de Autenticação Google',
        message,
        createdAt: new Date().toISOString(),
        read: false,
        severity: 'error',
      };
      setNotifications((prev) => [newNotif, ...prev]);
      throw err;
    }
  };

  const handleGoogleSignOut = async () => {
    disconnectSheets();
    setFirebaseUser(auth.currentUser);
    setAccessToken(null);
  };

  const handleSetLinkedSpreadsheet = (id: string | null, title?: string | null) => {
    syncGeneration.current++;
    setSheetHydrated(false);
    if (currentUser.role !== 'Administrador') {
      window.alert('Somente administradores podem vincular ou desvincular planilhas.');
      return;
    }
    setLinkedSpreadsheetId(id);
    setLinkedSpreadsheetTitle(title || null);
    if (id) {
      localStorage.setItem('gestaofluxo_sheets_id', id);
      if (title) localStorage.setItem('gestaofluxo_sheets_title', title);
      const newNotif: NotificationItem = {
        id: `notif-sheet-${Date.now()}`,
        taskId: '',
        processNumber: 'SHEETS',
        type: 'assignment',
        title: 'Planilha Google Sheets Vinculada',
        message: `Planilha vinculada com sucesso ao sistema GestãoFluxo.`,
        createdAt: new Date().toISOString(),
        read: false,
        severity: 'success',
      };
      setNotifications((prev) => [newNotif, ...prev]);
    } else {
      localStorage.removeItem('gestaofluxo_sheets_id');
      localStorage.removeItem('gestaofluxo_sheets_title');
    }
  };

  const handleSetAutoSync = (enabled: boolean) => {
    setSheetHydrated(false);
    setAutoSync(enabled);
    localStorage.setItem('gestaofluxo_sheets_autosync', String(enabled));
  };

  const handleClearAllTasks = async (): Promise<boolean> => {
    if (currentUser.role !== 'Administrador') { window.alert('Somente administradores podem limpar dados.'); return false; }
    if (!sharedReady || sharedError) { window.alert('Não foi possível confirmar a conexão com o Firestore. Nenhum processo foi excluído.'); return false; }
    if (!window.confirm('ATENÇÃO: esta ação excluirá TODOS os processos da base compartilhada do Firestore para TODOS os usuários. Deseja continuar?')) return false;
    clearingShared.current=true;
    syncGeneration.current+=1;
    setAutoSync(false);
    localStorage.setItem('gestaofluxo_sheets_autosync','false');
    try {
      // The existing local backup is deliberately not deleted.
      const removed=await clearSharedProcesses(auditEnabled?{user:currentUser.name,excludeDemoIds:new Set(INITIAL_TASKS.map(t=>t.id))}:undefined);
      remoteBaseline.current.clear();
      deletedIds.current.clear();
      creatingIds.current.clear();
      skipRemoteWrite.current=true;
      setTasks([]);
      setSelectedTask(null);
      setMigrationDone(true);
      localStorage.setItem('gestaofluxo_tasks',JSON.stringify([]));
      localStorage.setItem('flowtask_shared_clear_completed_at',new Date().toISOString());
      setNotifications(prev=>[{id:`notif-clear-${Date.now()}`,taskId:'',processNumber:'BASE DO ZERO',type:'assignment',title:'Base compartilhada limpa',message:`${removed} processos excluídos do Firestore pelo administrador.`,createdAt:new Date().toISOString(),read:false,severity:'info'},...prev]);
      window.alert(`Limpeza confirmada no Firestore: ${removed} documentos removidos. A sincronização automática do Google Sheets foi desativada neste navegador para evitar reimportação.`);
      return true;
    } catch(err) {
      setSharedError('Falha na limpeza da base compartilhada: '+(err instanceof Error?err.message:String(err)));
      window.alert('Não foi possível confirmar a limpeza total no Firestore. Alguns processos podem permanecer. Detalhes: '+(err instanceof Error?err.message:String(err)));
      return false;
    } finally {
      // Let the Firestore snapshot become the authoritative state again.
      skipRemoteWrite.current=true;
      clearingShared.current=false;
    }
  };

  // Dados de demonstração permanecem exclusivamente em fixtures e testes.
  // Não existe operação de restauração de registros fictícios na interface.

  /** Exclusão individual de duplicidade confirmada: arquivar antes e preservar a outra ocorrência. */
  const handleDeleteDuplicateTask=async (taskId:string,retainedId:string):Promise<void>=>{
    if(!authorizeProcessAction(currentUser,'delete'))throw Error('Sem permissão para excluir processos.');
    if(!auditEnabled)throw Error('Ative a Auditoria Geral do Sistema em Configurações antes de excluir: assim o registro ficará preservado no histórico de exclusões.');
    if(!sharedReady||sharedError||clearingShared.current||processSyncPending>0)
      throw Error('Aguarde a sincronização completa do Firestore antes de excluir.');
    const validation=validateDuplicateDeletion(tasks,taskId,retainedId);
    if(!validation.allowed)throw Error(validation.reason);
    const original=tasks.find(task=>task.id===taskId);
    const retained=tasks.find(task=>task.id===retainedId);
    if(!original||!retained)throw Error('Processos não encontrados; atualize a conferência.');
    await deleteSharedProcess(taskId,{
      user:currentUser.name,timestamp:new Date().toISOString(),
      excludeDemo:INITIAL_TASKS.some(task=>task.id===taskId)
    });
    deletedIds.current.add(taskId);
    skipRemoteWrite.current=true;
    const remaining=tasks.filter(task=>task.id!==taskId);
    setTasks(previous=>previous.filter(task=>task.id!==taskId));
    if(selectedTask?.id===taskId)setSelectedTask(null);
    if(taskForEdit?.id===taskId)setTaskForEdit(null);
    if(taskForStageChange?.id===taskId)setTaskForStageChange(null);
    if(taskForTransfer?.id===taskId)setTaskForTransfer(null);
    recordProcessAudit(original,'Exclusão de Processo',original.processNumber,'Excluído',
      'Revisão de duplicidade: preservado '+retained.processNumber+'. Confirmado no Firestore.');
    runDuplicateAudit(remaining);
    setNotifications(previous=>[{
      id:'duplicate-deleted-'+taskId+'-'+Date.now(),taskId:'',processNumber:original.processNumber,
      type:'assignment',title:'Duplicidade excluída com confirmação',
      message:'Processo '+original.processNumber+' removido; preservado '+retained.processNumber+
       '. Registro de exclusão disponível na Auditoria.',
      createdAt:new Date().toISOString(),read:false,severity:'success'
    },...previous]);
  };

  const handleDeleteTask = (taskId: string) => {
    if (!authorizeProcessAction(currentUser, 'delete')) { window.alert('Você não possui permissão para esta operação. Solicite autorização ao administrador.'); return; }
    if(!sharedReady||clearingShared.current){window.alert('Aguarde a conexão com o Firestore antes de excluir.');return;}
    const updated = tasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    deletedIds.current.add(taskId);
    deleteSharedProcess(taskId,auditEnabled?{user:currentUser.name,timestamp:new Date().toISOString(),excludeDemo:INITIAL_TASKS.some(t=>t.id===taskId)}:undefined).then(()=>{const original=tasks.find(t=>t.id===taskId);if(original)recordProcessAudit(original,'Exclusão de Processo',original.currentAssignee||'-','Excluído','Exclusão confirmada no Firestore');}).catch(err=>{
      deletedIds.current.delete(taskId);
      setSharedError('Falha ao excluir no Firestore: '+err.message);
      window.alert('O Firebase não confirmou a exclusão. Atualize a página e tente novamente.');
    });
    if (selectedTask?.id === taskId) setSelectedTask(null);
    if (taskForEdit?.id === taskId) setTaskForEdit(null);
    if (taskForStageChange?.id === taskId) setTaskForStageChange(null);
    if (taskForTransfer?.id === taskId) setTaskForTransfer(null);
    // Deletion must not trigger a Sheets merge that can restore the removed record.

    const newNotif: NotificationItem = {
      id: `notif-del-${Date.now()}`,
      taskId: '',
      processNumber: 'EXCLUSÃO',
      type: 'assignment',
      title: 'Processo Excluído',
      message: 'O processo foi removido do sistema com sucesso.',
      createdAt: new Date().toISOString(),
      read: false,
      severity: 'info',
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const handleUpdateStages = async (updatedStages: Stage[],expectedStages: Stage[],justification:string) => {
    if(currentUser.role!=='Administrador'||!currentUser.active||!sharedReady||!sharedStagesReady||sharedError||sharedStagesError||processSyncPending>0)throw Error('Aguarde a confirmação dos processos e etapas compartilhados.');
    const validIds=new Set(updatedStages.map(stage=>stage.id));
    const inUse=tasks.find(task=>!validIds.has(task.currentStageId));
    if(inUse)throw Error('Não exclua etapas utilizadas por processos: '+inUse.processNumber);
    const operation=stageSaveQueue.current.catch(()=>undefined).then(async()=>{
      await saveSharedStages(updatedStages,currentUser.id,expectedStages,justification);
      setSharedStagesExists(true);
      setSharedStagesError('');
      // A assinatura do Firestore, não o rascunho, atualiza a esteira operacional.
    });
    stageSaveQueue.current=operation;
    await operation;
  };
  const [archiveFinanceStageStatus,setArchiveFinanceStageStatus]=useState('');
  const [archiveFinanceStageBusy,setArchiveFinanceStageBusy]=useState(false);
  const activateArchiveFinanceStage=async()=>{
    if(archiveFinanceStageBusy||stages.some(isArchiveFinanceStage))return;
    setArchiveFinanceStageBusy(true);setArchiveFinanceStageStatus('');
    try{
      const updated=addArchiveFinanceStage(stages);
      const issues=validateStageCatalogDraft(stages,updated,tasks.map(t=>t.currentStageId));
      if(issues.length)throw Error(issues.join('; '));
      await handleUpdateStages(updated,stages,'FT-20261205-ARCHFINSTAGE: criação de ARQUIVO/FINANCEIRO solicitada para a Central de Arquivo.');
      setArchiveFinanceStageStatus('Catálogo publicado. Aguardando confirmação compartilhada.');
    }catch(error){setArchiveFinanceStageStatus(error instanceof Error?error.message:String(error));}
    finally{setArchiveFinanceStageBusy(false);}
  };
  const handlePublishStages = () => {
    if(currentUser.role!=='Administrador'||!currentUser.active||!sharedStagesReady||sharedStagesExists)return;
    stageSaveQueue.current=stageSaveQueue.current.catch(()=>undefined).then(async()=>{
      try{await saveSharedStages(stages,currentUser.id,stages);setSharedStagesExists(true);setSharedStagesError('');}
      catch(error){setSharedStagesError('Falha ao publicar etapas: '+String(error));}
    });
  };

  const handleImportTasks = (importedTasks: ProcessTask[]) => {
    if (currentUser.role !== 'Administrador') { window.alert('Somente administradores podem importar dados.'); return; }
    setTasks(importedTasks);
    localStorage.setItem('gestaofluxo_tasks', JSON.stringify(importedTasks));
    setSelectedTask(null);
  };

  useEffect(() => {
    if (selectedTask) {
      const refreshed = tasks.find((t) => t.id === selectedTask.id);
      if (refreshed) {
        setSelectedTask(refreshed);
      }
    }
  }, [tasks]);

  const handleConfirmStageChange = async (
    newStageId: string,
    reason: string,
    comment: string,
    paymentDetails?: PaymentStageDetails,
    sourceTask=taskForStageChange,
    archiveEffectiveDate?:string
  ):Promise<boolean> => {
    if (!sourceTask) throw new Error('O processo selecionado não está mais disponível. Reabra o processo e tente novamente.');
    if(!sharedReady){
      throw new Error('Sem conexão confirmada com a lista de processos do Firestore. Nenhuma etapa foi alterada. Confira a sincronização.');
    }
    // Erros de gravação de OUTROS processos não devem bloquear esta transição:
    // a fila e as alterações pendentes do próprio processo são verificadas abaixo.
    if (!authorizeProcessAction(currentUser, 'approve')) throw new Error('Você não possui permissão para esta operação. Solicite autorização ao administrador.');

    if(assigneeRulesPending)throw new Error('Aguarde carregar os responsáveis por tipo de processo.');
    // Concluir a fila anterior ANTES de montar a nova etapa. Em caso de falha,
    // a edição permanece no mapa de pendências e pode ser reenviada com a mesma
    // conciliação transacional (sem descartar nem sobrescrever dados de terceiros).
    const stageTaskId=sourceTask.id;
    await (processWriteQueues.current.get(stageTaskId)||Promise.resolve()).catch(()=>undefined);
    const unsaved=pendingProcessWrites.current.get(stageTaskId);
    if(unsaved){
      const baseline=pendingProcessBases.current.get(stageTaskId)||
        (remoteBaseline.current.get(stageTaskId)
          ?JSON.parse(remoteBaseline.current.get(stageTaskId)!) as ProcessTask:undefined);
      if(!baseline)throw new Error('Não foi possível recuperar a versão confirmada do processo. Reabra após sincronizar.');
      try{
        const recovered=await saveSharedProcess(unsaved,true,currentUser.name,baseline,{recoverBeforeStageChange:true,stages});
        remoteBaseline.current.set(stageTaskId,JSON.stringify(recovered));
        if(pendingProcessWrites.current.get(stageTaskId)!==unsaved)
          throw new Error('Uma nova edição chegou durante a confirmação. Confira a sincronização antes de avançar.');
        pendingProcessWrites.current.delete(stageTaskId);
        pendingProcessBases.current.delete(stageTaskId);
        setProcessSyncPending(pendingProcessWrites.current.size);
        // Atualizar a tela com o resultado conciliado para não deixar um rascunho
        // obsoleto recriar o mesmo conflito enquanto a etapa é confirmada.
        skipRemoteWrite.current=true;
        setTasks(previous=>previous.map(row=>row.id===stageTaskId?recovered:row));
        setSharedError('');
      }catch(error){
        const detail=error instanceof Error?error.message:String(error);
        const normalized=detail.replace(/[.\s]+$/,'');
        throw new Error('A edição anterior não pôde ser confirmada no Firestore: '+normalized+
          '. Os dados digitados foram preservados. Se a mesma pendência foi alterada por outra sessão, confira o item na aba Pendências antes de tentar novamente.');
      }
    }
    const latestConfirmed=remoteBaseline.current.get(stageTaskId);
    if(!latestConfirmed)throw new Error('Processo não confirmado na base Firestore. Reabra após a sincronização.');
    const task=JSON.parse(latestConfirmed) as ProcessTask;
    // Uma tela desatualizada não pode movimentar uma etapa diferente da vista
    // originalmente pelo operador.
    if(task.currentStageId!==sourceTask.currentStageId)
      throw new Error('A etapa mudou em outra sessão. Reabra o processo para conferir antes de movimentar.');
    const currentStage = stages.find((s) => s.id === task.currentStageId);
    const newStage = stages.find((s) => s.id === newStageId);
    if(!newStage || newStageId===task.currentStageId)throw new Error('Escolha uma etapa de destino válida e diferente da etapa atual.');
    if(isTaskCanceled(newStageId,stages)&&(!reason.trim()||!comment.includes('JUSTIFICATIVA DO CANCELAMENTO: '+reason.trim())))throw new Error('Informe a justificativa obrigatória do cancelamento na janela de movimentação.');
    if(isArchiveStage(newStage)&&archiveEffectiveDate)validateRemittanceDay(archiveEffectiveDate);
    const paymentNote=isPaymentSchedulingStage(newStage)?savedPaymentContext(task):'';

    const nowIso = new Date().toISOString();
    const newDeadlineIso = addWorkingMs(new Date(nowIso), SLA_MS).toISOString();
    const priorHadSla = !isTaskSlaExempt(task, stages);
    const nextHasSla = isStageSlaEnabled(newStageId, stages) && !isStageAfterApproval(newStageId, stages) && !isTaskClosed(newStageId, stages);

    const prevStarted = new Date(task.currentStageStartedAt||task.processCalculationDate||task.openedAt).getTime();
    const pausedMs=(task.slaPause?.totalPausedMs||0)+(task.slaPause?.pausedAt?calculateWorkingMsBetween(task.slaPause.pausedAt,nowIso):0);
    const elapsedMs = isAwaitingApprovalForwarding(task,stages)?calculateProcessSLA(task,stages,new Date(nowIso)).elapsedMs:Math.max(0, calculateWorkingMsBetween(new Date(prevStarted),new Date(task.slaPause?.pausedAt||nowIso))-pausedMs);
    const wasOverdue = priorHadSla && elapsedMs > SLA_MS;

    const updatedTimers = task.timers.map((timer) => {
      if (timer.status === 'em_andamento') {
        return {
          ...timer,
          status: !priorHadSla ? ('concluido_sem_afericao' as const) : wasOverdue ? ('concluido_com_atraso' as const) : ('concluido_no_prazo' as const),
          endedAt: nowIso,
          endedBy: currentUser.name,
          elapsedMs,
          reason,
        };
      }
      return timer;
    });

    updatedTimers.push({
      id: `timer-${Date.now()}`,
      stageId: newStageId,
      stageName: newStage?.name || 'Nova Etapa',
      startedAt: nowIso,
      deadlineAt: newDeadlineIso,
      status: 'em_andamento',
      elapsedMs: 0,
      previousStageName: currentStage?.name,
    });

    const newHistoryEntry = {
      id: `hist-${Date.now()}`,
      timestamp: nowIso,
      user: currentUser.name,
      previousStageName: currentStage?.name || '',
      newStageName: newStage?.name || '',
      ...(isArchiveStage(newStage)&&archiveEffectiveDate?{archiveEffectiveDate}:{}),
      reason,
      comment: [comment.trim(),paymentNote,assigneeRoutingNote].filter(Boolean).join(' | ')||undefined,
      previousTimerDurationMs: elapsedMs,
      completedOnTime: priorHadSla ? !wasOverdue : undefined,
      previousDeadline: priorHadSla ? task.currentStageDeadlineAt : undefined,
      newDeadline: nextHasSla ? newDeadlineIso : undefined,
    };

    const newAuditLog = {
      id: `aud-${Date.now()}`,
      taskId: task.id,
      processNumber: task.processNumber,
      timestamp: nowIso,
      user: currentUser.name,
      action: 'Mudança de Etapa',
      previousValue: `${currentStage?.name} (${!priorHadSla ? 'TEMPO REGISTRADO, SEM SLA' : wasOverdue ? 'COM ATRASO' : 'NO PRAZO'})`,
      newValue: `${newStage?.name} (${nextHasSla ? 'Novo SLA 48h iniciado' : 'Registro de tempo sem vencimento'})`,
      details: [reason,paymentNote,assigneeRoutingNote].filter(Boolean).join(' | '),
    };

    // Um único comentário de encaminhamento: usa o texto editado no formulário.
    const newComments = appendStageTransitionComment(task,newHistoryEntry.id,newStage.name,currentUser,nowIso,comment);

    const assigned=applyProcessAssigneeRule(task,assigneeRulesReady?assigneeRules:{},assigneeDirectory,nowIso,newStage);
    const assignee=assigned.currentAssignee;
    const assigneeDept=assigned.department;
    const assigneeChanged=assigned.currentAssignee!==task.currentAssignee||assigned.currentAssigneeId!==task.currentAssigneeId;

    const updatedTask: ProcessTask = {
      ...task,
      currentStageId: newStageId,
      slaPause: {totalPausedMs:0},
      currentStageStartedAt: nowIso,
      currentStageDeadlineAt: newDeadlineIso,
      currentAssignee: assignee,
      currentAssigneeId:assigned.currentAssigneeId,
      previousAssignee: assigneeChanged?task.currentAssignee:task.previousAssignee,
      assignedAt:assigneeChanged?nowIso:task.assignedAt,
      department: assigneeDept,
      isOverdueEver: task.isOverdueEver || wasOverdue,
      timers: updatedTimers,
      history: [newHistoryEntry, ...task.history],
      auditLogs: [newAuditLog, ...task.auditLogs],
      comments: newComments,
    };

    // O encaminhamento cria pendência da data/hora sem presumir que o
    // instante da mudança de etapa seja a confirmação solicitada ao operador.
    const pendingApprovalTask=synchronizeApprovalForwardingPending(afterApproval(updatedTask,stages)?ensurePostApprovalPendings(updatedTask,nowIso):updatedTask,stages,nowIso,task);
    updatedTask.pendings=pendingApprovalTask.pendings;
    updatedTask.currentStageDeadlineAt=pendingApprovalTask.currentStageDeadlineAt;
    updatedTask.approvalForwardedAt=pendingApprovalTask.approvalForwardedAt;
    updatedTask.approvalForwardedBy=pendingApprovalTask.approvalForwardedBy;
    updatedTask.approvalEffectiveRegistration=pendingApprovalTask.approvalEffectiveRegistration;
    updatedTask.priority=resolveProcessPriority(updatedTask,stages,new Date(nowIso)).level;

    // Nunca anunciar sucesso ou fechar o modal antes de confirmar a etapa,
    // os timers e o comentário de encaminhamento em uma transação Firestore.
    // A fila geral pode ter edições anteriores ainda pendentes neste processo.
    try {
      // O reenvio de uma edição anterior ocorreu no início do fluxo; aqui
      // confirmamos somente a movimentação baseada na última versão recebida.
      let stageException:{actor:typeof currentUser;reason:string}|undefined;
      const missing=isFormalFinalStage(newStage)||isPaymentCompletionStage(newStage)?[...missingUnilateralFinancialRequirements(updatedTask),...paymentSchedulingRequirements(updatedTask).filter(r=>!r.done).map(r=>r.label)]:[];
      if(currentUser.role==='Administrador'&&missing.length&&!isArchiveStage(newStage)){
        const justification=window.prompt('Avanço administrativo com pendências mantidas:\n'+missing.join('\n')+'\nInforme a justificativa obrigatória:');
        if(!justification?.trim())throw Error('Movimentação cancelada: informe a justificativa administrativa.');
        stageException={actor:currentUser,reason:justification.trim()};
      }
      const committed=await saveSharedProcess(updatedTask,true,currentUser.name,task,{stages,stageException});
      if(committed.currentStageId!==newStageId)
        throw new Error('O servidor não confirmou a etapa solicitada. Reabra o processo para conferir.');
      remoteBaseline.current.set(task.id,JSON.stringify(committed));
      skipRemoteWrite.current=true;
      setTasks(previous=>previous.map(row=>row.id===task.id?committed:row));
      setSharedError('');
      if(isArchiveStage(newStage))setArchiveNavigationTab(archiveNavigationBucket(committed,stages)||'pending');
      const updatedTaskList=tasks.map(row=>row.id===task.id?committed:row);
      recordProcessAudit(task,'Mudança de Etapa',currentStage?.name||'',newStage?.name||'',[reason,paymentNote,assigneeRoutingNote].filter(Boolean).join(' | '));
      triggerAutoSyncIfEnabled(updatedTaskList);
      setZohoSyncStatus(prev=>({...prev,[task.id]:{
        state:'syncing',stage:newStage?.name,message:'Etapa confirmada no Firestore. Aguardando confirmação independente da Zoho.'
      }}));
      void syncProcessStageToZoho(committed,stages).then(result=>{
        setZohoSyncStatus(prev=>({...prev,[task.id]:result.kind==='no-target'
          ?{state:'not-configured',message:'Etapa salva no Firestore. Não há planilha Zoho vinculada à categoria.'}
          :{state:'confirmed',key:result.key,stage:result.stage,confirmedAt:new Date().toISOString(),
            message:'Etapa confirmada no Firestore e na Zoho.'}}));
      }).catch(error=>{
        setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'error',
          message:'Etapa salva no Firestore, mas a Zoho não confirmou: '+(error instanceof Error?error.message:String(error))}}));
      });
    } catch(error){
      const message=error instanceof Error?error.message:String(error);
      setSharedError('Mudança de etapa não confirmada no Firestore: '+message);
      setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'blocked',
        message:'Movimentação não confirmada. Zoho não foi acionada. '+message}}));
      // Devolver o motivo real à janela: falha de permissão, conflito ou conexão
      // não pode ser ocultada por uma mensagem genérica.
      throw new Error(message);
    }

    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      taskId: task.id,
      processNumber: task.processNumber,
      type: 'stage_change',
      title: nextHasSla ? 'Etapa Alterada (Novo Timer 48h)' : 'Etapa Alterada (Registro de Tempo, sem SLA)',
      message: `Processo ${task.processNumber} avançou para "${newStage?.name}". Responsável: ${assignee}.${paymentNote?' '+paymentNote+'.':''}${assigneeRoutingNote?' '+assigneeRoutingNote:''}`,
      createdAt: nowIso,
      read: false,
      severity: 'info',
    };
    setNotifications((prev) => [newNotif, ...prev]);

    const targetGroup = newStage?.sidebarGroup || (newStage?.isFinal?'completed':newStage?.isPaymentStage?'payments':newStage?.isApprovalStage?'approvals':'processes');
    const targetView: NavView = targetGroup==='processes'?'all_tasks':(['payments','approvals','completed','archive'].includes(targetGroup)?targetGroup as NavView:`category:${encodeURIComponent(targetGroup)}` as NavView);
    setCurrentView(targetView);
    setTaskForStageChange(null);
    return true;
  };

  const handleConfirmTransfer = (newAssigneeName: string, reason: string, participantId?: string,accountId?:string) => {
    if (!taskForTransfer) return;
    if(!participantDirectoryReady){window.alert('Aguarde a confirmação do diretório de responsáveis.');return;}
    if (!authorizeProcessAction(currentUser, 'transfer')) { window.alert('Você não possui permissão para esta operação. Solicite autorização ao administrador.'); return; }

    const task = taskForTransfer;
    const nowIso = new Date().toISOString();
    const targetUser = !participantId&&accountId?users.find(u=>u.id===accountId&&u.active===true):undefined;
    const targetParticipant = participantId ? transferParticipants.find(p=>p.id===participantId && p.active && !p.linkedUserId) : undefined;
    if(!targetUser&&!targetParticipant){window.alert('O responsável escolhido não está mais ativo ou disponível.');return;}
    newAssigneeName=targetParticipant?.name||targetUser!.name;

    const updatedTask: ProcessTask = {
      ...task,
      previousAssignee: task.currentAssignee,
      currentAssignee: targetParticipant?.name||targetUser!.name,
      currentAssigneeId:targetParticipant?'participant:'+targetParticipant.id:targetUser!.id,
      department: targetParticipant?.department ?? targetUser?.department ?? task.department,
      assignedAt: nowIso,
      history: [
        {
          id: `hist-transf-${Date.now()}`,
          timestamp: nowIso,
          user: currentUser.name,
          previousStageName: stages.find((s) => s.id === task.currentStageId)?.name || '',
          newStageName: stages.find((s) => s.id === task.currentStageId)?.name || '',
          reason: `Transferência de Responsável: ${task.currentAssignee} → ${newAssigneeName}. Justificativa: ${reason}`,
        },
        ...task.history,
      ],
      auditLogs: [
        {
          id: `aud-transf-${Date.now()}`,
          taskId: task.id,
          processNumber: task.processNumber,
          timestamp: nowIso,
          user: currentUser.name,
          action: 'Transferência de Responsável',
          previousValue: task.currentAssignee,
          newValue: newAssigneeName,
          details: participantId ? reason+' | Participante sem login: '+participantId : reason,
        },
        ...task.auditLogs,
      ],
    };

    const updatedTaskList = tasks.map((t) => (t.id === task.id ? updatedTask : t));
    setTasks(updatedTaskList);
    recordProcessAudit(task,'Transferência de Responsável',task.currentAssignee,newAssigneeName,reason);
    triggerAutoSyncIfEnabled(updatedTaskList);

    const newNotif: NotificationItem = {
      id: `notif-transf-${Date.now()}`,
      taskId: task.id,
      processNumber: task.processNumber,
      type: 'transfer',
      title: 'Transferência de Tarefa',
      message: `Processo ${task.processNumber} transferido para ${newAssigneeName} por ${currentUser.name}.`,
      createdAt: nowIso,
      read: false,
      severity: 'info',
    };
    setNotifications((prev) => [newNotif, ...prev]);

    setTaskForTransfer(null);
  };

  const handleCreateTask = async (newTask: ProcessTask):Promise<ProcessTask> => {
    if (!authorizeProcessAction(currentUser, 'create')) throw Error('Você não possui permissão para cadastrar processos.');
    if(clearingShared.current)throw Error('A base está em manutenção. Aguarde a conclusão da operação antes de cadastrar.');
    // O cadastro consulta o servidor independentemente do primeiro snapshot do painel.
    if(!sharedReady||sharedError||!sharedStagesReady||sharedStagesError)reconnectShared(v=>v+1);
    if(!sharedStagesReady||sharedStagesError)throw Error('O catálogo de etapas ainda não foi confirmado. A reconexão foi solicitada; tente cadastrar novamente quando as etapas forem carregadas.');
    if(!stages.some(stage=>stage.id===newTask.currentStageId))throw Error('A etapa selecionada não existe. Confira a etapa inicial.');
    if(assigneeRulesPending)throw Error('A configuração de responsáveis ainda não foi carregada.');
    if(creatingIds.current.has(newTask.id))throw Error('Este cadastro já está sendo enviado.');
    newTask=applyProcessAssigneeRule(newTask,assigneeRulesReady?assigneeRules:{},assigneeDirectory,new Date().toISOString(),
      stages.find(stage=>stage.id===newTask.currentStageId));
    newTask={...newTask,priority:resolveProcessPriority(newTask,stages,new Date()).level};
    creatingIds.current.add(newTask.id);
    try {
      const committed=await saveSharedProcess(newTask,false,currentUser.name,undefined,{stages,validateNewRegistration:existing=>{
        const duplicate=findDuplicateProcesses(newTask,existing,stages)[0];
        if(duplicate)throw Error(formatDuplicateProcessMessage(duplicate));
        if(newTask.csvImport?.key&&existing.some(t=>t.csvImport?.key===newTask.csvImport?.key))throw Error('O registro de importação já está cadastrado.');
      }});
      if(!committed)throw Error('O banco não retornou a confirmação do cadastro.');
      newTask=committed;
      remoteBaseline.current.set(newTask.id,JSON.stringify(newTask));
    } catch(err) {
      recordTechnicalEvent(currentUser.id,'all_tasks/new-process','create-process','error',classifyTechnicalFailure(err),true);
      throw err;
    } finally {
      creatingIds.current.delete(newTask.id);
    }
    recordProcessAudit(newTask,'Criação de Processo','',newTask.processNumber);
    const updated = [newTask, ...tasks];
    setTasks(prev=>[newTask,...prev.filter(t=>t.id!==newTask.id)]);
    setSelectedTask(newTask);
    triggerAutoSyncIfEnabled(updated);
    // O Firestore confirmou a criação. Tentativa independente de inclusão
    // na Zoho somente para administrador autorizado e categoria vinculada.
    if(newTask.customFields?.['Conferência da planilha']==='Pendente'){
      setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'not-configured',
        message:'Processo manual salvo no Firestore. Conferência de Obra e Venda na Zoho pendente; nenhuma inclusão automática realizada.'}}));
    }else if(currentUser.role==='Administrador'){
      setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'syncing',message:'Processo criado no Firestore; verificando inclusão na Zoho.'}}));
      void syncNewProcessToZoho(newTask,stages).then(result=>{
        if(result.kind==='no-target'){
          setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'not-configured',message:'Sem planilha Zoho vinculada; processo permanece no Firestore.'}}));
          return;
        }
        setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'confirmed',key:result.key,confirmedAt:new Date().toISOString(),
          message:'Nova linha confirmada na Zoho pela Chave Obra + Venda (linha '+result.rowIndex+').'}}));
      }).catch(error=>{
        const cause=error instanceof Error?error.message:String(error);
        setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'error',message:'A inclusão Zoho não foi confirmada: '+cause}}));
        setNotifications(prev=>[{id:'zoho-insert-error-'+newTask.id+'-'+Date.now(),taskId:newTask.id,
          processNumber:newTask.processNumber,type:'stage_change',title:'Zoho: nova venda não sincronizada',
          message:'Processo criado no Firestore, mas a Zoho não confirmou inclusão: '+cause,
          createdAt:new Date().toISOString(),read:false,severity:'warning'},...prev]);
      });
    }else{
      setZohoSyncStatus(prev=>({...prev,[newTask.id]:{state:'not-configured',
        message:'Inclusão na Zoho exige uma conta administradora conectada; solicite conferência e envio pelo administrador.'}}));
    }

    const newNotif: NotificationItem = {
      id: `notif-new-${Date.now()}`,
      taskId: newTask.id,
      processNumber: newTask.processNumber,
      type: 'assignment',
      title: 'Novo Processo Criado',
      message: `Processo ${newTask.processNumber} registrado com sucesso na etapa "${stages.find((s) => s.id === newTask.currentStageId)?.name}".`,
      createdAt: new Date().toISOString(),
      read: false,
      severity: 'success',
    };
    setNotifications((prev) => [newNotif, ...prev]);
    return newTask;
  };

  const handleBulkStageAdvance=async(ids:string[],stageId:string,reason:string)=>{
    if(!sharedReady||sharedError)throw Error('Aguarde a conexão à base compartilhada.');
    if(!authorizeProcessAction(currentUser,'approve'))throw Error('Sem permissão para mudar etapas.');
    const destination=stages.find(stage=>stage.id===stageId);
    if(!destination)throw Error('Etapa de destino não encontrada.');
    if(assigneeRulesPending)throw Error('Aguarde carregar a configuração de responsáveis.');
    const results=await advanceSharedProcesses(ids,destination,stages,currentUser,reason,assigneeRulesReady?assigneeRules:{},assigneeDirectory);
    for(const entry of results.filter(x=>x.ok&&x.message!=='Já estava nesta etapa')){
      const task=tasks.find(t=>t.id===entry.id);
      if(!task)continue;
      setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'syncing',stage:destination.name,
        message:'Alteração em lote salva no Firestore; aguardando confirmação da Zoho.'}}));
      void syncProcessStageToZoho({...task,currentStageId:stageId},stages).then(result=>{
        if(result.kind==='no-target'){
          setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'not-configured',message:'Sem planilha Zoho vinculada à categoria.'}}));
          return;
        }
        setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'confirmed',key:result.key,
          stage:result.stage,confirmedAt:new Date().toISOString(),message:'Etapa da alteração em lote confirmada pela Zoho.'}}));
        setNotifications(prev=>[{id:'zoho-bulk-'+task.id+'-'+Date.now(),taskId:task.id,processNumber:task.processNumber,
          type:'stage_change',title:'Zoho: etapa sincronizada',
          message:'Chave '+result.key+' • etapa '+result.stage+' confirmada na planilha.',
          createdAt:new Date().toISOString(),read:false,severity:'success'},...prev]);
      }).catch(error=>{
        setZohoSyncStatus(prev=>({...prev,[task.id]:{state:'error',message:error instanceof Error?error.message:String(error)}}));
        setNotifications(prev=>[{id:'zoho-bulk-error-'+task.id+'-'+Date.now(),taskId:task.id,processNumber:task.processNumber,
          type:'stage_change',title:'Zoho: status não sincronizado',
          message:error instanceof Error?error.message:String(error),
          createdAt:new Date().toISOString(),read:false,severity:'warning'},...prev]);
      });
    }
    return results;
  };
  const handleBulkApprovalForwarding=async(ids:string[],localDateTime:string,onProgress?:(id:string,progress:{state:'running'|'done'|'error';message?:string})=>void)=>{
    if(!sharedReady||sharedError)throw Error('Aguarde a conexão com a base compartilhada.');
    if(!canEditProcess(currentUser))throw Error('Sem permissão para editar processos.');
    const iso=approvalLocalDateTimeToIso(localDateTime.trim());
    if(!iso||Date.parse(iso)>Date.now()+60_000)throw Error('Informe uma data e hora válidas, não futuras.');
    const results:{id:string;number:string;ok:boolean;message:string}[]=[];
    for(const id of new Set(ids)){
      const baselineJson=remoteBaseline.current.get(id);
      const task=baselineJson?JSON.parse(baselineJson) as ProcessTask:undefined;
      const number=task?.processNumber||id;
      onProgress?.(id,{state:'running'});
      try{
        if(!task||pendingProcessWrites.current.has(id))throw Error('Processo indisponível ou com edição pendente.');
        if(!isAwaitingApprovalForwarding(task,stages)||hasApprovalForwardingDateTime(task))throw Error('Processo fora da aprovação ou com envio já registrado.');
        if(task.approvalEffectiveRegistration&&Date.parse(iso)>Date.parse(task.approvalEffectiveRegistration.approvedAt))throw Error('O envio não pode ser posterior à aprovação efetiva registrada.');
        const stamp=new Date().toISOString();
        const updated=synchronizeApprovalForwardingPending({...task,approvalForwardedAt:iso,approvalForwardedBy:currentUser.name},stages,stamp,task);
        const candidate={...updated,priority:resolveProcessPriority(updated,stages,new Date()).level,
          comments:approvalTimeComments(updated,currentUser,'forward',task.approvalForwardedAt,iso,stamp,'comment-approval-forward-'+crypto.randomUUID()),
          auditLogs:[{
          id:'audit-approval-bulk-'+crypto.randomUUID(),taskId:id,processNumber:number,timestamp:stamp,user:currentUser.name,
          action:'Registro de Encaminhamento para Aprovação',previousValue:'Não informado',newValue:iso,details:'Registro em lote na aba Aguardando Aprovação'
        },...(task.auditLogs||[])]};
        const committed=await saveSharedProcess(candidate,true,currentUser.name,task,{stages});
        if(!committed||committed.approvalForwardedAt!==iso)throw Error('O Firestore não confirmou a data informada.');
        remoteBaseline.current.set(id,JSON.stringify(committed));
        setTasks(previous=>previous.map(item=>item.id===id&&!pendingProcessWrites.current.has(id)?committed:item));
        setSelectedTask(previous=>previous?.id===id&&!pendingProcessWrites.current.has(id)?committed:previous);
        results.push({id,number,ok:true,message:'Registro confirmado.'});
        onProgress?.(id,{state:'done',message:'Encaminhamento registrado.'});
      }catch(error){
        const message=error instanceof Error?error.message:String(error);
        results.push({id,number,ok:false,message});
        onProgress?.(id,{state:'error',message});
      }
    }
    return results;
  };
  const handleForwardProcesses:import('./components/BatchRemittancePanel').ForwardProcesses=async(ids,destination,notes,batchId,effectiveSentDate)=>{
    if(!sharedReady)throw Error('Aguarde a conexão com a base compartilhada.');
    if(!canEditProcess(currentUser))throw Error('Você não possui permissão para encaminhar demandas.');
    const updated=await forwardSharedProcesses(ids,destination,notes,currentUser,batchId,stages,effectiveSentDate);
    setTasks(previous=>previous.map(task=>updated.find(row=>row.id===task.id)||task));
    if(destination==='Arquivo Geral'||destination==='Arquivo & Financeiro')setArchiveNavigationTab('sent');
    triggerAutoSyncIfEnabled(tasks.map(task=>updated.find(row=>row.id===task.id)||task));
    return updated;
  };

  const handleReverseArchiveDispatch=async(expected:ArchiveDispatchExpectation[])=>{
    if(!sharedReady||sharedError||!sharedStagesReady)throw Error('Aguarde a confirmação da base compartilhada.');
    if(expected.some(row=>pendingProcessWrites.current.has(row.id)))throw Error('Aguarde a confirmação das alterações dos processos antes de retornar.');
    const updated=await reverseSharedArchiveDispatches(expected,currentUser,stages);
    for(const row of updated)remoteBaseline.current.set(row.id,JSON.stringify(row));
    setTasks(previous=>previous.map(task=>updated.find(row=>row.id===task.id)||task));
    setSelectedTask(previous=>previous?updated.find(row=>row.id===previous.id)||previous:previous);
    setArchiveNavigationTab('pending');
    triggerAutoSyncIfEnabled(tasks.map(task=>updated.find(row=>row.id===task.id)||task));
  };

  const handleFinanceQueueAction=async(expected:FinanceDispatchExpectation[],kind:FinanceQueueAction)=>{
    if(!sharedReady||sharedError||!sharedStagesReady)throw Error('Aguarde a confirmação da base compartilhada.');
    if(expected.some(row=>pendingProcessWrites.current.has(row.id)))throw Error('Aguarde a confirmação das alterações antes de continuar.');
    const updated=await changeSharedFinanceQueue(expected,kind,currentUser,stages);
    for(const row of updated)remoteBaseline.current.set(row.id,JSON.stringify(row));
    setTasks(previous=>previous.map(task=>updated.find(row=>row.id===task.id)||task));
    setSelectedTask(previous=>previous?updated.find(row=>row.id===previous.id)||previous:previous);
    triggerAutoSyncIfEnabled(tasks.map(task=>updated.find(row=>row.id===task.id)||task));
  };

  const handleUpdateTask = (updatedTask: ProcessTask):boolean => {
    if (processNumberExists(tasks, updatedTask.processNumber, updatedTask.id)) {
      window.alert('Não é permitido repetir o número de um processo existente.');
      return false;
    }
    if (!canEditProcess(currentUser)) { window.alert('Você não possui permissão para alterar dados dos processos. Solicite autorização ao administrador.'); return false; }
    const previousTask=tasks.find(t=>t.id===updatedTask.id);
    if(previousTask){
      const stageChanged=previousTask.currentStageId!==updatedTask.currentStageId;
      const decisionChanged=JSON.stringify(previousTask.approvals)!==JSON.stringify(updatedTask.approvals);
      const approvalChanged=decisionChanged||JSON.stringify(previousTask.approvalEffectiveRegistration)!==JSON.stringify(updatedTask.approvalEffectiveRegistration);
      const pauseChanged=JSON.stringify(previousTask.slaPause)!==JSON.stringify(updatedTask.slaPause);
      if((approvalChanged&&!authorizeProcessAction(currentUser,'decide_approval'))||
        (stageChanged&&!decisionChanged&&!authorizeProcessAction(currentUser,'approve'))||
        (!stageChanged&&pauseChanged&&!authorizeProcessAction(currentUser,'pause_sla'))){
        window.alert('Sua conta não tem permissão para esta alteração.');
        return false;
      }
    }
    if(previousTask&&previousTask.currentStageId!==updatedTask.currentStageId&&assigneeRulesPending){window.alert('Aguarde carregar os responsáveis por tipo de processo antes de avançar.');return false;}
    // Também cobre o avanço disparado pelo painel de aprovação.
    if(previousTask&&previousTask.currentStageId!==updatedTask.currentStageId&&assigneeRulesReady){
      updatedTask=applyProcessAssigneeRule(updatedTask,assigneeRules,assigneeDirectory,new Date().toISOString(),
        stages.find(stage=>stage.id===updatedTask.currentStageId));
    }
    // Registro de encaminhamento confirma/cancela a pendência de modo atômico
    // com a edição, evitando reaparecimento após a próxima etapa.
    updatedTask=synchronizeApprovalForwardingPending(updatedTask,stages,new Date().toISOString(),previousTask);
    if(afterApproval(updatedTask,stages))updatedTask=ensurePostApprovalPendings(updatedTask,new Date().toISOString());
    if(explicitlyInArchive(updatedTask,stages)&&(!previousTask||!explicitlyInArchive(previousTask,stages))){try{assertArchiveRequirements(updatedTask);}catch(error){window.alert(error instanceof Error?error.message:String(error));return false;}}
    // Classificação é derivada do menor prazo aplicável a cada edição.
    updatedTask={...updatedTask,priority:resolveProcessPriority(updatedTask,stages,new Date()).level};
    const paymentDateChanged=Boolean(updatedTask.paymentDate && updatedTask.paymentDate!==previousTask?.paymentDate);
    const updated = tasks.map((t) => (t.id === updatedTask.id ? updatedTask : t));
    setTasks(updated);
    setSelectedTask(selected=>selected?.id===updatedTask.id?updatedTask:selected);
    if(paymentDateChanged){
      const [y,m,d]=updatedTask.paymentDate!.split('-');
      const formattedDate=y&&m&&d?`${d}/${m}/${y}`:updatedTask.paymentDate;
      setNotifications(prev=>[{
        id:`notif-payment-date-${updatedTask.id}-${Date.now()}`,
        taskId:updatedTask.id,
        processNumber:updatedTask.processNumber,
        type:'assignment',
        title:'Data de pagamento informada',
        message:`Pagamento do processo ${updatedTask.processNumber} previsto/registrado para ${formattedDate}. A confirmação da liquidação ainda é necessária.`,
        createdAt:new Date().toISOString(),
        read:false,
        severity:'info',
      },...prev]);
    }
    triggerAutoSyncIfEnabled(updated);
    return true;
  };


  const handleSaveEffectiveApprovalTime=async(expected:ProcessTask,approvedAt:string|undefined,approve?:(latest:ProcessTask,at:string)=>ProcessTask):Promise<boolean>=>{
    if(!sharedReady||sharedError||!canEditProcess(currentUser)||!authorizeProcessAction(currentUser,'decide_approval')||pendingProcessWrites.current.has(expected.id))return false;
    const committed=await recordSharedEffectiveApproval(expected,approvedAt,currentUser,stages,approve?(latest,at)=>{
      if(assigneeRulesPending)throw Error('Aguarde carregar os responsáveis antes de aprovar.');
      const decision=approve(latest,at);
      if(decision.currentStageId===latest.currentStageId)throw Error('Configure a etapa seguinte antes de aprovar.');
      const updated=assigneeRulesReady?applyProcessAssigneeRule(decision,assigneeRules,assigneeDirectory,new Date().toISOString(),
        stages.find(stage=>stage.id===decision.currentStageId)):decision;
      const withPending=synchronizeApprovalForwardingPending(afterApproval(updated,stages)?ensurePostApprovalPendings(updated,new Date().toISOString()):updated,stages,new Date().toISOString(),latest);
      if(explicitlyInArchive(withPending,stages)&&!explicitlyInArchive(latest,stages))assertArchiveRequirements(withPending);
      return {...withPending,priority:resolveProcessPriority(withPending,stages,new Date()).level};
    }:undefined);
    remoteBaseline.current.set(committed.id,JSON.stringify(committed));
    setTasks(previous=>previous.map(item=>item.id===committed.id&&!pendingProcessWrites.current.has(item.id)?committed:item));
    setSelectedTask(previous=>previous?.id===committed.id&&!pendingProcessWrites.current.has(committed.id)?committed:previous);
    if(committed.currentStageId!==expected.currentStageId)triggerAutoSyncIfEnabled(tasks.map(item=>item.id===committed.id?committed:item));
    return committed.approvalEffectiveRegistration?.approvedAt===approvedAt;
  };

  const handleBulkApprovalDecision=async(items:ProcessTask[],dateTime:string,onProgress?:(id:string,progress:{state:'running'|'done'|'error';message?:string})=>void)=>{
    if(!sharedReady||sharedError||!sharedStagesReady)throw Error('Aguarde a conexão com a base compartilhada.');
    if(!canEditProcess(currentUser)||!authorizeProcessAction(currentUser,'decide_approval'))throw Error('Sem permissão para aprovar processos.');
    const iso=approvalLocalDateTimeToIso(dateTime);
    if(!iso||Date.parse(iso)>Date.now())throw Error('Informe uma data e hora efetivas válidas, sem usar horário futuro.');
    const results:{id:string;number:string;ok:boolean;message:string}[]=[];
    for(const item of items){
      onProgress?.(item.id,{state:'running'});
      try{
        if(!getApprovalNavigationBuckets([item],stages,new Date()).sent.length)throw Error('Processo fora da fila de decisão.');
        const ok=await handleSaveEffectiveApprovalTime(item,iso,(latest,at)=>{
          if(!getApprovalNavigationBuckets([latest],stages,new Date()).sent.length)throw Error('O processo deixou de estar aguardando decisão.');
          return buildApprovalDecision(latest,stages,currentUser,'aprovado','Aprovação em lote confirmada no FLOWTASK.',at);
        });
        if(!ok)throw Error('O Firestore não confirmou a aprovação.');
        results.push({id:item.id,number:item.processNumber,ok:true,message:'Aprovação registrada.'});
        onProgress?.(item.id,{state:'done',message:'Aprovação registrada.'});
      }catch(error){
        const message=error instanceof Error?error.message:'Falha ao aprovar.';
        results.push({id:item.id,number:item.processNumber,ok:false,message});
        onProgress?.(item.id,{state:'error',message});
      }
    }
    return results;
  };

  /** Confirma o registro de encaminhamento somente após persistência no Firestore. */
  const handleSaveApprovalForwardingConfirmed=(updatedTask:ProcessTask):Promise<boolean>=>{
    if(!sharedReady||sharedError)return Promise.resolve(false);
    const expected=updatedTask.approvalForwardedAt;
    return new Promise<boolean>((resolve,reject)=>{
      const previous=approvalForwardingSaveWaiters.current.get(updatedTask.id)||[];
      approvalForwardingSaveWaiters.current.set(updatedTask.id,[...previous,{expected,resolve,reject}]);
      if(!handleUpdateTask(updatedTask)){
        approvalForwardingSaveWaiters.current.set(updatedTask.id,
          (approvalForwardingSaveWaiters.current.get(updatedTask.id)||[]).filter(waiter=>waiter.resolve!==resolve));
        resolve(false);
      }
    });
  };

  /** Apenas para salvamentos administrativos: aguarda o Firestore e confere o
   * resultado reconciliado em vez de interpretar atualização local como sucesso.
   */
  const handleSavePaymentEntriesConfirmed=async(updatedTask:ProcessTask):Promise<boolean>=>{
    if(!sharedReady||sharedError||!canEditProcess(currentUser)||pendingProcessWrites.current.has(updatedTask.id))return false;
    const baseline=tasks.find(item=>item.id===updatedTask.id);
    if(!baseline)return false;
    try{
      const committed=await saveSharedProcess(updatedTask,true,currentUser.name,baseline,{stages});
      if(!committed)return false;
      remoteBaseline.current.set(committed.id,JSON.stringify(committed));
      setTasks(previous=>previous.map(item=>item.id===committed.id?committed:item));
      setSelectedTask(previous=>previous?.id===committed.id&&!pendingProcessWrites.current.has(committed.id)?committed:previous);
      return JSON.stringify(committed.paymentEntries||[])===JSON.stringify(updatedTask.paymentEntries||[]);
    }catch(error){console.error('Falha no salvamento de pagamentos',error);return false;}
  };
  const handleSaveSaleModality=async(expected:ProcessTask,value:NonNullable<ProcessTask['saleModality']>):Promise<boolean>=>{
    if(!sharedReady||sharedError||!canEditProcess(currentUser)||pendingProcessWrites.current.has(expected.id))return false;
    if(value!=='intermediacao'&&value!=='spe')return false;
    const raw=remoteBaseline.current.get(expected.id);
    if(!raw)return false;
    const baseline=JSON.parse(raw) as ProcessTask;
    if(baseline.saleModality!==expected.saleModality)throw Error('A modalidade mudou em outra sessão. Confira o processo antes de salvar.');
    if(baseline.saleModality===value)return true;
    const label=(v:ProcessTask['saleModality'])=>v==='intermediacao'?'Intermediação (Comissão)':v==='spe'?'Venda SPE':'Não informado';
    const candidate={...baseline,saleModality:value,auditLogs:[{id:'audit-sale-modality-'+crypto.randomUUID(),taskId:baseline.id,processNumber:baseline.processNumber,timestamp:new Date().toISOString(),user:currentUser.name,action:'Modalidade da venda alterada',previousValue:label(baseline.saleModality),newValue:label(value)},...(baseline.auditLogs||[])]};
    const committed=await saveSharedProcess(candidate,true,currentUser.name,baseline,{stages});
    if(!committed||committed.saleModality!==value)return false;
    remoteBaseline.current.set(committed.id,JSON.stringify(committed));
    setTasks(previous=>previous.map(item=>item.id===committed.id&&!pendingProcessWrites.current.has(item.id)?committed:item));
    setSelectedTask(previous=>previous?.id===committed.id&&!pendingProcessWrites.current.has(committed.id)?committed:previous);
    return true;
  };
  const handleUpdateAdminTaskConfirmed=(updatedTask:ProcessTask):Promise<boolean>=>{
    if(!sharedReady){
      window.alert('A conexão com os processos compartilhados ainda não está pronta. O rascunho administrativo foi preservado.');
      return Promise.resolve(false);
    }
    return new Promise<boolean>((resolve,reject)=>{
      const expected=updatedTask.adminCancellationData||null;
      const before=tasks.find(item=>item.id===updatedTask.id)?.adminCancellationData||null;
      const waiters=adminSaveWaiters.current.get(updatedTask.id)||[];
      const previousComments=tasks.find(item=>item.id===updatedTask.id)?.comments||[];
      const reviewCommentId=updatedTask.comments.find(comment=>comment.id.startsWith('review-saved-')&&
        !previousComments.some(previous=>previous.id===comment.id))?.id;
      const previousTask=tasks.find(item=>item.id===updatedTask.id);
      const officialComments=updatedTask.comments.filter(comment=>comment.id.startsWith('official-stage-save-')&&!previousComments.some(previous=>previous.id===comment.id&&previous.content===comment.content));
      const distratoChanged=JSON.stringify(previousTask?.distratoData)!==JSON.stringify(updatedTask.distratoData);
      adminSaveWaiters.current.set(updatedTask.id,[...waiters,{before,expected,reviewCommentId,officialComments,distratoBefore:previousTask?.distratoData,distratoExpected:distratoChanged?updatedTask.distratoData:undefined,resolve,reject}]);
      if(!handleUpdateTask(updatedTask)){
        const remaining=adminSaveWaiters.current.get(updatedTask.id)||[];
        adminSaveWaiters.current.set(updatedTask.id,remaining.filter(waiter=>waiter.resolve!==resolve));
        resolve(false);
      }
    });
  };

  /** A simulação edita diretamente a mesma fonte que o Distrato e
   * Cancelamento ADM utilizam. Rejeita alterações se o valor mudou enquanto
   * o usuário editava; evita perder atualizações de outro dispositivo.
   */
  const handleSaveSimulationSource=(taskId:string,sourceId:string,amount:number,expectedAmount:number):boolean=>{
    if(!canEditProcess(currentUser))return false;
    const current=tasks.find(task=>task.id===taskId);
    if(!current)return false;
    const source=simulationValueSources(current).find(item=>item.id===sourceId);
    if(!source||Math.round(source.amount*100)!==Math.round(expectedAmount*100))return false;
    try{
      const next=applySimulationSourceValue(current,sourceId,amount);
      if(JSON.stringify(current)===JSON.stringify(next))return true;
      const timestamp=new Date().toISOString();
      return handleUpdateTask({...next,auditLogs:[{
        id:'audit-simulation-'+Date.now(),taskId:current.id,processNumber:current.processNumber,
        timestamp,user:currentUser.name,action:'Alteração financeira pela Simulação',
        previousValue:source.label+': R$ '+source.amount.toFixed(2),
        newValue:source.label+': R$ '+amount.toFixed(2),
        details:'Fonte do processo: '+source.origin+'; mesmo lançamento utilizado no Resumo e nos comentários.'
      },...(current.auditLogs||[])]});
    }catch(error){
      console.error('A alteração da origem financeira foi rejeitada:',error);
      return false;
    }
  };

  const handleAddSimulationSource=(taskId:string,item:SimulationNewItem):boolean=>{
    if(!canEditProcess(currentUser))return false;
    const current=tasks.find(task=>task.id===taskId);
    if(!current)return false;
    try{
      const next=addSimulationSourceItem(current,item);
      const timestamp=new Date().toISOString();
      return handleUpdateTask({...next,auditLogs:[{
        id:'audit-simulation-new-'+Date.now(),taskId:current.id,processNumber:current.processNumber,
        timestamp,user:currentUser.name,action:'Lançamento financeiro criado pela Simulação',
        newValue:item.description+': R$ '+item.amount.toFixed(2),
        details:'Valor gravado diretamente em Cancelamento ADM: '+item.kind
      },...(current.auditLogs||[])]});
    }catch(error){
      console.error('Não foi possível criar lançamento no processo:',error);
      return false;
    }
  };

  const handleSaveGeneratedComment = (taskId:string,model:string,content:string):boolean => {
    const current=tasks.find(task=>task.id===taskId);
    if(!current||!content.trim())return false;
    if(!canEditProcess(currentUser))return false;
    const timestamp=new Date().toISOString();
    const uniqueId=`generated-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    const updatedTask:ProcessTask={
      ...current,
      comments:[{
        id:uniqueId,
        authorName:currentUser.name,
        authorId:currentUser.id,
        authorRole:currentUser.role,
        content:`[COMENTÁRIO GERADO — ${model}]\n${content.trim()}`,
        createdAt:timestamp,
        isResolved:false,
      },...(current.comments||[])],
      auditLogs:[{
        id:'audit-'+uniqueId,
        taskId:current.id,
        processNumber:current.processNumber,
        timestamp,
        user:currentUser.name,
        action:'Comentário gerado salvo no histórico',
        details:`${model}: ${content.trim().slice(0,100)}`,
      },...(current.auditLogs||[])],
    };
    const updated=tasks.map(task=>task.id===taskId?updatedTask:task);
    setTasks(updated);
    triggerAutoSyncIfEnabled(updated);
    return true;
  };

  /**
   * Saves every generated output together. One state update avoids losing earlier
   * comments through stale renders when the generator emits multiple texts.
   */
  const handleSaveAllGeneratedComments = (
    taskId:string,
    entries:ReadonlyArray<{model:string;content:string}>
  ):boolean => {
    const current=tasks.find(task=>task.id===taskId);
    if(!current||!canEditProcess(currentUser)||!entries.length||entries.length>20)return false;
    const timestamp=new Date().toISOString();
    const batchId=`generated-batch-${Date.now()}-${Math.random().toString(36).slice(2,9)}`;
    let updatedTask:ProcessTask;
    try{
      updatedTask=appendGeneratedCommentBatch(current,entries,currentUser,timestamp,batchId);
    }catch{
      return false; // Invalid input: no partial comments are appended.
    }
    const updated=tasks.map(task=>task.id===taskId?updatedTask:task);
    setTasks(updated);
    triggerAutoSyncIfEnabled(updated);
    return true;
  };

  const handleSaveMunicipalPaymentTexts=async(taskId:string,entries:ReadonlyArray<{model:string;content:string}>,draft:MunicipalPaymentDraft):Promise<boolean>=>{
    if(!sharedReady||sharedError||!canEditProcess(currentUser)||pendingProcessWrites.current.has(taskId))throw Error('A base ainda não está confirmada ou sua conta não pode editar o processo.');
    const current=tasks.find(t=>t.id===taskId),raw=remoteBaseline.current.get(taskId);
    if(!current||!raw||raw!==JSON.stringify(current))throw Error('Há alterações pendentes no processo. Confira a sincronização antes de salvar.');
    const at=new Date().toISOString(),batchId='generated-payment-'+crypto.randomUUID();
    const plan=planMunicipalPayment(current,draft,currentUser.name,at,batchId+'-payment');
    const excess=paymentExcessIncrease(processPaymentSources(current),current.paymentEntries||[],plan.entries);
    if(excess.increased&&!window.confirm('O lançamento aumenta o excedente financeiro. Excedente total: '+(excess.totalExcessCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+'. Confirmar salvamento dos textos e do pagamento?'))return false;
    const batch=appendGeneratedCommentBatch(current,entries,currentUser,at,batchId);
    const grouped='grouped' in plan&&plan.grouped===true;
    const candidate=grouped?batch:{...batch,paymentEntries:plan.entries,auditLogs:[{id:'audit-payment-'+batchId,taskId,processNumber:current.processNumber,timestamp:at,user:currentUser.name,action:plan.created?'Pagamento registrado pelo gerador de comentários':'Pagamento existente conferido pelo gerador de comentários',details:'Registro: '+plan.entryId+'; valor e referência preservados em caso de coincidência.'},...(batch.auditLogs||[])]};
    const committed=await saveSharedProcess(candidate,true,currentUser.name,current,{stages,requireUnchangedPaymentEntries:true});
    if(!committed)throw Error('Salvamento não confirmado.');
    remoteBaseline.current.set(committed.id,JSON.stringify(committed));
    setTasks(previous=>previous.map(t=>t.id===committed.id&&!pendingProcessWrites.current.has(t.id)?committed:t));
    setSelectedTask(previous=>previous?.id===committed.id&&!pendingProcessWrites.current.has(committed.id)?committed:previous);
    triggerAutoSyncIfEnabled(tasks.map(t=>t.id===committed.id?committed:t));
    return Boolean((grouped||committed.paymentEntries?.some(e=>e.id===plan.entryId))&&batch.comments.filter(c=>c.id.startsWith(batchId+'-')).every(c=>committed.comments.some(saved=>saved.id===c.id)));
  };

  const handleMarkNotificationAsRead = (id: string) => {
    setNotifications(previous=>previous.map(n=>
      n.id===id&&!n.pinned?{...n,read:true}:n
    ));
  };

  const handleClearAllNotifications = () => {
    // Um incidente de gravação ou configuração não pode ser dispensado
    // visualmente como resolvido antes da mudança real no estado do sistema.
    setNotifications(previous=>previous.map(n=>n.pinned?n:{...n,read:true}));
  };

  const handleNavigateToFilter = (filterType: string, value: string) => {
    setProcessTab('list');
    // Cards agregados abrem exatamente a mesma aba/coleção dos badges laterais.
    if (filterType === 'group' && ['approvals','payments','completed','archive'].includes(value)) {
      setCustomFilter(undefined);
      setCurrentView(value as ProcessNavigationGroup);
    } else if (filterType === 'stage') {
      setCustomFilter({ key: 'stage', value });
      setCurrentView('all_tasks');
    } else if (filterType === 'sla') {
      setCustomFilter({ key: 'sla', value });
      setCurrentView('all_tasks');
    } else if (filterType === 'category') {
      setCustomFilter({ key: 'category', value });
      setCurrentView('all_tasks');
    } else {
      setCustomFilter(undefined);
      setCurrentView('all_tasks');
    }
  };

  // Both the full Settings page and the contextual overlay render the exact same
  // original editors; no duplicated persistence or independent settings state.
  const renderFlowSection=(section:FlowIntelligenceSection,scopedTasks=tasks,embeddedOverview=false)=><FlowIntelligenceView embeddedOverview={embeddedOverview} onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined} key={section} section={section} uid={currentUser.id} tasks={scopedTasks} stages={stages} now={now} sync={{processesReady:sharedReady,processError:sharedError,stagesReady:sharedStagesReady,stageError:sharedStagesError,pendingWrites:processSyncPending,scheduleReady:slaScheduleReady,scheduleError:slaScheduleError,saturdayReady:saturdayAccessReady,saturdayError:saturdayAccessError}} onRetryClock={()=>{setSlaScheduleReady(false);setSaturdayAccessReady(false);setSlaScheduleError('');setSaturdayAccessError('');setFlowScheduleRetry(v=>v+1);}} onOpenTask={task=>setSelectedTask(task)}/>;
  const openNavigationSettings=(section:string)=>{
    if(['accounts','stages','imports'].includes(section)&&currentUser.role!=='Administrador')return;
    setSelectedTask(null);setInlineSettingsOpen(false);setCalendarSettingsOpen(false);setCustomFilter(undefined);
    setSettingsTab('parameters');setParameterSection(section as ParameterSection);setCurrentView('advanced_settings');
  };
  const navigateView=(view:NavView)=>{
    setInlineSettingsOpen(false);setCalendarSettingsOpen(false);setSelectedTask(null);setCustomFilter(undefined);
    if(view==='accounts'||view==='stage_config'){openNavigationSettings(view==='accounts'?'accounts':'stages');return;}
    if(view==='rules_config'){openNavigationSettings('rules');return;}
    if(view==='reports'){setDashboardTab('reports');setCurrentView('dashboard');return;}
    if(view==='dashboard')setDashboardTab('overview');
    if(view==='all_tasks')setProcessTab('list');
    if(view==='overdue')setOverdueTab('list');
    setCurrentView(view);
  };
  const navigateWorkspace=(item:WorkspaceItem)=>{navigateView('calendar');setWorkspaceIntegrated(false);setCalendarTab(item);};
  const navigationCommands=[{id:'dashboard',label:'Dashboard',run:()=>navigateView('dashboard')},{id:'all_tasks',label:'Processos',run:()=>navigateView('all_tasks')},{id:'my_tasks',label:'Minhas tarefas',run:()=>navigateView('my_tasks')},{id:'correction',label:'Processos em correção',run:()=>navigateView('correction')},{id:'overdue',label:'Processos vencidos',run:()=>navigateView('overdue')},{id:'conference',label:'Processos em conferência',run:()=>navigateView('conference')},{id:'approvals',label:'Aprovação',run:()=>navigateView('approvals')},{id:'payments',label:'Controle de pagamento',run:()=>navigateView('payments')},{id:'archive',label:'Arquivo',run:()=>navigateView('archive')},{id:'completed',label:'Finalizados',run:()=>navigateView('completed')},{id:'reports',label:'Relatórios',run:()=>navigateView('reports')},{id:'audit',label:'Auditoria',run:()=>navigateView('audit')},{id:'calendar',label:'Calendário',run:()=>navigateWorkspace('calendar')},{id:'notes',label:'Notas',run:()=>navigateWorkspace('notes')},{id:'knowledge',label:'FlowKnowledge · Central de conhecimento',run:()=>navigateWorkspace('knowledge')},{id:'finance-responsibilities',label:'Responsabilidade financeira por empresa',run:()=>navigateWorkspace('finance')},{id:'correspondence-protocol',label:'Protocolo de Correspondência — Malote',run:()=>navigateWorkspace('malote')},{id:'simulation',label:'Simulação',run:()=>navigateView('simulation')},{id:'appearance',label:'Design Studio',run:()=>openNavigationSettings('appearance')},{id:'navigation',label:'Navigation Studio',run:()=>openNavigationSettings('navigation')},{id:'advanced_settings',label:'Configurações',run:()=>navigateView('advanced_settings')},{id:'session',label:'Minha conta',run:()=>openNavigationSettings('session')},...(currentUser.role==='Administrador'?[{id:'stages',label:'Flow Designer',run:()=>openNavigationSettings('stages')},{id:'accounts',label:'Identity Manager',run:()=>openNavigationSettings('accounts')},{id:'imports',label:'Importação de dados',run:()=>openNavigationSettings('imports')}]:[])];
  const primaryView=primaryNavigationId(currentView);
  const internalNavigationReady=sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0;
  const internalNavigationClockReady=slaScheduleReady&&saturdayAccessReady&&!slaScheduleError&&!saturdayAccessError;
  const dockQueues=stageDockLists(internalNavigationReady?tasks:[],stages);
  const activeDockRoute=DOCK_DESTINATIONS.some(([id])=>id!=='none'&&id===currentView)?currentView as DockRoute:null;
  const internalNavigationLists=internalNavigationReady&&navigation.showCounts&&['all_tasks','approvals'].includes(primaryView)?navigationProcessLists(tasks,stages,currentUser.name,now,internalNavigationClockReady):{};
  const processInternalTabs=getSidebarItems(stages).filter(item=>item.id!=='workspace'&&primaryNavigationId(item.id)==='all_tasks');
  const activeCorrectionCount=internalNavigationReady?dockQueues.correction.length:0;
  const renderInternalTabs=(label:string,items:readonly {id:string;label:string}[])=><nav aria-label={label} className="mb-5 flex flex-wrap items-center gap-2">{items.map(item=>{
    const selected=currentView===item.id;
    const count=navigationGroupCount([item.id],internalNavigationLists);
    return <button key={item.id} type="button" aria-current={selected?'page':undefined} onClick={()=>navigateView(item.id as NavView)} className={`ft-navigation-tab rounded-lg px-4 py-2.5 text-sm font-semibold transition ${item.id==='correction'&&activeCorrectionCount>0?'ft-correction-alert ':''}${selected?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700'}`}>{item.id==='all_tasks'?'Todos os processos':item.label}{count!==undefined&&(!navigation.hideZero||count>0)&&<span className="ml-2 rounded bg-slate-700 px-1.5 py-0.5 text-xs font-bold text-white tabular-nums">{count}</span>}</button>;
  })}</nav>;
  const currentPresenceLocation=resolvePresenceLocation({
          currentView, settingsTab:effectiveSettingsTab==='session'?'general':settingsTab==='parameters'?(parameterSection==='advanced'||parameterSection==='session'?'general':parameterSection):settingsTab==='session'?'general':settingsTab, simulationTab:resolveSimulationTab(currentView,simulationTab),
          showGoogleSheetsModal: showGoogleSheetsModal && currentUser.role === 'Administrador',
          showStageManagerModal,
          showNewTaskModal: showNewTaskModal && authorizeProcessAction(currentUser, 'create'),
          editingTask: Boolean(taskForEdit) && canEditProcess(currentUser),
          transferringTask: Boolean(taskForTransfer),
          changingStage: Boolean(taskForStageChange),
          viewingTask: Boolean(selectedTask),
        });
  const technicalViewScope=inlineSettingsOpen||['advanced_settings','rules_config','accounts','stage_config'].includes(currentView)?'settings/'+effectiveSettingsTab:
    currentView==='dashboard'?'dashboard/'+dashboardTab:currentView==='all_tasks'?'all_tasks/'+processTab:
    currentView==='archive'?'archive/'+archiveTab:currentView==='approvals'?'approvals/'+approvalNavigationTab:
    currentView==='calendar'?'calendar/'+calendarTab:currentView==='overdue'?'overdue/'+overdueTab:
    currentView==='correction'?'correction/'+correctionTab:
    ['simulation','comment_generator','installment_maintenance'].includes(currentView)?'simulation/'+simulationTab:
    currentView.startsWith('category:')?'all_tasks/category':currentView;
  useTechnicalFailure(currentUser.id,'all_tasks','firestore-processes',sharedError);
  useTechnicalFailure(currentUser.id,'settings/stages','firestore-stages',sharedStagesError);
  useTechnicalFailure(currentUser.id,'settings/accounts','person-directory',participantDirectoryError);
  useTechnicalFailure(currentUser.id,'settings/preferences','assignee-rules',assigneeRulesError);
  useTechnicalFailure(currentUser.id,'settings/preferences','sla-schedule',slaScheduleError);
  useTechnicalFailure(currentUser.id,'settings/preferences','saturday-access',saturdayAccessError);
  useTechnicalFailure(currentUser.id,'settings/imports','sheet-policies',sheetPoliciesError);
  useTechnicalFailure(currentUser.id,'settings/imports','zoho-config',zohoConfigError);
  useTechnicalFailure(currentUser.id,'settings/audit','audit',auditError);
  const healthState=(ready:boolean,error:string):'confirmado'|'pendente'|'falha'=>error?'falha':ready?'confirmado':'pendente';
  const technicalHealth=[
    {label:'Processos compartilhados',state:healthState(sharedReady,sharedError)},
    {label:'Etapas compartilhadas',state:healthState(sharedStagesReady,sharedStagesError)},
    {label:'Diretório de pessoas',state:healthState(participantDirectoryReady,participantDirectoryError)},
    {label:'Responsáveis por função',state:healthState(assigneeRulesReady,assigneeRulesError)},
    {label:'Expediente SLA',state:healthState(slaScheduleReady,slaScheduleError)},
    {label:'Políticas de planilhas',state:healthState(sheetPoliciesReady,sheetPoliciesError)},
  ];
  // A paleta de acesso rápido é independente do Design Studio global.
  // A janela de processo ocupa a tela inteira; sua aba visível tem chave própria.
  const visibleProcessPaletteTab=selectedTask?(processPaletteTab?.taskId===selectedTask.id?processPaletteTab.tab:(selectedTask.category==='Acordo Jurídico'?'acordo':'admin')):undefined;
  const paletteScope=pagePaletteScope(technicalViewScope,{
    processTab:visibleProcessPaletteTab,
    categoryView:currentView.startsWith('category:')&&!inlineSettingsOpen?currentView:undefined,
    integratedWorkspace:currentView==='calendar'&&workspaceIntegrated&&!inlineSettingsOpen,
    archiveDestination:dispatchDestination,archiveNavigationTab,
  });
  const paletteKey=pagePaletteKey(currentUser.id,paletteScope);
  const [paletteRevision,setPaletteRevision]=useState(0);
  const [pagePreview,setPagePreview]=useState<{key:string;patch:PagePalette}|null>(null);
  const [pageNotice,setPageNotice]=useState('');
  const savedPagePalette=React.useMemo(()=>readPagePalette(localStorage,paletteKey),[paletteKey,paletteRevision]);
  const localPreview=pagePreview?.key===paletteKey?pagePreview.patch:null;
  const localPalette=localPreview??savedPagePalette;
  // A prévia explícita do Design Studio continua global, sem modificar a
  // configuração independente de cada aba ao aplicar.
  const globalPreviewActive=Boolean(themePreview&&!compareSavedTheme);
  const layoutColors=effectivePagePalette(globalLayoutColors,globalPreviewActive&&!localPreview?{}:localPalette);
  const paletteValue=effectivePagePalette(savedLayoutColors,localPalette);
  const savedPaletteValue=effectivePagePalette(savedLayoutColors,savedPagePalette);
  useEffect(()=>{setPagePreview(null);setPageNotice('');setCardPaletteOpen(false);},[paletteKey]);
  const changePagePalette=(patch:Partial<LayoutColors>)=>{
    const next=normalizePagePalette({...localPalette,...patch});
    setPagePreview(JSON.stringify(next)===JSON.stringify(savedPagePalette)?null:{key:paletteKey,patch:next});
    setPageNotice('');
  };
  const applyPagePalette=()=>{
    if(!localPreview)return;
    try{writePagePalette(localStorage,paletteKey,localPreview);setPaletteRevision(v=>v+1);setPagePreview(null);setPageNotice('Paleta salva somente nesta aba, neste navegador.');}
    catch{setPageNotice('Não foi possível salvar. A prévia continua ativa.');}
  };
  const discardPagePalette=()=>{setPagePreview(null);setPageNotice('Prévia descartada. Paleta desta aba restaurada.');};
  const resetPagePalette=()=>{
    setPagePreview(Object.keys(savedPagePalette).length?{key:paletteKey,patch:{}}:null);
    setPageNotice('Padrão global restaurado na prévia desta aba. Aplique para confirmar.');
  };
  const closePagePalette=()=>{setCardPaletteOpen(false);setPagePreview(null);setPageNotice('');};
  const transparencyControl=<CardTransparencyControl value={paletteValue} savedOpacity={savedPaletteValue.cardOpacity??92} dirty={localPreview!==null} notice={pageNotice} onChange={changePagePalette} onApply={applyPagePalette} onDiscard={discardPagePalette} onResetPage={resetPagePalette}/>;
  const renderSettingsEditors=(inline=false)=> (
<section className="space-y-5">

              {!inline && <header>
                <h1 className="text-2xl font-bold text-slate-900">Central de Configurações</h1>
                <p className="mt-1 text-sm text-slate-600">Gerencie todas as configurações do FLOWTASK em um só lugar.</p>
              </header>}
              {!inline && <nav className="ft-settings-tabs flex flex-wrap gap-2 border-b border-slate-200 pb-3" aria-label="Seções das configurações">
                {([
                  ['parameters', 'Parâmetros'],
                  ['general', 'Configurações gerais'],
                  ['appearance', 'Design Studio'],
                  ['navigation', 'Navigation Studio'],
                  ['session', 'Minha conta'],
                  ['preferences', 'Preferências administrativas'],
                  ['report_templates', 'Modelos de relatórios'],
                  ['accounts', 'Identity Manager'],
                  ['rules', 'Regras e cálculos'],
                  ['stages', 'Flow Designer'],
                  ['audit', 'Auditoria'],
                  ['imports', 'Importação de dados']
                ] as const).filter(([tab]) => tab !== 'accounts' && tab !== 'stages' || currentUser.role === 'Administrador').map(([tab, label]) => (
                  <button key={tab} type="button" onClick={() => setSettingsTab(tab)}
                    aria-current={settingsTab === tab ? 'page' : undefined}
                    className={`ft-navigation-tab rounded-lg px-4 py-2 text-sm font-semibold ${settingsTab === tab ? 'ft-settings-tab-active bg-indigo-700 text-white' : 'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>
                    {label}
                  </button>
                ))}
              </nav>}
              {!inline && settingsTab==='parameters' && <ConfigurationParametersView
                value={parameterSection}
                onChange={setParameterSection}
                isAdmin={currentUser.role==='Administrador'}
              />}
              <div id="flowtask-parameter-panel" role="region" aria-label="Editor de parâmetros selecionado" className="space-y-4">
              <TechnicalLogsPanel uid={currentUser.id} initialScope={effectiveSettingsTab==='audit'?'*':'settings/'+effectiveSettingsTab} compact={effectiveSettingsTab!=='audit'} health={technicalHealth}/>
              {effectiveSettingsTab === 'imports' && currentUser.role==='Administrador' && <GuardianBackupPanel backup={guardianBackup}/>}
              {effectiveSettingsTab === 'imports' && currentUser.role==='Administrador' && <SettingsBackupPanel actor={currentUser}/>}
              {effectiveSettingsTab === 'imports' && currentUser.active && currentUser.role==='Administrador' && <DriveProcessBackupPanel backup={driveProcessBackup}/>}
              {effectiveSettingsTab === 'imports' && currentUser.role==='Administrador' && <ZohoSheetPanel tasks={tasks} stages={stages} currentUserId={currentUser.id}/>}
              {effectiveSettingsTab === 'imports' && currentUser.role==='Administrador' && <div className="rounded-xl border bg-white p-5 space-y-4">
                <h2 className="text-lg font-semibold">Importação de dados e permissões de planilhas</h2>
                <p className="text-sm text-slate-600">Cadastre a finalidade e as operações autorizadas para cada planilha. A sincronização automática bidirecional exige Consulta e edição. As permissões do Google Drive também devem ser concedidas ao usuário.</p>
                {sheetPoliciesError&&<p className="text-sm text-red-700">{sheetPoliciesError}</p>}
                {!sheetPoliciesReady&&<p className="text-sm text-amber-700">Aguardando configurações compartilhadas do Firestore.</p>}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input className="border rounded p-2" placeholder="ID ou link da planilha Google" value={sheetDraftId} onChange={e=>setSheetDraftId(e.target.value)}/>
                  <input className="border rounded p-2" placeholder="Nome da planilha" value={sheetDraftName} onChange={e=>setSheetDraftName(e.target.value)}/>
                  <SearchableSelect className="border rounded p-2" value={sheetDraftPurpose} onChange={e=>setSheetDraftPurpose(e.target.value as SheetPurpose)}><option value="clients">Clientes (consulta cadastral)</option><option value="processes">Processos (importação e sincronização)</option><option value="reference">Referência / apoio</option><option value="reports">Relatórios</option></SearchableSelect>
                  <SearchableSelect className="border rounded p-2" value={sheetDraftMode} onChange={e=>setSheetDraftMode(e.target.value as SheetMode)}><option value="read">Somente consulta</option><option value="read_write">Consulta e edição</option><option value="write">Somente edição</option><option value="disabled">Desativada</option></SearchableSelect>
                </div>
                <button type="button" disabled={!sheetPoliciesReady} onClick={saveSheetPolicy} className="rounded bg-indigo-700 text-white px-4 py-2 disabled:opacity-50">Salvar finalidade e permissão</button>
                <div className="space-y-2">{sheetPolicies.map(p=><div key={p.id} className="flex flex-wrap items-center justify-between gap-2 border rounded p-3 text-sm"><div><strong>{p.name}</strong><div className="text-slate-500 break-all">{p.id} · {({clients:'Clientes',processes:'Processos',reference:'Referência',reports:'Relatórios'} as const)[p.purpose]} · {({read:'Somente consulta',read_write:'Consulta e edição',write:'Somente edição',disabled:'Desativada'} as const)[p.mode]}</div></div><button type="button" className="text-indigo-700 font-semibold" onClick={()=>{setSheetDraftId(p.id);setSheetDraftName(p.name);setSheetDraftPurpose(p.purpose);setSheetDraftMode(p.mode);}}>Editar</button></div>)}</div>
                <div className="border-t pt-4 space-y-3"><h3 className="font-semibold">Ferramentas de importação (administrador)</h3>
                  <button type="button" onClick={()=>setShowGoogleSheetsModal(true)} className="rounded bg-indigo-700 px-4 py-2 text-white">Abrir importação e Google Sheets</button>
                  {sharedReady&&legacyCount>0&&!migrationDone&&!localStorage.getItem('flowtask_shared_clear_completed_at')&&<button type="button" onClick={importLegacy} className="ml-2 rounded border px-4 py-2">Importar processos locais antigos</button>}
                  <p className="text-xs text-slate-500">Para operações do Google Sheets, cadastre a planilha e selecione o modo de acesso antes de usar os comandos. Acesso ao Firestore continua protegido pelas regras de segurança.</p>
                </div>
              </div>}
              {effectiveSettingsTab === 'audit' && <div className="rounded-xl border bg-white p-5 space-y-4"><h2 className="text-lg font-semibold">Auditoria de processos</h2><p className="text-sm text-slate-600">Quando ativada, registra movimentações e exclusões em uma coleção separada no Firestore, preservando os registros após excluir processos.</p><label className="flex items-center gap-3"><input type="checkbox" checked={auditEnabled} disabled={currentUser.role!=='Administrador'} onChange={async e=>{try{await setAuditEnabled(e.target.checked);}catch(err){setAuditError(String(err));}}}/><span className="font-semibold">Ativar auditoria compartilhada</span></label>{auditError&&<p className="text-sm text-red-600">{auditError}</p>}</div>}
              {effectiveSettingsTab==='navigation'&&<><NavigationStudio value={navigation} uid={currentUser.id} stages={stages} isAdmin={currentUser.role==='Administrador'} dirty={navigationPreview!==null} onPreview={previewNavigation} onApply={applyNavigation} onDiscard={discardNavigation}/><StageDockRoutingSettings stages={stages} tasks={tasks} ready={internalNavigationReady&&sharedStagesExists} isAdmin={currentUser.role==='Administrador'&&currentUser.active} onPublish={handleUpdateStages}/></>}
              {effectiveSettingsTab === 'appearance' && <>
                <LayoutThemeSettings value={savedLayoutColors} preview={themePreview} onPreview={previewLayoutColors} onApply={applyThemePreview} onDiscard={discardThemePreview} compareSaved={compareSavedTheme} onCompare={()=>setCompareSavedTheme(v=>!v)}
                  
                  seasonal={<SeasonalAppearance uid={currentUser.id} isAdmin={currentUser.role === 'Administrador'} active={scheduledSeason} appearance={seasonalAppearance}/>}/>
              </>}
               {effectiveSettingsTab === 'preferences'&&currentUser.role==='Administrador'&&<StagePendingSettings stages={stages} tasks={tasks}/>}
               {effectiveSettingsTab === 'preferences' && <SystemPreferencesView isAdmin={currentUser.role === 'Administrador'} actor={currentUser} users={users} />}
              {effectiveSettingsTab === 'report_templates' && <BlankReportTemplateSettings />}
              {effectiveSettingsTab === 'general' && <>
                <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="text-lg font-bold text-blue-950">Ícone e aparência do FLOWTASK</h2>
                  <p className="text-sm text-slate-600">Escolha uma imagem do computador para substituir os seis blocos do ícone animado. Ela ficará disponível na tela de login e no menu lateral deste navegador, sem alterar a marca dos relatórios.</p>
                  <button type="button" onClick={()=>setShowBrandSettings(true)} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800">Selecionar imagem do PC ou restaurar ícone</button>
                </section>
                <button type="button" onClick={()=>{setSettingsTab('parameters');setParameterSection('advanced');}}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-800 hover:bg-indigo-100">
                  Abrir cadastros, modelos e fórmulas em Parâmetros
                </button>
              </>}
              {effectiveSettingsTab === 'advanced' && <AdvancedSettingsView tasks={tasks}
                isAdmin={currentUser.role === 'Administrador'} accessToken={accessToken}/>}
              {effectiveSettingsTab === 'accounts' && currentUser.role === 'Administrador' && <AccountManagementView stages={stages} sharedParticipants={transferParticipants} sharedParticipantError={participantDirectoryError} />}
              {effectiveSettingsTab === 'rules' && <RulesAndCalcConfigView />}
              {effectiveSettingsTab === 'stages' && currentUser.role === 'Administrador' && (
                <div className="rounded-xl border bg-white p-5 space-y-3">
                  <h2 className="text-lg font-semibold">Flow Designer — Gestão de Fluxos e Etapas</h2>
                  <p className="text-sm text-slate-600">Biblioteca de etapas, painel dos três tipos de processo, configuração individual, matriz operacional, componentes reutilizáveis e laboratório.</p>
                  <p role="status" className="text-sm text-slate-600">{sharedStagesReady?(sharedStagesExists?'Etapas compartilhadas conectadas.':'Nenhum catálogo compartilhado. Publique as etapas já criadas neste dispositivo.'):'Conectando ao catálogo compartilhado...'}</p>
                   <button type="button" disabled={!sharedStagesReady||sharedStagesExists} onClick={handlePublishStages} className="mr-2 rounded-lg border border-indigo-600 px-4 py-2 text-sm font-semibold text-indigo-700 disabled:opacity-40">Publicar etapas deste dispositivo</button>
                   <button type="button" disabled={!sharedStagesReady} onClick={() => setShowStageManagerModal(true)}
                    className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white">Abrir Flow Designer</button>
                </div>
              )}
              </div>
            </section>
  );

  return (
    <PersonDirectoryProvider value={{participants:transferParticipants,directory:assigneeDirectory,ready:participantDirectoryReady,error:participantDirectoryError,refresh:refreshParticipantDirectory}}>
    <NewFeaturesProvider key={currentUser.id} userId={currentUser.id}>
    <TechnicalLogCapture uid={currentUser.id} scope={technicalViewScope} processOpen={Boolean(selectedTask)}/>
    <div data-pexels-wallpaper={validRemoteWallpaper(workspaceWallpaper)?'true':undefined} data-process-open={Boolean(selectedTask)} data-season={displayedSeason} data-design-theme={layoutColors.themeId||'glassy'} data-nav-sidebar={navigation.sidebar} data-navigation-shell="dock-only" data-nav-topbar={navigation.topbar} data-nav-breadcrumb={navigation.breadcrumb} className="flowtask-app min-h-screen bg-slate-100 flex flex-col text-slate-900 font-sans antialiased selection:bg-indigo-500 selection:text-white" style={{'--ft-card-blur':(layoutColors.cardBlur??24)+'px','--ft-globe-opacity':(layoutColors.globeOpacity??34)/100,'--ft-globe-brightness':(layoutColors.globeBrightness??122)/100,'--ft-globe-contrast':(layoutColors.globeContrast??116)/100,'--ft-globe-saturation':(layoutColors.globeSaturation??128)/100,'--ft-sidebar':layoutColors.sidebar,'--ft-topbar-text':(()=>{const h=layoutColors.surface.replace('#','');const c=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return (c[0]*.2126+c[1]*.7152+c[2]*.0722)>.24?'#142238':'#f8fafc';})(),'--ft-sidebar-text': '#f8fafc','--ft-sidebar-muted':'#c0c5d1','--ft-sidebar-active-text':(() => {const h=layoutColors.primary.replace('#','');const rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return (rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)>.34?'#111827':'#ffffff';})(),'--ft-background':layoutColors.background,'--ft-primary':layoutColors.primary,'--ft-accent':layoutColors.accent,'--ft-surface':layoutColors.surface,'--ft-card-opacity':(layoutColors.cardOpacity??55)/100,'--ft-font-color':layoutColors.fontColor||'#f8fafc','--ft-muted-color':layoutColors.mutedColor||'#c0cbdc','--ft-heading-color':layoutColors.headingColor||'#ffffff','--ft-link-color':layoutColors.linkColor||'#8fbbff','--ft-input-text':layoutColors.inputTextColor||'#ffffff','--ft-input-bg':layoutColors.inputBackground||'#202633','--ft-border-color':layoutColors.borderColor||'#65728a','--ft-success':layoutColors.successColor||'#34d399','--ft-warning':layoutColors.warningColor||'#fbbf24','--ft-danger':layoutColors.dangerColor||'#fb7185','--ft-font-scale':(layoutColors.fontScale??100)/100,'--ft-font-weight':layoutColors.fontWeight??400,'--ft-contrast':(layoutColors.contrast??100)/100,'--ft-saturation':(layoutColors.saturation??100)/100,'--ft-line-height':(layoutColors.lineHeight??150)/100,'--ft-radius':(layoutColors.radius??12)+'px','--ft-photo-overlay':(layoutColors.photoOverlay??76)/100,'--ft-nav-opacity':(layoutColors.navOpacity??85)/100,'--ft-topbar-opacity':(layoutColors.topbarOpacity??88)/100,'--ft-settings-tab-bg':layoutColors.settingsTabBg||'#202a3c','--ft-settings-tab-text':layoutColors.settingsTabText||'#e8f0fc','--ft-settings-tab-active-text':layoutColors.settingsTabActiveText||'#ffffff','--ft-button-text':layoutColors.buttonText||'#ffffff','--ft-card-text':layoutColors.cardText||'#f8fafc','--ft-sidebar-custom-text':layoutColors.sidebarText||'#e1e8f5','--ft-topbar-custom-text':layoutColors.topbarText||'#f8fafc','--ft-shadow-strength':(layoutColors.shadowStrength??30)/100,'--ft-border-width':(layoutColors.borderWidth??1)+'px','--ft-letter-spacing':(layoutColors.letterSpacing??0)+'px','--ft-nav-hover-opacity':(layoutColors.navHoverOpacity??20)/100,'--ft-button-opacity':(layoutColors.buttonOpacity??100)/100,'--ft-field-opacity':(layoutColors.fieldOpacity??90)/100,'--ft-focus-width':(layoutColors.focusWidth??2)+'px','--ft-scrollbar-width':(layoutColors.scrollbarWidth??9)+'px','--ft-panel-padding':(layoutColors.panelPadding??16)+'px','--ft-transition-speed':(layoutColors.transitionSpeed??200)+'ms','--ft-wallpaper':workspaceWallpaper ? `url("${workspaceWallpaper}")` : undefined} as React.CSSProperties}>
      <LatestUpdateNotice uid={currentUser.id}/>
      <Navbar searchOpen={globalSearchOpen} onSearchOpenChange={setGlobalSearchOpen}
        preferences={navigation} commands={navigationCommands} onToggleSidebar={toggleNavigation} onNavigateHome={()=>navigateView('dashboard')} onOpenSettings={()=>openNavigationSettings('navigation')} onOpenTheme={()=>setCardPaletteOpen(true)} onOpenEvents={()=>navigateWorkspace('calendar')} onOpenNotes={()=>navigateWorkspace('notes')} onOpenSimulation={()=>navigateView('simulation')} onOpenReports={()=>navigateView('reports')} canCreate={authorizeProcessAction(currentUser,'create')} sync={{ready:sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0,error:!!(sharedError||sharedStagesError),pending:processSyncPending}} now={now}
        currentUser={currentUser}
        presenceLocation={currentPresenceLocation}
        users={users}
        notifications={notifications}
        exportFile={exportFile}
        onMarkNotificationAsRead={handleMarkNotificationAsRead}
        onClearAllNotifications={handleClearAllNotifications}
        onOpenNewTask={() => { if (authorizeProcessAction(currentUser, 'create')) setShowNewTaskModal(true); else window.alert('Sem permissão para criar processos.'); }}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        tasks={tasks}
        stages={stages}
        onOpenTask={(task) => setSelectedTask(task)}
      />

      {/* Avisos globais, conflitos e arquivos de exportação são exibidos
          exclusivamente na Central de Notificações isolada. */}

      <div className="ft-nav-shell flex-1 flex w-full pl-16 lg:pl-56">
        {(()=>{const credit=normalizeWallpaperCredit(layoutColors.wallpaperCredit,layoutColors.wallpaper);return credit&&!seasonalWallpaperUrl(displayedSeason,import.meta.env.BASE_URL)?<aside aria-label="Créditos do wallpaper" className="fixed bottom-2 left-2 z-30 max-w-[45vw] truncate rounded bg-slate-950/85 px-2 py-1 text-[10px] text-slate-100"><a href={credit.authorUrl||credit.page} target="_blank" rel="noreferrer" className="underline">{credit.photographer}</a> · <a href={credit.page} target="_blank" rel="noreferrer" className="underline">{PROVIDER_NAMES[credit.provider]}</a> · {credit.licenseUrl?<a href={credit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{credit.license}</a>:credit.license}</aside>:null;})()}
        {/* Ambient globe is outside the scrolling and filtered main element. */}
        <div className="ft-app-hologram-background pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden" aria-hidden="true">
          <div style={{width:`min(${layoutColors.globeSize??620}px,75vw,75dvh)`}}>
            <HoloGlobe size={layoutColors.globeSize??620} rgb={[layoutColors.globeRed??34,layoutColors.globeGreen??197,layoutColors.globeBlue??94]}/>
          </div>
        </div>
        <Sidebar minimizedProcesses={minimizedProcessIds.flatMap(id=>{const task=tasks.find(row=>row.id===id);return task?[task]:[];})} onRestoreProcess={id=>{if(selectedTask&&selectedTask.id!==id)setMinimizedProcessIds(ids=>ids.includes(selectedTask.id)?ids:[...ids,selectedTask.id]);restoreMinimizedProcess(id);}} onCloseMinimizedProcess={id=>setMinimizedProcessIds(ids=>ids.filter(value=>value!==id))} canCreate={authorizeProcessAction(currentUser,'create')} onOpenNewTask={()=>{if(authorizeProcessAction(currentUser,'create'))setShowNewTaskModal(true);}} onOpenSearch={()=>setGlobalSearchOpen(true)}
          order={navigation.order} preferences={navigation} onPreferences={p=>{if(navigationPreview){setNavigationPreview(p);}else{try{localStorage.setItem(navigationKey(currentUser.id),JSON.stringify(p));setSavedNavigation(p);}catch{setNavigationNotice('Não foi possível memorizar grupos.');}}}} onToggle={toggleNavigation} onSettingsSection={openNavigationSettings} settingsSection={effectiveSettingsTab} dashboardTab={dashboardTab} clockReady={slaScheduleReady&&saturdayAccessReady&&!slaScheduleError&&!saturdayAccessError}
          currentView={currentView}
          calendarTab={calendarTab}
          onSelectWorkspaceItem={navigateWorkspace}
          onSelectView={navigateView}
          currentUser={currentUser}
          tasks={tasks}
          stages={stages}
          now={now}
          processDataReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0}
          onOpenGoogleSheets={currentUser.role === 'Administrador' ? () => setShowGoogleSheetsModal(true) : undefined}
          linkedSpreadsheetId={linkedSpreadsheetId}
          onEditBrandImage={()=>setShowBrandSettings(true)}
        />

        <main className={`ft-unified-main relative isolate flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto min-w-0 ${currentView === 'dashboard' ? 'ft-unified-dashboard' : 'ft-unified-page'}`} inert={Boolean(selectedTask)}>
          <div className="ft-app-foreground relative z-10">
          {navigationPreview&&<div className="rounded-xl border border-slate-500 bg-slate-900 p-3 mb-3 flex flex-wrap items-center gap-3 text-white"><strong className="flex-1">Prévia real de navegação</strong><button className="rounded border px-3 py-2 text-xs" onClick={discardNavigation}>Descartar</button><button className="rounded bg-indigo-700 px-3 py-2 text-xs text-white" onClick={applyNavigation}>Aplicar navegação</button></div>}{navigationNotice&&<p role="status" className="text-sm mb-2">{navigationNotice}</p>}
          {themePreview&&<section aria-label="Prévia em tempo real" className="ft-theme-preview-banner sticky top-0 z-40 mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-500 bg-slate-900 p-3 text-white shadow-lg">
            <div className="min-w-0"><strong className="text-sm">Prévia em tempo real · {designTheme(themePreview.value.themeId)[1]}</strong><p className="text-xs"> {compareSavedTheme?'Exibindo o tema salvo para comparação.':'O próprio FLOWTASK exibe o tema em teste. Navegue normalmente, sem salvar.'}</p></div>
            <div className="flex flex-wrap gap-2"><button type="button" className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-semibold" onClick={()=>setCompareSavedTheme(v=>!v)}>{compareSavedTheme?'Voltar à prévia':'Comparar com tema salvo'}</button><button type="button" className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-semibold" onClick={discardThemePreview}>Descartar</button><button type="button" className="rounded-lg bg-indigo-700 px-3 py-2 text-xs font-bold text-white" onClick={applyThemePreview}>Aplicar tema</button></div>
          </section>}
          {themeNotice&&<div role="status" className="mb-3 flex items-center justify-between gap-2 rounded-lg border border-slate-500 bg-slate-900 p-2 text-xs text-white"><span>{themeNotice}</span><button type="button" aria-label="Fechar aviso de aparência" onClick={()=>setThemeNotice('')}>Fechar</button></div>}
          <NavigationPageHeader onOpenAppearance={()=>setCardPaletteOpen(true)} onNavigateHome={()=>navigateView('dashboard')} view={currentView} dashboardTab={dashboardTab} processTab={processTab} overdueTab={overdueTab} calendarTab={calendarTab}
            simulationTab={resolveSimulationTab(currentView,simulationTab)}
            settingsTab={settingsTab} parameterSection={parameterSection}
            isAdmin={currentUser.role==='Administrador'}
            onOpenCalendarSettings={()=>{setInlineSettingsOpen(false);setCalendarSettingsOpen(true);}}
            onOpenDashboardSettings={()=>{
              if(currentUser.role!=='Administrador'||currentView!=='dashboard')return;
              setInlineSettingsOpen(false);setCalendarSettingsOpen(false);
              setDashboardSettingsOpen(true);
            }}
            onOpenSettings={(section)=>{
              // Keep the operational tab and its filters mounted; only open its editor in place.
              setDashboardSettingsOpen(false);
              setSettingsTab('parameters');
              setParameterSection(section);
              setCalendarSettingsOpen(false);setInlineSettingsOpen(true);
            }}/>

          {primaryView==='all_tasks'&&renderInternalTabs('Gestão de processos',processInternalTabs)}
          {activeDockRoute&&activeDockRoute!=='conference'&&<StageDockQueue key={activeDockRoute} route={activeDockRoute} rows={dockQueues[activeDockRoute]} stages={stages} ready={internalNavigationReady} onOpen={task=>setSelectedTask(task)}/>}
          {primaryView==='advanced_settings'&&<nav aria-label="Configurações e informações" className="mb-5 flex flex-wrap items-center gap-2">
            <button type="button" aria-current={currentView!=='about'&&currentView!=='audit'?'page':undefined} className={'ft-navigation-tab rounded-lg px-4 py-2.5 text-sm font-semibold '+(currentView!=='about'&&currentView!=='audit'?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')} onClick={()=>navigateView('advanced_settings')}>Configurações</button>
            {currentUser.role==='Administrador'&&<button type="button" className="ft-navigation-tab rounded-lg px-4 py-2.5 text-sm font-semibold" onClick={()=>setShowGoogleSheetsModal(true)}>Google Sheets</button>}
            <button type="button" aria-current={currentView==='audit'?'page':undefined} className={'ft-navigation-tab rounded-lg px-4 py-2.5 text-sm font-semibold '+(currentView==='audit'?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')} onClick={()=>navigateView('audit')}>Auditoria</button>
            <button type="button" aria-current={currentView==='about'?'page':undefined} className={'ft-navigation-tab rounded-lg px-4 py-2.5 text-sm font-semibold '+(currentView==='about'?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')} onClick={()=>navigateView('about')}>Sobre o FLOWTASK</button>
          </nav>}
          {currentView==='calendar'&&<nav className="ft-nexus-nav" aria-label="Ferramentas do Workspace">
            {([['calendar','Calendário'],['notes','Notas'],['knowledge','FlowKnowledge'],['finance','Financeiro'],['malote','Protocolo de Malote']] as const).map(([tab,label])=>{
              const selected=!workspaceIntegrated&&calendarTab===tab;
              return <button key={tab} type="button" data-workspace-tab={tab} aria-current={selected?'page':undefined} onClick={()=>{
                setInlineSettingsOpen(false);setCalendarSettingsOpen(false);
                setWorkspaceIntegrated(false);setCalendarTab(tab);setCurrentView('calendar');
              }} className={`ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold transition ${selected?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'}`}>{label}</button>;
            })}<button type="button" data-workspace-tab="integrated" aria-current={workspaceIntegrated?'page':undefined} className={'ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold '+(workspaceIntegrated?'ft-settings-tab-active':'ft-settings-tab-inactive')} onClick={()=>{if(calendarTab==='knowledge'||calendarTab==='finance'||calendarTab==='malote')setCalendarTab('calendar');setWorkspaceIntegrated(true);setCalendarSettingsOpen(false);}}>Integrado</button>{workspaceIntegrated&&<label className="ft-nexus-split">Divisão <input type="range" min={40} max={75} value={workspaceSplit} onChange={e=>setWorkspaceSplit(Number(e.target.value))}/></label>}
          </nav>}
          <div className={currentView==='calendar'&&((calendarTab!=='knowledge'&&calendarTab!=='finance'&&calendarTab!=='malote')||workspaceIntegrated)?'ft-nexus-workspace'+(workspaceIntegrated?' ft-nexus-integrated':''):'contents'} style={{'--ft-nexus-split':workspaceSplit+'%'} as React.CSSProperties}><div className={currentView==='calendar'&&(calendarTab==='calendar'||workspaceIntegrated)?'ft-nexus-calendar':'contents'}><CalendarView tasks={tasks} stages={stages} visible={currentView==='calendar'&&(calendarTab==='calendar'||workspaceIntegrated)} settingsOpen={calendarSettingsOpen&&currentView==='calendar'&&(calendarTab==='calendar'||workspaceIntegrated)} onCloseSettings={()=>setCalendarSettingsOpen(false)} userId={currentUser.id} onOpenTask={task=>setSelectedTask(task)} slaWorkSchedule={slaWorkSchedule} canManageSlaSchedule={currentUser.role==='Administrador'} onSaveSlaWorkSchedule={handleSaveSlaSchedule} slaScheduleReady={slaScheduleReady} slaScheduleError={slaScheduleError} saturdayAccessRevision={saturdayAccessRevision} saturdayAccessError={saturdayAccessError}/>
          </div>{currentView==='calendar'&&(calendarTab==='notes'||workspaceIntegrated)&&<div className="ft-nexus-notes"><NotesView uid={currentUser.id} tasks={tasks} stages={stages} processDataReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0}/></div>}</div>
           {currentView==='calendar'&&calendarTab==='knowledge'&&!workspaceIntegrated&&<FlowKnowledgeView/>}
           {currentView==='calendar'&&calendarTab==='malote'&&!workspaceIntegrated&&<CorrespondenceProtocolView uid={currentUser.id} users={assigneeDirectory} directoryReady={participantDirectoryReady}/>}
           {currentView==='calendar'&&calendarTab==='finance'&&!workspaceIntegrated&&<PaymentResponsibilitiesView uid={currentUser.id} isAdmin={currentUser.role==='Administrador'}/>}
          {currentView === 'dashboard' && <OperationsCenter
              tasks={tasks} stages={stages} users={users} now={now}
              dataReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0}
              clockReady={slaScheduleReady&&saturdayAccessReady&&!slaScheduleError&&!saturdayAccessError}
              currentUserId={currentUser.id} isAdmin={currentUser.role==='Administrador'} showMoveControls={dashboardMoveControls}
              appearanceControl={transparencyControl}
              appearanceOpen={cardPaletteOpen&&!selectedTask} onOpenAppearance={()=>setCardPaletteOpen(true)} onCloseAppearance={closePagePalette}
              mode={dashboardTab} onMode={setDashboardTab}
              onOpenTask={task=>setSelectedTask(task)} onNavigateToFilter={handleNavigateToFilter}
              onSheets={currentUser.role==='Administrador'?()=>setShowGoogleSheetsModal(true):undefined}
              onSettings={()=>{setInlineSettingsOpen(false);setCalendarSettingsOpen(false);setDashboardSettingsOpen(true);}}
              renderIntelligence={(section,scope)=>renderFlowSection(section,scope,true)}
              reports={<ReportsView onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined} tasks={tasks} stages={stages} users={users} now={now} onOpenTask={task=>setSelectedTask(tasks.find(item=>item.id===task.id)||task)}/>}
            />}
 
          {currentView==='all_tasks'&&<nav aria-label="Subabas de Processos" className="ft-hub-subnav mb-2 flex flex-wrap gap-2">{([['list','Todos os processos'],['queue','Fila inteligente']] as const).map(([id,label])=><button type="button" key={id} aria-current={processTab===id?'page':undefined} onClick={()=>setProcessTab(id)} className={'ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold '+(processTab===id?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')}>{label}</button>)}{authorizeProcessAction(currentUser,'create')&&<button type="button" className="ft-hub-create" onClick={()=>setShowNewTaskModal(true)}>+ Novo processo</button>}</nav>}
          {currentView==='all_tasks'&&processTab==='queue'&&renderFlowSection('queue')}
          {currentView === 'all_tasks' && processTab!=='queue' && (
            <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              enableDuplicateReview
              enableProcessSpreadsheet
              onExportGuardianBackup={currentUser.active&&currentUser.role==='Administrador'?ids=>guardianBackup.run(true,ids):undefined}
              guardianExportReady={Boolean(guardianBackup.settings.folderId&&guardianBackup.ready&&confirmedBackupTasks?.length)}
              guardianExportBusy={guardianBackup.busy}
              processSpreadsheetReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0}
              onCorrectCompanyWork={currentUser.role==='Administrador'?async rows=>{
                if(!sharedReady||sharedError||processSyncPending>0)throw Error('Aguarde a confirmação da base compartilhada e das gravações pendentes.');
                return correctCompanyWorkRecords(rows,currentUser);
              }:undefined}
              onRestoreNamesAll={currentUser.role==='Administrador'?async rows=>{if(!sharedReady||sharedError||processSyncPending>0)throw Error('Aguarde a confirmação da base compartilhada e das gravações pendentes.');return restoreStandardTaskNames(rows,currentUser);}:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={tasks}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              onDeleteDuplicateTask={handleDeleteDuplicateTask}
              onOpenNewTask={authorizeProcessAction(currentUser,'create')?()=>setShowNewTaskModal(true):undefined}
              onOpenGoogleSheets={currentUser.role === 'Administrador' ? () => setShowGoogleSheetsModal(true) : undefined}
              title="Processos"
              processHub
              hubUserName={currentUser.name}
              defaultFilter={customFilter}
            />
          )}

          {currentView==='conference'&&(!sharedReady||!sharedStagesReady||sharedError||sharedStagesError||processSyncPending>0?<p role="status">Aguardando confirmação dos processos e etapas.</p>:<ProcessListView tasks={dockQueues.conference} stages={stages} users={users} now={now} onOpenTask={task=>setSelectedTask(task)} onOpenStageChange={task=>{if(authorizeProcessAction(currentUser,'approve'))setTaskForStageChange(task);}} onOpenTransfer={task=>{if(authorizeProcessAction(currentUser,'transfer'))setTaskForTransfer(task);}} onOpenEdit={openProcessEditor} onDeleteTask={handleDeleteTask} onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined} title="Processos em conferência" processHub hubUserName={currentUser.name}/>)}
          {currentView === 'my_tasks' && (
            <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={getMyPendingTasks(tasks, currentUser.name, stages)}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              title={`Minhas Tarefas (${currentUser.name})`}
            />
          )}

          {currentView==='correction'&&<section className="space-y-4"><nav aria-label="Subabas de correção" className="flex flex-wrap gap-2">{([['waiting','Aguardando correção'],['working','Em correção'],['recheck','Aguardando reconferência'],['history','Histórico de correções']] as const).map(([id,label])=><button key={id} className="ft-navigation-tab rounded-lg px-4 py-2" aria-current={correctionTab===id?'page':undefined} onClick={()=>setCorrectionTab(id)}>{label}</button>)}</nav>{!sharedReady||!sharedStagesReady||sharedError||sharedStagesError||processSyncPending>0?<p role="status">Aguardando dados confirmados.</p>:correctionTab==='history'?<div className="space-y-2">{correctionProcesses(tasks,stages,'history').map(task=><details key={task.id} className="rounded-xl border p-3"><summary>{task.processNumber} · {task.taskName}</summary><button className="rounded border px-3 py-1" onClick={()=>setSelectedTask(task)}>Abrir processo</button>{correctionHistory(task).map(h=><p key={h.id} className="text-xs py-2">{h.timestamp} · {h.previousStageName} → {h.newStageName} · {h.user} {h.reason?'· '+h.reason:''}</p>)}</details>)}</div>:<><ProcessListView tasks={correctionProcesses(tasks,stages,correctionTab)} stages={stages} users={users} now={now} onOpenTask={task=>setSelectedTask(task)} onOpenStageChange={task=>{if(authorizeProcessAction(currentUser,'approve'))setTaskForStageChange(task);}} onOpenTransfer={task=>{if(authorizeProcessAction(currentUser,'transfer'))setTaskForTransfer(task);}} onOpenEdit={openProcessEditor} onDeleteTask={handleDeleteTask} title="Processos em correção"/><div className="space-y-2">{correctionProcesses(tasks,stages,correctionTab).map(task=><details key={task.id} className="rounded border p-3"><summary>{task.processNumber} · Pendências e devoluções</summary>{effectiveInspectionPendings(task,task.pendings||[],stages).filter(p=>!['concluida','cancelada'].includes(p.status)).map(p=><p key={p.id} className="text-xs">{p.description} · {p.assignee}</p>)}{correctionHistory(task).slice(-3).map(h=><p className="text-xs" key={h.id}>{h.timestamp} · {h.previousStageName} → {h.newStageName} · {h.reason||'Motivo não registrado'}</p>)}</details>)}</div></>}</section>}
          {currentView==='overdue'&&<nav aria-label="Subabas de Processos Vencidos" className="mb-5 flex flex-wrap gap-2">{([['list','Processos vencidos'],['risk','Flow Risk']] as const).map(([id,label])=><button type="button" key={id} aria-current={overdueTab===id?'page':undefined} onClick={()=>setOverdueTab(id)} className={'ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold '+(overdueTab===id?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')}>{label}</button>)}</nav>}
          {currentView==='overdue'&&overdueTab==='risk'&&renderFlowSection('risk')}
          {currentView === 'overdue' && overdueTab!=='risk' && (!sharedReady||!sharedStagesReady) && (
            <div role={sharedError||sharedStagesError?'alert':'status'} className="rounded-xl border border-sky-500/60 bg-slate-900 p-5 text-sm text-white">
              {'Confirmando processos e etapas no Firestore. Consulte os detalhes de eventuais falhas na Central de Notificações; a lista de vencidos será exibida após a confirmação, sem mostrar zero provisório.'}
            </div>
          )}
          {currentView === 'overdue' && overdueTab!=='risk' && sharedReady && sharedStagesReady && (
            <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={getOverdueProcesses(tasks,stages,now)}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              title="Processos com Prazo de 48h Vencido"
              enableOverdueOrder
            />
          )}

          {currentView === 'approvals' && (!sharedReady||!sharedStagesReady) && <p role="status" className="text-sm text-slate-300">Aguardando confirmação dos processos e etapas.</p>}
          {currentView === 'approvals' && sharedReady && sharedStagesReady && (()=>{
            const buckets=getApprovalNavigationBuckets(tasks,stages,now);
            return <>
              <nav aria-label="Subguias de Aprovação" className="ft-hub-subnav mb-2 flex flex-wrap gap-2">
                {APPROVAL_NAVIGATION_TABS.map(tab=><button key={tab.id} type="button" aria-current={approvalTab===tab.id?'page':undefined}
                  onClick={()=>{setApprovalBatchSelection([]);setApprovalNavigationTab(tab.id);}}
                  className={'ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold '+(approvalTab===tab.id?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')}>
                  {tab.label} <span className="ml-2 rounded-full bg-slate-500/20 px-2 py-0.5 tabular-nums">{buckets[tab.id].length}</span>
                </button>)}
              </nav>
              <p className="mb-2 text-xs text-slate-400">1. Pendentes de envio: registre a data e hora do encaminhamento. 2. Enviados: informe a data e hora da aprovação efetiva. Aprovados: aprovação registrada ou etapa explicitamente aprovada, inclusive etapas posteriores ativas. Encerrados e arquivados ficam fora deste controle.</p>
            <ProcessListView key={approvalTab}
              processHub
              hubUserName={currentUser.name}
              initialSelectedIds={approvalTab==='sent'?approvalBatchSelection:undefined}
              onForwardingConfirmed={ids=>{setApprovalBatchSelection(ids);setApprovalNavigationTab('sent');}}
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={buckets[approvalTab]}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenApprovalPending={task=>{setCommentRequestedTab('aprovacao');setSelectedTask(task);}}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              enableApprovalSummary={approvalTab==='pending'}
              onBulkApprovalForwarding={approvalTab==='pending'&&canEditProcess(currentUser)?handleBulkApprovalForwarding:undefined}
              onBulkApprovalDecision={approvalTab==='sent'&&canEditProcess(currentUser)&&authorizeProcessAction(currentUser,'decide_approval')
                ?handleBulkApprovalDecision:undefined}
              title={APPROVAL_NAVIGATION_TABS.find(tab=>tab.id===approvalTab)!.label}
            />
            </>;
          })()}

          {currentView === 'payments' && (
            <PaymentCenter tasks={tasks} stages={stages} now={now} ready={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0} onOpen={task=>{setCommentRequestedTab('pagamento');setSelectedTask(task);}} legacy={<>
            <PaymentEntriesSummary stages={stages} onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined} tasks={getProcessesInNavigationGroup(tasks,stages,'payments')} onOpen={task=>{setCommentRequestedTab('pagamento');setSelectedTask(task);}}/>
            <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={getProcessesInNavigationGroup(tasks,stages,'payments')}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              title="Controle de Pagamento & Liquidação"
            />
            </>}/>
          )}

          {currentView === 'completed' && (
            <>
            {currentUser.role==='Administrador'&&<section className="mb-3 space-y-2 rounded-lg border p-3">
              <h2 className="text-sm font-semibold">Regularização pós-aprovação</h2>
              <p className="text-xs">Regulariza a etapa real, recuando até a primeira etapa anterior compatível e registrando os motivos no comentário.</p>
              <p className="text-xs">Aprovados com requisitos pendentes: {tasks.filter(t=>afterApproval(t,stages)&&missingArchiveRequirements(t).length).length}</p>
              <p role="status" className="text-xs font-bold text-amber-600">Processos aguardando recuo: {tasks.filter(t=>needsStageRecall(t,stages)).length}. {recallNotice}</p>
              <button type="button" className="rounded-lg border px-3 py-2 text-sm font-bold" disabled={!sharedReady||!sharedStagesReady||Boolean(sharedError)||Boolean(sharedStagesError)||processSyncPending>0||!stages.length||recallRunning.current} onClick={async e=>{
                const button=e.currentTarget;
                if(!window.confirm('Regularizar todos os processos após aprovação e recuar os incompletos do Arquivo até uma etapa compatível?'))return;
                button.disabled=true;
                try{const result=await regularizeSharedPostApproval(stages,currentUser);const failed=result.filter(x=>!x.ok);window.alert('Retornados: '+result.filter(x=>x.message.startsWith('Recuo registrado:')).length+' | Pendências sincronizadas: '+result.filter(x=>x.message==='Pendências sincronizadas.').length+' | Falhas: '+failed.length+(failed.length?'\n'+failed.map(x=>x.id+': '+x.message).join('\n'):''));}
                catch(error){window.alert(error instanceof Error?error.message:String(error));}
                finally{button.disabled=false;}
              }}>Regularizar todos os processos aprovados</button>
            </section>}
            <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={getProcessesInNavigationGroup(tasks,stages,'completed')}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={(task) => setSelectedTask(task)}
              onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
              onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              title="Processos Finalizados"
            />
            </>
          )}

          {currentView === 'archive' && (!sharedReady||!sharedStagesReady) && <p role="status" className="text-sm text-slate-300">Aguardando confirmação dos processos e etapas.</p>}
          {currentView === 'archive' && sharedReady && sharedStagesReady && (()=>{
            const archiveBuckets=getArchiveNavigationBuckets(tasks,stages);
            const financeBuckets=financeDispatchBuckets(tasks,stages);
            const preview=archiveBuckets[archiveTab].find(t=>t.id===archivePreviewId)||archiveBuckets[archiveTab][0];
            const archiveProcessPreview=(<section className="space-y-3 rounded-xl border border-slate-400/30 p-4">
                <h2 className="font-semibold">Detalhes do arquivamento</h2>
                {preview?<><strong>{preview.clientName}</strong><p className="text-sm">{preview.enterprise} · QD {preview.quadra} LT {preview.lote}</p><p className="text-sm">{preview.category}</p><p className="text-xs">Arquivo: {archiveTab==='pending'?'Pendente de envio':preview.isArchived?'Arquivado':'Encaminhado'}</p><p className="text-xs">Financeiro: {financeBuckets.sent.some(t=>t.id===preview.id)?'Encaminhado':financeBuckets.pending.some(t=>t.id===preview.id)?'Pendente de envio':'Não aplicável'}</p>{(preview.remittances||[]).map(r=><p key={r.id} className="break-all border-t border-slate-400/30 pt-2 text-xs">{r.destination} · {r.sentBy} · {r.effectiveSentAt||r.sentAt}</p>)}<button type="button" className="rounded border border-slate-400/40 px-3 py-2 text-xs" onClick={()=>setSelectedTask(preview)}>Abrir processo</button></>:<p className="text-sm">Nenhum processo nesta etapa.</p>}
              </section>);
            return <>
              <header className="mb-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h1 className="text-2xl font-bold">Central de Arquivo</h1><p className="text-sm">Gestão documental e encaminhamentos</p></div><button type="button" aria-expanded={archiveModelEditorOpen} onClick={()=>setArchiveModelEditorOpen(v=>!v)} className="rounded-lg border border-slate-400 px-3 py-2 text-xs font-semibold">{archiveModelEditorOpen?"Fechar editor de relatórios":"Editar modelos de relatórios"}</button></div>
                {currentUser.role==='Administrador'&&currentUser.active&&!stages.some(isArchiveFinanceStage)&&<div className="mt-2 flex flex-wrap items-center gap-2">
                  <button type="button" disabled={archiveFinanceStageBusy||!sharedStagesExists||!sharedReady||!sharedStagesReady||Boolean(sharedError)||Boolean(sharedStagesError)||processSyncPending>0} onClick={()=>void activateArchiveFinanceStage()} className="rounded-lg border border-emerald-500 px-3 py-1.5 text-xs font-semibold disabled:opacity-50">{archiveFinanceStageBusy?'Publicando etapa…':'Criar etapa ARQUIVO/FINANCEIRO'}</button>
                  {archiveFinanceStageStatus&&<span role="status" className="text-xs">{archiveFinanceStageStatus}</span>}
                </div>}
              </header>
              <nav aria-label="Destinos dos encaminhamentos" className="mb-4 grid grid-cols-2 gap-3">
                <button type="button" aria-pressed={dispatchDestination==='archive'} onClick={()=>setDispatchDestination('archive')} className={'rounded-xl border p-3 text-left '+(dispatchDestination==='archive'?'border-emerald-500':'border-slate-400/30')}><strong>Arquivo</strong><span className="block text-xs">{archiveBuckets.pending.length} pendente(s) de envio</span></button>
                <button type="button" aria-pressed={dispatchDestination==='finance'} onClick={()=>setDispatchDestination('finance')} className={'rounded-xl border p-3 text-left '+(dispatchDestination==='finance'?'border-emerald-500':'border-slate-400/30')}><strong>Financeiro</strong><span className="block text-xs">{financeBuckets.pending.length} pendente(s) de envio</span></button>
              </nav>
              {archiveModelEditorOpen&&<div className="mb-4"><BlankReportTemplateSettings key={dispatchDestination} initialGroup={dispatchDestination} modelsOnly/></div>}
              {dispatchDestination==='finance'?<FinanceDispatchView userId={currentUser.id} tasks={tasks} stages={stages} directory={assigneeDirectory} signatures={(candidates,selection)=>readArchiveReportSignatures(candidates,currentUser.id,selection)} onForward={canEditProcess(currentUser)?handleForwardProcesses:undefined} onReturn={canEditProcess(currentUser)?expected=>handleFinanceQueueAction(expected,'return'):undefined} onOpen={task=>setSelectedTask(task)}/>:<>
              <nav aria-label="Subguias do Arquivo" className="mb-3 flex flex-wrap gap-2">
                {ARCHIVE_NAVIGATION_TABS.map(tab=><button key={tab.id} type="button" aria-current={archiveTab===tab.id?'page':undefined}
                  onClick={()=>setArchiveNavigationTab(tab.id)}
                  className={'ft-navigation-tab rounded-lg px-5 py-2.5 text-sm font-semibold '+(archiveTab===tab.id?'ft-settings-tab-active bg-indigo-700 text-white':'ft-settings-tab-inactive border border-slate-200 bg-white text-slate-700')}>
                  {tab.label} <span className="ml-2 rounded-full bg-slate-500/20 px-2 py-0.5 tabular-nums">{archiveBuckets[tab.id].length}</span>
                </button>)}
              </nav>
              <p className="mb-3 text-xs text-slate-400">{archiveTab==='pending'?'Processos aptos ou na etapa de Arquivo sem data e hora de entrega confirmadas. Selecione os processos e registre a entrega efetiva ou dê baixa nos que já foram entregues.':'Processos com data e hora efetivas da entrega ao Arquivo registradas e requisitos atendidos.'}</p>
              <div className={archiveTab==='pending'?"min-w-0":"grid items-start gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"}>
              <div className="min-w-0">
              <ProcessListView key={'archive-'+archiveTab}
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
                enableArchiveSummary={archiveTab==='sent'}
                enableArchiveReport={archiveTab==='sent'}
                archiveSignerUserId={currentUser.id}
                archiveReportSigner={{name:currentUser.name,jobTitle:currentUser.jobTitle}}
                archiveReportDirectory={assigneeDirectory}
                archiveDirectoryReady={participantDirectoryReady}
                archiveDirectoryRefreshing={participantDirectoryRefreshing}
                archiveDirectoryError={participantDirectoryError}
                onRefreshArchiveDirectory={refreshParticipantDirectory}
                archiveReportSignatures={(candidates,selection)=>readArchiveReportSignatures(candidates,currentUser.id,selection)}
                onForwardProcesses={archiveTab==='pending'&&canEditProcess(currentUser)?handleForwardProcesses:undefined}
                onReverseArchiveDispatch={archiveTab==='sent'&&canEditProcess(currentUser)?handleReverseArchiveDispatch:undefined}
                 onCopyToFinance={canEditProcess(currentUser)?expected=>handleFinanceQueueAction(expected,'copy'):undefined}
                archiveOnlyRemittance={archiveTab==='pending'}
                archivePreview={archiveTab==='pending'?archiveProcessPreview:undefined}
                tasks={archiveBuckets[archiveTab]}
                stages={stages}
                users={users}
                now={now}
                onOpenTask={task=>setArchivePreviewId(task.id)}
                onOpenStageChange={task=>{if(authorizeProcessAction(currentUser,'approve'))setTaskForStageChange(task);else window.alert('Sem permissão para alterar etapas.');}}
                onOpenTransfer={task=>{if(authorizeProcessAction(currentUser,'transfer'))setTaskForTransfer(task);else window.alert('Sem permissão para transferir processos.');}}
                onOpenEdit={openProcessEditor}
                onDeleteTask={handleDeleteTask}
                title={'Arquivo — '+ARCHIVE_NAVIGATION_TABS.find(tab=>tab.id===archiveTab)!.label}
              />
              </div>
              {archiveTab!=='pending'&&archiveProcessPreview}
              </div>
              </>}
            </>;
          })()}

          {currentView.startsWith('category:') && (() => {
            let category='';
            try {category=decodeURIComponent(currentView.slice('category:'.length));} catch {return null;}
            if(!stages.some(stage=>stage.sidebarGroup===category||stage.sidebarGroups?.includes(category)))return null;
            return <ProcessListView
              onBulkStageAdvance={authorizeProcessAction(currentUser,'approve')?handleBulkStageAdvance:undefined}
              onForwardProcesses={canEditProcess(currentUser)?handleForwardProcesses:undefined}
              tasks={tasks.filter(task=>(()=>{const stage=stages.find(stage=>stage.id===task.currentStageId);return stage?.sidebarGroups?.length?stage.sidebarGroups.includes(category):stage?.sidebarGroup===category})())}
              stages={stages}
              users={users}
              now={now}
              onOpenTask={task=>setSelectedTask(task)}
              onOpenStageChange={task=>{if(authorizeProcessAction(currentUser,'approve'))setTaskForStageChange(task);else window.alert('Sem permissão para alterar etapas.');}}
              onOpenTransfer={task=>{if(authorizeProcessAction(currentUser,'transfer'))setTaskForTransfer(task);else window.alert('Sem permissão para transferir processos.');}}
              onOpenEdit={openProcessEditor}
              onDeleteTask={handleDeleteTask}
              title={category}
            />;
          })()}

          {isSimulationView(currentView)&&<SimulationView baseReady={sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0} tasks={tasks} userId={currentUser.id} onSaveMunicipalPaymentTexts={handleSaveMunicipalPaymentTexts} onSaveAllGeneratedComments={handleSaveAllGeneratedComments} isAdmin={currentUser.role==='Administrador'} tab={resolveSimulationTab(currentView,simulationTab)} onTabChange={tab=>{setSimulationTab(tab);setCurrentView('simulation');}} onSaveInstallments={(id,data)=>{const current=tasks.find(t=>t.id===id);return current?handleUpdateTask(synchronizeMaintenanceToAdmin(current,data)):false;}} onSaveGeneratedComment={handleSaveGeneratedComment} onSaveFinancialSourceValue={handleSaveSimulationSource} onAddFinancialSourceItem={handleAddSimulationSource} onNavigateToProcess={(task,tab)=>{setCommentRequestedTab(tab);setSelectedTask(tasks.find(current=>current.id===task.id)||task);}}/>}

          {(['advanced_settings', 'rules_config', 'accounts', 'stage_config'] as NavView[]).includes(currentView) && renderSettingsEditors()}
          <AccountSessionPanel user={currentUser} location={currentPresenceLocation} visible={currentView==='advanced_settings'&&effectiveSettingsTab==='session'} sync={{ready:sharedReady&&sharedStagesReady&&!sharedError&&!sharedStagesError&&processSyncPending===0,error:!!(sharedError||sharedStagesError),pending:processSyncPending}} onTheme={()=>openNavigationSettings('appearance')} onNavigation={()=>openNavigationSettings('navigation')}/>

          {currentView === 'about' && (
            <AboutAppView onDecline={exitAccount} confirmed={aboutTermsConfirmed} onConfirm={confirmAboutTerms} />
          )}

          {currentView === 'audit' && <TechnicalLogsPanel uid={currentUser.id} health={technicalHealth}/>}
          {currentView === 'audit' && (
            <AuditLogView onOpenTask={task=>{setCommentRequestedTab(undefined);setSelectedTask(tasks.find(current=>current.id===task.id)||task);}}
              tasks={tasks} sharedEvents={auditEvents} archivedProcesses={archivedProcesses}
              duplicateAuditEnabled={duplicateAuditEnabled}
              duplicateAuditSnapshot={duplicateAuditSnapshot}
              duplicateAuditDismissed={duplicateAuditDismissed}
              onRunDuplicateAudit={()=>runDuplicateAudit(tasks)}
              onToggleDuplicateAudit={toggleDuplicateAudit}
              onDismissDuplicateAudit={dismissDuplicateAudit}
              sheetAudit={currentUser.role==='Administrador'?zohoAudit:null}
              sheetAuditBusy={zohoAuditBusy}
              sheetAuditAutomatic={zohoAuditAutomatic}
              sheetAuditDismissed={zohoAuditDismissed}
              onRunSheetAudit={currentUser.role==='Administrador'?()=>{void runZohoAudit();}:undefined}
              onToggleSheetAudit={currentUser.role==='Administrador'?toggleZohoAudit:undefined}
              onDismissSheetAudit={dismissZohoAudit}
            />
          )}
          </div>
        </main>
      </div>

      {dashboardSettingsOpen && currentView==='dashboard' && currentUser.role==='Administrador' && (
        <ContextualSettingsDrawer
          title="Configurações da Dashboard"
          onClose={()=>setDashboardSettingsOpen(false)}
        >
          <section aria-label="Organização da Dashboard" className="rounded-xl border border-slate-600 bg-slate-800 text-white">
            <label htmlFor="dashboard-move-controls-setting"
              className="flex cursor-pointer items-center justify-between gap-4 px-4 py-4 sm:px-5">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-white">Exibir ícones de movimentação das janelas</span>
                <span className="mt-1 block text-xs leading-relaxed text-slate-300">
                  Mostra as setas de subir e descer e os cadeados para organizar as janelas em posições fixas. Somente administradores podem alterar o layout.
                </span>
              </span>
              <input id="dashboard-move-controls-setting" type="checkbox"
                checked={dashboardMoveControls}
                onChange={event=>setDashboardMoveControls(event.target.checked)}
                className="h-5 w-5 shrink-0 cursor-pointer accent-cyan-400"
              />
            </label>
          </section>
        </ContextualSettingsDrawer>
      )}

      {inlineSettingsOpen && !(['advanced_settings','rules_config','accounts','stage_config'] as NavView[]).includes(currentView) && (
        <ContextualSettingsDrawer
          title={PARAMETER_SECTIONS.find(section=>section.id===effectiveSettingsTab)?.title||'Configurações'}
          onClose={()=>setInlineSettingsOpen(false)}
        >
          {renderSettingsEditors(true)}
        </ContextualSettingsDrawer>
      )}

      {selectedTask && (
        <ProcessDetailModal
          key={selectedTask.id}
          task={tasks.find(row=>row.id===selectedTask.id)||selectedTask}
          completionHistory={sharedReady && !sharedError ? tasks : undefined}
          initialTab={commentRequestedTab}
          stages={stages}
          users={users}
          currentUser={currentUser}
          now={now}
          onOpenAppearance={()=>setCardPaletteOpen(true)}
          onAppearanceTabChange={setProcessPaletteTab}
          onMinimize={()=>minimizeProcess(selectedTask)}
          onClose={() => {setSelectedTask(null);setCommentRequestedTab(undefined);}}
          onOpenStageChange={(task) => { if (authorizeProcessAction(currentUser, 'approve')) setTaskForStageChange(task); else window.alert('Sem permissão para alterar etapas.'); }}
          onOpenTransfer={(task) => { if (authorizeProcessAction(currentUser, 'transfer')) setTaskForTransfer(task); else window.alert('Sem permissão para transferir processos.'); }}
          onUpdateTask={handleUpdateTask}
          onSavePaymentEntriesConfirmed={handleSavePaymentEntriesConfirmed}
          onSaveAdminTaskConfirmed={handleUpdateAdminTaskConfirmed}
           onSavePendingSourceValue={handleSaveSimulationSource}
           onAddPendingSourceItem={handleAddSimulationSource}
          onSaveSaleModality={handleSaveSaleModality}
          onForwardSavedReview={authorizeProcessAction(currentUser,'approve')?(task,stageId)=>{
            const confirmed=remoteBaseline.current.get(task.id);
            if(!confirmed||pendingProcessWrites.current.has(task.id))return Promise.reject(Error('Aguarde a confirmação da revisão antes de encaminhar.'));
            const latest=JSON.parse(confirmed) as ProcessTask;
            const offer=savedReviewForwardingOffer(latest,stages);
            if(offer.destination?.id!==stageId)return Promise.reject(Error('As pendências ou a etapa de destino mudaram. Confira novamente a revisão.'));
            return handleConfirmStageChange(stageId,offer.kind==='correction'?'Encaminhado para correção após salvar a revisão':'Encaminhado para aprovação após salvar a revisão',
              stageTransitionSuggestion(stages.find(stage=>stage.id===stageId),latest),undefined,task);
          }:undefined}
          diagnosticSyncState={!sharedReady||sharedError?'indisponível':pendingProcessWrites.current.has(selectedTask.id)?'pendente':'confirmado'}
          onSaveApprovalForwardingConfirmed={handleSaveApprovalForwardingConfirmed}
          onSaveEffectiveApprovalTime={handleSaveEffectiveApprovalTime}
          onRecordAnalysisStart={(task,startedAt)=>recordSharedAnalysisStart(task,startedAt,currentUser)}
          canEditAdmin={canEditProcess(currentUser)}
          canPauseSla={canEditProcess(currentUser)&&authorizeProcessAction(currentUser,'pause_sla')}
          canDecideApproval={canEditProcess(currentUser)&&authorizeProcessAction(currentUser,'decide_approval')}
          clockCoveredByModal={Boolean(taskForStageChange||taskForTransfer)}
          zohoStatus={zohoSyncStatus[selectedTask.id]}
          onProcessNotification={handleProcessNotification}
          onOpenEdit={canEditProcess(currentUser)?openProcessEditor:undefined}
          onDuplicate={authorizeProcessAction(currentUser,'create')&&oppositeSaleModality(tasks.find(row=>row.id===selectedTask.id)||selectedTask)?task=>{setDuplicateSource(task);setSelectedTask(null);setShowNewTaskModal(true);}:undefined}
          inlineRegistrationEditor={taskForEdit?.id===selectedTask.id&&canEditProcess(currentUser)?<EditProcessModal inline
          key={taskForEdit.id+':'+editDraftRevision}
          task={taskForEdit}
          stages={stages}
          users={users}
          currentUser={currentUser}
          onClose={() => setTaskForEdit(null)}
          onReloadFromShared={()=>{
            const latest=tasks.find(row=>row.id===taskForEdit.id);
            if(!latest){window.alert('O processo não foi encontrado na base compartilhada.');return;}
            clearSessionDraftScope(currentUser.id,'edit-process:'+taskForEdit.id);
            setTaskForEdit(latest);
            setEditDraftRevision(value=>value+1);
          }}
          onSaveTask={async(updatedTask,expectedCorrectionName) => {
            // Não gravar um editor baseado em Obra/SPE desatualizadas de outra sessão.
            const latest=tasks.find(row=>row.id===updatedTask.id);
            if(!latest){window.alert('Processo não encontrado na base compartilhada. Reabra a lista antes de editar.');return false;}
            const identityFields=['enterprise','loteamento','companySpe','clientId','clientName','clientDoc','quadra','lote','category','currentStageId','currentAssignee','currentAssigneeId','department','processCalculationDate','description','notes','terminationReason'] as const;
            if(identityFields.some(field=>latest[field]!==taskForEdit[field])||
              JSON.stringify(latest.customFields||{})!==JSON.stringify(taskForEdit.customFields||{})||JSON.stringify(latest.clientBlocks||[])!==JSON.stringify(taskForEdit.clientBlocks||[])){
              window.alert('Os dados cadastrais deste processo foram alterados em outra sessão. Use “Recarregar cadastro atual” para conferir a Obra, a SPE e os demais campos antes de salvar. O rascunho não foi enviado.');
              return false;
            }
            if(expectedCorrectionName!==undefined){
              if(!sharedReady||sharedError||!canEditProcess(currentUser)||pendingProcessWrites.current.has(updatedTask.id))
                throw Error('Aguarde a sincronização anterior para salvar a correção.');
              const committed=await saveSharedProcess(updatedTask,true,currentUser.name,latest,{expectedCorrectionName,stages});
              remoteBaseline.current.set(committed.id,JSON.stringify(committed));
              skipRemoteWrite.current=true;
              setTasks(previous=>previous.map(row=>row.id===committed.id?committed:row));
              updatedTask=committed;
              triggerAutoSyncIfEnabled(tasks.map(row=>row.id===committed.id?committed:row));
            }else if(!handleUpdateTask(updatedTask))return false;
            setTaskForEdit(null);
            if (selectedTask?.id === updatedTask.id) {
              setSelectedTask(updatedTask);
            }
            return true;
          }}
          onDeleteTask={handleDeleteTask}
        />:undefined}
          onDeleteTask={handleDeleteTask}
        />
      )}

      {showNewTaskModal && authorizeProcessAction(currentUser, 'create') && (
        <NewProcessModal
          key={duplicateSource?.id||'new'}
          duplicateSource={duplicateSource||undefined}
          stages={stages}
          users={users}
          assignedByCategory={assignedByCategory}
          currentUser={currentUser}
          existingCount={tasks.length}
          existingTasks={tasks}
          spreadsheetId={linkedSpreadsheetId}
          accessToken={accessToken}
          onClose={() => {setShowNewTaskModal(false);setDuplicateSource(null);}}
          onCreateTask={handleCreateTask}
          onOpenExistingTask={task=>{setShowNewTaskModal(false);setDuplicateSource(null);setSelectedTask(tasks.find(item=>item.id===task.id)||task);}}
        />
      )}

      {taskForStageChange && (
        <StageChangeModal
          task={taskForStageChange}
          stages={stages}
          currentUser={currentUser}
          now={now}
          onClose={() => setTaskForStageChange(null)}
          assigneeRulesWarning={assigneeRulesUnavailable?ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE:undefined}
          onConfirmStageChange={(id,reason,comment,payment,date)=>handleConfirmStageChange(id,reason,comment,payment,taskForStageChange,date)}
        />
      )}

      {taskForTransfer && (
        <TransferModal
          task={taskForTransfer}
          users={users}
          participants={transferParticipants}
          currentUser={currentUser}
          onClose={() => setTaskForTransfer(null)}
          onConfirmTransfer={handleConfirmTransfer}
        />
      )}

      {showStageManagerModal && (
        <StageManagerModal
          stages={stages}
          usedStageIds={tasks.map(task=>task.currentStageId)}
          tasks={tasks}
          processesReady={sharedReady&&sharedStagesReady&&sharedStagesExists&&!sharedError&&!sharedStagesError&&processSyncPending===0}
          currentUser={currentUser}
          onClose={() => setShowStageManagerModal(false)}
          onUpdateStages={handleUpdateStages}
        />
      )}

      {cardPaletteOpen&&(currentView!=='dashboard'||Boolean(selectedTask))&&<CardTransparencyDialog onClose={closePagePalette}>{transparencyControl}</CardTransparencyDialog>}
      {showBrandSettings&&<FlowtaskBrandSettings onClose={()=>setShowBrandSettings(false)}/>}

      {showGoogleSheetsModal && currentUser.role === 'Administrador' && (
        <GoogleSheetsModal
          currentUser={currentUser}
          firebaseUser={firebaseUser}
          accessToken={accessToken}
          linkedSpreadsheetId={linkedSpreadsheetId}
          linkedSpreadsheetTitle={linkedSpreadsheetTitle}
          sheetReadAllowed={sheetReadAllowed}
          sheetWriteAllowed={sheetWriteAllowed}
          autoSync={autoSync}
          tasks={tasks}
          stages={stages}
          onClose={() => setShowGoogleSheetsModal(false)}
          onGoogleSignIn={handleGoogleSignIn}
          onGoogleSignOut={handleGoogleSignOut}
          onSetLinkedSpreadsheet={handleSetLinkedSpreadsheet}
          onSetAutoSync={handleSetAutoSync}
          onStandardizeProcesses={async()=>{if(currentUser.role!=='Administrador'||!sharedReady||sharedError)throw Error('Aguarde a conexão com a base compartilhada.');return standardizeExistingProcesses(currentUser);}}
          onImportBackupTasks={async incoming=>{
            if(currentUser.role!=='Administrador'||!sharedReady||sharedError)throw Error('Aguarde a conexão com a base compartilhada antes de importar.');
            return importNewBackupProcesses(incoming,currentUser);
          }}
          onImportAssociatedTasks={async incoming=>{
            if(currentUser.role!=='Administrador'||!sharedReady||sharedError)throw Error('Aguarde a conexão com a base compartilhada antes de importar.');
            return importAssociatedCsvProcesses(incoming,currentUser);
          }}
          onImportTasks={handleImportTasks}
          onSafeSync={handleSafeSync}
          onClearAllTasks={handleClearAllTasks}

        />
      )}
      
    </div>
    </NewFeaturesProvider>
    </PersonDirectoryProvider>
  );
}

export default function AuthenticatedApp(){return <AccessGate><App key="authenticated-workspace"/></AccessGate>;}


