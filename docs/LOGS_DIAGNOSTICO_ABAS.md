# Diagnóstico por abas do processo — contrato para editores de código

## Objetivo

Quando um usuário autoriza o download dos logs de um processo, gerar informações que correspondam **às mesmas abas do detalhe do FLOWTASK** e identifiquem os campos persistidos, valores derivados, configurações efetivas da sessão e divergências detectadas. O material permite ao editor de código examinar o comportamento **sistêmico** e corrigir funções compartilhadas para todos os processos compatíveis, sem hardcode de valores do processo que revelou o defeito.

## Abas cobertas e fonte técnica

| ID | Aba do detalhe | Evidência principal |
| --- | --- | --- |
| `resumo` | Resumo e dados do cliente | tipo, obra, data de cálculo, contagem de campos, Resumo financeiro |
| `distrato` | Distrato | valores salvos e calculados de pagamento, retenção, IPTU e custas |
| `acordo` | Acordo Jurídico (quando aplicável) | valor do acordo, saldo líquido, parcelas jurídicas |
| `admin` | Cancelamento ADM | receitas e custas, IPTU, dividendos, registro CSV, saldo |
| `revisao` | Revisão | documentos, regras, bloqueios, pendências reabertas |
| `documentos` | Documentos | quantidade e IDs válidos (sem anexos nem seus nomes) |
| `etapas` | Etapas, timers e histórico | etapa vigente, começo, prazo, contagem de movimentações/timers/auditoria |
| `comentarios` | Comentários | quantidade e presença de modelos, histórico e edições manuais (sem textos) |
| `pendencias` | Pendências | quantidade por status, sem descrições pessoais |
| `aprovacao` | Aprovação | quantidade de decisões e data/hora explícita de envio |
| `pagamento` | Pagamento | valores planejados, datas e confirmações por rubrica, sem credenciais |
| `maintenance` | Manutenção de parcelas | quantidade, montante, valores em centavos, parcelas fixadas e recálculo |

O vínculo entre abas e fontes está em `src/utils/processDiagnosticTabs.ts`, e o relatório é gerado por `src/utils/processDiagnosticLog.ts`. Ao criar uma aba nova no detalhe do processo, **atualizar o catálogo e os testes**, senão o relatório ficará incompleto.

## Configurações

`src/utils/processDiagnosticConfig.ts` lê **no navegador autorizado que está gerando o relatório**, sem transmitir configurações ou dados a terceiros:

- fórmulas atuais de `loadOfficialFormulas()`, com operadores/campos permitidos;
- parâmetros salvos do painel de cálculos: retenção padrão, taxa ADM padrão, prazo de vistoria e regra de centavos, somente se encontrados e válidos;
- IDs de regras avançadas e modelos customizados, **sem conteúdos de templates**;
- IDs ativos do catálogo local de tipos de custas, **sem dados de cobrança**;
- regras por processo: datas/base/divisor/taxa efetivos nos campos correspondentes;
- etapas passadas pelo detalhe do processo, carregadas do catálogo compartilhado.

**Importante:** parâmetros locais **não comprovam** a configuração do servidor Firestore nem de outros dispositivos. Quando não estiverem disponíveis, o log deve registrar `[NÃO CAPTURADA]`, nunca assumir uma publicação ou reproduzir valores fictícios.

## Exportação

Existem três ações:

1. **Baixar log de diagnóstico:** versão completa confidencial. Contém dados de origem de todo o processo, com todos os campos persistidos, cálculo, configurações e seções por aba. Deve permanecer restrita a colaboradores autorizados.
2. **Logs técnicos para editor → Baixar log da aba atual:** diagnóstico da aba aberta e suas regras, sem dados pessoais e sem campos textuais de usuários.
3. **Logs técnicos para editor → Baixar log de todas as abas:** visão técnica integral de todas as abas e suas configurações, para anexar a um issue ou encaminhar a uma ferramenta de desenvolvimento.

A exportação é **somente leitura** e usa o instantâneo disponível na tela. Não grava um novo estado nem confirma que o Firestore tenha aceito uma edição recente.

## Protocolo obrigatório para corrigir o código a partir do log

1. Identificar a **aba**, o **campo de origem**, a **função** e a **configuração realmente aplicada**. Não presumir dado ausente como zero.
2. Reproduzir a divergência com um **caso sintético**: os números reais do log **não devem** ficar fixos em condicionais, código nem teste.
3. Procurar todos os consumidores da mesma fonte: telas, Cancelamento ADM, Distrato, Manutenção, comentários, PDF, auditoria, sincronização e pagamentos.
4. Corrigir a causa numa **função compartilhada** e incluir testes para diferentes valores, taxas, categorias, quantidades de parcelas, importações e arredondamento.
5. Preservar histórico CSV, comprovantes, lançamentos tributários, permissões e dados sensíveis; não transformar IPTU não confirmado em obrigação nem alterar registros financeiros para fazer a tela igualar.
6. Executar `npm run check:consistency`, `npm run lint`, testes das funções afetadas e build, e informar falhas de outros módulos separadamente. Não afirmar deploy, integração, persistência ou sucesso geral sem evidências.

## Segurança

O log técnico **não inclui** nomes, CPF/CNPJ, conteúdo de comentários, textos de pendências, nomes de arquivos, detalhes bancários, tokens nem dados brutos de integração. Se for necessário inspecionar dados de origem que contenham informações pessoais, usar somente o log confidencial com autorização e políticas da organização.

O log técnico tem **limites**: é uma ferramenta de diagnóstico, não uma prova de débito, de pagamento, de integridade do servidor, nem auditoria completa de todos os dispositivos. Uma mensagem `[OK]` significa somente que a verificação indicada passou.

## Testes

- `tests/processDiagnosticLog.test.ts`: contrato anterior, ausência/zero, segurança e fallback de cálculo.
- `tests/processDiagnosticTabs.test.tsx`: mapeamento 1:1 com as abas, configurações locais, diagnóstico selecionado, divergências e omissão de conteúdo pessoal.
- Pipeline independente: `.github/workflows/verify-process-diagnostic-tabs.yml`.


### Contexto para reprodução no editor

O formato 2 inclui versão do aplicativo, aba aberta e estado observado da sincronização na tela. Na aba Pagamento, a exportação técnica detalha centavos, situação e datas dos lançamentos, com indicadores de presença para comprovante, número, vínculo e observação. O identificador do processo fica restrito ao arquivo completo. Compare o resultado esperado com a saída da função indicada no log. Registre os passos e a evidência que estiverem faltando antes de propor uma correção.
