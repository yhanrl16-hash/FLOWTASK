# Aba Simulação

O menu lateral reúne três ferramentas em **Simulação**, nesta ordem:

1. Gerador de comentários.
2. Manutenção de parcelas.
3. Simulador em tempo real.

As ferramentas continuam montadas ao alternar entre as abas internas, preservando os campos preenchidos durante essa navegação. A aba interna escolhida é guardada no rascunho de navegação da sessão por usuário. Os antigos acessos de Gerador e Manutenção são redirecionados para a aba correspondente, sem deixar uma tela vazia. As abas aceitam setas, Home e End, além de mouse/toque, e têm indicação visual de seleção e atributos acessíveis.

O simulador foi extraído de `RulesAndCalcConfigView` para `RealTimeSimulatorView`; continua usando os mesmos utilitários financeiros compartilhados. A data da venda pode ser informada no cenário de IPTU para testar a regra de responsabilidade por exercício. Simular não salva processos nem configurações. A ação explícita de salvar da Manutenção de parcelas continua usando o callback de atualização de processo existente. Gerar comentários preserva suas ações e rascunhos anteriores.

Configurações mantém o manual, regras e ajustes administrativos. Logo, parâmetros e botões administrativos não são expostos dentro do simulador. A presença dos usuários mantém códigos já aceitos no Firestore: comentários, manutenção e a categoria legada de regras/cálculos para o simulador; não é necessário publicar novas regras por essa reorganização.

Validação: `npm run check` (TypeScript, testes e build). O teste `simulationNavigation.test.tsx` verifica o menu unificado, rotas anteriores, três painéis mantidos, seleção, navegação por teclado, presença, preservação dos resultados numéricos de referência e separação das configurações administrativas.
