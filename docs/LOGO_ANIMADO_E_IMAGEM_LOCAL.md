# Ícone animado e logotipo local — FLOWTASK

## Como usar

Na tela logada, clique nos seis blocos azuis do logotipo, no canto superior esquerdo do menu lateral (também funciona com o menu compacto do celular). Abre-se a janela **Personalizar ícone do FLOWTASK**.

1. Clique em **Selecionar imagem do PC** e escolha um arquivo PNG, JPG ou WebP de até 5 MB.
2. O navegador valida o formato e converte a imagem para um PNG compacto de até 160 × 160 px, sem metadados EXIF.
3. A imagem passa a aparecer no menu lateral e na tela de login **do mesmo navegador**. A animação suave de flutuação continua ativa.
4. Use **Restaurar ícone padrão** para recuperar os seis blocos azuis animados.

A animação da área autenticada e a da tela de login compartilham `FlowtaskBrandMark.tsx` e os keyframes de `src/index.css`. A configuração `prefers-reduced-motion: reduce` desliga a animação quando o usuário solicitar movimento reduzido no sistema operacional.

## Armazenamento e limites

O logotipo selecionado é uma **preferência visual local**, salva em `localStorage` sob a chave `flowtask_brand_image_v1`. Não é enviado ao Firestore, Firebase Storage, Cloudflare nem ao repositório GitHub. Não é compartilhado com outros usuários ou dispositivos e pode ser perdido ao limpar os dados do navegador. O ícone não altera a logomarca de relatórios PDF, as permissões nem o cadastro de processos.

Não se aceitam SVG, HTML ou arquivos executáveis. São usados arquivos binários de imagem, convertidos pelo canvas em um PNG sem metadados; entradas inválidas/maiores que o limite são rejeitadas. Ao selecionar arquivos de terceiros, respeite os direitos sobre a imagem.

## Localização no código

- `src/components/FlowtaskBrandMark.tsx`: ícone animado compartilhado por Sidebar e AccessGate.
- `src/components/FlowtaskBrandSettings.tsx`: diálogo de seleção, prévia e restauração.
- `src/utils/brandImage.ts`: validação, conversão e armazenamento local.
- `src/components/Sidebar.tsx`: ponto de abertura da janela.
- `src/App.tsx`: exibe o diálogo acima do menu e das páginas.
- `src/index.css`: transição compartilhada e suporte a movimento reduzido.
- `tests/brandImage.test.tsx`: testes de formatos, armazenamento, animação e controles de upload.

Execute `npm run check` e verifique a publicação no Cloudflare separadamente. Esta personalização não requer alterações nas regras do Firebase.
