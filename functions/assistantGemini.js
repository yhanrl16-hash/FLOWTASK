const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {defineSecret,defineString}=require("firebase-functions/params");
const admin=require("firebase-admin");
const {validateGeminiQuestion,extractGeminiAnswer,buildGeminiRequest,parseGeminiIntent}=require("./assistantGeminiCore.cjs");
const key=defineSecret("GEMINI_API_KEY");
const model=defineString("GEMINI_ASSISTANT_MODEL",{default:"gemini-3.8-flash"});
const fail=(code,message)=>{throw new HttpsError(code,message);};
exports.assistantGemini=onCall({secrets:[key],timeoutSeconds:45,maxInstances:3},async request=>{
 const auth=request.auth;
 if(!auth?.uid||auth.token.email_verified!==true||auth.token.ft_password_change_required===true)
  fail("unauthenticated","Entre novamente com uma conta verificada.");
 const db=admin.firestore();
 const profile=(await db.collection("flowtaskAccounts").doc(auth.uid).get()).data();
 if(profile?.active!==true||profile.email!==String(auth.token.email||"").trim().toLowerCase()||typeof profile.departmentId!=="string"||!profile.departmentId||profile.departmentId.includes("/"))
  fail("permission-denied","Conta FLOWTASK inativa ou não autorizada.");
 const [department,policy]=await Promise.all([
  db.collection("flowtaskDepartments").doc(profile.departmentId).get(),
  db.collection("flowtaskPolicyAcceptances").doc(auth.uid+"_2026-10-22-01").get()
 ]);
 if(department.data()?.active!==true||!policy.exists)fail("permission-denied","Departamento inativo ou políticas não confirmadas.");
 const issue=validateGeminiQuestion(request.data);
 if(issue)fail("invalid-argument",issue);
 const apiKey=key.value().trim(),modelName=model.value().trim();
 if(!apiKey||!/^gemini-[a-z0-9.-]+$/.test(modelName))fail("failed-precondition","Configure a chave e o modelo Gemini no backend.");
 // Server-owned counters: no prompts or responses stored here.
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 const ref=db.collection("flowtaskAssistantGeminiQuota").doc(auth.uid);
 await db.runTransaction(async tx=>{
  const current=(await tx.get(ref)).data()||{};
  const used=current.day===day?Number(current.used)||0:0;
  if(used>=30||now-Number(current.lastAt||0)<5000)fail("resource-exhausted","Limite do assistente Gemini atingido. Tente novamente mais tarde.");
  tx.set(ref,{day,used:used+1,lastAt:now});
 });
 let response;
 try{
  response=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+modelName+":generateContent",{
   method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":apiKey},
   body:JSON.stringify(buildGeminiRequest(request.data.question.trim())),signal:AbortSignal.timeout(30000)
  });
 }catch{fail("unavailable","Não foi possível conectar ao Gemini. Os comandos locais continuam disponíveis.");}
 if(response.status===429)fail("resource-exhausted","A cota da API Gemini foi atingida.");
 if(response.status===401||response.status===403)fail("failed-precondition","Verifique a chave e as permissões da API Gemini.");
 if(response.status===404)fail("failed-precondition","O modelo Gemini configurado não está disponível.");
 if(!response.ok)fail("unavailable","O Gemini não respondeu corretamente. Tente novamente.");
 const data=await response.json().catch(()=>null);
 const answer=extractGeminiAnswer(data);
 if(!answer)fail("unavailable","O Gemini não retornou uma resposta textual utilizável.");
 const intent=parseGeminiIntent(answer);
 if(!intent)fail('unavailable','O Gemini não retornou uma intenção válida.');
 return {answer:JSON.stringify(intent),model:modelName};
});
