import React, {useMemo,useState} from 'react';

/**
 * Catálogo das configurações existentes do FLOWTASK original.
 * Cada opção aponta para o editor já existente: não cria uma segunda cópia
 * dos valores nem transfere automaticamente dados locais para o Firestore.
 */
export const PARAMETER_SECTIONS=[
 {id:'advanced',title:'Cadastros, modelos e integrações',description:'Gmail, alertas de pagamento judicial por e-mail, obras/SPE, tipos de custas, bloqueios, campos, consultas, comentários, boletos, fórmulas editáveis.',source:'Configurações gerais',storage:'Neste navegador',admin:false},
 {id:'preferences',title:'Preferências e responsáveis',description:'Prazos sugeridos, pendências por etapa (consulta administrativa), checklist, retenção padrão, notificações, relatórios, auditoria e responsáveis por função conforme a categoria de distrato.',source:'Preferências administrativas',storage:'Firestore',admin:false},
 {id:'rules',title:'Regras de negócio e cálculos',description:'Manual de fórmulas, bloqueios, arredondamento, regras financeiras, parâmetros de cálculo e marca dos relatórios.',source:'Regras e cálculos',storage:'Navegador e regras do código',admin:false},
 {id:'appearance',title:'Design Studio — Aparência e cores',description:'Temas completos, superfícies Glassy, tipografia, fundos, hologramas, contraste e laboratório visual.',source:'Aparência e cores',storage:'Neste navegador',admin:false},
 {id:'navigation',title:'Navigation Studio — Navegação',description:'Operational Dock, ordem das abas, atalhos e prévia real.',source:'Navegação',storage:'Neste navegador por usuário',admin:false},
 {id:'session',title:'Minha conta',description:'Perfil autenticado, senha, usuários online e estado da sincronização.',source:'Sessão atual',storage:'Firebase Authentication',admin:false},
 {id:'general',title:'Identidade visual e ícone',description:'Personalização local da marca visual do menu, da tela de login e do ícone.',source:'Configurações gerais',storage:'Neste navegador',admin:false},
 {id:'report_templates',title:'Modelos de relatórios em branco',description:'Tipos de formulários vazios e geração de modelos PDF para impressão.',source:'Modelos de relatórios',storage:'Geração local',admin:false},
 {id:'accounts',title:'Identity Manager — Gestão de Identidade e Acesso',description:'Usuários, departamentos, cargos, matriz de permissões, simulação, presença e governança.',source:'Usuários e departamentos',storage:'Firebase/Firestore',admin:true},
 {id:'stages',title:'Flow Designer — Fluxos e etapas',description:'Biblioteca de etapas, três tipos de processo, matriz operacional, componentes e laboratório.',source:'Etapas dos processos',storage:'Firestore',admin:true},
 {id:'audit',title:'Auditoria compartilhada',description:'Habilitação de auditoria e registro de alterações, sem editar eventos históricos.',source:'Auditoria',storage:'Firestore',admin:false},
 {id:'imports',title:'Planilhas e importação',description:'Vínculos de planilhas, sincronização, permissões por fonte, importações e configuração das integrações.',source:'Importação de dados',storage:'Firestore, OAuth e navegador',admin:true},
] as const;
export type ParameterSection=typeof PARAMETER_SECTIONS[number]['id'];
export function visibleParameterSections(isAdmin:boolean){
 return PARAMETER_SECTIONS.filter(item=>isAdmin||!item.admin);
}
export function ConfigurationParametersView({value,onChange,isAdmin}:{
 value:ParameterSection;
 onChange:(value:ParameterSection)=>void;
 isAdmin:boolean;
}){
 const [search,setSearch]=useState('');
 const options=useMemo(()=>{
  const normalized=search.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  return visibleParameterSections(isAdmin).filter(item=>
   !normalized||[item.title,item.description,item.source,item.storage].join(' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(normalized)
  );
 },[search,isAdmin]);
 const selected=visibleParameterSections(isAdmin).find(item=>item.id===value);
 return <section className="space-y-4 rounded-xl border border-indigo-200 bg-white p-4" aria-label="Central de parâmetros do FLOWTASK">
  <div className="space-y-1">
   <h2 className="text-lg font-extrabold text-slate-900">Todos os parâmetros do FLOWTASK</h2>
   <p className="text-sm text-slate-700">Escolha um grupo para editar no painel abaixo. Os editores existentes foram reunidos aqui sem copiar configurações, substituir dados, alterar regras financeiras ou expor credenciais.</p>
  </div>
  <label className="block text-sm font-semibold text-slate-800">Pesquisar configurações
   <input type="search" value={search} onChange={event=>setSearch(event.target.value)}
    placeholder="Ex.: IPTU, obra, comentário, tema, etapa..."
    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-950"
    aria-label="Pesquisar todos os parâmetros"/>
  </label>
  <div role="tablist" aria-label="Grupos de parâmetros" className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
   {options.map(option=><button key={option.id} type="button" role="tab"
     aria-selected={value===option.id} aria-controls="flowtask-parameter-panel"
     onClick={()=>onChange(option.id)}
     className={`ft-navigation-tab rounded-lg border p-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-indigo-600 ${value===option.id?'border-indigo-600 bg-indigo-50 text-indigo-950':'border-slate-200 bg-white text-slate-800 hover:border-indigo-400'}`}>
     <span className="block text-sm font-bold">{option.title}</span>
     <span className="mt-1 block text-xs leading-5">{option.description}</span>
     <span className="mt-2 block text-[11px] font-semibold">Origem: {option.source} · {option.storage}</span>
    </button>)}
  </div>
  {options.length===0&&<p role="status" className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">Nenhuma configuração correspondente. Tente outro termo.</p>}
  {selected&&<p className="text-xs text-slate-700" role="status">Editor selecionado: <strong>{selected.title}</strong>. A gravação mantém as validações e a fonte de dados do módulo original.</p>}
  <p className="text-xs text-amber-900">Preferências locais continuam limitadas a este navegador; não são migradas automaticamente para contas compartilhadas. Parâmetros operacionais por processo permanecem no próprio processo; permissões são aplicadas nas regras e no backend, nunca apenas aqui.</p>
 </section>;
}
