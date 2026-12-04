import React,{createContext,useContext} from 'react';
import type {WorkflowParticipant} from '../utils/workflowParticipants';
import type {AssigneeDirectoryEntry} from '../utils/processAssigneeRouting';

export type PersonDirectoryState={participants:WorkflowParticipant[];directory:AssigneeDirectoryEntry[];ready:boolean;error:string;refresh:()=>Promise<void>};
const PersonDirectoryContext=createContext<PersonDirectoryState|null>(null);
export const PersonDirectoryProvider=PersonDirectoryContext.Provider;
/** A single authenticated workspace owns the confirmed Firestore directory. */
export function usePersonDirectory(){return useContext(PersonDirectoryContext);}
