# Abertura de pastas Windows pelo FLOWTASK

Na aba **Documentos** do processo, o campo **Caminho da pasta** agora oferece **Abrir pasta no Windows** e **Copiar caminho**.

## Limitação do navegador
Páginas HTTPS não têm permissão para abrir diretamente `Z:\\...` ou `\\\\servidor\\compartilhamento\\...`. O botão de abertura utiliza o protocolo `flowtask-folder://open?path=...`. **O botão só abre o Explorador se houver um aplicativo auxiliar Windows instalado, registrado para esse protocolo e autorizado pelo administrador.** Esta alteração não instala esse aplicativo e não altera o sistema operacional do usuário.

Enquanto não houver aplicativo auxiliar, use **Copiar caminho** e cole o endereço na barra de endereços do Explorador.

## Requisitos para futuro aplicativo auxiliar
- Registrar o protocolo apenas com instalador assinado e consentimento do usuário.
- Validar e decodificar o parâmetro `path` como dado, nunca como comando.
- Permitir somente raízes de rede explicitamente autorizadas (por exemplo, unidade Z: mapeada pela organização ou compartilhamentos UNC aprovados).
- Rejeitar caminhos relativos, URLs, arquivos executáveis, comandos e diretórios fora da lista autorizada.
- Abrir exclusivamente o Explorador de Arquivos com argumentos tratados de maneira segura.
- Respeitar permissões Windows e nunca tentar elevar privilégios.
- Não registrar caminhos que contenham dados sensíveis em telemetria.

**Observação:** o código do navegador não consegue verificar se a pasta existe ou se o aplicativo auxiliar concluiu a abertura. Não mostrar sucesso sem confirmação externa.
