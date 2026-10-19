import type {jsPDF} from 'jspdf';
export type ExportFile={url:string;name:string;type:string};
let latest:ExportFile|null=null;
const listeners=new Set<(file:ExportFile|null)=>void>();
export const getExportFile=()=>latest;
export const subscribeExportFile=(listener:(file:ExportFile|null)=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener);};};
export function clearExportFile(){if(latest)URL.revokeObjectURL(latest.url);latest=null;listeners.forEach(listener=>listener(null));}
export function downloadExport(blob:Blob,name:string){
 const url=URL.createObjectURL(blob);
 if(latest)URL.revokeObjectURL(latest.url);
 latest={url,name:name.replace(/[\\/:*?"<>|]/g,'_'),type:blob.type};
 listeners.forEach(listener=>listener(latest));
 // Mantém o Blob acessível pelo link manual; não revoga antes do download terminar.
 const link=document.createElement('a');link.href=url;link.download=latest.name;link.rel='noopener';
 try{document.body.appendChild(link);link.click();}catch(error){console.warn('Use o link direto para baixar o arquivo preparado.',error);}finally{link.remove();}
 return latest;
}
export function downloadPdf(doc:jsPDF,name:string){return downloadExport(doc.output('blob'),name);}
