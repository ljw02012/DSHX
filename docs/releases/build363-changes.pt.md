# DSHX 0.3.3-20261220.1409-dsh0.3.0-rc.4 / build363

- Login reforçado: o popup adiado do patch OAuth nativo agora chama `window.DshxNativeBridge.openExternal(url)` diretamente, abrindo o navegador do sistema pela ponte nativa do WebView em vez de depender da interceptação de `window.location.assign`; qualquer navegação principal externa HTTP(S) também vai para o navegador. Copiar link continua usando a área de transferência nativa.
- Animação de inicialização e velocidade: a tela de abertura usa uma intro MD3 Expressive exclusiva do DSHX (novo ícone com mola, marca DSHX em negrito e slogan, brilho tonal) e remove o desenho HARNESS antigo; exibição mínima caiu de 1200ms para 800ms e saída de 600ms para 450ms.
- Limpeza do Sobre: removidos o constante do grupo QQ, o método de abertura e o layout/ligação `about_qq`; permanecem apenas o repositório GitHub e issues.
- Eficiência: verificações de atualização no início continuam ignoradas durante instalação fria/manutenção; o mesmo pacote `com.dshx.android` e certificado permitem atualizar o build362 preservando dados.
- Versão: versionCode 363 / `0.3.3-20261220.1409-dsh0.3.0-rc.4`. **Não verificado / não aceito**: retorno OAuth em dispositivo e suíte completa não foram executados; assinatura local de teste não é oficial.
