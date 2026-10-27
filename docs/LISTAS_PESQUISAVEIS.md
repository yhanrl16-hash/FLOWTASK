# Pesquisa nas listas e formulário compacto

As listas suspensas usam `SearchableSelect`, mantendo o seletor nativo, valores, validação obrigatória, permissões, desativação, eventos e identificação de presença por campo.

Clique na lupa ao lado da lista e digite parte do nome ou código. A busca ignora maiúsculas e acentos; palavras separadas podem aparecer em qualquer ordem. A lista acima mostra as opções filtradas. Escolha uma opção para confirmar. A seleção atual e a opção vazia continuam disponíveis, mesmo fora do filtro. Nenhum valor é gravado só por pesquisar. Limpar o texto restaura a lista. Escape fecha a pesquisa; Enter ou seta para baixo move o foco para o seletor sem enviar o formulário.

Aplicação em seletores de fornecedores, processos, modelos, empresas/obras, loteamentos, etapas, responsáveis, receitas, participantes, contas e configurações. Listas desativadas continuam desativadas; filtros não criam opções nem permitem valores livres.

O preenchimento manual do gerador usa uma grade responsiva: campos curtos ocupam menos colunas, nomes e loteamentos recebem mais largura, observações usam a linha completa. Textos longos usam áreas que crescem com o conteúdo nos navegadores com suporte a `field-sizing: content`, com redimensionamento manual disponível. Nenhum campo ou valor foi removido. Fornecedor sem UF continua permitido.

Validação automatizada: filtro com acentos, códigos, múltiplos termos, grupos desativados, seleção preservada, 2.000 opções, atributos nativos, valores importados e renderização do formulário com todos os campos. Não representa validação no navegador publicado. Sem alteração de regras Firestore.
