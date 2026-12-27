# Materiais da Microsoft Store

Os PNGs em `screenshots/` têm 1920 × 1080 pixels. A interface é renderizada a partir do HTML real do Quadrevo em Chrome, com uma biblioteca de demonstração e uma ponte IPC simulada. As imagens de demonstração são originais e geradas pelo script. Nenhum vídeo pessoal é usado.

Em `logos/`, os arquivos `poster-720x1080.png` e `poster-1440x2160.png` são a arte vertical. Os arquivos `box-1080.png` e `box-2160.png` são a arte quadrada. Os arquivos `tile-71.png`, `tile-150.png` e `tile-300.png` são os ícones de exibição.

`pt-BR.json` reúne textos e legendas para a listagem. É um formato interno do projeto para integração futura com a API da Store.

Para regenerar os materiais, instale as dependências com `npm ci`, tenha o Google Chrome instalado e execute `npm run store:assets`. O script usa FFmpeg para gerar vídeos de demonstração temporários.

O workflow Microsoft Store disponibiliza estes arquivos no artefato `store-listing`. A publicação automática atual envia o pacote MSIX. A atualização automática de imagens e textos da listagem ainda precisa ser integrada à API de metadados da Store.
