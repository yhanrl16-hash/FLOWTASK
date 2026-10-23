# FLOWTASK — Lista de validação de loteamentos

## Opções iniciais

O campo **Loteamento** nos cadastros de novos processos, edições e no gerador de comentários
sobre taxa municipal de troca de titularidade usa as opções do catálogo:

1. CAMPO BELLO (ICONE)
2. CAMPO BELLO LUZ (CBLUZ)
3. COND. PRIVILLEGE (CONP)
4. FLOR DO CERRADO (RCJI)
5. JARDIM BOULEVARD (FFR)
6. JARDIM DOS IPES (B1)
7. JARDIM DOS IPES (G6)
8. JARDIM DOS IPES I (A3)
9. JARDIM DOS IPES II (A4)
10. JARDIM DOS IPES III (A5)
11. JARDIM EUROPA (P4)
12. LAGUNA I (LAGUN)
13. LAGUNA II (ITAGY)
14. LAGUNA III (L6)

As opções iniciais ficam em `DEFAULT_LOTEAMENTOS` dentro de
`src/services/formCatalog.ts`. Diferenças de caixa, espaços e acentos
não geram alternativas duplicadas.

## Como adicionar loteamentos

1. Entre no FLOWTASK como administrador.
2. Abra **Configurações → Configurações gerais → Cadastro e opções de novos processos**.
3. Na seção **Loteamentos — lista de validação**, informe o nome no campo
   **Novo loteamento**.
4. Clique **+ Acrescentar loteamento**.
5. Clique **Salvar cadastro e opções** para gravar a lista.

O catálogo atual usa **localStorage do navegador** (`flowtask_form_catalog_v1`).
Portanto, opções personalizadas são locais àquele navegador, não são
automaticamente compartilhadas com outros usuários ou dispositivos.
Os 14 nomes embutidos no código ficam disponíveis a todos que recebam o
novo frontend. Para compartilhar novos loteamentos entre usuários será
necessária uma integração adicional com armazenamento centralizado e
permissões adequadas (não habilitada nesta mudança).

## Preservação de valores existentes

Cadastros históricos e registros importados do Google Sheets poderão
conter loteamentos não presentes na lista. O sistema **não altera esses
valores automaticamente**; o campo exibe o valor existente para
conferência, permitindo escolher uma opção padronizada. Um nome novo
digitado livremente não pode ser criado diretamente nos formulários;
ele deve ser cadastrado na seção de configurações.

## Não altera cálculos e processos

A mudança não altera IPTU, custas, valor provisionado, permissões,
exportações ou números de processo. Os campos cadastrais opcionais
continuam opcionais.

## Testes

```bash
npm run lint
npx tsx tests/loteamentos.test.tsx
npm run build
```

A compilação no GitHub Actions valida o TypeScript, o catálogo e os
componentes. O deploy no Cloudflare Pages é separado do commit no GitHub.
