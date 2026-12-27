const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts', 'website');
const source = path.join(root, 'site');
fs.mkdirSync(path.join(output, 'privacy'), { recursive: true });
fs.mkdirSync(path.join(output, 'about'), { recursive: true });
fs.mkdirSync(path.join(output, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(source, 'index.html'), path.join(output, 'about/index.html'));
fs.copyFileSync(path.join(source, 'style.css'), path.join(output, 'about/style.css'));
for (const file of ['web-native.js', 'web.css']) {
  fs.copyFileSync(path.join(source, file), path.join(output, file));
}
fs.copyFileSync(path.join(root, 'frontend/theme.css'), path.join(output, 'theme.css'));
for (const file of ['manrope-latin-wght-normal.woff2', 'manrope-latin-ext-wght-normal.woff2', 'OFL-Manrope.txt']) {
  fs.copyFileSync(path.join(root, 'frontend/fonts', file), path.join(output, 'fonts', file));
}
const gallery = fs.readFileSync(path.join(root, 'frontend/index.html'), 'utf8')
  .replace('<script src="native.js"></script>', '<script src="/web-native.js"></script>')
  .replace('<link rel="stylesheet" href="theme.css">', '<link rel="stylesheet" href="theme.css"><link rel="stylesheet" href="/web.css">')
  .replace('<div id="windowButtons">', '<div id="webLinks"><a href="/about/">Sobre</a><a href="/privacy/">Privacidade</a></div><div id="windowButtons">')
  .replace("(cacheFolder?'Cache em disco':'Escolha a pasta para ativar o cache em disco')", "'Cache no navegador'");
fs.writeFileSync(path.join(output, 'index.html'), gallery);
fs.copyFileSync(path.join(root, 'quadrevo-icon.svg'), path.join(output, 'icon.svg'));

const escape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = value => escape(value).replace(/\[([^\]]+)\]\((mailto:[^\s)]+)\)/g, '<a href="$2">$1</a>');
const markdown = fs.readFileSync(path.join(root, 'artifacts/store-listing/privacy-policy.md'), 'utf8');
const blocks = markdown.trim().split(/\r?\n\s*\r?\n/).map(block => {
  if (block === '---') return '<hr>';
  const heading = block.match(/^(#{1,2}) (.+)$/);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  return `<p>${inline(block.replace(/\r?\n/g, ' '))}</p>`;
}).join('\n');
const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Política de Privacidade — Quadrevo</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"></head>
<body><header class="shell top"><a class="brand" href="/"><img src="/icon.svg" alt="">Quadrevo</a><a href="/">Início</a></header><main class="shell"><article class="policy">${blocks}</article></main><footer class="shell"><span>Quadrevo · Alexandre Machado</span><a href="/">Início</a></footer></body></html>`;
fs.writeFileSync(path.join(output, 'privacy/index.html'), html);
console.log(`Site gerado em ${output}`);
