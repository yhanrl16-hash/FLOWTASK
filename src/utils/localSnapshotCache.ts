/**
 * Cópia auxiliar do estado compartilhado. A quota e indisponibilidade do
 * navegador não devem derrubar a interface nem modificar o banco remoto.
 * setItem é atômico: uma falha preserva o valor anteriormente armazenado.
 * Não remover chaves, não reduzir snapshots nem apagar o backup para abrir espaço.
 */
export function writeLocalSnapshot(
  openStorage:()=>Pick<Storage,'getItem'|'setItem'>,
  key:string,
  data:unknown,
  preserveExisting=false,
):boolean {
  try{
    const storage=openStorage();
    const previous=storage.getItem(key);
    if(preserveExisting&&previous!==null)return true;
    const serialized=JSON.stringify(data);
    if(serialized===undefined)return false;
    if(previous!==serialized)storage.setItem(key,serialized);
    return true;
  }catch{
    return false;
  }
}
