# FLOWTASK / Zoho Sheet — 100 hipóteses e correções

> Hipóteses de diagnóstico, não 100 causas confirmadas. O retorno `0 registros` foi observado; o cabeçalho na linha 2 foi identificado na captura. Nunca exponha tokens. API permanece somente leitura.

Fontes: https://www.zoho.com/sheet/help/api/v2/ e https://www.zoho.com/deluge/help/sheet/get-records.html

## Link e recurso

1. **ID de outra planilha.** Correção/verificação: Conferir ID no link aberto.
2. **Link de visualização não corresponde ao documento editado.** Correção/verificação: Comparar resource_id.
3. **Planilha clonada com novo ID.** Correção/verificação: Atualizar vínculo.
4. **Documento arquivado.** Correção/verificação: Restaurar acesso.
5. **Documento removido.** Correção/verificação: Verificar existência no Zoho.
6. **URL contém ID de outro datacenter.** Correção/verificação: Revisar host.
7. **Link aponta para versão antiga.** Correção/verificação: Copiar link atual.
8. **ID truncado no cadastro.** Correção/verificação: Colar URL completa.
9. **Espaços antes/depois do ID.** Correção/verificação: Normalizar identificação.
10. **Link público diferente do privado.** Correção/verificação: Utilizar ID da conta autorizada.

## Aba

11. **Nome da aba incorreto.** Correção/verificação: Copiar nome exato.
12. **Acentuação divergente.** Correção/verificação: Conferir acentos.
13. **Espaços finais no nome da aba.** Correção/verificação: Renomear/ajustar.
14. **Aba foi renomeada.** Correção/verificação: Atualizar cadastro.
15. **Aba duplicada ou semelhante.** Correção/verificação: Verificar guia correta.
16. **Aba oculta.** Correção/verificação: Selecionar guia válida e acessível.
17. **Dados estão noutra aba.** Correção/verificação: Configurar a aba preenchida.
18. **Aba excluída.** Correção/verificação: Restaurar ou selecionar outra.
19. **Nome com caractere especial.** Correção/verificação: Validar nome oficial.
20. **Nome visual não equivale ao ID.** Correção/verificação: Testar worksheet_id documentado.

## Cabeçalho

21. **Cabeçalho na linha 2.** Correção/verificação: Salvar header_row=2.
22. **Título mesclado na primeira linha.** Correção/verificação: Ignorar título.
23. **Cabeçalho em linha maior.** Correção/verificação: Informar linha real.
24. **Linha de cabeçalho vazia.** Correção/verificação: Corrigir mapeamento sem alterar original.
25. **Cabeçalho composto por várias linhas.** Correção/verificação: Definir linha tabular correta.
26. **Colunas com cabeçalho vazio.** Correção/verificação: Validar definição de colunas.
27. **Cabeçalhos duplicados.** Correção/verificação: Usar nomes distintos em vista de consulta.
28. **Células mescladas no cabeçalho.** Correção/verificação: Ler intervalo em vez de registros.
29. **Cabeçalhos como imagens.** Correção/verificação: Usar texto para mapeamento.
30. **Configuração antiga salva como 1.** Correção/verificação: Regravar 2 e confirmar retorno.

## Linhas e dados

31. **Dados antes da linha de cabeçalhos.** Correção/verificação: Ajustar linha de origem.
32. **Linhas após grandes blocos vazios.** Correção/verificação: Verificar intervalo real.
33. **Conteúdo apenas em fórmulas que retornam vazio.** Correção/verificação: Verificar valores calculados.
34. **Dados são imagens/objetos.** Correção/verificação: Utilizar API apropriada.
35. **Linhas filtradas por visão.** Correção/verificação: Testar consulta sem filtros.
36. **Dados pertencem a tabela externa.** Correção/verificação: Confirmar origem.
37. **Conteúdo criado após cache da API.** Correção/verificação: Atualizar e tentar novamente.
38. **Dados em células mescladas.** Correção/verificação: Consultar range.
39. **Dados começam depois do limite consultado.** Correção/verificação: Paginar índices.
40. **Linhas contendo apenas formatação.** Correção/verificação: Verificar conteúdo efetivo.

## Consulta da API

41. **Método incorreto.** Correção/verificação: Usar worksheet.records.fetch.
42. **Método enviado no lugar errado.** Correção/verificação: Conferir parâmetros POST.
43. **Parâmetro worksheet_name faltando.** Correção/verificação: Enviar nome.
44. **Parâmetro header_row ausente.** Correção/verificação: Informar valor.
45. **Parâmetro records_start_index inadequado.** Correção/verificação: Iniciar em 1.
46. **Parâmetro count incorreto.** Correção/verificação: Usar 100.
47. **Critério restritivo aplicado.** Correção/verificação: Consultar sem criteria.
48. **JSON retornou outra estrutura.** Correção/verificação: Inspecionar nomes de campos sem valores.
49. **API tabular não indexou a planilha.** Correção/verificação: Testar API de intervalo.
50. **Zoho retornou status success sem linhas.** Correção/verificação: Exibir diagnóstico e conferir indexação.

## Autorização

51. **Token expirado.** Correção/verificação: Renovar por refresh token.
52. **Refresh token revogado.** Correção/verificação: Reconectar a conta.
53. **Conta Zoho diferente da proprietária.** Correção/verificação: Autorizar conta com acesso.
54. **Permissão apenas em outro arquivo.** Correção/verificação: Conceder leitura ao documento.
55. **Escopo READ não concedido.** Correção/verificação: Refazer consentimento READ.
56. **Permissão de compartilhamento removida.** Correção/verificação: Revalidar compartilhamento.
57. **Permissão de pasta insuficiente.** Correção/verificação: Conferir acesso à pasta.
58. **Organização impõe política de API.** Correção/verificação: Consultar administrador.
59. **Conta suspensa.** Correção/verificação: Regularizar acesso.
60. **Token ligado a outro datacenter.** Correção/verificação: Reautorizar na região correta.

## Worker Cloudflare

61. **Worker Hello World publicado.** Correção/verificação: Publicar API correta.
62. **Versão antiga em produção.** Correção/verificação: Conferir deploy.
63. **Domínio antigo em ORIGIN.** Correção/verificação: Usar flowtask241.
64. **D1 binding ausente.** Correção/verificação: Criar ZOHO_DB.
65. **D1 aponta para banco errado.** Correção/verificação: Selecionar banco correto.
66. **Secret ausente.** Correção/verificação: Cadastrar variáveis.
67. **Chave criptográfica trocada.** Correção/verificação: Reconectar com segurança.
68. **CORS origem incorreta.** Correção/verificação: Corrigir origem específica.
69. **Redirecionamento HTTP não suportado.** Correção/verificação: Usar modo compatível.
70. **Exceção silenciosa no Worker.** Correção/verificação: Registrar etapa sem segredos.

## Frontend FLOWTASK

71. **Build antigo carregado.** Correção/verificação: Recompilar e atualizar.
72. **Cache de navegador.** Correção/verificação: Atualizar versão publicada.
73. **Estado inicial não recupera vínculo.** Correção/verificação: Carregar cadastro salvo.
74. **Seleção da categoria errada.** Correção/verificação: Escolher categoria correta.
75. **Consulta usa worksheet anterior.** Correção/verificação: Sincronizar seleção.
76. **Consulta usa header_row=1 por padrão legado.** Correção/verificação: Usar 2.
77. **Formulário não salva alterações.** Correção/verificação: Confirmar mensagem de salvamento.
78. **Link só salvo neste navegador.** Correção/verificação: Configurar no dispositivo atual.
79. **Versão do frontend incompatível com Worker.** Correção/verificação: Publicar ambos.
80. **Mensagem zero confundida com sucesso.** Correção/verificação: Exibir diagnóstico de vazio.

## Respostas e limites

81. **Zoho responde 2401.** Correção/verificação: Renovar token.
82. **Zoho responde 2403.** Correção/verificação: Conceder escopo correto.
83. **Zoho responde 2404.** Correção/verificação: Conferir acesso.
84. **Zoho responde 2862.** Correção/verificação: Conferir workbook.
85. **Zoho responde 2863.** Correção/verificação: Conferir worksheet.
86. **Zoho responde 2884.** Correção/verificação: Inspecionar cabeçalhos.
87. **Zoho responde 2894.** Correção/verificação: Corrigir header_row.
88. **Zoho responde 2920.** Correção/verificação: Corrigir nome de parâmetro.
89. **Zoho responde 2950.** Correção/verificação: Respeitar cooldown da API.
90. **Zoho responde 2866.** Correção/verificação: Registrar caso e contatar suporte.

## Proteções e validação

91. **Leitura de célula protegida confundida com proibição.** Correção/verificação: Testar permissão de leitura.
92. **Dados sensíveis bloqueados por política.** Correção/verificação: Aplicar permissões apropriadas.
93. **Consulta mistura categorias.** Correção/verificação: Vincular IDs por categoria.
94. **Teste usa planilha vazia.** Correção/verificação: Testar documento com dados autorizados.
95. **Teste usa dados fictícios diferentes.** Correção/verificação: Conferir ambiente.
96. **Erro de timezone em filtros.** Correção/verificação: Consultar sem data.
97. **Resultados chegam fora de ordem.** Correção/verificação: Associar resposta à solicitação.
98. **Resposta enorme é truncada.** Correção/verificação: Limitar prévia/paginar.
99. **Falha temporária de rede.** Correção/verificação: Repetir com backoff.
100. **Falta de auditoria do diagnóstico.** Correção/verificação: Logar apenas códigos e etapas.
