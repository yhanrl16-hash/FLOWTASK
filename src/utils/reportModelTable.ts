import type jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {ReportModel} from './reportModelPreferences';
const models=new WeakMap<jsPDF,ReportModel>();
export function attachReportModel(doc:jsPDF,model:ReportModel){models.set(doc,model);}
/** Keep every exporter callback, column and semantic color. Only explicit presentation overrides apply. */
export function reportAutoTable(doc:jsPDF,options:Parameters<typeof autoTable>[1]){
 const model=models.get(doc);
 if(!model||(model.tableFontSize===null&&model.tablePadding===null))return autoTable(doc,options);
 const previous=options.didParseCell;
 return autoTable(doc,{...options,didParseCell:data=>{
  if(model.tableFontSize!==null)data.cell.styles.fontSize=model.tableFontSize;
  if(model.tablePadding!==null)data.cell.styles.cellPadding=model.tablePadding;
  previous?.(data);
 }});
}
