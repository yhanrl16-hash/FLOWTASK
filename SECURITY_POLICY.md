# FLOWTASK — Política de Segurança, Uso e Proteção de Informações

**Versão:** 1.0 — **Data:** 22/10/2026  
**Status:** proposta técnica e normativa, sujeita à aprovação do responsável pelo sistema.

## 1. Finalidade
Esta política define práticas de proteção do FLOWTASK, aplicativo web de gestão de processos imobiliários, e de seus dados, integrações, documentos e operações. Não constitui, isoladamente, uma licença de software nem substitui aconselhamento jurídico.

## 2. Acesso e autorização
- O acesso a operações e dados privados depende de autenticação e autorização no servidor.
- Permissões devem seguir o princípio do menor privilégio e ser revistas periodicamente.
- O compartilhamento de credenciais, tokens de acesso ou sessões é proibido.
- Contas comprometidas devem ser bloqueadas e seus tokens revogados.

## 3. Uso, reprodução e propriedade intelectual
- O código-fonte, a identidade visual e a documentação estão sujeitos aos direitos de seus respectivos titulares e às licenças efetivamente aplicáveis.
- A reprodução, redistribuição, modificação ou exploração comercial depende da licença aplicável ou de autorização do titular quando exigida.
- Este documento não altera licenças de dependências de terceiros nem torna automaticamente proprietário código anteriormente licenciado de outra forma.
- Versões oficiais devem possuir identificador, histórico de alterações e, quando implantado, manifesto assinado digitalmente.

## 4. Criptografia e segredos
- Dados em trânsito devem usar HTTPS/TLS.
- Dados sensíveis podem receber criptografia autenticada AES-256-GCM, com nonce aleatório exclusivo por operação.
- Segredos de servidor, chaves privadas, credenciais de serviços e senhas não devem ser incluídos no bundle JavaScript, repositório ou logs.
- Chaves de produção devem ser armazenadas em um serviço de segredos/KMS e submetidas a controle de acesso, rotação e recuperação.
- O utilitário `src/utils/secureEnvelope.ts` oferece criptografia local de textos mediante senha forte informada em tempo de execução; **não é mecanismo de licenciamento, anticlone ou proteção de segredos do frontend**.

## 5. Segurança da aplicação publicada
- Firebase Security Rules devem validar acesso por usuário, perfil e recurso, independentemente da interface.
- Operações críticas devem ser validadas no backend (Cloudflare Workers ou Firebase Functions).
- App Check, limitação de requisições e WAF são camadas adicionais, não substitutos da autorização.
- CORS, domínio permitido e ofuscação não constituem barreiras de segurança suficientes isoladamente.
- Qualquer site público pode ter seu HTML/CSS/JavaScript observado e parcialmente reproduzido.

## 6. Dados pessoais e LGPD
- Coletar somente dados necessários para as finalidades informadas e definir bases legais, prazos de retenção e responsáveis.
- Restringir exportações e acessos a CPF/CNPJ, endereços, dados contratuais e financeiros.
- Aplicar minimização, trilhas de auditoria e procedimento de resposta a incidentes.
- Solicitações de titulares e incidentes devem seguir os procedimentos internos e a legislação aplicável.

## 7. Registros, monitoramento e incidentes
- Registrar ações administrativas, mudanças de permissões, exportações e alterações relevantes, evitando dados sensíveis desnecessários nos logs.
- Proteger logs contra edição indevida e definir prazo de retenção.
- Em caso de incidente: conter, revogar acessos, preservar evidências, investigar, corrigir e avaliar comunicações legalmente exigidas.

## 8. Publicação e integridade
- Publicar apenas a partir de branches e pipelines autorizados.
- Revisar dependências e segredos antes de cada deploy.
- Manter backups testados e plano de recuperação.
- Assinaturas digitais de releases devem ser geradas com chave privada guardada fora do frontend.

## 9. Limites
Nenhum mecanismo garante impossibilidade de cópia do frontend público. A proteção efetiva depende de autorização no backend, segregação de segredos, políticas de acesso e medidas legais apropriadas.

## 10. Implantação
Este documento estabelece diretrizes. A simples inclusão no repositório **não ativa** criptografia automática dos processos, regras Firebase, WAF, App Check ou validação de licenças. Cada controle exige implementação e testes específicos.
