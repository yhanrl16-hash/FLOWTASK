/**
 * Consultar a configuração de responsáveis não é uma operação de autorização
 * para editar processos. A permissão do processo continua validada separadamente
 * no aplicativo e no serviço de dados.
 */
export const ASSIGNEE_CONFIG_UNAVAILABLE_NOTICE =
 'A configuração de responsáveis está indisponível. A operação mantém o responsável atual. Um administrador deve conferir as regras de leitura do Firestore.';

export function isAssigneeConfigPending(ready:boolean,error:string):boolean {
 return !ready && !error.trim();
}

export function isAssigneeConfigUnavailable(ready:boolean,error:string):boolean {
 return !ready && Boolean(error.trim());
}
