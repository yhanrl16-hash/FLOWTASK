/**
 * FLOWTASK username login uses an internal, non-deliverable Firebase Auth email.
 * Users never provide a personal email for this method; the administrator provisions
 * the identity on the server. Never use the internal domain to deliver messages.
 */
export const USERNAME_LOGIN_DOMAIN='login.flowtask.invalid';
export function normalizeUsername(value:string){
 return value.trim().toLowerCase();
}
export function validUsername(value:string){
 return /^[a-z][a-z0-9_-]{3,31}$/.test(value);
}
export function usernameAuthEmail(input:string){
 const username=normalizeUsername(input);
 if(!validUsername(username))throw Error('Usuário inválido. Use 4 a 32 caracteres: letras sem acentos, números, _ ou -, começando por letra.');
 return `ftu-${username}@${USERNAME_LOGIN_DOMAIN}`;
}
export function usernameFromAuthEmail(email:string|null|undefined):string|null{
 const match=/^ftu-([a-z][a-z0-9_-]{3,31})@login\.flowtask\.invalid$/.exec((email||'').toLowerCase());
 return match?match[1]:null;
}
export function strongUsernamePassword(password:string):boolean{
 return password.length>=12&&password.length<=128&&/[a-z]/.test(password)&&/[A-Z]/.test(password)&&/[0-9]/.test(password)&&/[^A-Za-z0-9]/.test(password);
}
