# FlowTributos — motor independente em nuvem

O Workspace → FlowTributos passa a utilizar a API autenticada do próprio FLOWTASK. A extensão independente v0.22 não é modificada, não precisa ser instalada e não participa desse fluxo.

## Publicação

O Worker existente mantém os assets estáticos e passa a encaminhar somente /api/flowtributos/* para worker/index.js. A configuração Wrangler adiciona o binding Browser Run FLOWTRIBUTOS_BROWSER e o Durable Object SQLite FlowTributosJob. Não há pacote Puppeteer/Playwright adicional: usa-se o método script() do binding oficial com o runner Playwright. O recurso de custom scripts ainda é beta; confirme disponibilidade e quotas na conta de produção.

Execute npm run check e npx wrangler deploy --dry-run antes de publicar pelo pipeline existente. A publicação efetiva cria a migração flowtributos-v1 e pode consumir quotas/cobranças de Browser Run e Durable Objects. Não é necessário colocar tokens Cloudflare no frontend nem alterar as regras Firestore. Para testar com Wrangler utilize o binding remoto conforme a documentação do Browser Run.

Referências: https://developers.cloudflare.com/browser-run/script/ e https://developers.cloudflare.com/durable-objects/

## Operação

1. Entre como administrador ativo, com departamento ativo e política aceita.
2. Abra Workspace → FlowTributos. A disponibilidade do motor é verificada automaticamente.
3. Informe um CCI ou intervalo (até 500) e confirme a consulta autorizada.
4. O controlador reutiliza uma sessão remota por lote, recarrega a página entre imóveis, pesquisa o CCI, confirma a linha exata e o botão azul, salva o cadastro, abre o extrato, identifica débitos ou ausência confirmada e salva o resultado antes de avançar.
5. A fila usa alarmes persistentes. A interface consulta progresso/logs a cada cinco segundos. Fechar a página do FLOWTASK não cancela o lote.
6. Exporte o relatório JSON antes de iniciar outro lote; há um último lote por usuário. O novo lote exige confirmação da substituição.
7. Cancelar impede novas consultas, preservando os dados; uma operação remota em andamento pode levar até seu limite para terminar.

## Segurança e limites

A API exige token Firebase e valida o mesmo token através de leituras autorizadas pelo Firestore; confirma perfil de administrador, departamento e aceite vigente. O ID autenticado identifica o Durable Object privado. Não guarda o token nem aceita URLs, seletores ou código arbitrário do cliente. Nome e CPF/CNPJ não são extraídos por este motor. CCI, endereço e débitos ainda podem ser dados pessoais e precisam de autorização e proteção. Não há gravação automática nos processos nem em Firestore. A autorização é revalidada nas chamadas à API; o lote autorizado no início pode continuar após a página fechar, sem revalidação contínua da sessão do usuário no processamento em segundo plano.

Há um reprocessamento automático de falhas comuns por CCI; após isso registra a falha e avança. A fila respeita limitações do Browser Run, aguarda Retry-After quando presente, e pausa em bloqueios persistentes, CAPTCHA ou restrição municipal. Não contorna essas proteções. A execução remota utiliza recursos pagos ou limitados conforme o plano da conta.

A extração é experimental para Porto Nacional. Somente considera cobertura completa quando há contador explícito de linhas compatível e valores reconhecidos; as demais leituras ficam sinalizadas como parciais. Não confunde grade vazia com ausência de dívida. Limite de 300 linhas por imóvel e limite de tamanho do registro; truncamento é sinalizado. Ainda não percorre todas as páginas/grades virtualizadas nem emite boletos. O log mostra etapas em curso e eventos detalhados devolvidos ao término de cada script remoto, não uma transmissão de eventos DOM por segundo.

## Testes antes da produção

- node --test tests/flowtributos-cloud.test.mjs
- npm run check e validação do Wrangler
- Consultar um imóvel autorizado no portal real, confirmar extração e comparar valores com o portal.
- Testar um intervalo curto com débitos, sem débitos e falhas; fechar a interface e voltar.
- Confirmar acesso negado sem token, com não administrador e perfil inativo; conferir isolamento entre usuários.
- Verificar custos, limites, logs, cancelamento e exportação.

Os testes simulados do controlador não substituem o teste no Browser Run real. A interface antiga da extensão continua disponível separadamente, mas o Workspace não depende dela.

## Correção cloud-2 — sessão reutilizada e HTTP 429

A sessão é reutilizada entre imóveis e na recuperação de falhas comuns, exclusivamente para o próprio lote/usuário. Ao terminar ou cancelar, solicita-se seu fechamento. Sessões expiradas são readquiridas com espera mínima de 25 segundos; o sistema não tenta contornar cotas. HTTP 429 respeita Retry-After e usa espera progressiva, ou aguarda a próxima virada UTC quando o provedor identifica cota diária esgotada. O log registra a categoria, status HTTP, códigos e localização de erro do provedor, duração, modo de aquisição/reuso e consumo informado, sem incluir corpo bruto, URLs, credenciais ou identificadores de sessão. Erros de sintaxe/referência e configuração interrompem o lote sem classificar imóveis como sem débitos. Os scripts remotos agora são literais, para que o empacotamento do Worker não introduza dependências de helpers no contexto remoto. A cota diária continua aplicável; o ajuste não garante execução de centenas de consultas no plano gratuito. Valide no ambiente real antes de considerar a extração integral aprovada.
