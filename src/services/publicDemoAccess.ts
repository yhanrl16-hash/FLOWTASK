import {doc,onSnapshot,setDoc} from 'firebase/firestore';
import {accessDb} from './accountAccess';
const ref=doc(accessDb,'flowtaskPublicConfig','access');
export const watchPublicDemo=(next:(enabled:boolean)=>void,fail:(error:Error)=>void)=>onSnapshot(ref,s=>next(s.exists()&&s.data().demoEnabled===true),fail);
export const savePublicDemo=(demoEnabled:boolean)=>setDoc(ref,{demoEnabled,updatedAt:new Date().toISOString()});
