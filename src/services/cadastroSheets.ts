export const CADASTRO_HEADERS = ['Cód. empresa','Chave','Empresa','Cód. obra','Obra','Identificador','CCI','Logradouro','Venda','Status da unidade','Tipologia de produção','Valor de tabela','Cód. cliente','Nome do cliente','CPF/CNPJ do cliente','Data da venda','Distrato por cessão','Data do distrato','Data de cessão','Categoria de distrato','Status da inad.','Nº de parcelas inadimplentes','Valor pago s/ encargos','Sin. de neg. s/ encargos','Obs','E-mail','Telefone','Endereço','Número','Complemento','Bairro','CEP','Cidade','UF','Area','Titular (IPTU)','RESPONSABILIDADE'];
export type CadastroVenda = Record<string, string>;
const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ');

export async function findCadastroVenda(token: string, spreadsheetId: string, venda: string, obra: string): Promise<CadastroVenda> {
  if (!token) throw new Error('Conecte sua conta Google antes de consultar os cadastros.');
  if (!spreadsheetId) throw new Error('Vincule a planilha de dados cadastrais antes de consultar.');
  if (!venda.trim() || !obra.trim()) throw new Error('Informe o número da venda e a obra.');
  const range = encodeURIComponent("'Dados Cadastrais'!A1:AK");
  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${range}`, {headers: {Authorization: `Bearer ${token}`}});
  if (!response.ok) throw new Error(response.status === 404 ? 'A aba Dados Cadastrais não foi encontrada na planilha vinculada.' : `Falha ao consultar dados cadastrais (HTTP ${response.status}).`);
  const data = await response.json();
  const rows: string[][] = data.values || [];
  if (!rows.length) throw new Error('A aba Dados Cadastrais está vazia.');
  const headers = rows[0].map(normalize);
  const saleIndex = headers.indexOf(normalize('Venda'));
  const workIndex = headers.indexOf(normalize('Obra'));
  const workCodeIndex = headers.indexOf(normalize('Cód. obra'));
  if (saleIndex < 0 || workIndex < 0) throw new Error('Cabeçalhos Venda e Obra não encontrados na primeira linha da aba Dados Cadastrais.');
  const matches = rows.slice(1).filter(row => normalize(String(row[saleIndex] || '')) === normalize(venda) && (normalize(String(row[workIndex] || '')) === normalize(obra) || (workCodeIndex >= 0 && normalize(String(row[workCodeIndex] || '')) === normalize(obra))));
  if (!matches.length) throw new Error('Nenhum cadastro encontrado para esta venda e obra.');
  if (matches.length > 1) throw new Error('Foram encontrados cadastros duplicados para esta venda e obra. Corrija a planilha antes de continuar.');
  return Object.fromEntries(rows[0].map((header, index) => [header.trim(), String(matches[0][index] || '')]));
}
