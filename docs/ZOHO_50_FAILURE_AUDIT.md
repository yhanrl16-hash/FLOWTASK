# Auditoria de 50 possíveis falhas — FLOWTASK ↔ Zoho Sheet

**Data:** 09/11/2026. **Escopo:** aplicação React, Firebase/Firestore, Worker Cloudflare, Zoho Sheet Data API v2 e publicação.

## Interpretação dos resultados

- **NOVO:** proteção ou diagnóstico implementado no PR da auditoria.
- **EXISTENTE:** defesa já presente no repositório e preservada/revisada nesta auditoria.
- **DIAGNÓSTICO:** erro identificado ou explicado; a correção final pode depender da configuração e dos direitos na Zoho.
- **EXTERNO:** não pode ser corrigido apenas com código sem acesso autorizado à conta, segredo, banco, aba ou infraestrutura.

**Importante:** são 50 hipóteses e modos de falha analisados — **não** 50 defeitos confirmados em produção. Este levantamento não comprova disponibilidade de permissões, secrets, D1 ou sincronização real. Não incluir tokens, CPFs ou dados privados nos logs.

## Infraestrutura, publicação e rede

| # | Possível falha | Tratamento | Implementação ou verificação |
|---:|---|---|---|
| 1 | Worker antigo continua em produção | NOVO | Release `/health` + bloqueio de escritas no frontend + deploy manual verificável |
| 2 | Rota `/api/update-stage` ausente | NOVO | Capabilities no `/health`; validar rota antes de gravar |
| 3 | API e frontend publicados separadamente | NOVO | Workflow exclusivo `deploy-zoho-worker.yml`; não confundir com build do site |
| 4 | CORS errado no diagnóstico | NOVO | GET `/health` responde CORS somente à origem autorizada |
| 5 | Token Cloudflare de CI não configurado | EXTERNO | Workflow aborta e explica os secrets necessários sem criar credenciais |
| 6 | ID da conta Cloudflare incorreto | EXTERNO | Workflow usa `CLOUDFLARE_ACCOUNT_ID` configurado; verificar conta real |
| 7 | ID D1 incorreto, em vez do banco de produção | EXTERNO | Workflow exige UUID válido, mas cabe ao administrador escolher o D1 correto |
| 8 | Binding `ZOHO_DB` ausente no deploy | NOVO | Workflow injeta binding explicitamente; inicialização do Worker também valida |
| 9 | Deploy apaga variáveis do Dashboard | NOVO | `keep_vars=true`, sem copiar segredos para o repositório |
| 10 | Worker inacessível, tempo excedido ou CORS indisponível | NOVO | Timeouts e diagnóstico sem reenvio automático de operação potencialmente gravada |

## Acesso, OAuth, Firestore e segurança

| # | Possível falha | Tratamento | Implementação ou verificação |
|---:|---|---|---|
| 11 | Usuário não autenticado no Firebase | EXISTENTE | Frontend exige login; Worker exige token Bearer |
| 12 | Token Firebase expirado | NOVO | Uma renovação forçada apenas após HTTP 401 do Worker |
| 13 | JWT assinado incorretamente | EXISTENTE | Verificação RSA/JWK no Worker |
| 14 | Projeto, emissor ou audiência Firebase errados | EXISTENTE | Verificação `aud`/`iss`/datas de validade |
| 15 | Conta sem papel Administrador | EXISTENTE | Worker bloqueia acesso; criação feita por operador requer conferência administrativa |
| 16 | Conta/Departamento desativado | EXISTENTE | Worker consulta perfis ativos no Firestore |
| 17 | Aceite de política inexistente | EXISTENTE | Worker exige documento de aceite do usuário |
| 18 | Access token Zoho expirado | EXISTENTE | Renovação com refresh token criptografado |
| 19 | Refresh token revogado, ausente ou indecifrável | DIAGNÓSTICO | Erro explícito; reconectar o administrador na Zoho |
| 20 | Permissões OAuth READ/UPDATE ou planilha só leitura | EXTERNO | Fluxo pede READ+UPDATE; erros 2402/2403 exigem autorização externa |

## Configuração do vínculo e estrutura da aba

| # | Possível falha | Tratamento | Implementação ou verificação |
|---:|---|---|---|
| 21 | Datacenter Zoho errado | NOVO | Atualizados hosts oficiais do Canadá (`zohocloud.ca`), Reino Unido, Emirados e Singapura; host regional restrito à lista permitida |
| 22 | URL de redirecionamento OAuth incorreta | EXISTENTE | Worker valida callback e URL de retorno configurados |
| 23 | State OAuth vencido ou reutilizado | EXISTENTE | State one-time e TTL no D1 |
| 24 | Mudança na chave AES-GCM | EXISTENTE | Falha explícita ao decifrar token; exige restabelecer credencial |
| 25 | ID ou link de documento Zoho inválido | EXISTENTE | Validação HTTPS/domínio e resource ID |
| 26 | Aba/worksheet incorreta ou renomeada | DIAGNÓSTICO | API responde erro específico; conferir o nome na tela de configuração |
| 27 | Linha do cabeçalho incorreta | EXISTENTE | Validação e sondagem de cabeçalho sem gravar |
| 28 | Coluna CHAVE não encontrada | EXISTENTE | Sondagem bloqueia alteração sem coluna |
| 29 | Colunas CHAVE repetidas ou incompatíveis | EXISTENTE | Exige uma única coluna correspondente |
| 30 | Vínculo salvo somente neste navegador | EXTERNO | Painel avisa que configuração não é global; sincronização compartilhada requer novo armazenamento |

## Localização do processo e leitura

| # | Possível falha | Tratamento | Implementação ou verificação |
|---:|---|---|---|
| 31 | Campo Venda não informado | EXISTENTE | `taskZohoProcessKey` rejeita falta de identificador |
| 32 | Código de Obra não reconhecido | EXISTENTE | Canonização e validação do cadastro da obra |
| 33 | Chave Obra+Venda inconsistente | EXISTENTE | Comparação exata de chave antes de escrever |
| 34 | Chave ausente na planilha | EXISTENTE | Rejeição de escrita sem linha correspondente |
| 35 | Duas ou mais linhas com mesma chave | EXISTENTE | Busca limitada a 3 e bloqueio de duplicidades |
| 36 | Linha retornada não corresponde à Chave buscada | EXISTENTE | Conferência da célula CHAVE antes da escrita |
| 37 | Cabeçalho com capitalização ou acento diferente | EXISTENTE | Usa nome real da coluna identificado no resultado |
| 38 | Filtro de consulta rejeitado com 2895 | EXISTENTE | Cadastro: busca `find` limitada à mesma aba, linha única reconfirmada e preenchimento bloqueado se incompleto; etapa: diagnóstico read-only, sem escrita |
| 39 | Limite 2950 de 120 requisições/minuto da API | DIAGNÓSTICO | Código específico, sem retry cego nem varredura ilimitada; respeitar janela de bloqueio Zoho |
| 40 | Mais de cinco critérios aninhados (2897) | NOVO | Lotes com chave + no máximo quatro comparações |

## Gravação, confirmação, integridade e experiência

| # | Possível falha | Tratamento | Implementação ou verificação |
|---:|---|---|---|
| 41 | Coluna de status errada ou duplicada | EXISTENTE | Comparar cabeçalho real/único; falhar sem escrever |
| 42 | Status anterior em branco gera critério inválido | NOVO | Consulta por Chave única e reconferência antes de escrever |
| 43 | Status anterior com aspas ou quebras de linha | NOVO | Não incorporar texto inseguro ao critério; usar Chave conferida |
| 44 | Células protegidas (2910) | DIAGNÓSTICO | Código HTTP/Zoho é mostrado; desbloquear somente com permissão correta |
| 45 | Usuário Zoho sem direito de edição (2402) | DIAGNÓSTICO | Erro diferenciado de escopo OAuth e de critério inválido |
| 46 | Etapa já corresponde ao valor da Zoho | EXISTENTE | Retornar `already-current`, sem envio de gravação |
| 47 | API informa zero linhas alteradas | EXISTENTE | Não declarar sucesso |
| 48 | API informa mais de uma linha alterada | EXISTENTE | Rejeitar confirmação e exigir conferência manual |
| 49 | API retorna sucesso, mas valor não aparece na linha | NOVO | Leitura pós-gravação confirma CHAVE e status esperado |
| 50 | Atualização multi-campo parcial, conflito ou resposta ambígua | NOVO | Lotes de até quatro campos com checagem individual; falha avisa possível parcial; sem replay automático |

## Caminho seguro de publicação e conferência

1. Aprovar CI e integrar o PR à `main`. O build do frontend **não publica** a API Zoho.
2. Em *Settings → Secrets and variables → Actions* configurar, por meio de administrador, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` e **o UUID existente** de `ZOHO_D1_DATABASE_ID`. Não criar banco novo sem migração de tokens.
3. Executar manualmente **Publicar API Zoho FLOWTASK (manual)** na `main`, digitando `PUBLICAR_FLOWTASK_ZOHO`. O Workflow preserva variáveis e exige o binding D1.
4. Confirmar em `GET https://flowtask-zoho-api.yhanrl16.workers.dev/health` a `release` `zoho-key-lookup-2026-11-09-v2` e `/api/update-stage`.
5. No painel Configurações → Importação de dados, usar **Verificar Worker publicado**, conferir OAuth e consultar aba vinculada. Usar uma venda de teste já existente. Verificar status anterior, chave e valor gravado na Zoho.
6. Se o Worker devolver erro após solicitar gravação, **não repetir automaticamente**: comparar a venda no Zoho, pois um timeout pode ocorrer depois de uma escrita efetiva.
7. Repetir o teste com status anterior vazio, status preenchido, mesma etapa, outra venda e um cadastro cuja Chave não exista. No teste de duplicidade, a API deve falhar **sem** alterar valores.
8. Se houver dois dispositivos, lembrar que os vínculos Zoho continuam armazenados localmente no navegador. A configuração compartilhada ainda não está implementada.

## Restrições conhecidas e melhorias futuras

- **Não é possível garantir transação atômica com alterações manuais simultâneas dentro da própria Zoho Sheet.** O Worker reconfere dados antes de casos sem condição de status e após a gravação; outras alterações externas podem ocorrer na janela entre leitura e escrita.
- **A sincronização em todos os dispositivos ainda depende de configuração compartilhada e autorização adequada**. A API Zoho atual exige administrador ativo; não se pode contornar o controle apenas removendo a verificação.
- **A inclusão de uma nova linha pode ser enviada e ter confirmação ambígua**; a trava de idempotência prioriza evitar duplicação em vez de reenviar cegamente.
- **O Worker não está publicado automaticamente por esta alteração**. O workflow criado exige a ação explícita do administrador.
- **Os testes unitários não substituem teste de integração com dados fictícios na Zoho real**.

**Fontes oficiais:**
- Zoho Sheet Data API — [Update records in worksheet](https://www.zoho.com/sheet/help/api/v2/update-records-in-worksheet.html)
- Zoho Sheet Data API — [Possible errors](https://www.zoho.com/sheet/help/api/v2/error.html)
- Zoho Sheet — [API Usage Limit](https://www.zoho.com/sheet/help/api/v2/usage_limit.html)
- Cloudflare — [Wrangler configuration / keep_vars](https://developers.cloudflare.com/workers/wrangler/configuration/)
