# Presença colaborativa por campo

Quando duas pessoas abrem o mesmo processo existente, o campo selecionado por
uma delas recebe um contorno colorido e uma etiqueta com seu nome na tela da
outra. Os demais campos continuam disponíveis. Se ambas selecionarem o mesmo
campo, o formulário mostra um aviso para conferir as alterações antes de salvar.

## Cobertura

- Formulário Editar Processo: dados cadastrais, responsáveis, distrato, acordo,
  vistoria, pagamentos e campos personalizados identificados.
- Detalhes do processo: campos administrativos, comentários/pendências
  identificados, IPTU, receitas e datas/referências de pagamento.
- Linhas de IPTU, receitas e parcelas usam IDs persistidos, nunca a posição
  da linha. Campos compartilhados usam a mesma chave nos dois formulários.
- Um campo de outra aba interna aparece marcado quando essa aba for aberta.
  O aviso superior indica outros participantes mesmo quando o campo não está
  visível. Contornos não são desenhados sobre outro modal ou campo oculto.
- Cadastros novos ainda não salvos são rascunhos independentes: não há um
  processo compartilhado para marcar. Este recurso não cobre configurações
  globais, o editor externo Google Sheets ou toda interação da aplicação.

## Dados e autorização

Cada escopo aberto usa uma sessão em
`flowtaskProcesses/{processId}/editingPresence/{uid}_{uuid}`. O documento contém
somente `uid`, `name`, `field`, `lastSeen` e `expiresAt`. Nenhum valor digitado,
nome de cliente, CPF, token ou conteúdo do formulário é enviado nesse registro.

As regras exigem conta autorizada e ativa, processo existente, identidade
correspondente ao proprietário da sessão, nome do perfil e timestamps válidos.
Cada pessoa só grava/exclui sua própria sessão. A leitura segue o acesso atual
aos processos e não altera essas permissões. As regras recusam campos extras.

Ao focar um campo, a sessão é publicada; blur, aba oculta ou fechamento removem
a sessão quando a rede permite. A sequência de escrita garante que uma resposta
atrasada de foco não vença o blur/fechamento. A manutenção ocorre a cada 15 s.
Sessões sem atualização por 45 s são ignoradas; a verificação visual pode levar
até mais 15 s. Quedas abruptas de conexão/energia não removem instantaneamente
uma sessão. Pode-se configurar TTL na collection group `editingPresence`, campo
`expiresAt`, para limpeza física assíncrona dos registros vencidos.

## Limites e publicação

Esta é presença do foco, não prova de digitação ou alteração salva. Não trava
campos, não combina alterações simultâneas e não modifica a rotina existente
de gravação do processo. Contornos e nomes são avisos de colaboração; alterações
simultâneas ainda precisam ser coordenadas antes de salvar.

Publicar primeiro as regras do Firestore e confirmar sucesso no projeto correto;
depois publicar o frontend no Cloudflare. Atualizar só o frontend resulta em
marcação indisponível se as regras antigas recusarem a nova subcoleção. O workflow
existente de regras pode ser disparado ao integrar na main; conferir seu resultado
separadamente do build/deploy do frontend.

## Validação

```bash
npm run lint
node --import tsx tests/fieldPresence.test.ts
node tests/collaborativeProcessScope.test.mjs
node tests/firestoreRulesIntegrity.test.mjs
node tests/googleAuth.test.mjs
node --import tsx tests/financialSummary.test.tsx
npm run build
```

Os testes verificam expiração/deduplicação, chaves estáveis por linha, fila de
escrita e remoção, recuperação de erro, contornos/nomes e foco/blur com DOM
simulado. As verificações de regras nesses testes são estruturais, não substituem
o Firestore Emulator. Homologar com dois usuários autorizados no mesmo processo:
focar campos diferentes, focar o mesmo campo, trocar abas, rolar a tela, abrir
edição sobre detalhes, fechar a tela e simular queda de conexão. Confirmar também
que outro processo não exibe esses marcadores e que usuários não autorizados
não conseguem ler/escrever a subcoleção.
