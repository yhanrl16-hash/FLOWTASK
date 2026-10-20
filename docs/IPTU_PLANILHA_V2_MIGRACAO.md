# Migração do cálculo de IPTU — planilha versão 2.0

A planilha de referência `COM 10 % Cálculo IPTU - Versão 2.0(1).xlsx` possui regras que ainda **não foram portadas integralmente** para o aplicativo. Não substituir o cálculo original por uma simples taxa de 10%.

## Fórmulas identificadas

- `K9 = G8-G9+1`: dias corridos inclusivos entre as datas.
- `K28 = (G10/365)*(G8-G9+1)`: proporcional do exercício com divisor 365.
- `K26`: proporcional de 365 dias acrescido dos débitos anuais em `E15:E24` e `J15:J24`.
- `K29`: aplica 10% sobre base calculada com divisor 360 e soma a própria base.
- A aba `TAB.PROT` contém faixas monetárias e valores adicionais; há fórmulas auxiliares e condicionais para localidades.

## Critérios de aceitação antes de ativar o cálculo

1. Implementar e validar todas as referências cruzadas, condicionais e faixas da planilha, inclusive o tratamento de anos anteriores.
2. Conferir valores de entrada, arredondamentos, dias inclusivos, ano bissexto e a distinção 365/360 com testes comparativos Excel × FLOWTASK.
3. Permitir apenas ao Administrador configurar ou substituir a planilha/modelo, com autorização no servidor (não apenas botão desabilitado).
4. Registrar versão da regra, responsável pela configuração e memória de cálculo por processo.
5. Manter custas cartorárias independentes de informações de notificação e incluídas uma única vez nos totais.

**Estado:** a migração fiel do Excel e o controle de acesso no servidor permanecem pendentes. A restrição implementada neste PR é apenas de interface e handlers para o vínculo do Google Sheets de processos, que não é o mesmo que vincular a planilha-modelo de IPTU.
