# Tela de carregamento — cubo FLOWTASK

A validação inicial de acesso e a consulta do aceite das políticas usam `FlowtaskLoading`. O cubo se resolve, mostra o favicon sobre uma face verde, remove o fundo e revela o nome FLOWTASK abaixo com movimento de baixo para cima e opacidade gradual.

O ciclo visual dura 8,5 segundos e se repete enquanto o componente estiver montado, independentemente de a consulta ao Firebase concluir, falhar ou permanecer pendente. Erros na consulta das políticas continuam visíveis junto dos botões de verificar novamente e sair. A animação não dispara solicitações, não libera acesso e não é um indicador percentual de progresso real. O término de um ciclo não significa que o carregamento terminou.

Ao sair da tela, o componente cancela o frame, desconecta o observador e remove os listeners. A preferência por movimento reduzido exibe a marca estática. Sem Canvas, há uma alternativa com a imagem; se o favicon não carregar, o cubo continua animado.

Arquivos: `src/components/FlowtaskLoading.tsx`, `src/utils/loadingCube.ts`, `src/components/AccessGate.tsx` e estilos em `src/index.css`.

Validação: `npm run check`; `tests/loadingCube.test.tsx` cobre repetição prolongada, ordem da marca, revelação, limpeza e alternativa sem Canvas. Não são necessárias alterações nas regras do Firestore.
