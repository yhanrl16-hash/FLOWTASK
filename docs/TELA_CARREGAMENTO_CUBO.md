# Globo holográfico — identidade visual do FLOWTASK

O componente `HoloGlobe` é a identidade visual animada do sistema. Ele aparece no ambiente autenticado como camada de fundo atrás das telas e também na apresentação de login. A animação é decorativa, não intercepta interações e respeita a preferência de movimento reduzido aplicada aos elementos holográficos.

## Tela de carregamento

`FlowtaskLoading` utiliza o mesmo `HoloGlobe` empregado nas demais áreas. O cubo colorido foi substituído pelo globo holográfico, mantendo o nome FLOWTASK abaixo da animação e a semântica de status de carregamento. O componente não altera autenticação, consultas, permissões, tratamento de erros nem duração do carregamento.

## Arquivos

- `src/components/holograms/HoloGlobe.tsx`: animação holográfica com vídeo e SVG de fallback.
- `src/components/FlowtaskLoading.tsx`: apresentação do globo durante carregamentos e validações.
- `src/App.tsx`: camada holográfica atrás do conteúdo autenticado.
- `src/components/AccessGate.tsx`: globo na tela de login e nos estados de validação.
- `tests/loadingCube.test.tsx`: valida que o carregamento usa o globo, não o cubo.

O utilitário legado `src/utils/loadingCube.ts` permanece no repositório por segurança, mas deixa de ser utilizado pelo componente de carregamento. O favicon do navegador não é alterado.
