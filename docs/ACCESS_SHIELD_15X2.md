# FLOWTASK — 15 riscos e 30 controles defensivos

Escopo: uma nova camada de segurança para APIs Express **independente de Firebase e Cloudflare**. O FLOWTASK atual é React/Vite e **não usa automaticamente** essa camada: é necessário integrar e publicar uma API segura antes que os controles protejam os processos reais.

Não é possível impedir que alguém veja os arquivos públicos HTML/JS somente com uma chave escondida no navegador. A proteção efetiva ocorre no servidor; um programa externo pode simular cabeçalhos de navegador. Não trate IP, User-Agent, Origin ou CORS como prova de identidade.

## Duas soluções para cada risco

A primeira medida **bloqueia** acessos; a segunda **detecta/audita** tentativas. "Pendente" significa que precisa integrar rotas e dados reais, não que exista uma falha confirmada no FLOWTASK.

| # | Risco | Solução 1 — prevenção | Solução 2 — detecção | Estado |
|---|---|---|---|---|
| 1 | Login contornado | Validar a sessão no servidor em cada rota privada | Auditar cada requisição anônima (anonymous_request) | Implementado no gateway |
| 2 | Rota interna escondida | Negar por padrão toda a área /api, inclusive endpoints não conhecidos | Auditar varredura de diretórios (probe_rejected) | Implementado no gateway |
| 3 | Estado do navegador alterado | Validar o cookie opaco e consultar a conta ativa no servidor | Auditar sessão rejeitada e perfil revogado (session_rejected) | Implementado no gateway |
| 4 | Parâmetro de URL adulterado | Validar parâmetros e permissão sobre o recurso específico | Auditar parâmetros inválidos e tentativas fora do escopo | Pendente por controlador |
| 5 | Endpoint público esquecido | Montar toda rota privada sob buildGuardedApi | Manter testes de acesso anônimo para cada rota acrescentada | Estrutura pronta; integrar rotas |
| 6 | Segredo publicado em JavaScript | Manter chaves e verificação de senha exclusivamente no backend | Scanner de segredos no CI e rotação das credenciais expostas | Segredos não embutidos; scanner pendente |
| 7 | Permissões inconsistentes | Exigir requirePermission em ações por função | Auditar permission_denied | Implementado no gateway; mapear permissões |
| 8 | IDOR por número de processo | Verificar direito ao processo individual no banco | Auditar solicitação negada sem registrar dados sensíveis | Pendente da fonte de dados |
| 9 | Dependência desatualizada | Atualizar ou substituir versão vulnerável | Auditoria recorrente de dependências e versões travadas | Pendente no CI |
| 10 | WebSocket sem proteção | Autenticar o handshake e revalidar sessões ao longo da conexão | Auditar conexões e mensagens negadas | Pendente; módulo atual é HTTP |
| 11 | Injeção de entrada | Validar esquemas e parametrizar consultas | Auditar categoria de entrada inválida sem capturar payload | Pendente por controlador |
| 12 | Backup exposto | Não publicar backups na pasta estática e exigir autenticação | Bloquear e auditar tentativas de acesso a /backup | Detecção HTTP pronta; armazenamento pendente |
| 13 | Debug em produção | Desabilitar ferramentas internas, bloquear paths conhecidos | Auditar /debug e caminhos semelhantes | Implementado no gateway |
| 14 | Link de processo compartilhado | Usar token único, curto, revogável e vinculado ao recurso | Auditar uso de link vencido, repetido ou inválido | Pendente do recurso |
| 15 | Módulos sem proteção uniforme | Centralizar autenticação, CSRF e autorização antes dos controladores | Testar logout, permissão, expiração, força bruta e tentativas suspeitas | Estrutura e testes-base implementados |

## Código entregue

- server/accessShield.mjs: gera token aleatório de 256 bits após credenciais válidas, guarda apenas digest SHA-256 no armazenamento de sessões, define cookie __Host com HttpOnly/Secure/SameSite=Strict e cria um segundo segredo aleatório para proteção CSRF.
- Sessões possuem expiração absoluta de 8 horas, inatividade de 20 minutos, revogação no logout e conferência da conta ativa em cada chamada.
- Limita tentativas de login por origem de rede e identificador (limites configurados no módulo). Os eventos de auditoria usam HMAC do identificador de rede, sem gravar senhas, cookies, tokens ou o corpo das requisições.
- RequireSession bloqueia visitantes sem cookie. RequirePermission bloqueia usuários sem privilégio. O gateway nega APIs não autenticadas por padrão e responde com erros genéricos.
- Testes em tests/accessShield.test.mjs cobrem cookie, token CSRF, autorização, tentativas de força bruta, rotas suspeitas, logout e desativação.
- O módulo não cria usuário automaticamente, não muda telas do aplicativo atual e não modifica Firebase/Cloudflare.

## Integração indispensável

Para ativar, crie/implante um serviço de API Express que importe buildGuardedApi e forneça os seguintes adaptadores **reais, exclusivamente do servidor**:

1. verifyCredentials(usuario, senha): verifica senha contra hash forte (ex.: Argon2id), retorna somente identidade previamente autorizada ou null. Nunca armazene senhas em texto puro.
2. getAccount(uid): revalida a identidade, status ativo, perfis e permissões na fonte confiável.
3. sessionStore: métodos get(hash), put(hash, session, ttlMs) e delete(hash), com armazenamento persistente/compartilhado, por exemplo Redis.
4. limiter: método hit(key, máximo, janelaMs), com contador distribuído.
5. audit(evento): grava os alertas em coletor confiável, protegido e monitorado.
6. auditKey: segredo aleatório exclusivo do servidor de pelo menos 32 caracteres. Não colocá-lo em arquivos Vite, variáveis VITE_ ou no GitHub.
7. allowedOrigins: lista explícita dos domínios legítimos, com HTTPS.

Exemplo mínimo de conexão, após implementar os adaptadores:

~~~js
import {buildGuardedApi} from './server/accessShield.mjs';

const {app} = buildGuardedApi({
  verifyCredentials: (username, password) => accounts.verify(username, password),
  getAccount: uid => accounts.getAuthorized(uid),
  sessionStore: redisSessionAdapter,
  limiter: distributedRateLimiter,
  audit: event => securityEvents.write(event),
  auditKey: process.env.FLOWTASK_AUDIT_HMAC_KEY,
  allowedOrigins: ['https://DOMINIO-OFICIAL'],
}, (router, guard) => {
  router.get('/processos', guard.requirePermission('process:read'), listarProcessos);
  router.get('/processos/:id', guard.requirePermission('process:read'), async (req, res) => {
    // Validação específica do processo é obrigatória contra IDOR.
    const item = await processos.buscarAutorizado(req.flowtaskAccess.uid, req.params.id);
    if (!item) return res.status(404).json({error: 'not_found'});
    return res.json(item);
  });
});
app.listen(process.env.PORT || 3001);
~~~

Não rode o exemplo antes de implementar os adaptadores. createMemorySessionStore e createMemoryRateLimiter são somente de desenvolvimento/testes e **não funcionam em NODE_ENV=production** por decisão de segurança.

Recomendações operacionais: servir a API em HTTPS, configurar corretamente proxies confiáveis, usar logs centralizados com retenção, criar alertas de abuso, revisar permissões por processo, manter backups fora da raiz pública e rodar varredura de dependências no CI.

## Validação

Execute: node --check server/accessShield.mjs; npm run check.

Com a API de teste funcionando, confirme: 401 para requisições sem cookie; 403 para permissão insuficiente ou CSRF incorreto; 429 para tentativas excessivas; 404 para caminhos suspeitos; 401 após logout, conta desativada ou expiração.

**Não confunda inclusão do código no GitHub com proteção implantada no FLOWTASK.** A segurança dos dados reais continua dependendo dos serviços e rotas que atualmente os atendem. Nenhuma solução baseada somente em código do cliente consegue impedir todos os acessos externos.
