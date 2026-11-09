# Central de Parâmetros do FLOWTASK original

## Objetivo
A aba **Central de Configurações → Parâmetros** reúne as entradas dos editores existentes sem duplicar estados, lançar dados financeiros ou criar uma configuração paralela. A pesquisa encontra categorias, descrições e origens. Selecionar uma categoria monta **somente o editor original** correspondente.

## Mapeamento de migração da navegação
| Parâmetros | Editor original | Persistência existente |
| --- | --- | --- |
| Cadastros, modelos e integrações | `AdvancedSettingsView` (antes em Configurações gerais) | `flowtask_advanced_settings_v1`, fórmulas oficiais e catálogos no `localStorage`; vínculos de integração mantidos |
| Preferências e responsáveis | `SystemPreferencesView` e `ProcessAssigneeSettings` | `flowtaskSettings/preferences` e regras dos responsáveis no Firestore |
| Regras de negócio e cálculos | `RulesAndCalcConfigView` | Manual e configurações existentes; **não** reescreve processos |
| Aparência, contraste e cores | `LayoutThemeSettings` | Preferências do navegador |
| Identidade visual e ícone | Configurações gerais / `FlowtaskBrandSettings` | Ícone do navegador |
| Relatórios em branco | `BlankReportTemplateSettings` | Geração local de PDF |
| Usuários e departamentos | `AccountManagementView` | Firebase e políticas existentes, restrito ao administrador |
| Etapas e fluxos | Gerenciador de etapas | Firestore, restrito ao administrador |
| Auditoria compartilhada | Configuração da auditoria | Firestore e regras atuais |
| Planilhas, Zoho e importação | `ZohoSheetPanel` e configurações de planilhas | Fontes e conexões já vinculadas; restrito ao administrador |

O menu lateral de Usuários, Regras e Etapas, assim como o atalho de planilhas do sistema, direcionam ao editor correspondente **dentro de Parâmetros**. As abas antigas podem continuar como caminhos de compatibilidade; todas usam o mesmo editor e o mesmo dado.

## Migração segura
1. **Não exportar ou importar dados de `localStorage` para Firestore de forma silenciosa.** O navegador pode ter versões diferentes; a migração requer mapeamento de propriedade, autorização administrativa, consentimento e resolução explícita de conflitos.
2. **Não apagar chaves locais ou documentos remotos.** As preferências e configurações preexistentes são recuperadas pelos mesmos serviços e chaves dos respectivos editores, inclusive após a mudança de aba.
3. **Não transformar preferências informativas em regras efetivas sem integração de seus consumidores.** Por exemplo, um padrão numérico em `SystemPreferencesView` não substitui um parâmetro financeiro manual do processo.
4. **Não migrar valores de processos para configuração global.** `ProcessTask` e os documentos autorizados no Firestore continuam a fonte de dados financeiros e de revisão.
5. **Não expor credenciais, tokens ou parâmetros de autenticação nas configurações.** Validação real permanece nas regras do Firestore/backend, não na visibilidade dos botões.
6. **Não alterar nem recalcular registros históricos, notas ou comentários existentes.** A central apenas reorganiza o acesso às configurações.

## Verificação
- `tests/configurationParametersHub.test.tsx`: catálogo, navegação, visibilidade administrativa, migração de interface e origem dos dados.
- `tests/activeNavigationTabs.test.mjs`: seleção visual global.
- `npm run check:consistency`, `npm run check`: contratos de manutenção e build.
- Publicação no Cloudflare e regras implantadas no Firebase são etapas independentes e precisam de verificação específica.
