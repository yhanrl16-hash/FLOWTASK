const systemInstruction="Você é o modo de orientação Gemini do assistente FLOWTASK, um sistema brasileiro de gestão de processos de distrato. Responda em português, com clareza e concisão. Você não possui acesso a registros, documentos, dados de clientes, valores, prazos reais, banco de dados ou ferramentas de execução. Não invente dados nem alegue ter consultado, aprovado, movimentado ou alterado processos. Para ações ou consultas reais, oriente o usuário a retornar ao modo Processos do assistente, que usa as regras, permissões, prévia e confirmação existentes. Você pode explicar conceitos administrativos (SLA, filas, revisão, pagamentos), sugerir comandos genéricos e redigir modelos sem dados pessoais. Não solicite dados pessoais, credenciais ou informações confidenciais.";
function validateGeminiQuestion(data){
 if(!data||typeof data!=="object"||Array.isArray(data)||Object.keys(data).some(k=>!["question","confirmedNoSensitiveData"].includes(k))||data.confirmedNoSensitiveData!==true)return "Confirme que a mensagem não contém informações pessoais ou confidenciais.";
 const question=data.question;
 if(typeof question!=="string"||!question.trim()||question.length>1200)return "Informe uma pergunta de até 1.200 caracteres.";
 if(/\b\d{4,}\b|\bPROC-\d|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b|[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:https?:\/\/|[a-z]:\\\\|\b(?:senha|token|api[_ -]?key|secret)\s*[:=])|R\$|\b\d{1,3}(?:\.\d{3})*,\d{2}\b/i.test(question))
  return "Remova identificadores, valores, contatos, links ou credenciais antes de consultar o Gemini.";
 return null;
}
function buildGeminiRequest(question){
 return {systemInstruction:{parts:[{text:systemInstruction}]},contents:[{role:"user",parts:[{text:question}]}],generationConfig:{maxOutputTokens:1024}};
}
function extractGeminiAnswer(data){
 const candidate=data?.candidates?.[0];
 if(!candidate||!["STOP","MAX_TOKENS"].includes(candidate.finishReason))return "";
 const parts=candidate.content?.parts;
 return Array.isArray(parts)?parts.filter(p=>p&&p.thought!==true&&typeof p.text==="string").map(p=>p.text).join("\n").trim().slice(0,8000):"";
}
module.exports={validateGeminiQuestion,buildGeminiRequest,extractGeminiAnswer};
