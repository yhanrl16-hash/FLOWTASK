# Globo holográfico 2.0 — entrega da mídia
Solicitação FT-20261206-HG05. O modelo é o vídeo fornecido pelo responsável, convertido fora do navegador, sem Canvas em produção.
## Arquivos pendentes de inclusão
- public/media/flowtask-globo-v2-loop.webm — VP9 com canal alfa.
- public/media/flowtask-globo-v2-loop.mp4 — H.264.
Versões preparadas: 480 x 480, 24 FPS, 232 quadros (9,667 s), sem áudio. Recorte central, sobreposição cíclica curta no encerramento e matte reconstruído a partir do fundo escuro.
Os dois arquivos precisam ser adicionados nesta branch antes de marcar a PR pronta. A compilação detecta os dois; caso não estejam presentes, o vídeo original é usado. Não renomear nem apagar os originais.
## Validação necessária
Verificar a presença e tamanho de ambos, executar npm run check, observar vários ciclos no navegador, trocar menus e abrir/fechar processos sem reiniciar o player, verificar transparência e consumo. Nenhum dado operacional é alterado.
