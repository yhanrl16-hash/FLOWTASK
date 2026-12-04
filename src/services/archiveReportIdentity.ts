import {collection,doc,documentId,getDocFromServer,getDocsFromServer,query,where} from 'firebase/firestore';
import {accessDb} from './accountAccess';
import {readProcessAssigneeRulesFromServer} from './processAssigneeSettings';
import {buildAssigneeDirectory} from '../utils/processAssigneeRouting';
import {resolveArchiveReportSignatures,type ArchiveReportSignatures,type ArchiveReportSelection} from '../utils/archiveReport';
import type {WorkflowParticipant} from '../utils/workflowParticipants';
import {readWorkflowParticipantFromServer} from './workflowParticipants';
import type {AccountProfile} from './accessPolicy';
import type {ProcessTask} from '../types';

/** Releitura dos cadastros oficiais no momento da emissão; não usa cache offline. */
export async function readArchiveReportSignatures(tasks:ProcessTask[],issuerId:string,selection:ArchiveReportSelection={}):Promise<ArchiveReportSignatures>{
 const rules=await readProcessAssigneeRulesFromServer();
 const categories=[...new Set(tasks.map(task=>task.category))];
 const ids=[...new Set(categories.flatMap(category=>[selection.senderId||rules.byFunction?.[category]?.entrega,selection.receiverId||rules.byFunction?.[category]?.arquivo]).filter((id):id is string=>Boolean(id)))];
 const participantIds=ids.filter(id=>id.startsWith('participant:')).map(id=>id.slice('participant:'.length));
 const accountIds=ids.filter(id=>!id.startsWith('participant:')&&id!==issuerId);
 const issuerSnapshot=await getDocFromServer(doc(accessDb,'flowtaskAccounts',issuerId));
 if(!issuerSnapshot.exists())throw Error('Cadastro do emissor indisponível. Não foi possível confirmar os dados do relatório.');
 const issuer=issuerSnapshot.data() as AccountProfile;
 if(!issuer.active)throw Error('Cadastro do emissor inativo.');
 const [accountSnapshot,participantSnapshots]=await Promise.all([
  accountIds.length?getDocsFromServer(query(collection(accessDb,'flowtaskAccounts'),where('active','==',true),where(documentId(),'in',accountIds))):Promise.resolve(null),
  Promise.all(participantIds.map(readWorkflowParticipantFromServer)),
 ]);
 const accounts=[issuer,...(accountSnapshot?.docs.map(snapshot=>snapshot.data() as AccountProfile)||[])];
 const participants=participantSnapshots.filter((participant):participant is WorkflowParticipant=>participant!==undefined);
 return resolveArchiveReportSignatures(tasks,rules,buildAssigneeDirectory(accounts,participants),{name:issuer.name,jobTitle:issuer.jobTitle},selection);
}
