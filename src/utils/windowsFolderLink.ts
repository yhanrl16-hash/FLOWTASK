/** A página HTTPS não consegue abrir caminhos locais diretamente.
 * O protocolo flowtask-folder requer um aplicativo auxiliar instalado e autorizado no Windows.
 */
export function normalizeWindowsFolderPath(input:string):string|null {
 const value=input.trim().replace(/^["']|["']$/g,'');
 if(value.length>1000||/[\u0000-\u001f]/.test(value))return null;
 if(!/^(?:[A-Za-z]:\\|\\\\[^\\]+\\[^\\]+(?:\\|$))/.test(value))return null;
 if(/[<>|"*?]/.test(value.replace(/^[A-Za-z]:/,'').replace(/^\\\\/,'').replace(/\\/g,'')))return null;
 return value;
}
export function folderProtocolUrl(path:string):string|null {
 const valid=normalizeWindowsFolderPath(path);
 return valid?'flowtask-folder://open?path='+encodeURIComponent(valid):null;
}
