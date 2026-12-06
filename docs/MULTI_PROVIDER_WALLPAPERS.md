# Central multiprovedor de wallpapers

Design Studio → Cenários e fundos → Central de Temas e Wallpapers.

- Automático: Openverse → Wikimedia Commons → Unsplash → Pexels. Se a consulta falhar ou não retornar imagens elegíveis, tenta o próximo provedor. A seleção manual prioriza o escolhido, mantendo fallback. Coleção corporativa fixa permanece separada.
- Openverse e Wikimedia Commons: consultas públicas do navegador, sem chave. Dependem de disponibilidade, CORS e limites de uso. Apenas hosts de mídia aprovados e fotografias horizontais com licenças elegíveis (CC BY, CC0 ou domínio público). Confira as condições na página original.
- Unsplash: cadastre uma aplicação em https://unsplash.com/developers e obtenha a Access Key. No projeto Firebase principal, execute `firebase functions:secrets:set UNSPLASH_ACCESS_KEY` e `firebase deploy --only functions:searchUnsplashWallpapers,functions:selectUnsplashWallpaper`. As funções autenticadas retornam URLs originais e registram a seleção pelo endpoint de download. Não use VITE_ nem commit de segredos. Consulte https://unsplash.com/documentation e https://unsplash.com/api-terms.
- Pexels: a função existente e o secret PEXELS_API_KEY continuam independentes; não são necessários para os provedores públicos.

Preferências iniciais da galeria online: Futurista, transparência 65%, escurecimento 30%, desfoque dos cartões 0px. A seleção é prévia até aplicar; tema sazonal tem precedência. Créditos da foto online são preservados com o tema. Não há migração de dados operacionais. A disponibilidade das imagens externas, a integração autenticada, o contraste e a publicação devem ser validados antes de considerar a entrega concluída.

Referências: https://api.openverse.org/v1/ ; https://www.mediawiki.org/wiki/API:Imageinfo ; https://unsplash.com/documentation ; https://www.pexels.com/api/documentation/
