# CPF e CNPJ — formatação automática

## Comportamento

Campos exclusivos de CPF ou CNPJ recebem máscara **durante a digitação** e ao colar um documento:

- **CPF:** `000.000.000-00` (11 dígitos).
- **CNPJ numérico:** `00.000.000/0000-00` (14 posições).
- **CNPJ alfanumérico:** `00.000.000/E08G-12` (12 posições alfanuméricas e 2 dígitos verificadores numéricos).

A partir do 12º caractere numérico, o campo automático troca de máscara de CPF para CNPJ. Se houver letras, utiliza a máscara do CNPJ desde o início. O campo aceita colagem com ou sem pontuação, converte letras para maiúsculas, remove caracteres de separação indevidos e limita a extensão.

**Atenção:** esta é uma formatação de apresentação. Não comprova existência cadastral, titularidade nem validade dos dígitos verificadores. Não deve ser usada como autorização, autenticação ou validação jurídica.

O CNPJ alfanumérico foi introduzido pela Receita Federal em julho de 2026. O formato `XX.XXX.XXX/XXXX-DV` permanece para empresas novas e antigas; as últimas duas posições continuam numéricas. Fonte: [Receita Federal — CNPJ alfanumérico](https://www.gov.br/receitafederal/pt-br/acesso-a-informacao/acoes-e-programas/programas-e-atividades/cnpj-alfanumerico).

## Onde foi aplicado

- Cadastro de novo processo: documento do titular (inclusive documento buscado no cadastro do Google Sheets).
- Edição do processo: documento do titular.
- Acordo jurídico: CPF/CNPJ do beneficiário requerente.
- Campos adicionais configuráveis cujo título menciona CPF e/ou CNPJ **sem** PIX, OAB ou chave mista.
- Exibição do documento no detalhe do processo, visão de cancelamento administrativo e relatório PDF.

**Não aplicar máscara automaticamente** a campos mistos como **CPF / PIX**, **CPF / OAB / PIX**, porque uma chave PIX pode ser um telefone, e-mail ou identificador aleatório. Outros dados bancários não devem ser transformados em CPF/CNPJ.

## Compatibilidade e manutenção

- `src/utils/cpfCnpj.ts`: lógica pura de normalização, formatação e cálculo da posição do cursor.
- `src/components/CpfCnpjInput.tsx`: campo React controlado que preserva a seleção durante a formatação.
- `tests/cpfCnpjInput.test.tsx`: CPF, CNPJ numérico e alfanumérico, digitação parcial, colagem, limite e campos do catálogo.

Para documentos existentes, as telas formatam na **exibição**, mas não realizam migração automática no Firestore. Durante uma nova digitação, o valor fornecido ao estado do formulário já está formatado. Não remover pontuação indiscriminadamente em identificadores externos sem revisar integrações com Google Sheets.

## Verificações

```bash
npm test
npm run check
```

O GitHub Actions verifica automaticamente a suíte. Confirmar também digitação, colagem, backspace, edição no meio e exibição em celular usando ambiente de teste; testes de renderização estática não exercitam eventos reais do teclado.
