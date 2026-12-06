# Central de Temas e Wallpapers — Pexels

A galeria é acessada em Design Studio → Cenários e fundos. A chave permanece em Firebase Functions (Secret Manager); não use variável VITE_ nem faça commit da chave.

1. Gere a chave em https://www.pexels.com/api/.
2. No projeto Firebase já utilizado pelo FLOWTASK, execute `firebase functions:secrets:set PEXELS_API_KEY` e informe a chave no prompt protegido.
3. Após revisão e testes, publique apenas a função `firebase deploy --only functions:searchPexelsWallpapers` e publique o front-end pelo fluxo existente.
4. Entre com conta ativa e e-mail verificado. Busque wallpapers em Futurista, escolha uma foto e confirme a prévia no Design Studio.

Parâmetros iniciais: 65% de transparência (35% de opacidade dos cards), 30% de escurecimento e 0px de desfoque dos cards. A seleção não substitui o tema salvo antes da confirmação. O tema sazonal continua tendo precedência quando ativo.

A função aceita categorias predefinidas, pesquisa paisagens, devolve URLs Pexels validadas e atribuição, usa cache em memória por até 24h e limita buscas não armazenadas por conta e instância. O cache não é compartilhado entre instâncias e não garante um limite global de consumo. A disponibilidade depende de credenciais, cota, publicação e autorização. A integração não armazena fotos nem dados de clientes no Firestore; consulta somente o cadastro de acesso. Verifique contraste real com fotografias claras antes da publicação.

Referência: https://www.pexels.com/api/documentation/ ; https://help.pexels.com/hc/en-us/articles/4405588861721-Can-I-use-the-API-as-a-wallpaper-app
