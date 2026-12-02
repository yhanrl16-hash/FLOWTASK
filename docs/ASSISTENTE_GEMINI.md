# Gemini — integração exclusiva do assistente FLOWTASK

## Escopo
O assistente utiliza uma única conversa. Comandos convencionais permanecem locais; solicitações não reconhecidas são convertidas em vocabulário operacional com referências opacas e interpretadas pelo Gemini. O modelo retorna JSON com uma intenção permitida. O navegador resolve as referências contra os processos já autorizados, consulta a base local sincronizada e prepara prévias de aprovação ou encaminhamento para confirmação explícita. Não há envio automático de registros nem execução arbitrária de código pelo modelo.

A máscara conservadora substitui termos desconhecidos, nomes cadastrados e identificadores; não é uma garantia absoluta de anonimização. O interpretador não suporta todas as operações de gestão e não recebe o histórico completo. Uma nova publicação da callable assistantGemini é necessária, além da publicação do frontend.

## Ativação
1. Gere uma chave no Google AI Studio: https://aistudio.google.com/apikey
2. Confirme a autorização da organização, termos do serviço, política de privacidade, faturamento e região.
3. No projeto Firebase correto, execute `firebase functions:secrets:set GEMINI_API_KEY` e informe a chave no prompt protegido.
4. Opcional: configure `GEMINI_ASSISTANT_MODEL` no ambiente Firebase (padrão: gemini-3.8-flash). Confirme a disponibilidade do modelo no projeto Google AI.
5. Publique somente a nova função: `firebase deploy --only functions:assistantGemini`.
6. Após passar o CI, publique o frontend no fluxo habitual do Cloudflare.

A chave nunca deve estar no frontend, variável VITE_, Git, mensagens do chat ou logs. A callable valida a conta ativa, departamento, e-mail verificado, troca obrigatória de senha e aceite vigente. O contador server-side limita cada conta a 30 tentativas por dia UTC e uma tentativa a cada cinco segundos. A coleção flowtaskAssistantGeminiQuota é fechada aos clientes pela regra geral de negação; armazena apenas contadores, não mensagens. Configure também cotas e alertas de faturamento no projeto Google.

A detecção de identificadores é preventiva, não garante anonimização. Não enviar nomes, dados pessoais, valores reais, segredos, documentos ou dados confidenciais, inclusive na modalidade paga sem aprovação da organização. No nível gratuito, o Google pode utilizar entradas e respostas para melhoria de produtos: https://ai.google.dev/gemini-api/terms. A função não fornece acesso à base nem executa operações.

## Validação
Executar `npm run check`, verificar a callable autenticada e a recusa de contas não autorizadas, cota, ausência de chave, erro do provedor e mensagem confidencial. Confirmar consulta local, interpretação de perguntas não reconhecidas, validação de referências, prévia e confirmação, e fallback sem IA. A publicação Firebase e a do frontend são independentes; o código não comprova que a chave ou o modelo estão ativos.
