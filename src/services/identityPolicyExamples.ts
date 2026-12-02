import type {IdentityPolicyKind} from './identityGovernance';

export type IdentityPolicyExample={name:string;subject:string;details:string};
/** Exemplos estáticos e ilustrativos. Nunca são publicados ou aplicados automaticamente. */
export const IDENTITY_POLICY_EXAMPLES:Record<IdentityPolicyKind,IdentityPolicyExample[]> = {
  "hierarchy": [
    {
      "name": "Supervisão de Distratos",
      "subject": "Gestor de Distratos → Supervisor → Conferentes",
      "details": "Supervisor acompanha a fila do departamento, distribui atividades e recebe alertas de atraso. Aprovação e acesso financeiro dependem de permissões próprias."
    },
    {
      "name": "Substituição do gestor",
      "subject": "Gestor titular e gestor substituto do departamento",
      "details": "Na ausência do titular, indicar substituto responsável pela coordenação. Não transferir permissões automaticamente; formalizar eventual delegação."
    },
    {
      "name": "Responsabilidades do conferente",
      "subject": "Assistente Administrativo III · Conferência",
      "details": "Conferir documentos, valores, IPTU e pendências; encaminhar para aprovação após validação, sem aprovar o próprio processo."
    }
  ],
  "profiles": [
    {
      "name": "Operacional de Distratos",
      "subject": "Conferentes do Departamento de Distratos",
      "details": "Propor acesso para visualizar, editar, conferir e encaminhar processos. Negar exclusão e aprovação; validar as permissões efetivas antes de atribuir o perfil."
    },
    {
      "name": "Financeiro operacional",
      "subject": "Equipe de programação e liquidação",
      "details": "Propor acesso aos valores e ao registro dos processos de pagamento; não conceder administração de usuários nem alteração de etapas sem autorização específica."
    },
    {
      "name": "Auditoria de processos",
      "subject": "Auditor interno",
      "details": "Propor consulta a processos, históricos e relatórios autorizados, sem alteração de valores, movimentação ou exclusão."
    }
  ],
  "scope": [
    {
      "name": "Edição de processos próprios",
      "subject": "Responsável · processos atribuídos ao próprio usuário",
      "details": "Permitir edição somente quando o usuário for o responsável atual e o processo estiver em etapa editável. Processos de terceiros exigem autorização adicional."
    },
    {
      "name": "Conferência por departamento",
      "subject": "Conferentes · Departamento de Distratos",
      "details": "Permitir revisão dos processos vinculados ao setor durante a etapa de Conferência. Não conceder acesso de edição a outros departamentos."
    },
    {
      "name": "Aprovação por tipo e etapa",
      "subject": "Aprovador de Distratos · cancelamento bilateral",
      "details": "Propor aprovação somente de processos bilaterais na etapa de Aprovação, com revisão concluída e sem pendências impeditivas. Respeitar a alçada autorizada."
    },
    {
      "name": "Acesso por empreendimento",
      "subject": "Equipe autorizada · obras e loteamentos definidos",
      "details": "Restringir consulta ou edição aos empreendimentos expressamente autorizados pela administração. Registrar os códigos das obras aplicáveis e o tipo de acesso."
    }
  ],
  "authority": [
    {
      "name": "Alçada de aprovação por valor",
      "subject": "Supervisor → Gestor → Diretoria",
      "details": "Exemplo ilustrativo: supervisor até R$ 5.000; gestor acima de R$ 5.000 até R$ 20.000; diretoria acima desse limite. Validar valores e base de cálculo com a empresa antes da aplicação."
    },
    {
      "name": "Aprovação dupla de exceções",
      "subject": "Gestor de Distratos e Financeiro",
      "details": "Propor duas aprovações independentes quando houver desconto excepcional, alteração de retenção ou dispensa de custas fora da regra contratual."
    },
    {
      "name": "Exceções em acordos judiciais",
      "subject": "Jurídico e autoridade financeira competente",
      "details": "Encaminhar acordos fora dos parâmetros aprovados para análise jurídica e aprovação da autoridade definida, registrando motivo, valor e condições."
    }
  ],
  "delegation": [
    {
      "name": "Substituição durante férias",
      "subject": "Supervisor titular → substituto designado",
      "details": "Delegar redistribuição e acompanhamento de processos no período informado. Aprovação somente dentro da autoridade autorizada; revogar ao término. Preencher datas reais."
    },
    {
      "name": "Cobertura de ausência do aprovador",
      "subject": "Aprovador titular → aprovador substituto",
      "details": "Propor aprovação temporária de processos do mesmo setor e dentro da alçada do titular. Excluir administração de contas e concessão de novos privilégios."
    },
    {
      "name": "Apoio temporário na conferência",
      "subject": "Gestor do setor → conferente autorizado",
      "details": "Propor acesso temporário à fila do setor para revisão documental. Registrar motivo, atividades autorizadas e data de encerramento."
    }
  ],
  "routing": [
    {
      "name": "Distribuição PEPS",
      "subject": "Fila de Conferência · responsáveis habilitados",
      "details": "Priorizar processos por ordem de entrada, respeitando bloqueios, prioridades justificadas e prazo de pagamento ou vistoria."
    },
    {
      "name": "Equilíbrio de carga",
      "subject": "Equipe de Distratos · usuários disponíveis",
      "details": "Distribuir novos processos ao responsável com menor carga ponderada, considerando complexidade, capacidade, SLA e ausências."
    },
    {
      "name": "Distribuição por especialidade",
      "subject": "Tributos, Jurídico e Financeiro",
      "details": "Encaminhar demandas conforme tipo de processo, competência do departamento e permissões do responsável. Preservar responsável anterior no histórico."
    },
    {
      "name": "Distribuição alternada",
      "subject": "Conferentes autorizados · Round Robin",
      "details": "Alternar novas atribuições entre conferentes disponíveis e habilitados, ignorando usuários afastados e respeitando capacidade máxima."
    }
  ],
  "separation": [
    {
      "name": "Conferência independente da aprovação",
      "subject": "Conferente e aprovador do mesmo processo",
      "details": "Impedir que quem realizou a conferência efetiva aprove o próprio processo. Registrar as duas identidades e exigir outra autoridade habilitada."
    },
    {
      "name": "Controle de alterações financeiras",
      "subject": "Operador financeiro e autorizador",
      "details": "Separar quem altera valores, vincula pagamentos ou calcula restituições de quem autoriza a liquidação. Exceções precisam de autorização formal."
    },
    {
      "name": "Remessa e recebimento no arquivo",
      "subject": "Departamento remetente e Departamento de Arquivo",
      "details": "Registrar separadamente quem encaminhou e quem recebeu o processo, com data e hora efetivas de entrega, sem autoconfirmação do recebimento."
    }
  ],
  "security": [
    {
      "name": "Reautenticação para ações críticas",
      "subject": "Administradores e usuários com privilégios elevados",
      "details": "Propor nova autenticação para alterações de acesso, exclusões e publicação de políticas sensíveis, com registro de auditoria."
    },
    {
      "name": "Inatividade de sessão",
      "subject": "Todos os usuários autenticados",
      "details": "Exemplo ilustrativo: bloquear a interface após 15 minutos de inatividade e exigir nova autenticação conforme política aprovada. A aplicação real depende do mecanismo de autenticação."
    },
    {
      "name": "Revogação emergencial de acesso",
      "subject": "Administrador responsável pela segurança",
      "details": "Ao identificar acesso indevido ou desligamento, desativar a conta pelo procedimento autorizado e revogar sessões no servidor quando disponível."
    },
    {
      "name": "Acesso fora do expediente",
      "subject": "Usuários operacionais · jornada autorizada",
      "details": "Propor restrição de acesso fora dos horários autorizados, com exceções formais para expediente extraordinário, sábados e necessidades de serviço."
    }
  ]
};
