# Galeria Tauri

O aplicativo mantém a biblioteca fora do pacote. Na primeira abertura, use **Escolher pasta**. A pasta fica registrada no diretório de configuração do aplicativo. O cache fica na subpasta .galeria-cache da biblioteca.

## Execução

- Para testar o executável do Windows, abra Galeria.exe.
- Para selecionar a biblioteca somente naquela execução, use Galeria.exe --library "C:/Videos".
- Para compilar em outro sistema, instale Rust, Node.js e os pré-requisitos do Tauri 2. Execute npm ci e depois npm run bundle na pasta do projeto.
- npm run test-app gera uma versão de teste sem instalador. npm run build gera o executável de produção sem instalador.

## Manutenção

A fonte da interface é ..\fl\galeria.html. Edite esse arquivo e execute Atualizar.cmd ou npm run update com a galeria fechada. O script sincroniza a interface, remove os dados da biblioteca, compila a versão de teste e substitui Galeria.exe. Para atualizar só a interface, use npm run sync. O HTML original funciona diretamente.


frontend/index.html contém uma cópia adaptada da interface. O comando npm run sync atualiza essa cópia a partir do galeria.html em ..\fl, removendo a lista de vídeos e substituindo o seletor web pelo adaptador em frontend/native.js. Execute-o apenas quando quiser importar alterações do HTML original.

O backend Rust em src-tauri/src/main.rs controla a varredura, o acesso aos arquivos, a leitura parcial para AC-3 e a gravação do cache. O protocolo asset libera apenas os vídeos encontrados nas pastas abertas na sessão. Verifique a reprodução, os saltos, as miniaturas e o áudio em cada sistema.

