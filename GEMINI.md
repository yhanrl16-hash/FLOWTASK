# FLOWTASK — Contexto para Gemini CLI

**Ler `AGENTS.md` antes de realizar alterações.** É o documento mestre do **Sistema Castelo de Cartas**.

Evite efeitos em cascata: analise consumidores e dados persistidos, preserve permissões e cálculos, altere a menor área possível, valide TypeScript/build/testes e informe com exatidão o estado do GitHub, Cloudflare e Firebase.

O **Sistema Âncora**, documentado em [docs/MODO_ANCORA.md](docs/MODO_ANCORA.md), exige confirmar correções anteriores antes de editar e solicitar aprovação explícita do responsável quando a mudança modificar um contrato protegido. Não é bloqueio automático; preserve os testes de regressão.

Este arquivo é apenas um ponteiro para o documento central e não autoriza ações não solicitadas.

Para localizar módulos e testes, consulte também [docs/ARQUITETURA_E_MODULOS.md](docs/ARQUITETURA_E_MODULOS.md) e [docs/GUIA_PARA_FERRAMENTAS_DE_IA.md](docs/GUIA_PARA_FERRAMENTAS_DE_IA.md). O comando de validação completo é `npm run check` (TypeScript, suíte automatizada e build). `AGENTS.md` continua sendo a referência central.

## Sistema Corrente

**Leia [docs/MODO_CORRENTE.md](docs/MODO_CORRENTE.md) e [docs/CONSISTENCY_MAP.json](docs/CONSISTENCY_MAP.json) antes de qualquer edição.** A mudança deve manter fontes de dados únicas, verificar dependências entre telas, detectar defeitos equivalentes e validar contratos com `npm run check:consistency`. Correção automática é limitada a casos seguros de contraste; não alterar dados ou permissões por analogia.

## Memória de erros de lógica e cálculo

**Antes de editar, consulte [docs/REGISTRO_ERROS_LOGICA_CALCULO.md](docs/REGISTRO_ERROS_LOGICA_CALCULO.md) e `docs/KNOWN_LOGIC_CALCULATION_ERRORS.json`.** Compare o bug com as ocorrências já registradas e execute os testes vinculados. Ao corrigir ou descobrir falhas, atualize o catálogo com causa, comportamento e teste de regressão, sem dados de usuários; uma mudança no GitHub não comprova validação em produção.
