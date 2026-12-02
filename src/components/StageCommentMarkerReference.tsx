import React,{useState} from 'react';
import {STAGE_COMMENT_TOKENS} from '../utils/stageTransitionComment';

type Marker=typeof STAGE_COMMENT_TOKENS[number]|'ENCAMINHAMENTO';
const descriptions:Record<Marker,{description:string;example:string}>={
 ENCAMINHAMENTO:{description:'Frase completa de encaminhamento, com o nome da etapa de destino.',example:'PROCESSO ENCAMINHADO PARA AGUARDANDO APROVAÇÃO.'},
 ETAPA:{description:'Nome da etapa de destino, em letras maiúsculas.',example:'AGUARDANDO APROVAÇÃO'},
 CATEGORIA:{description:'Categoria registrada no processo, em letras maiúsculas.',example:'DISTRATO UNILATERAL'},
 PRIORIDADE:{description:'Prioridade registrada no processo, em letras maiúsculas.',example:'ALTA'},
 ID_CLIENTE:{description:'Código do cliente registrado no cadastro.',example:'12345'},
 NOME_CLIENTE:{description:'Nome do cliente, em letras maiúsculas.',example:'CLIENTE EXEMPLO'},
 QUADRA:{description:'Quadra cadastrada, sem o prefixo QD.',example:'14'},
 LOTE:{description:'Lote cadastrado, sem o prefixo LT.',example:'19'},
 EMPREENDIMENTO:{description:'Loteamento; na ausência, empreendimento ou empresa SPE.',example:'LOTEAMENTO EXEMPLO'},
 CAMINHO:{description:'Caminho cadastrado nos campos personalizados ou caminho local de documento registrado. Não gera caminhos novos.',example:'C:\\Processos\\Exemplo'},
 IDENTIFICACAO:{description:'Identificação composta pelo ID do cliente, nome, quadra, lote e empreendimento, quando registrados.',example:'ID: 12345 - CLIENTE EXEMPLO - QD 14 - LT 19 - LOTEAMENTO EXEMPLO'},
 PAGAMENTO_IPTU_TAXAS:{description:'Linhas de programação de pagamento de IPTU e taxas, quando geradas pela regra existente de restituição positiva. Agrupa somente quando os dados de programação coincidem; indica informações faltantes conforme a regra vigente.',example:"PAGAMENTO DE IPTU E TAXAS PARA O DIA 15/12/2026 PROC'S DE PGTO 1234"}
};
const markers:Marker[]=['ENCAMINHAMENTO',...STAGE_COMMENT_TOKENS];
export function StageCommentMarkerReference(){
 const [feedback,setFeedback]=useState('');
 async function copy(marker:Marker){
  const value='{'+marker+'}';
  try{await navigator.clipboard.writeText(value);setFeedback(value+' copiado.');}
  catch{setFeedback('Não foi possível copiar automaticamente. Selecione e copie '+value+' na tabela.');}
 }
 return <section aria-label="Relação de marcadores disponíveis" className="rounded-xl border border-slate-300 p-3 space-y-3">
 <div><h4 className="font-bold text-sm">Marcadores disponíveis ({markers.length})</h4>
 <p className="text-xs text-slate-500">Relação completa dos marcadores aceitos pelo modelo de comentários. Copie o marcador, incluindo as chaves, e cole no local desejado do texto. Os exemplos são apenas ilustrativos.</p></div>
 <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th scope="col" className="p-2">Marcador</th><th scope="col" className="p-2">Informação substituída</th><th scope="col" className="p-2">Exemplo de resultado</th><th scope="col" className="p-2">Ação</th></tr></thead>
 <tbody>{markers.map(marker=><tr key={marker} className="border-b align-top"><th scope="row" className="p-2 font-mono select-text whitespace-nowrap">{'{'+marker+'}'}</th><td className="p-2 min-w-[170px]">{descriptions[marker].description}</td><td className="p-2 min-w-[160px] break-all font-mono">{descriptions[marker].example}</td><td className="p-2"><button type="button" className="rounded-lg border px-2 py-1 text-xs font-semibold" aria-label={'Copiar {'+marker+'}'} onClick={()=>void copy(marker)}>Copiar</button></td></tr>)}</tbody></table></div>
 <p role="status" className="text-xs">{feedback}</p>
 <div className="space-y-1 rounded-lg border p-2 text-xs"><p className="font-semibold">Regras de utilização</p><p>Utilize os marcadores exatamente como exibidos, em maiúsculas. Quando um marcador não reconhecido ou sem valor estiver presente, o gerador elimina a linha correspondente. Evite reunir informações opcionais na mesma linha.</p><p>As etapas reconhecidas como Arquivo ou Finalização utilizam o comentário próprio de encaminhamento final, independentemente do modelo personalizado.</p><p>Os valores são obtidos do processo. A tabela não cria novos marcadores, não modifica comentários históricos nem altera regras financeiras.</p></div>
 </section>;
}
