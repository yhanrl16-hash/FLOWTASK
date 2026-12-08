import {TerminationReasonSelect} from './ConfiguredProcessFields';
import {processTerminationReason,terminationReasonPatch} from '../utils/terminationReason';
import {calculateJudicialAgreementDiscounts,type JudicialAgreementDiscount} from '../utils/judicialAgreementDiscounts';
import {CurrencyInput} from './CurrencyInput';
import {simulateInstallmentMaintenance} from '../utils/installmentMaintenance';
import {SearchableSelect} from './SearchableSelect';
import {CpfCnpjInput} from './CpfCnpjInput';
import React, { useState, useEffect } from 'react';
import {
  Gavel,
  Calendar,
  DollarSign,
  AlertTriangle,
  Building,
  FileText,
  UserCheck,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Save,
  HelpCircle,
  Briefcase,
  ChevronRight,
} from 'lucide-react';
import { SettlementAgreementData, ProcessTask, BankAccountDetails, User } from '../types';
import { calculateInstallmentsSchedule, formatBRL, calculateJudicialAgreementComposition } from '../utils/processCalculations';
import { ProcessStandardCommentCard } from './ProcessStandardCommentCard';

interface AcordoJuridicoTabProps {
  task: ProcessTask;
  onUpdateAgreement?: (
    data: SettlementAgreementData,
    updatedTaskPartial?: Partial<ProcessTask>
  ) => void;
  canEdit?: boolean;
  onInsertCommentIntoTask?: (commentText: string) => void;
  onSaveCustomComment?: (updatedTask:ProcessTask)=>boolean|void;
  commentEditorUser?: User;
}

export const AcordoJuridicoTab: React.FC<AcordoJuridicoTabProps> = ({
  task,
  onUpdateAgreement,
  canEdit = true,
  onInsertCommentIntoTask,
  onSaveCustomComment,
  commentEditorUser,
}) => {
  const initial: SettlementAgreementData = task.agreementData || {
    agreementAmount:0,iptuWithheldAmount:0,netAmountToReceive:0,installmentsCount:0,
    installmentAmount:0,lastInstallmentAmount:0,firstDueDate:'',
    hasLawyerFeesOutsideAgreement:false,hasConstruction:false,hasIptuPayment:false,terminationReason:'',
  };

  const [agreementAmount, setAgreementAmount] = useState<number>(initial.agreementAmount || 0);
  const [agreementDiscounts,setAgreementDiscounts]=useState<JudicialAgreementDiscount[]>(initial.agreementDiscounts||[]);
  const updateAgreementDiscount=(id:string,patch:Partial<JudicialAgreementDiscount>)=>setAgreementDiscounts(rows=>rows.map(row=>row.id===id?{...row,...patch}:row));
  const [iptuWithheldAmount, setIptuWithheldAmount] = useState<number>(initial.iptuWithheldAmount || 0);
  const [iptuPeriod, setIptuPeriod] = useState<string>(initial.iptuPeriod || '');
  const [installmentsCount, setInstallmentsCount] = useState<number>(initial.installmentsCount || 0);
  const [firstDueDate, setFirstDueDate] = useState<string>(
    initial.firstDueDate || ''
  );

  // Advogado
  const [hasLawyerFees, setHasLawyerFees] = useState<boolean>(
    Boolean(initial.hasLawyerFeesOutsideAgreement || initial.lawyerFeesAmount || initial.lawyerBankDetails?.beneficiaryName)
  );
  const [lawyerFeesAmount, setLawyerFeesAmount] = useState<number>(initial.lawyerFeesAmount || 0);
  const [lawyerInstallmentsCount, setLawyerInstallmentsCount] = useState<number>(
    initial.lawyerInstallmentsCount || 0
  );
  const [lawyerFirstDueDate, setLawyerFirstDueDate] = useState<string>(
    initial.lawyerFirstDueDate || ''
  );

  // Características
  const [hasConstruction, setHasConstruction] = useState<boolean>(Boolean(initial.hasConstruction));
  const [hasIptuPayment, setHasIptuPayment] = useState<boolean>(Boolean(initial.hasIptuPayment));
  const [iptuPaymentAmount, setIptuPaymentAmount] = useState<number>(initial.iptuPaymentAmount || 0);
  const [iptuPaymentPeriod, setIptuPaymentPeriod] = useState<string>(initial.iptuPaymentPeriod || '');
  const [terminationReason, setTerminationReason] = useState<string>(processTerminationReason(task));

  // Telas de Aditivo e Indenização
  const [hasAddendum, setHasAddendum] = useState<boolean>(Boolean(initial.hasAddendum));
  const [addendumNumber, setAddendumNumber] = useState<string>(initial.addendumNumber || '');
  const [addendumDate, setAddendumDate] = useState<string>(initial.addendumDate || '');
  const [addendumNotes, setAddendumNotes] = useState<string>(initial.addendumNotes || '');

  const [compensationNotes, setCompensationNotes] = useState<string>(initial.compensationNotes || '');

  // Sublote e Dados Bancários / Favorecidos (Processo de Pagamento)
  const [sublote, setSublote] = useState<string>(initial.sublote || task.sublote || '');
  const [agreementReferenceType, setAgreementReferenceType] = useState<string>(
    initial.agreementReferenceType || (task.category === 'Acordo Jurídico' ? 'ACORDO JUDICIAL' : 'DISTRATO')
  );

  // Favorecido Requerente
  const [clientBeneficiary, setClientBeneficiary] = useState(
    initial.clientBankDetails?.beneficiaryName || task.clientName || ''
  );
  const [clientCpf, setClientCpf] = useState(
    initial.clientBankDetails?.cpfCnpj || task.clientDoc || ''
  );
  const [clientBank, setClientBank] = useState(
    initial.clientBankDetails?.bankName || ''
  );
  const [clientBankCode, setClientBankCode] = useState(
    initial.clientBankDetails?.bankCode || ''
  );
  const [clientAgency, setClientAgency] = useState(
    initial.clientBankDetails?.agency || ''
  );
  const [clientAccount, setClientAccount] = useState(
    initial.clientBankDetails?.accountNumber || ''
  );
  const [clientPix, setClientPix] = useState(
    initial.clientBankDetails?.pixKey || ''
  );

  // Favorecido Advogado / Honorários
  const [lawyerBeneficiary, setLawyerBeneficiary] = useState(
    initial.lawyerBankDetails?.beneficiaryName || ''
  );
  const [lawyerCpf, setLawyerCpf] = useState(
    initial.lawyerBankDetails?.cpfCnpj || ''
  );
  const [lawyerBank, setLawyerBank] = useState(
    initial.lawyerBankDetails?.bankName || ''
  );
  const [lawyerBankCode, setLawyerBankCode] = useState(
    initial.lawyerBankDetails?.bankCode || ''
  );
  const [lawyerAgency, setLawyerAgency] = useState(
    initial.lawyerBankDetails?.agency || ''
  );
  const [lawyerAccount, setLawyerAccount] = useState(
    initial.lawyerBankDetails?.accountNumber || ''
  );
  const [lawyerPix, setLawyerPix] = useState(
    initial.lawyerBankDetails?.pixKey || ''
  );
  const [lawyerInstallmentsSummary, setLawyerInstallmentsSummary] = useState(
    initial.lawyerBankDetails?.installmentsSummary || ''
  );

  // 2º Favorecido / Transferência Adicional
  const [hasSecondBeneficiary, setHasSecondBeneficiary] = useState<boolean>(
    initial.hasSecondBeneficiary !== undefined
      ? initial.hasSecondBeneficiary
      : Boolean(initial.secondBeneficiaryBankDetails?.beneficiaryName)
  );
  const [secondBeneficiary, setSecondBeneficiary] = useState(
    initial.secondBeneficiaryBankDetails?.beneficiaryName || ''
  );
  const [secondCpf, setSecondCpf] = useState(
    initial.secondBeneficiaryBankDetails?.cpfCnpj || ''
  );
  const [secondBank, setSecondBank] = useState(
    initial.secondBeneficiaryBankDetails?.bankName || ''
  );
  const [secondAgency, setSecondAgency] = useState(
    initial.secondBeneficiaryBankDetails?.agency || ''
  );
  const [secondAccount, setSecondAccount] = useState(
    initial.secondBeneficiaryBankDetails?.accountNumber || ''
  );
  const [secondPix, setSecondPix] = useState(
    initial.secondBeneficiaryBankDetails?.pixKey || ''
  );
  const [secondPaymentMethod, setSecondPaymentMethod] = useState(
    initial.secondBeneficiaryBankDetails?.paymentMethodType || 'TRANSFERÊNCIA BANCÁRIA'
  );

  const [savedSuccess, setSavedSuccess] = useState(false);

  const [includedFees,setIncludedFees]=useState(initial.lawyerFeesIncludedInAgreement??!initial.hasLawyerFeesOutsideAgreement);
  const [manualApplicant,setManualApplicant]=useState(initial.manualApplicantSchedule??false);
  const [manualLawyer,setManualLawyer]=useState(initial.manualLawyerSchedule??false);
  const [applicantRows,setApplicantRows]=useState(initial.applicantInstallments||[]);
  const [lawyerRows,setLawyerRows]=useState(initial.lawyerInstallments||[]);
  const cents=(n:number)=>Math.round(n*100);
  const subtotal=task.distratoData?.totalToReceive;
  const composition=calculateJudicialAgreementComposition(task.distratoData?.totalPaidAmount,subtotal,agreementAmount);
  const financialAddendumAmount=composition?.addendumAmount;
  const compensationAmount=composition?.compensationAmount??initial.compensationAmount??0;
  const hasCompensation=composition?compensationAmount>0:Boolean(initial.hasCompensation);
  let discountResult:ReturnType<typeof calculateJudicialAgreementDiscounts>|undefined,discountError='';
  try{discountResult=calculateJudicialAgreementDiscounts(agreementAmount,agreementDiscounts);}catch(e){discountError=e instanceof Error?e.message:String(e);}
  const agreementDiscountTotal=(discountResult?.totalCents??0)/100;
  const distributableCents=discountResult?Math.max(0,discountResult.subtotalCents-cents(iptuWithheldAmount)):0;
  const allocatedLawyerCents=hasLawyerFees?cents(lawyerFeesAmount):0;
  const netAmountToReceive=Math.max(0,distributableCents-(includedFees?allocatedLawyerCents:0))/100;
  const globalPayableCents=distributableCents+(includedFees?0:allocatedLawyerCents);
  const allocateLawyer=(value:number)=>{setLawyerFeesAmount(value);setHasLawyerFees(value>0);};
  const selectAllocation=(mode:string)=>{
    setIncludedFees(true);
    if(mode==='client'){allocateLawyer(0);setManualLawyer(false);}
    else if(mode==='lawyer'){allocateLawyer(distributableCents/100);setManualApplicant(false);}
    else {setHasLawyerFees(true);}
  };

  // Simulação Requerente
  const applicantAuto = calculateInstallmentsSchedule(
    netAmountToReceive,
    installmentsCount,
    firstDueDate,
    'Requerente'
  );

  // Simulação Advogado
  const lawyerAuto = calculateInstallmentsSchedule(
    hasLawyerFees ? lawyerFeesAmount : 0,
    lawyerInstallmentsCount,
    lawyerFirstDueDate,
    'Advogado'
  );

  const manualCalc=(auto:typeof applicantAuto,rows:typeof applicantRows)=>({...auto,schedule:rows,baseInstallmentAmount:rows[0]?.amount||0,lastInstallmentAmount:rows[rows.length-1]?.amount||0});
  const applicantCalc=netAmountToReceive===0?manualCalc(applicantAuto,[]):manualApplicant?manualCalc(applicantAuto,applicantRows):applicantAuto;
  const lawyerCalc=!hasLawyerFees||lawyerFeesAmount===0?manualCalc(lawyerAuto,[]):manualLawyer?manualCalc(lawyerAuto,lawyerRows):lawyerAuto;
  const sumRows=(rows:typeof applicantRows)=>rows.reduce((sum,row)=>sum+cents(row.amount),0);
  const applicantDiff=cents(netAmountToReceive)-sumRows(applicantCalc.schedule);
  const lawyerDiff=hasLawyerFees?cents(lawyerFeesAmount)-sumRows(lawyerCalc.schedule):0;
  const [scheduleErrors,setScheduleErrors]=useState<Record<string,string>>({});
  // Reequilibrar quando o montante do beneficiário muda, preservando valores fixos.
  useEffect(()=>{
    if(!manualApplicant||netAmountToReceive<=0||!applicantRows.length)return;
    try{
      const fixed:Record<number,number>={};
      applicantRows.forEach((r,i)=>{if(r.isFixed)fixed[i+1]=Math.round(r.amount*100);});
      const result=simulateInstallmentMaintenance(netAmountToReceive,applicantRows.length,fixed);
      setApplicantRows(rows=>rows.map((r,i)=>({...r,amount:result.rows[i].amountCents/100})));
      setScheduleErrors(old=>({...old,Cliente:''}));
    }catch(error){setScheduleErrors(old=>({...old,Cliente:error instanceof Error?error.message:'Confira as parcelas fixadas.'}));}
  },[netAmountToReceive,manualApplicant]);
  useEffect(()=>{
    if(!hasLawyerFees||!manualLawyer||lawyerFeesAmount<=0||!lawyerRows.length)return;
    try{
      const fixed:Record<number,number>={};
      lawyerRows.forEach((r,i)=>{if(r.isFixed)fixed[i+1]=Math.round(r.amount*100);});
      const result=simulateInstallmentMaintenance(lawyerFeesAmount,lawyerRows.length,fixed);
      setLawyerRows(rows=>rows.map((r,i)=>({...r,amount:result.rows[i].amountCents/100})));
      setScheduleErrors(old=>({...old,Advogado:''}));
    }catch(error){setScheduleErrors(old=>({...old,Advogado:error instanceof Error?error.message:'Confira as parcelas fixadas.'}));}
  },[lawyerFeesAmount,manualLawyer,hasLawyerFees]);

  // Mantém o dia de referência, limitando-o ao último dia de meses mais curtos.
  const monthlyDueDate=(date:string,offset:number)=>{
    const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if(!match)return '';
    const year=Number(match[1]),month=Number(match[2])-1,day=Number(match[3]);
    const target=new Date(Date.UTC(year,month+offset,1));
    const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
    return target.toISOString().slice(0,7)+'-'+String(Math.min(day,last)).padStart(2,'0');
  };
  // A tabela de cada beneficiário é a única interface de edição do cronograma.
  const scheduleControls=(beneficiaryType:'Requerente'|'Advogado')=>{
    const client=beneficiaryType==='Requerente';
    const label=client?'Cliente':'Advogado';
    const manual=client?manualApplicant:manualLawyer;
    const setManual=client?setManualApplicant:setManualLawyer;
    const setRows=client?setApplicantRows:setLawyerRows;
    const auto=client?applicantAuto:lawyerAuto;
    const rows=client?applicantCalc.schedule:lawyerCalc.schedule;
    const total=client?netAmountToReceive:lawyerFeesAmount;
    const diff=client?applicantDiff:lawyerDiff;
    const setCount=client?setInstallmentsCount:setLawyerInstallmentsCount;
    const setDate=client?setFirstDueDate:setLawyerFirstDueDate;
    const max=client?120:60;
    const error=(message:string)=>setScheduleErrors(old=>({...old,[label]:message}));
    const commitRows=(next:typeof applicantRows)=>{
      setRows(next);setManual(true);setCount(next.length);setDate(next[0]?.dueDate||'');error('');
    };
    const distribute=(next:typeof applicantRows)=>{
      try{
        const fixed:Record<number,number>={};
        next.forEach((row,i)=>{if(row.isFixed)fixed[i+1]=cents(row.amount);});
        const result=simulateInstallmentMaintenance(total,next.length,fixed);
        commitRows(next.map((row,i)=>({...row,number:i+1,amount:result.rows[i].amountCents/100,isFixed:result.rows[i].isFixed})));
        return true;
      }catch(e){error(e instanceof Error?e.message:'Confira os valores das parcelas.');return false;}
    };
    const changeDate=(index:number,date:string)=>{
      if(!canEdit)return;
      commitRows(rows.map((row,i)=>i===index?{...row,dueDate:date}:i>index&&date?{...row,dueDate:monthlyDueDate(date,i-index)}:row));
    };
    const changeCount=(count:number)=>{
      if(!canEdit)return;
      if(!manual||!rows.length){setCount(count);if(manual)setManual(false);return;}
      if(count<1||count>Math.max(max,rows.length))return;
      const next=rows.slice(0,count);
      while(next.length<count){
        let dueDate='';
        for(let i=next.length-1;i>=0;i--)if(next[i].dueDate){dueDate=monthlyDueDate(next[i].dueDate,next.length-i);break;}
        next.push({number:next.length+1,amount:0,dueDate,beneficiaryType,isFixed:false});
      }
      if(next.length<rows.length&&rows.slice(count).some(row=>row.isFixed)&&!window.confirm('A redução removerá parcelas fixadas. Confirma?'))return;
      distribute(next);
    };
    const changeFirstDate=(date:string)=>{
      if(!canEdit)return;
      if(!manual||!rows.length){setDate(date);if(manual)setManual(false);return;}
      changeDate(0,date);
    };
    const toolbar=<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <label className="flex items-center gap-1 font-semibold"><input type="checkbox" disabled={!canEdit} checked={manual} onChange={e=>{
        if(e.target.checked){if(auto.schedule.length)commitRows(rows.length?rows:auto.schedule);else{error('Informe quantidade e primeiro vencimento para gerar as parcelas.');}}
        else{setCount(rows.length|| (client?installmentsCount:lawyerInstallmentsCount));setDate(rows[0]?.dueDate||(client?firstDueDate:lawyerFirstDueDate));setManual(false);error('');}
      }}/> Valores e vencimentos manuais</label>
      <button type="button" disabled={!canEdit||!manual||!rows.length} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-50" onClick={()=>distribute(rows.map(row=>({...row,isFixed:false})))}>Recalcular todas</button>
      <button type="button" disabled={!canEdit||!manual||!rows.length||rows.length>=Math.max(max,rows.length)} className="rounded border border-slate-300 px-2 py-1 disabled:opacity-50" onClick={()=>changeCount(rows.length+1)}>+ Adicionar parcela</button>
      <span>Total distribuído: {formatBRL((cents(total)-diff)/100)} · Diferença: {formatBRL(diff/100)}</span>
      {scheduleErrors[label]&&<p role="alert" className="w-full text-amber-700">{scheduleErrors[label]}</p>}
      {diff!==0&&<p role="alert" className="w-full text-amber-700">Confira a distribuição das parcelas: {formatBRL(diff/100)}.</p>}
    </div>;
    const dateCell=(row:typeof applicantRows[number],i:number)=>manual?<input type="date" className="w-full min-w-0 rounded border border-slate-300 px-1 py-1 text-xs" aria-label={label+' vencimento '+(i+1)} disabled={!canEdit} value={row.dueDate} onChange={e=>changeDate(i,e.target.value)}/>:row.dueDate?new Date(row.dueDate+'T00:00:00').toLocaleDateString('pt-BR'):'—';
    const amountCell=(row:typeof applicantRows[number],i:number)=>manual?<CurrencyInput key={row.amount} className="w-full min-w-0 rounded border border-slate-300 py-1 pr-1 text-xs" aria-label={label+' valor '+(i+1)} min="0" disabled={!canEdit} value={row.amount} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}} onBlur={e=>{
      const raw=e.currentTarget.value;const value=Number(raw);
      if(!raw.trim()||!Number.isFinite(value)||value<0){error('Informe um valor válido.');return;}
      if(cents(value)!==cents(row.amount))distribute(rows.map((r,j)=>j===i?{...r,amount:value,isFixed:true}:r));
    }}/>:formatBRL(row.amount);
    const actions=(row:typeof applicantRows[number],i:number)=>manual?<div className="mt-1 flex flex-wrap items-center gap-2 text-[10px]">
      {row.isFixed&&<><span className="font-semibold">Fixada</span><button type="button" disabled={!canEdit} onClick={()=>distribute(rows.map((r,j)=>j===i?{...r,isFixed:false}:r))}>Liberar</button></>}
      <button type="button" disabled={!canEdit||rows.length<=1} onClick={()=>distribute(rows.filter((_,j)=>i!==j))}>Remover</button>
    </div>:null;
    return {manual,rows,toolbar,dateCell,amountCell,actions,changeCount,changeFirstDate};
  };
  const applicantEditor=scheduleControls('Requerente');
  const lawyerEditor=scheduleControls('Advogado');
  const handleSave = () => {
    if (!onUpdateAgreement||!canEdit) return;
    if(discountError||!discountResult){window.alert(discountError||'Confira os descontos do acordo.');return;}
    if(applicantDiff!==0||lawyerDiff!==0){window.alert('A soma das parcelas deve corresponder ao valor de cada beneficiário. Confira a distribuição antes de salvar.');return;}
    if(cents(iptuWithheldAmount)+(includedFees&&hasLawyerFees?cents(lawyerFeesAmount):0)>discountResult.subtotalCents){window.alert('Retenções e honorários internos superam o acordo.');return;}
    if((netAmountToReceive>0&&manualApplicant&&applicantRows.some(r=>!r.dueDate||!Number.isFinite(r.amount)||r.amount<=0))||(hasLawyerFees&&lawyerFeesAmount>0&&manualLawyer&&lawyerRows.some(r=>!r.dueDate||!Number.isFinite(r.amount)||r.amount<=0))){window.alert('Informe valor positivo e vencimento para cada parcela manual.');return;}
    const clientBankDetails: BankAccountDetails = {
      beneficiaryName: clientBeneficiary,
      cpfCnpj: clientCpf,
      bankName: clientBank,
      bankCode: clientBankCode,
      agency: clientAgency,
      accountNumber: clientAccount,
      pixKey: clientPix,
    };
    const lawyerBankDetails: BankAccountDetails | undefined = (hasLawyerFees && lawyerBeneficiary.trim().length > 0)
      ? {
          beneficiaryName: lawyerBeneficiary,
          cpfCnpj: lawyerCpf,
          bankName: lawyerBank,
          bankCode: lawyerBankCode,
          agency: lawyerAgency,
          accountNumber: lawyerAccount,
          pixKey: lawyerPix,
          installmentsSummary: lawyerInstallmentsSummary,
        }
      : undefined;
    const secondBeneficiaryBankDetails: BankAccountDetails | undefined = (hasSecondBeneficiary && secondBeneficiary.trim().length > 0)
      ? {
          beneficiaryName: secondBeneficiary,
          cpfCnpj: secondCpf,
          bankName: secondBank,
          agency: secondAgency,
          accountNumber: secondAccount,
          pixKey: secondPix,
          paymentMethodType: secondPaymentMethod,
        }
      : undefined;

    const data: SettlementAgreementData = {
      agreementAmount,
      agreementDiscounts,agreementDiscountTotal,
      ...(initial.judicialCalculation?{judicialCalculation:initial.judicialCalculation}:{}),
      ...(financialAddendumAmount===undefined?{}:{financialAddendumAmount}),
      lawyerFeesIncludedInAgreement:includedFees,
      manualApplicantSchedule:manualApplicant,
      manualLawyerSchedule:manualLawyer,
      iptuWithheldAmount,
      iptuPeriod,
      netAmountToReceive,
      installmentsCount:applicantCalc.schedule.length,
      installmentAmount: applicantCalc.baseInstallmentAmount,
      lastInstallmentAmount: applicantCalc.lastInstallmentAmount,
      firstDueDate:applicantCalc.schedule[0]?.dueDate||firstDueDate,
      applicantInstallments: applicantCalc.schedule,
      hasLawyerFeesOutsideAgreement: hasLawyerFees&&!includedFees,
      lawyerFeesAmount: hasLawyerFees ? lawyerFeesAmount : 0,
      lawyerInstallmentsCount: hasLawyerFees ? lawyerCalc.schedule.length : 0,
      lawyerInstallmentAmount: lawyerCalc.baseInstallmentAmount,
      lawyerLastInstallmentAmount: lawyerCalc.lastInstallmentAmount,
      lawyerFirstDueDate: hasLawyerFees ? (lawyerCalc.schedule[0]?.dueDate||lawyerFirstDueDate) : undefined,
      lawyerInstallments: hasLawyerFees?lawyerCalc.schedule:[],
      hasConstruction,
      hasIptuPayment,
      iptuPaymentAmount: hasIptuPayment ? iptuPaymentAmount : 0,
      iptuPaymentPeriod: hasIptuPayment ? iptuPaymentPeriod : '',
      terminationReason,
      hasAddendum,
      addendumNumber,
      addendumDate,
      addendumNotes,
      hasCompensation,
      compensationAmount: hasCompensation ? compensationAmount : 0,
      compensationNotes,
      sublote,
      agreementReferenceType,
      hasSecondBeneficiary,
      clientBankDetails,
      lawyerBankDetails,
      secondBeneficiaryBankDetails,
    };
    onUpdateAgreement(data, { ...terminationReasonPatch(task,terminationReason), sublote });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Banner Principal */}
      <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-xl p-5 shadow-sm border border-blue-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/30 text-blue-200 border border-blue-400/30">
                Cancelamento sob Acordo Judicial
              </span>
              <span className="text-xs text-blue-200">
                Processo: <strong className="text-white">{task.processNumber}</strong>
              </span>
            </div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Gavel className="w-5 h-5 text-blue-300" />
              Gestão de Acordo Jurídico e Cronograma de Parcelas
            </h3>
            <p className="text-xs text-blue-200 mt-1 max-w-2xl">
              Homologação judicial, retenções de IPTU, divisão exata de parcelas do requerente com ajuste de centavos e simulação dos honorários advocatícios.
            </p>
          </div>

          {canEdit && onUpdateAgreement && (
            <button
              onClick={handleSave}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow transition"
            >
              <Save className="w-4 h-4" />
              Salvar Acordo
            </button>
          )}
        </div>

        {savedSuccess && (
          <div className="mt-3 bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 px-3 py-1.5 rounded-md text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Parâmetros do acordo jurídico salvos com sucesso!
          </div>
        )}
      </div>

      {/* Cards Financeiros do Acordo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Valor do Acordo */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
            Valor do Acordo
          </span>
          <div className="text-2xl font-bold text-slate-900">
            {formatBRL(agreementAmount)}
          </div>
          <span className="text-[11px] text-slate-500">Homologado no termo judicial</span>
        </div>

        {/* IPTU Retido */}
        <div className="bg-white rounded-xl border border-amber-200 p-4 shadow-xs bg-amber-50/30">
          <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider block mb-1">
            Valor Retido de IPTU
          </span>
          <div className="text-2xl font-bold text-amber-700">
            - {formatBRL(iptuWithheldAmount)}
          </div>
          <span className="text-[11px] text-amber-800">
            {iptuPeriod ? `Período: ${iptuPeriod}` : 'Período não informado'}
          </span>
        </div>

        {/* Valor Líquido a Receber */}
        <div className="bg-white rounded-xl border border-emerald-200 p-4 shadow-xs bg-emerald-50/40">
          <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider block mb-1">
            Valor Líquido a Receber
          </span>
          <div className="text-2xl font-bold text-emerald-700">
            {formatBRL(netAmountToReceive)}
          </div>
          <span className="text-[11px] text-emerald-800">
            (Acordo − descontos − IPTU − honorários internos)
          </span>
        </div>

        {/* Parcelas do Requerente */}
        <div className="bg-white rounded-xl border border-indigo-200 p-4 shadow-xs bg-indigo-50/30">
          <span className="text-xs font-semibold text-indigo-800 uppercase tracking-wider block mb-1">
            Parcela do Requerente
          </span>
          <div className="text-2xl font-bold text-indigo-700">
            {applicantCalc.schedule.length}x de {formatBRL(applicantCalc.baseInstallmentAmount)}
          </div>
          <span className="text-[11px] text-indigo-800 font-medium">
            Última parcela:{' '}
            <strong className="text-indigo-950 font-bold">
              {formatBRL(applicantCalc.lastInstallmentAmount)}
            </strong>
          </span>
        </div>
      </div>

      <div className="ft-command-agreement-lab">
      {/* Formulário: Dados do Acordo & Condições Gerais */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
          <FileText className="w-4 h-4 text-blue-600" />
          Condições e Dados do Processo de Revisão
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Valor total do acordo judicial (R$) *
            </label>
            <CurrencyInput
              type="number"
              step="0.01"
              min="0"
              value={agreementAmount}
              disabled={!canEdit}
              onChange={(e) => setAgreementAmount(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Valor Retido de IPTU (R$)
            </label>
            <CurrencyInput
              type="number"
              step="0.01"
              min="0"
              value={iptuWithheldAmount}
              onChange={(e) => setIptuWithheldAmount(parseFloat(e.target.value) || 0)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Período do IPTU Retido
            </label>
            <input
              type="text"
              value={iptuPeriod}
              onChange={(e) => setIptuPeriod(e.target.value)}
              placeholder="Ex: 2023 - 2024 / Exercícios em aberto"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
            />
          </div>
        </div>

        <section aria-label="Descontos adicionais do valor do acordo" className="space-y-2 rounded-lg border border-slate-200 p-3">
          <h4 className="text-xs font-bold">Descontos do valor total do acordo judicial</h4>
          <p className="text-xs text-slate-500">Valores fixos ou percentuais sobre o valor bruto do acordo. Não repita IPTU ou honorários já informados nos campos próprios.</p>
          {agreementDiscounts.map((row,index)=><div key={row.id} className="grid gap-2 rounded border p-2 sm:grid-cols-4">
            <label className="text-xs">Descrição<input aria-label={'Descrição do desconto '+(index+1)} className="block w-full rounded border p-2" value={row.description} disabled={!canEdit} onChange={e=>updateAgreementDiscount(row.id,{description:e.target.value})}/></label>
            <label className="text-xs">Modalidade<select className="block w-full rounded border p-2" value={row.mode} disabled={!canEdit} onChange={e=>updateAgreementDiscount(row.id,{mode:e.target.value as JudicialAgreementDiscount['mode'],value:0})}><option value="fixed">Valor fixo (R$)</option><option value="percentage">Percentual (%)</option></select></label>
            <label className="text-xs">{row.mode==='fixed'?'Valor (R$)':'Percentual (%)'}{row.mode==='fixed'?<CurrencyInput type="number" step="0.01" min="0" value={row.value} disabled={!canEdit} className="block w-full rounded border p-2" onChange={e=>updateAgreementDiscount(row.id,{value:Number(e.target.value)||0})}/>:<input type="number" min="0" max="100" step="0.01" className="block w-full rounded border p-2" value={row.value} disabled={!canEdit} onChange={e=>updateAgreementDiscount(row.id,{value:Number(e.target.value)||0})}/>}</label>
            <div className="text-xs">Desconto calculado<strong className="block">{discountResult?formatBRL(discountResult.items[index].amountCents/100):'A conferir'}</strong><button type="button" disabled={!canEdit} className="rounded border px-2 py-1" onClick={()=>setAgreementDiscounts(rows=>rows.filter(item=>item.id!==row.id))}>Remover</button></div>
          </div>)}
          <button type="button" disabled={!canEdit} className="rounded border border-indigo-400 px-3 py-2 text-xs font-semibold" onClick={()=>setAgreementDiscounts(rows=>[...rows,{id:crypto.randomUUID(),description:'',mode:'fixed',value:0}])}>+ Adicionar desconto</button>
          {discountError&&<p role="alert" className="text-xs font-bold text-rose-600">{discountError}</p>}
          <div className="flex flex-wrap gap-4 text-xs"><span>Descontos adicionais: <strong>{discountResult?formatBRL(agreementDiscountTotal):'A conferir'}</strong></span><span>Subtotal após descontos: <strong>{discountResult?formatBRL(discountResult.subtotalCents/100):'A conferir'}</strong></span></div>
        </section>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {/* Imóvel possui construção */}
          <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/60">
            <Building className="w-5 h-5 text-slate-500" />
            <div className="flex-1">
              <span className="text-xs font-semibold text-slate-800 block">
                Imóvel Possui Construção?
              </span>
              <span className="text-[11px] text-slate-500">
                Benfeitorias e laudo de vistoria
              </span>
            </div>
            <SearchableSelect
              value={hasConstruction ? 'sim' : 'nao'}
              onChange={(e) => setHasConstruction(e.target.value === 'sim')}
              className="text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white"
            >
              <option value="nao">Não</option>
              <option value="sim">Sim</option>
            </SearchableSelect>
          </div>

          {/* Pagamento de IPTU no processo */}
          <div className="flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-slate-50/60">
            <DollarSign className="w-5 h-5 text-slate-500" />
            <div className="flex-1">
              <span className="text-xs font-semibold text-slate-800 block">
                Existe Pagamento de IPTU?
              </span>
              <span className="text-[11px] text-slate-500">
                Guia a ser paga pela empresa
              </span>
            </div>
            <SearchableSelect
              value={hasIptuPayment ? 'sim' : 'nao'}
              onChange={(e) => setHasIptuPayment(e.target.value === 'sim')}
              className="text-xs font-semibold px-2 py-1 rounded border border-slate-300 bg-white"
            >
              <option value="sim">Sim</option>
              <option value="nao">Não</option>
            </SearchableSelect>
          </div>

          {/* Motivo do Distrato */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Motivo do Distrato *
            </label>
            <TerminationReasonSelect value={terminationReason} disabled={!canEdit} onChange={setTerminationReason} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"/>
          </div>
        </div>

        {hasIptuPayment && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3 bg-blue-50/40 rounded-lg border border-blue-200">
            <div>
              <label className="block text-xs font-semibold text-blue-900 mb-1">
                Valor do IPTU a Pagar (R$)
              </label>
              <CurrencyInput
                type="number"
                step="0.01"
                min="0"
                value={iptuPaymentAmount}
                onChange={(e) => setIptuPaymentAmount(parseFloat(e.target.value) || 0)}
                className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-blue-900 mb-1">
                Período do IPTU a Pagar
              </label>
              <input
                type="text"
                value={iptuPaymentPeriod}
                onChange={(e) => setIptuPaymentPeriod(e.target.value)}
                placeholder="Ex: Exercício 2024 proporcional"
                className="w-full px-3 py-2 text-sm border border-blue-300 rounded-lg bg-white"
              />
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 p-4">
        <h4 className="font-semibold">Conciliação do acordo judicial</h4>
        <p className="font-semibold" style={{color:'#60a5fa'}}>Subtotal do distrato: {subtotal===undefined?'Não informado':formatBRL(subtotal)}</p>
        <p className="font-semibold" style={{color:'#94a3b8'}}>Total nominal pago: {composition?formatBRL(composition.nominalPaid):'Não informado'}</p>
        <p className="font-semibold" style={{color:'#22c55e'}}>Aditivo financeiro: {financialAddendumAmount===undefined?'Aguardando dados do distrato':formatBRL(financialAddendumAmount)}</p>
        <p className="font-semibold" style={{color:'#06b6d4'}}>Subtotal com aditivo: {composition?formatBRL(composition.baseAmount):'Não informado'}</p>
        <p className="font-semibold" style={{color:'#f472b6'}}>Indenização: {composition?formatBRL(composition.compensationAmount):'Aguardando dados do distrato'}</p>
        {composition&&composition.shortfallAmount>0&&<p role="alert">O acordo está abaixo da base nominal recomposta em {formatBRL(composition.shortfallAmount)}. Confira a composição; nenhum valor do acordo será alterado automaticamente.</p>}
        {subtotal!==undefined&&cents(subtotal)>cents(agreementAmount)&&<p role="alert">Acordo inferior ao subtotal do distrato: {formatBRL((cents(subtotal)-cents(agreementAmount))/100)}.</p>}
        {agreementDiscounts.length>0&&<p>Descontos adicionais do acordo: <strong>{discountResult?formatBRL(agreementDiscountTotal):'A conferir'}</strong></p>}
        <p className="font-bold" style={{color:'#eab308'}}>Total a distribuir após retenções: {formatBRL(distributableCents/100)}</p>
        <label className="block text-sm font-semibold">Destinação do montante
          <select className="block w-full rounded border p-2" disabled={!canEdit} value={!includedFees&&hasLawyerFees?'outside':!hasLawyerFees?'client':allocatedLawyerCents===distributableCents&&distributableCents>0?'lawyer':'both'} onChange={e=>{if(e.target.value==='outside'){setIncludedFees(false);setHasLawyerFees(true);}else selectAllocation(e.target.value);}}>
            <option value="client">Somente titular</option><option value="lawyer">Somente advogado</option><option value="both">Titular e advogado — mesmo montante</option><option value="outside">Titular e honorários adicionais fora do acordo</option>
          </select>
        </label>
        {hasLawyerFees&&<label className="block text-sm">Valor destinado ao advogado (R$)
          <CurrencyInput className="block w-full rounded border p-2" type="number" min="0" max={includedFees?distributableCents/100:undefined} step="0.01" disabled={!canEdit} value={lawyerFeesAmount} onChange={e=>setLawyerFeesAmount(Math.max(0,Number(e.target.value)||0))}/>
        </label>}
        <p>Valor destinado ao titular: <strong>{formatBRL(netAmountToReceive)}</strong></p>
        <p>Valor destinado ao advogado: <strong>{formatBRL(allocatedLawyerCents/100)}</strong></p>
        <p>Total a pagar aos beneficiários: <strong>{formatBRL(globalPayableCents/100)}</strong></p>
        {includedFees&&allocatedLawyerCents>distributableCents&&<p role="alert">O valor do advogado supera o saldo disponível do acordo.</p>}
        <p>Saldo global não distribuído nas parcelas: <strong>{formatBRL((globalPayableCents-sumRows(applicantCalc.schedule)-sumRows(lawyerCalc.schedule))/100)}</strong></p>
      </div>
      </div>
      {/* Parcelamento do Requerente & Simulação */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              Cronograma de Parcelamento do Requerente (Titular)
            </h4>
            <p className="text-xs text-slate-500">
              Calculado automaticamente do valor líquido (
              <strong>{formatBRL(netAmountToReceive)}</strong>). A última parcela absorve os centavos residuais caso a conta não dê exata.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block font-semibold">
                Parcela Base
              </span>
              <span className="text-sm font-bold text-emerald-700">
                {formatBRL(applicantCalc.baseInstallmentAmount)}
              </span>
            </div>
            {applicantCalc.baseInstallmentAmount !== applicantCalc.lastInstallmentAmount && (
              <div className="text-right border-l border-slate-200 pl-3">
                <span className="text-[10px] uppercase tracking-wider text-indigo-500 block font-semibold">
                  Última Parcela (Ajustada)
                </span>
                <span className="text-sm font-bold text-indigo-700">
                  {formatBRL(applicantCalc.lastInstallmentAmount)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Inputs de Controle do Requerente */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quantidade de Parcelas do Requerente *
            </label>
            <input
              type="number"
              min="1"
              max="120"
              disabled={!canEdit}
              value={manualApplicant&&applicantRows.length?applicantRows.length:installmentsCount}
              onChange={(e) => applicantEditor.changeCount(Math.max(1,Math.min(120,parseInt(e.target.value)||1)))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Vencimento da 1ª Parcela *
            </label>
            <input
              type="date"
              disabled={!canEdit}
              value={manualApplicant&&applicantRows.length?applicantRows[0].dueDate:firstDueDate}
              onChange={(e) => applicantEditor.changeFirstDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
            />
          </div>
        </div>

        {netAmountToReceive>0&&applicantEditor.toolbar}
        {/* Tabela de Simulação das Parcelas do Requerente */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Simulação das Parcelas Subsequentes ({applicantCalc.schedule.length} parcelas)
            </span>
            <span className="text-xs text-slate-500">
              Soma total conferida:{' '}
              <strong className="text-emerald-700">
                {formatBRL(
                  applicantCalc.schedule.reduce((acc, p) => acc + p.amount, 0)
                )}
              </strong>
            </span>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden max-h-64 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold sticky top-0 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Nº Parcela</th>
                  <th className="py-2.5 px-3">Vencimento</th>
                  <th className="py-2.5 px-3">Valor da Parcela</th>
                  <th className="py-2.5 px-3">Beneficiário</th>
                  <th className="py-2.5 px-3">Observação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {applicantCalc.schedule.map((inst, idx) => {
                  const isLast = idx === applicantCalc.schedule.length - 1;
                  const hasAdjustment =
                    isLast && inst.amount !== applicantCalc.baseInstallmentAmount;

                  return (
                    <tr
                      key={inst.number}
                      className={isLast ? 'bg-indigo-50/40 font-medium' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2 px-3 text-slate-700">
                        <span className="inline-block w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-center leading-6 text-[11px] mr-1">
                          {inst.number}
                        </span>
                        Parcela {inst.number} de {applicantCalc.schedule.length}
                      </td>
                      <td className="py-2 px-3 text-slate-800 font-medium">
                        {applicantEditor.dateCell(inst,idx)}
                      </td>
                      <td className="py-2 px-3 text-emerald-700 font-bold">
                        {applicantEditor.amountCell(inst,idx)}
                      </td>
                      <td className="py-2 px-3 text-slate-600">Requerente (Titular)</td>
                      <td className="py-2 px-3">
                        {hasAdjustment ? (
                          <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
                            Ajuste residual (+ centavos)
                          </span>
                        ) : isLast ? (
                          <span className="text-[10px] text-slate-500">Última parcela</span>
                        ) : idx === 0 ? (
                          <span className="text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                            Primeiro vencimento
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">Regular mensal</span>
                        )}
                        {applicantEditor.actions(inst,idx)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Parcelamento e Honorários do Advogado */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-3">
            <Briefcase className="w-5 h-5 text-indigo-600" />
            <div>
              <h4 className="text-sm font-bold text-slate-800">
                Honorários Advocatícios & Parcelamento do Patrono
              </h4>
              <p className="text-xs text-slate-500">
                Definição de honorários sucumbenciais ou contratuais com geração do cronograma de parcelas.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-700">
              Haverá pagamento ao advogado?
            </label>
            <button
              type="button"
              onClick={() => setHasLawyerFees(!hasLawyerFees)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                hasLawyerFees ? 'bg-indigo-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  hasLawyerFees ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="text-xs font-bold text-slate-700 ml-1">
              {hasLawyerFees ? 'SIM' : 'NÃO'}
            </span>
          </div>
        </div>

        {hasLawyerFees ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valor dos Honorários (R$) *
                </label>
                <CurrencyInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={lawyerFeesAmount}
                  onChange={(e) => setLawyerFeesAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Quantidade de Parcelas do Advogado *
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  disabled={!canEdit}
                  value={manualLawyer&&lawyerRows.length?lawyerRows.length:lawyerInstallmentsCount}
                  onChange={(e) => lawyerEditor.changeCount(Math.max(1,Math.min(60,parseInt(e.target.value)||1)))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Vencimento da 1ª Parcela do Advogado *
                </label>
                <input
                  type="date"
                  disabled={!canEdit}
                  value={manualLawyer&&lawyerRows.length?lawyerRows[0].dueDate:lawyerFirstDueDate}
                  onChange={(e) => lawyerEditor.changeFirstDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>
            </div>

            {lawyerFeesAmount>0&&lawyerEditor.toolbar}
            {/* Simulação Advogado */}
            {lawyerCalc.schedule.length > 0 && (
              <div className="mt-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Simulação das Parcelas do Advogado ({lawyerCalc.schedule.length} parcelas)
                  </span>
                  <span className="text-xs text-slate-500">
                    Total honorários:{' '}
                    <strong className="text-indigo-700">{formatBRL(lawyerFeesAmount)}</strong>
                  </span>
                </div>

                <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Parcela</th>
                        <th className="py-2 px-3">Vencimento</th>
                        <th className="py-2 px-3">Valor da Parcela</th>
                        <th className="py-2 px-3">Beneficiário</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lawyerCalc.schedule.map((inst, idx) => {
                        const isLast = idx === lawyerCalc.schedule.length - 1;
                        return (
                          <tr key={inst.number} className={isLast ? 'bg-indigo-50/30' : ''}>
                            <td className="py-2 px-3 font-medium text-slate-800">
                              {inst.number}ª Parcela
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              {lawyerEditor.dateCell(inst,idx)}
                            </td>
                            <td className="py-2 px-3 font-bold text-indigo-700">
                              {lawyerEditor.amountCell(inst,idx)}
                            </td>
                            <td className="py-2 px-3 text-slate-600">Patrono / Advogado</td>
                            <td className="py-2 px-3">
                              {isLast && inst.amount !== lawyerCalc.baseInstallmentAmount ? (
                                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded">
                                  Ajuste final
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-400">Pendente</span>
                              )}
                              {lawyerEditor.actions(inst,idx)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
            Não há honorários destacados fora do acordo para este processo. Todo o valor transacionado segue na conta principal do requerente.
          </div>
        )}
      </div>

      {/* Seções de Aditivo Contratual e Indenização */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Aditivo */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <FileText className="w-4 h-4 text-purple-600" />
              Tela de Aditivo Contratual
            </h4>
            <div className="flex items-center gap-1.5">
              <input
                type="checkbox"
                id="hasAddendumCheck"
                checked={hasAddendum}
                onChange={(e) => setHasAddendum(e.target.checked)}
                className="rounded text-purple-600 focus:ring-purple-500 h-4 w-4"
              />
              <label htmlFor="hasAddendumCheck" className="text-xs font-semibold text-slate-700">
                Possui Aditivo
              </label>
            </div>
          </div>

          {hasAddendum ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Número do Aditivo
                  </label>
                  <input
                    type="text"
                    value={addendumNumber}
                    onChange={(e) => setAddendumNumber(e.target.value)}
                    placeholder="Ex: ADIT-01/2026"
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Data do Aditivo
                  </label>
                  <input
                    type="date"
                    value={addendumDate}
                    onChange={(e) => setAddendumDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cláusulas / Observações do Aditivo
                </label>
                <textarea
                  rows={2}
                  value={addendumNotes}
                  onChange={(e) => setAddendumNotes(e.target.value)}
                  placeholder="Resumo das cláusulas adicionadas ou alteradas no contrato..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-2">
              Sem termo aditivo formalizado para este processo.
            </p>
          )}
        </div>

        {/* Indenização */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-rose-600" />
              Tela de Indenização
            </h4>
            <div className="flex items-center gap-1.5">
              <input
                type="checkbox"
                id="hasCompensationCheck"
                checked={hasCompensation}
                disabled
                className="rounded text-rose-600 focus:ring-rose-500 h-4 w-4"
              />
              <label htmlFor="hasCompensationCheck" className="text-xs font-semibold text-slate-700">
                Possui indenização calculada
              </label>
            </div>
          </div>

          {hasCompensation ? (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Valor da Indenização (R$)
                </label>
                <CurrencyInput
                  type="number"
                  step="0.01"
                  min="0"
                  value={compensationAmount}
                  readOnly
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg font-bold text-rose-700"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Justificativa / Natureza da Indenização
                </label>
                <textarea
                  rows={2}
                  value={compensationNotes}
                  onChange={(e) => setCompensationNotes(e.target.value)}
                  placeholder="Ex: Danos morais/materiais reconhecidos no acordo..."
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-2">
              {composition?'Não há diferença positiva a classificar como indenização.':'Informe os valores do distrato para calcular a indenização.'}
            </p>
          )}
        </div>
      </div>

      {/* Sublote & Dados Bancários para Processo de Pagamento / Tesouraria */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h4 className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Building className="w-4 h-4 text-indigo-600" />
            Sublote & Dados Bancários para Processo de Pagamento
          </h4>
          <span className="text-xs text-slate-500">
            Utilizados na geração do Comentário do Processo de Pagamento
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Referência do Acordo (Texto)
            </label>
            <SearchableSelect
              value={agreementReferenceType}
              onChange={(e) => setAgreementReferenceType(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-semibold"
            >
              <option value="ACORDO JUDICIAL">REF ACORDO JUDICIAL</option>
              <option value="ACORDO EXTRAJUDICIAL">REF ACORDO EXTRAJUDICIAL</option>
              <option value="DISTRATO">REF DISTRATO</option>
              <option value="DISTRATO JUDICIAL">REF DISTRATO JUDICIAL</option>
            </SearchableSelect>
            <span className="text-[10px] text-slate-400">Classificação no comentário de pagamento</span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sublote / Etapa (Identificador)
            </label>
            <input
              type="text"
              value={sublote}
              onChange={(e) => setSublote(e.target.value)}
              placeholder="Ex: L6"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-bold uppercase"
            />
            <span className="text-[10px] text-slate-400">Ex: L6, A5</span>
          </div>
        </div>

        {/* Bloco 1: Dados do Requerente */}
        <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
          <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
            Dados Bancários do Requerente / Titular (Beneficiário Principal)
          </h5>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="block text-slate-600 mb-1 font-semibold">Nome do Titular *</label>
              <input
                type="text"
                value={clientBeneficiary}
                onChange={(e) => setClientBeneficiary(e.target.value)}
                placeholder="Nome completo do cliente"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-medium"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1 font-semibold">CPF / CNPJ *</label>
              <CpfCnpjInput aria-label="CPF ou CNPJ do beneficiário"
                value={clientCpf}
                onValueChange={setClientCpf}
                placeholder="000.000.000-00"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Banco (Nome e Código)</label>
              <input
                type="text"
                value={clientBank}
                onChange={(e) => setClientBank(e.target.value)}
                placeholder="Ex: Banco C6 S.A. (336)"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
              />
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Agência / Conta</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={clientAgency}
                  onChange={(e) => setClientAgency(e.target.value)}
                  placeholder="Agência"
                  className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                />
                <input
                  type="text"
                  value={clientAccount}
                  onChange={(e) => setClientAccount(e.target.value)}
                  placeholder="Conta"
                  className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Chave PIX</label>
              <input
                type="text"
                value={clientPix}
                onChange={(e) => setClientPix(e.target.value)}
                placeholder="Chave PIX ou CPF"
                className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs font-mono"
              />
            </div>
          </div>
        </div>

        {/* Bloco 2: Advogado / Honorários (Opcional) */}
        <div className="p-4 bg-indigo-50/50 rounded-lg border border-indigo-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-indigo-900 uppercase tracking-wide flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-indigo-700" />
              Dados Bancários do Advogado (Honorários)
            </h5>
            <label className="inline-flex items-center gap-1.5 text-xs text-indigo-950 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={hasLawyerFees}
                onChange={(e) => setHasLawyerFees(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              Incluir Advogado no Processo / Pagamento
            </label>
          </div>

          {hasLawyerFees && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs pt-1">
              <div className="lg:col-span-2">
                <label className="block text-slate-600 mb-1 font-semibold">Nome do Advogado *</label>
                <input
                  type="text"
                  value={lawyerBeneficiary}
                  onChange={(e) => setLawyerBeneficiary(e.target.value)}
                  placeholder="Nome do advogado ou sociedade"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">CPF / OAB / PIX</label>
                <input
                  type="text"
                  value={lawyerPix}
                  onChange={(e) => {
                    setLawyerPix(e.target.value);
                    if (!lawyerCpf) setLawyerCpf(e.target.value);
                  }}
                  placeholder="CPF ou Chave PIX"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Banco (com Código)</label>
                <input
                  type="text"
                  value={lawyerBank}
                  onChange={(e) => setLawyerBank(e.target.value)}
                  placeholder="Ex: BANCO C6 S.A. (336)"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Agência / Conta</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={lawyerAgency}
                    onChange={(e) => setLawyerAgency(e.target.value)}
                    placeholder="Agência"
                    className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={lawyerAccount}
                    onChange={(e) => setLawyerAccount(e.target.value)}
                    placeholder="Conta"
                    className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Detalhamento Parcelas</label>
                <input
                  type="text"
                  value={lawyerInstallmentsSummary}
                  onChange={(e) => setLawyerInstallmentsSummary(e.target.value)}
                  placeholder="Ex: PARC. 1: 10/10/2026 DE 4.872,48..."
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white text-xs font-mono"
                />
              </div>
            </div>
          )}
        </div>

        {/* Bloco 3: 2º Favorecido Adicional (Opcional) */}
        <div className="p-4 bg-emerald-50/50 rounded-lg border border-emerald-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-emerald-900 uppercase tracking-wide flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-emerald-700" />
              Transferência Bancária Adicional / 2º Favorecido
            </h5>
            <label className="inline-flex items-center gap-1.5 text-xs text-emerald-950 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={hasSecondBeneficiary}
                onChange={(e) => setHasSecondBeneficiary(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              Habilitar 2º Favorecido / Transferência Direta
            </label>
          </div>

          {hasSecondBeneficiary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs pt-1">
              <div className="lg:col-span-2">
                <label className="block text-slate-600 mb-1 font-semibold">Favorecido Secundário *</label>
                <input
                  type="text"
                  value={secondBeneficiary}
                  onChange={(e) => setSecondBeneficiary(e.target.value)}
                  placeholder="Nome do favorecido final"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Modalidade</label>
                <SearchableSelect
                  value={secondPaymentMethod}
                  onChange={(e) => setSecondPaymentMethod(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-semibold"
                >
                  <option value="TRANSFERÊNCIA BANCÁRIA">TRANSFERÊNCIA BANCÁRIA</option>
                  <option value="PIX">PIX</option>
                  <option value="TED">TED</option>
                </SearchableSelect>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Banco</label>
                <input
                  type="text"
                  value={secondBank}
                  onChange={(e) => setSecondBank(e.target.value)}
                  placeholder="Ex: BANCO INTER"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                />
              </div>
              <div>
                <label className="block text-slate-600 mb-1">Agência / Conta</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={secondAgency}
                    onChange={(e) => setSecondAgency(e.target.value)}
                    placeholder="Agência"
                    className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                  />
                  <input
                    type="text"
                    value={secondAccount}
                    onChange={(e) => setSecondAccount(e.target.value)}
                    placeholder="Conta"
                    className="w-1/2 px-2 py-1.5 border border-slate-300 rounded-md bg-white text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-slate-600 mb-1">CPF / PIX</label>
                <input
                  type="text"
                  value={secondPix}
                  onChange={(e) => {
                    setSecondPix(e.target.value);
                    if (!secondCpf) setSecondCpf(e.target.value);
                  }}
                  placeholder="CPF ou Chave PIX"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-md bg-white font-mono"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Card do Comentário Oficial Gerado */}
      <ProcessStandardCommentCard
        task={{
          ...task,
          terminationReason,
          sublote,
          agreementData: {
            ...task.agreementData,
            agreementAmount,
            agreementDiscounts,agreementDiscountTotal,
      ...(financialAddendumAmount===undefined?{}:{financialAddendumAmount}),
      lawyerFeesIncludedInAgreement:includedFees,
      manualApplicantSchedule:manualApplicant,
      manualLawyerSchedule:manualLawyer,
            iptuWithheldAmount,
            iptuPeriod,
            netAmountToReceive,
            installmentsCount:applicantCalc.schedule.length,
            installmentAmount: applicantCalc.baseInstallmentAmount,
            lastInstallmentAmount: applicantCalc.lastInstallmentAmount,
            firstDueDate:applicantCalc.schedule[0]?.dueDate||firstDueDate,
            applicantInstallments: applicantCalc.schedule,
            hasLawyerFeesOutsideAgreement: hasLawyerFees&&!includedFees,
            lawyerFeesAmount: hasLawyerFees ? lawyerFeesAmount : 0,
            lawyerInstallmentsCount: hasLawyerFees ? lawyerCalc.schedule.length : 0,
            lawyerInstallmentAmount: lawyerCalc.baseInstallmentAmount,
            lawyerLastInstallmentAmount: lawyerCalc.lastInstallmentAmount,
            lawyerFirstDueDate: hasLawyerFees ? (lawyerCalc.schedule[0]?.dueDate||lawyerFirstDueDate) : undefined,
            lawyerInstallments: hasLawyerFees?lawyerCalc.schedule:[],
            hasConstruction,
            hasIptuPayment,
            iptuPaymentAmount: hasIptuPayment ? iptuPaymentAmount : 0,
            iptuPaymentPeriod: hasIptuPayment ? iptuPaymentPeriod : '',
            terminationReason,
            hasAddendum,
            addendumNumber,
            addendumDate,
            addendumNotes,
            hasCompensation,
            compensationAmount: hasCompensation ? compensationAmount : 0,
            compensationNotes,
            sublote,
            agreementReferenceType,
            hasSecondBeneficiary,
            clientBankDetails: {
              beneficiaryName: clientBeneficiary,
              cpfCnpj: clientCpf,
              bankName: clientBank,
              bankCode: clientBankCode,
              agency: clientAgency,
              accountNumber: clientAccount,
              pixKey: clientPix,
            },
            lawyerBankDetails: (hasLawyerFees && lawyerBeneficiary.trim().length > 0)
              ? {
                  beneficiaryName: lawyerBeneficiary,
                  cpfCnpj: lawyerCpf,
                  bankName: lawyerBank,
                  bankCode: lawyerBankCode,
                  agency: lawyerAgency,
                  accountNumber: lawyerAccount,
                  pixKey: lawyerPix,
                  installmentsSummary: lawyerInstallmentsSummary,
                }
              : undefined,
            secondBeneficiaryBankDetails: (hasSecondBeneficiary && secondBeneficiary.trim().length > 0)
              ? {
                  beneficiaryName: secondBeneficiary,
                  cpfCnpj: secondCpf,
                  bankName: secondBank,
                  agency: secondAgency,
                  accountNumber: secondAccount,
                  pixKey: secondPix,
                  paymentMethodType: secondPaymentMethod,
                }
              : undefined,
          },
        }}
        onInsertCommentIntoTask={onInsertCommentIntoTask}
        currentUser={commentEditorUser} onSaveCustomComment={onSaveCustomComment}
      />
    </div>
  );
};
