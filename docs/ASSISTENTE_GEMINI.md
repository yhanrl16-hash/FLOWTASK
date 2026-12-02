# Gemini — integração exclusiva do assistente FLOWTASK

## Escopo
O assistente flutuante possui dois modos: **Processos** (comandos e ações existentes, consulta local e confirmação de operações) e **Gemini** (orientações gerais, sugestões de comandos, modelos de texto sem dados pessoais). O Gemini não recebe a base de processos, histórico de conversas, documentos, perfil, permissões, valores ou contexto de navegação. O único texto externo é a mensagem enviada deliberadamente no modo Gemini. Nenhuma saída do modelo é interpretada como comando de execução.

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
Executar `npm run check`, verificar a callable autenticada e a recusa de contas não autorizadas, cota, ausência de chave, erro do provedor e mensagem confidencial. Confirmar que o modo Processos continua executando apenas as ações existentes após prévia e confirmação. A publicação Firebase e a do frontend são independentes; o código não comprova que a chave ou o modelo estão ativos.
