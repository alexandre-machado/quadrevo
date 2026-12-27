# Quadrevo

Galeria multiplataforma de vídeos locais, construída com Tauri 2 e Rust.

## Executar

No Windows, abra Quadrevo.exe. Para escolher uma biblioteca apenas nesta execução, use `Quadrevo.exe --library "E:\Videos"`.

A biblioteca permanece fora do aplicativo. Use **Escolher pasta** para selecionar vídeos. As configurações são armazenadas no diretório de configuração do sistema. O cache novo fica em `.quadrevo-cache` na biblioteca. Bibliotecas com `.galeria-cache` continuam usando o cache existente.

## Compilar

Instale Node.js, Rust e os pré-requisitos do Tauri 2 para seu sistema. Execute `npm ci` e `npm run build` para gerar o executável de produção sem instalador. Use `npm run bundle` para gerar os pacotes da plataforma. `npm run dev` inicia o ambiente de desenvolvimento.

No Windows, `npm run update` compila a versão de teste e copia o executável para Quadrevo.exe. Feche o aplicativo antes de substituir o arquivo.

## Interface e marca

A interface mantida está em `frontend/index.html`, com o tema em `frontend/theme.css` e o adaptador nativo em `frontend/native.js`. O tema acompanha a preferência clara ou escura do sistema. A fonte Manrope é distribuída sob a licença em `frontend/fonts/OFL-Manrope.txt`.

O ícone original está em `quadrevo-icon.svg`. Para regenerar os ícones do Tauri, execute `npx tauri icon quadrevo-icon.svg`.

O comando legado `npm run sync` importa um HTML externo em `..\fl\galeria.html` e pode sobrescrever a interface mantida. Use apenas para uma importação deliberada e revise o resultado antes de compilar.

O backend em `src-tauri/src/main.rs` controla a varredura, o acesso aos vídeos e o cache. Verifique reprodução, navegação, miniaturas e áudio em cada plataforma.
