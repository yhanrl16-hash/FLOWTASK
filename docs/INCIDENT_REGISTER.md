# FLOWTASK — registro técnico de incidentes

Não armazenar dados pessoais, tokens, links privados de clientes ou logs integrais sensíveis neste documento.

## Modelo de incidente
- ID e data:
- Módulo/ambiente:
- Sintoma e impacto:
- Passos para reproduzir (dados sintéticos):
- Causa confirmada ou hipótese:
- Arquivos e contratos afetados:
- Correção / commit / PR:
- Testes de regressão:
- Resultado do CI:
- Evidência de validação em produção (quando autorizada):
- Pendências e responsável:

## Processo
1. Registrar somente erros confirmados ou hipóteses explicitamente marcadas.
2. Relacionar incidentes semelhantes antes de corrigir.
3. Atualizar os testes que previnem recorrência.
4. Não considerar incidente resolvido sem evidência apropriada.

## FT-20261222-CACHE-RECOVERY — 22/12/2026
- Sintoma: novo relato de quota ao abrir FLOWTASK após correção #809.
- Diagnóstico: Cloudflare confirmou build/deploy do merge #809 às 16h29 (UTC−03); navegador isolado recebeu o mesmo bundle e chegou ao login. A sessão afetada não foi inspecionada; hipótese de versão antiga mantida como hipótese. Busca em 515 fontes executáveis localizou a chave literal de processos somente no App; gravação de atualização protegida e limpeza explícita separada.
- CI: branch main interrompida no contrato cadastral sale-work-sheet (indicação de código ausente), antes de TypeScript/testes/build; Cloudflare executa build independente com sucesso.
- Correção proposta (PR #810): recuperação de documento atual com diagnóstico de versão, cabeçalho HTML e restauração de indicação cadastral.
- Proteções: nenhum acesso ou alteração a processos reais, sem limpeza de armazenamento, sem alteração de login, Firestore ou permissões.
- Validação: testes sintéticos e CI; confirmar o navegador afetado após integração.
- CI do PR #810: Modo Corrente aprovado. TypeScript encontrou erros sintáticos preexistentes em dois testes (LOGIC-062); correção restrita a fechar expressões e retirar cópia duplicada, sem remover verificações únicas. Sintaxe dos dois arquivos aprovada com node --check; nova execução completa pendente.
