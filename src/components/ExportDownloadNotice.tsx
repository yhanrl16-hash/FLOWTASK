import React,{useEffect,useState} from 'react';
import {getExportFile,subscribeExportFile,clearExportFile} from '../utils/exportDownload';
import {Download,X,ExternalLink} from 'lucide-react';
export function ExportDownloadNotice(){
 const [file,setFile]=useState(getExportFile);
 useEffect(()=>subscribeExportFile(setFile),[]);
 if(!file)return null;
 return <aside aria-label="Arquivo de relatório disponível" className="fixed bottom-4 left-20 right-4 z-[110] max-w-xl rounded-xl border border-blue-200 bg-white p-4 text-slate-900 shadow-xl lg:left-64"><div className="flex items-start justify-between gap-3"><div><p role="status" className="text-sm font-bold text-blue-950">Relatório pronto</p><p className="mt-1 break-all text-xs text-slate-500">{file.name}</p></div><button type="button" aria-label="Fechar aviso de exportação" onClick={clearExportFile} className="rounded p-1 hover:bg-slate-100"><X className="h-4 w-4"/></button></div><p className="mt-2 text-xs text-slate-600">Se o download não iniciou, use o link abaixo.</p><div className="mt-3 flex flex-wrap gap-3"><a href={file.url} download={file.name} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-3 py-2 text-xs font-bold text-white"><Download className="h-4 w-4"/>Baixar arquivo</a>{file.type==='application/pdf'&&<a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-blue-300 px-3 py-2 text-xs font-bold text-blue-700"><ExternalLink className="h-4 w-4"/>Abrir PDF</a>}</div></aside>;
}
