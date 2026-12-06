# Globo holográfico 2.0 — entrega da mídia
Solicitação FT-20261206-HG05. O modelo é o vídeo fornecido pelo responsável, convertido fora do navegador, sem Canvas em produção.
## Arquivos pendentes de inclusão
- public/media/flowtask-globo-v2-loop.webm — VP9 com canal alfa.
- public/media/flowtask-globo-v2-loop.mp4 — H.264.
Versões preparadas: 480 x 480, 24 FPS, 232 quadros (9,667 s), sem áudio. Recorte central, sobreposição cíclica curta no encerramento e matte reconstruído a partir do fundo escuro.
Os dois arquivos precisam ser adicionados nesta branch antes de marcar a PR pronta. A compilação detecta os dois; caso não estejam presentes, o vídeo original é usado. Não renomear nem apagar os originais.
## Validação necessária
Verificar a presença e tamanho de ambos, executar npm run check, observar vários ciclos no navegador, trocar menus e abrir/fechar processos sem reiniciar o player, verificar transparência e consumo. Nenhum dado operacional é alterado.

## Geração automática — FT-20261206-HG06
A mídia 2.0 agora pode ser recriada offline pelo mesmo mecanismo usado no globo original: Python/OpenCV + FFmpeg, 480×480, 24 FPS, 240 quadros, 10 segundos, com fase inicial/final idêntica. O desenho recria o conceito do vídeo fornecido (não é a cópia binária do MP4). O workflow específico grava os dois arquivos apenas na branch de trabalho. Se Actions estiver indisponível, o prebuild tenta gerar os arquivos antes da seleção estática do Vite. Dependências são instaladas em ambiente temporário apenas quando necessárias. Falhas são explicitadas no log e preservam o vídeo original. Não interpretar fallback como publicação do 2.0. Não há geração dentro do navegador. A PR deve permanecer em rascunho até verificar os arquivos ou a compilação de prévia.

## Continentes definidos — FT-20261206-HG07
A máscara de terra utiliza Natural Earth low-resolution (domínio público), amostrada em grade de 1,5 grau e incorporada como bits comprimidos. O raio subpixel positivo corrige o desaparecimento dos pontos. O hash SHA-256 do gerador acompanha os arquivos e permite invalidar mídias desatualizadas. Prévia local corrigida; versão recriada, não cópia binária do MP4 do responsável.
