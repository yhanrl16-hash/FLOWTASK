import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
const ref=doc(accessDb,'flowtaskPublicConfig','access');
export function watchPublicDemo(next:(enabled:boolean)=>void,fail:(error:Error)=>void){
 return onSnapshot(ref,s=>next(s.exists()&&s.data().publicDemoEnabled===true),fail);
}
export async function savePublicDemo(enabled:boolean){
 await setDoc(ref,{publicDemoEnabled:enabled,updatedAt:new Date().toISOString()});
}
