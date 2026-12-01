import {auth} from './googleAuth';

const workerBase='https://flowtask-calendar-api.yhanrl16.workers.dev';
export async function workerCall<T>(path:string):Promise<{data:T}>{
 const user=auth.currentUser;if(!user)throw Error('Entre novamente no FLOWTASK.');
 const token=await user.getIdToken();
 let response:Response;
 try{response=await fetch(workerBase+'/api/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:'{}'});}catch{throw Error('Worker Google Calendar indisponível. Confira a publicação no Cloudflare.');}
 const data=await response.json().catch(()=>null);
 if(auth.currentUser!==user)throw Error('A sessão mudou. Tente novamente.');
 if(!response.ok||!data)throw Error(data?.message||'Worker Google Calendar retornou HTTP '+response.status+'.');
 return {data:data as T};
}
