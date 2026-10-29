# 50 possíveis causas do travamento na verificação de políticas FLOWTASK

Estas são hipóteses, não falhas confirmadas. Nenhuma correção deve ignorar aceite ou permissões.

1. **Sessão não autenticada** — Autenticar novamente.
2. **Token expirado** — Renovar login.
3. **E-mail não confirmado** — Verificar endereço no Firebase.
4. **Conta desativada** — Revisar ativação.
5. **Conta Google diferente** — Conferir conta.
6. **UID de convite divergente** — Auditar vínculo com segurança.
7. **Perfil com UID antigo** — Conferir cadastro pelo UID.
8. **Claims desatualizadas** — Atualizar sessão.
9. **Troca de senha pendente** — Concluir atualização.
10. **Remoção parcial da conta** — Auditar identidade.
11. **Perfil não criado** — Verificar perfil autorizado.
12. **Perfil inativo** — Reativar por administrador.
13. **Departamento ausente** — Vincular departamento.
14. **Departamento inativo** — Revisar estado.
15. **Departamento incorreto** — Corrigir cadastro autorizado.
16. **E-mail do perfil divergente** — Auditar vínculo.
17. **Convite desativado** — Reativar convite.
18. **Convite já reivindicado** — Auditar claimedUid.
19. **Solicitação pendente** — Aprovar por administrador.
20. **Solicitação recusada** — Revisar solicitação.
21. **Regras de leitura ausentes** — Revisar regras.
22. **Regras não publicadas** — Conferir console Firebase.
23. **Versão de política divergente** — Alinhar versão.
24. **ID de documento errado** — Verificar UID_versão.
25. **UID no aceite errado** — Conferir identidade.
26. **Versão não registrada** — Solicitar aceite atual.
27. **Leitura negada** — Exibir PERMISSION_DENIED.
28. **Escrita negada** — Revisar regra create.
29. **Aceite não criado** — Exibir tela de aceite.
30. **Aceite incompleto** — Validar no servidor.
31. **Firestore indisponível** — Exibir UNAVAILABLE.
32. **Conexão instável** — Testar rede.
33. **Bloqueador do navegador** — Testar navegador limpo.
34. **Extensão conflitante** — Desativar extensão somente para teste.
35. **Firewall de rede** — Consultar TI.
36. **DNS de Firebase** — Testar DNS.
37. **Proxy ou VPN** — Testar conexão.
38. **Projeto Firebase incorreto** — Conferir projectId.
39. **Cota Firestore** — Consultar quotas.
40. **Tempo de resposta excessivo** — Exibir timeout.
41. **Bundle antigo** — Atualizar versão.
42. **Deploy Cloudflare antigo** — Verificar deploy.
43. **Cache do serviço** — Atualizar cache.
44. **Promessa pendente** — Impor limite de espera.
45. **Consultas concorrentes** — Invalidar respostas antigas.
46. **Estado reiniciado** — Separar controle do tempo.
47. **Erro genérico** — Classificar falha.
48. **Erro escondido** — Exibir diagnóstico.
49. **Botão retry sem efeito** — Verificar retry.
50. **Teste insuficiente** — Criar testes de falha.