const systemInstruction="Você é o interpretador de intenções do assistente FLOWTASK. Recebe somente uma frase com referências locais substituídas por marcadores [REF_A], [REF_B] etc. Não recebe registros. Escolha uma única intenção: lookup (buscar/localizar), details (pendências ou detalhes de referência), list (listar ou contar por fila), summary (resumo), open (abrir referência ou ordinal), approve (preparar aprovação), forward (preparar envio à aprovação), clarify (pedir informação), general (explicação administrativa). Para list/summary escolha filter: all, pending, sent, approved, archive, pendings, overdue, slow, today. Use ref tokens exatamente como recebidos; jamais invente identificadores. Se disser estes/esses processos use context=true. Para abrir por ordinal use ordinal: first, second, third, last. Não invente fatos, não execute ações. Dúvida sobre operação não é ordem de execução. Responda exclusivamente JSON com intent, filter, refs, context, ordinal e message (orientação genérica ou pergunta curta, sem inventar dados).";
function validateGeminiQuestion(data){
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).some(k=>!["question","confirmedNoSensitiveData"].includes(k))||data.confirmedNoSensitiveData!==true)return "Confirme que a mensagem não contém informações pessoais ou confidenciais.";
 const question=data.question;
 if(typeof question!=="string"||!question.trim()||question.length>1200)return "Informe uma pergunta de até 1.200 caracteres.";
 if(/\b\d{4,}\b|\bPROC-\d|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:https?:\/\/|[a-z]:\\\\|\b(?:senha|token|api[_ -]?key|secret)\s*[:=])|R\$|\b\d{1,3}(?:\.\d{3})*,\d{2}\b/i.test(question))
  return "Remova identificadores, valores, contatos, links ou credenciais antes de consultar o Gemini.";
 return null;
}
function buildGeminiRequest(question){
 return {systemInstruction:{parts:[{text:systemInstruction}]},contents:[{role:"user",parts:[{text:question}]}],generationConfig:{maxOutputTokens:1024,responseMimeType:'application/json'}};
}
function extractGeminiAnswer(data){
 const candidate=data?.candidates?.[0];
 if(!candidate||!["STOP","MAX_TOKENS"].includes(candidate.finishReason))return "";
 const parts=candidate.content?.parts;
 return Array.isArray(parts)?parts.filter(p=>p&&p.thought!==true&&typeof p.text==="string").map(p=>p.text).join("\n").trim().slice(0,8000):"";
}
function parseGeminiIntent(answer){
 let value;try{value=JSON.parse(answer);}catch{return null;}
 if(!value||!['lookup','details','list','summary','open','approve','forward','clarify','general'].includes(value.intent))return null;
 const filter=['all','pending','sent','approved','archive','pendings','overdue','slow','today'].includes(value.filter)?value.filter:'all';
 const refs=Array.isArray(value.refs)?[...new Set(value.refs.filter(r=>typeof r==='string'&&/^REF_[A-Z]+$/.test(r.replace(/^\[|\]$/g,''))).map(r=>r.replace(/^\[|\]$/g,'')))].slice(0,20):[];
 return {intent:value.intent,filter,refs,context:value.context===true,ordinal:['first','second','third','last'].includes(value.ordinal)?value.ordinal:undefined,message:typeof value.message==='string'?value.message.slice(0,400):''};
}
module.exports={validateGeminiQuestion,buildGeminiRequest,extractGeminiAnswer,parseGeminiIntent};
