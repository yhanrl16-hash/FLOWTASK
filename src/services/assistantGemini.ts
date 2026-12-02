import {getFunctions,httpsCallable} from 'firebase/functions';
import {auth} from './googleAuth';

type GeminiAnswer={answer:string;model:string};
export async function askAssistantGemini(question:string):Promise<GeminiAnswer>{
 const user=auth.currentUser;
 if(!user)throw Error('Entre novamente no FLOWTASK.');
 const callable=httpsCallable<{question:string;confirmedNoSensitiveData:boolean},GeminiAnswer>(getFunctions(auth.app),'assistantGemini',{timeout:40000});
 try{
  const {data}=await callable({question,confirmedNoSensitiveData:true});
  if(auth.currentUser!==user)throw Error('A sessão mudou. Tente novamente.');
  if(typeof data?.answer!=='string'||!data.answer.trim()||typeof data.model!=='string')throw Error('Resposta Gemini inválida.');
  return data;
 }catch(error){
  if(auth.currentUser!==user)throw Error('A sessão mudou. Tente novamente.');
  const code=(error as {code?:string})?.code;
  if(code==='functions/not-found'||code==='functions/internal')throw Error('Confira a publicação da função assistantGemini e a configuração do secret GEMINI_API_KEY.');
  if(code==='functions/deadline-exceeded')throw Error('O Gemini excedeu o tempo de resposta.');
  throw error;
 }
}
