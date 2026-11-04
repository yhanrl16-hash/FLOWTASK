# Cubo FLOWTASK — embaralhamento contínuo

`FlowtaskLoading` mantém as faces coloridas girando continuamente, tanto no carregamento quanto na barra lateral. Não há resolução do cubo, montagem do favicon, aproximação da face frontal, desaparecimento nem pausa para revelar uma imagem. O estado do cubo é preservado entre sequências de movimentos, sem reiniciar visualmente a cada volta.

O nome FLOWTASK aparece suavemente abaixo do cubo no carregamento e permanece visível; a barra lateral continua usando os estilos existentes para ocultar o nome. A animação é apenas visual: não altera autenticação, consultas, permissões, tratamento de erros ou duração do carregamento.

A preferência de movimento reduzido mostra um cubo estático. Sem Canvas, um cubo SVG serve de alternativa. Nenhum desses caminhos precisa carregar o favicon. Ao desmontar, são cancelados os frames e removidos os observadores e listeners.

Arquivos alterados: `src/utils/loadingCube.ts`, `src/components/FlowtaskLoading.tsx`, `tests/loadingCube.test.tsx` e este documento. O favicon do navegador não foi alterado.

Validação: `npm run check`. O teste do cubo verifica movimento contínuo, ausência de revelação de imagem, visibilidade, movimento reduzido e limpeza ao desmontar.

## Dimensão do cubo

O cubo animado foi reduzido **em 25%**, usando `LOADING_CUBE_VISUAL_SCALE = 0.75` em `src/utils/loadingCube.ts`. A mudança é compartilhada pelas **duas apresentações** do componente (`carregamento` e `barra lateral`); mantém o centro geométrico, a proporção das faces, a transparência, o fluxo de movimentos e a legibilidade do nome. O SVG alternativo também usa 129 × 129 px em vez de 172 × 172 px, centralizado na área. O espaço e a duração das telas não foram alterados. Uma mudança futura de tamanho deve preservar as duas apresentações e ser validada pelo teste do cubo.
