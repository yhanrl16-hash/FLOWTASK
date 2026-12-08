# Aba Simulação

O menu lateral reúne quatro ferramentas em **Simulação**, nesta ordem:

1. Gerador de comentários.
2. Manutenção de parcelas.
3. Simulador em tempo real.
4. Composição proporcional de tributos.

As ferramentas continuam montadas ao alternar entre as abas internas, preservando os campos preenchidos durante essa navegação. A aba interna escolhida é guardada no rascunho de navegação da sessão por usuário. Os antigos acessos de Gerador e Manutenção são redirecionados para a aba correspondente, sem deixar uma tela vazia. As abas aceitam setas, Home e End, além de mouse/toque, e têm indicação visual de seleção e atributos acessíveis.

O simulador foi extraído de `RulesAndCalcConfigView` para `RealTimeSimulatorView`; continua usando os mesmos utilitários financeiros compartilhados. A data da venda pode ser informada no cenário de IPTU para testar a regra de responsabilidade por exercício. Simular não salva processos nem configurações. A ação explícita de salvar da Manutenção de parcelas continua usando o callback de atualização de processo existente. Gerar comentários preserva suas ações e rascunhos anteriores.

Configurações mantém o manual, regras e ajustes administrativos. Logo, parâmetros e botões administrativos não são expostos dentro do simulador. A presença dos usuários mantém códigos já aceitos no Firestore: comentários, manutenção e a categoria legada de regras/cálculos para o simulador; não é necessário publicar novas regras por essa reorganização.

Validação: `npm run check` (TypeScript, testes e build). O teste `simulationNavigation.test.tsx` verifica o menu unificado, rotas anteriores, quatro painéis mantidos, seleção, navegação por teclado, presença, preservação dos resultados numéricos de referência e separação das configurações administrativas.

A composição de tributos reutiliza as competências por exercício do cálculo de IPTU, exclui a taxa administrativa, permite ajustar localmente o boleto integral e a parte do cliente, e calcula a empresa por diferença em centavos. O integral atualizado cadastrado é aplicado somente ao IPTU do exercício de cálculo. Valores agregados legados sem exercício não são distribuídos. A cópia dos lançamentos exige conferência das receitas; a ferramenta não altera processos ou pagamentos.

A seleção de processo na Composição proporcional de tributos usa o seletor pesquisável compartilhado. Ao abrir a pesquisa, digite o número, titular, quadra/lote ou loteamento e clique diretamente no resultado; não é necessário retornar à lista superior. A digitação não altera a seleção até confirmar uma opção.

## FlowTax
Composição agrupada por exercício, memória das origens, conferência, totais integrais, lançamentos, CSV/PDF e diagnóstico JSON. A filtragem do exercício é visual; os lançamentos abrangem todos os exercícios. Cenários limitados a 20, em memória no componente, não persistem após trocar processo ou desmontar. A base não confirmada impede cópia e exportação financeira. Não grava pagamentos ou valores oficiais. A empresa é a diferença em centavos; taxa administrativa excluída.
