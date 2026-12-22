# Gerenciador de notas automáticas — ponto de implementação

Solicitação FT-20261222-FLOWRESTANTE, continuidade das notas da Dashboard e processos.
O modelo puro em `src/utils/systemNoteDefinitions.ts` descreve os quatro modelos canônicos,
identificadores, campos permitidos, filtros, blocos, ordenação e agrupamento, localização,
aparência, funções, ativação, criação, duplicação e restauração de rascunhos.
Os geradores e a interface em uso permanecem inalterados por esta etapa. Este módulo não
constitui um serviço administrativo nem controle de acesso.

## Integração pendente
1. Renderizador determinístico, sem eval, HTML cru ou propriedades arbitrárias; reutilizar
   as populações canônicas de aprovação, correção e pendências, manter IDs, numeração,
   impressão e dados confirmados; testes de condições, blocos, agrupamento e limites.
2. Gerenciador em Configurações avançadas → Notas do sistema: lista, formulários, seleção
   de etapas/subetapas e campos, editor de blocos, duplicação, restauração e ativação.
   Toda alteração começa em rascunho; prévia com dados sintéticos por padrão, confirmação
   do mesmo rascunho e aviso de concorrência se a versão publicada mudar. Não salvar
   a prévia como nota manual.
3. Persistência compartilhada versionada, com autorização de administrador ativo na
   camada Firestore/backend, sem reutilizar a configuração local do navegador como
   controle de acesso. Regras devem limitar schema, campos, tamanhos, operação e
   versão, impedir exclusões/recriação silenciosa dos originais e verificar identidade
   do editor. Leitura por funções autorizadas e nota ativa; transparência: isso não
   altera permissões originais de consulta aos processos. Não armazenar conteúdo
   gerado, dados de clientes ou credenciais na configuração.
4. Integrar projeção/visibilidade em todas as superfícies, atalhos, pesquisa e impressão;
   nenhuma aplicação parcial deve substituir notas atuais antes da configuração confirmada.
5. Testes unitários, renderização React, duas sessões concorrentes, negativas de acesso
   no emulador, consistência, TypeScript, build e revisão visual desktop/mobile.
   Sem deploy e sem operações em dados reais. Rollback de código não deve apagar
   configurações já confirmadas. A autorização de produção não faz parte deste PR.

Validação da etapa de modelo: testes isolados com dados sintéticos; sem serviço Firestore
nem UI habilitada, sem evidência de compilação integral.
