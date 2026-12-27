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

## Microsoft Store (Windows)

Os artefatos da Store ficam em `artifacts/`. Os materiais da listagem versionados estão em `artifacts/store-listing/` e os pacotes MSIX gerados ficam em `artifacts/store/`, fora do Git.

O projeto gera um pacote MSIX com MakeAppx, incluído no Windows SDK. Instale o SDK e mantenha Node.js e Rust disponíveis.

Para testar o empacotamento com uma identidade provisória, execute `npm run store:dev`. O pacote fica em `artifacts/store/development` com o sufixo `_DEV`. Ele não deve ser enviado à Store.

Após reservar o nome no Partner Center, copie `store/identity.example.json` para `store/identity.local.json`. Preencha `name`, `publisher` e `publisherDisplayName` com os valores exatos da identidade do produto no Partner Center. O arquivo local fica fora do Git.

Execute `npm run store:build` para compilar e gerar o MSIX de envio. A versão vem de `src-tauri/tauri.conf.json`. A revisão final do MSIX é zero. A cada atualização publicada, aumente a versão do aplicativo.

O pacote de envio é gerado sem assinatura local. A Microsoft assina os pacotes distribuídos pela Store. Para instalar um MSIX localmente, será necessário assiná-lo com um certificado confiável cujo assunto corresponda ao Publisher.

O aplicativo usa WebView2 e execução desktop com confiança total. Verifique a disponibilidade do runtime WebView2 no Windows de teste e informe a necessidade de `runFullTrust` durante a certificação. A publicação exige concluir a ficha do produto e a certificação no Partner Center.

Referências [requisitos MSIX](https://learn.microsoft.com/en-us/windows/apps/publish/publish-your-app/msix/app-package-requirements) e [checklist da Store](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).

### GitHub Actions

O workflow `Microsoft Store` gera o MSIX e publica atualizações ao enviar uma tag `vX.Y.Z` que corresponda à versão do Tauri. Também pode ser executado manualmente em **Actions**, com publicação desativada por padrão. O produto é `9N1R4FB7CQR9`.

Uma execução manual sem identidade configurada gera somente um pacote `_DEV` para testar a compilação. Esse pacote não serve para envio à Store.

Antes do primeiro deploy

1. No Partner Center, obtenha os dados em **Product identity**. Configure em **GitHub → Settings → Secrets and variables → Actions → Variables** os valores `STORE_PACKAGE_NAME`, `STORE_PUBLISHER` e `STORE_PUBLISHER_DISPLAY_NAME`, exatamente como aparecem no Partner Center.
2. Gere o primeiro pacote com **Actions → Microsoft Store → Run workflow**, mantendo a publicação desativada. Baixe o artefato `store-msix` e conclua a primeira submissão no Partner Center. A automação de atualização exige que o produto já esteja publicado.
3. Associe um tenant e uma aplicação Microsoft Entra ao Partner Center, conforme a [documentação da Microsoft](https://learn.microsoft.com/en-us/windows/apps/publish/msstore-dev-cli/github-actions?tabs=msix). A aplicação precisa de acesso às submissões com a função indicada pela Microsoft.
4. Em **GitHub → Settings → Secrets and variables → Actions → Secrets**, configure `MSSTORE_TENANT_ID`, `MSSTORE_SELLER_ID`, `MSSTORE_CLIENT_ID` e `MSSTORE_CLIENT_SECRET`. Guarde o valor do segredo somente no armazenamento de secrets.

Depois, atualize as versões do projeto e envie a tag correspondente, por exemplo `v0.1.1`. O workflow bloqueia a publicação se houver uma submissão pendente, para preservar alterações em rascunho. A Microsoft documenta esse fluxo de automação para produtos gratuitos.
