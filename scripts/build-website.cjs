const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts', 'website');
const source = path.join(root, 'site');
fs.mkdirSync(path.join(output, 'privacy'), { recursive: true });
fs.mkdirSync(path.join(output, 'about'), { recursive: true });
fs.mkdirSync(path.join(output, 'fonts'), { recursive: true });
fs.cpSync(path.join(source, 'images'), path.join(output, 'images'), { recursive: true });
const executable = [
  path.join(root, 'artifacts/website-download/Quadrevo.exe'),
  path.join(root, 'src-tauri/target/release/quadrevo.exe')
].find(file => fs.existsSync(file));
if (process.env.CI && !executable) throw Error('Windows executable missing for publication.');
if (executable) {
  const download = path.join(output, 'downloads');
  fs.mkdirSync(download, { recursive: true });
  const bytes = fs.readFileSync(executable);
  if (bytes.length > 25 * 1024 * 1024) throw Error('Executable exceeds the Cloudflare file size limit.');
  fs.copyFileSync(executable, path.join(download, 'Quadrevo.exe'));
  fs.writeFileSync(path.join(download, 'Quadrevo.exe.sha256'), crypto.createHash('sha256').update(bytes).digest('hex') + '  Quadrevo.exe\n');
}
fs.copyFileSync(path.join(source, 'index.html'), path.join(output, 'about/index.html'));
fs.copyFileSync(path.join(source, 'style.css'), path.join(output, 'about/style.css'));
fs.copyFileSync(path.join(source, 'platforms.css'), path.join(output, 'about/platforms.css'));
for (const file of ['web-native.js', 'web-cache.js', 'web.css', '_headers']) {
  fs.copyFileSync(path.join(source, file), path.join(output, file));
}
fs.appendFileSync(path.join(output, 'web.css'), '\n' + fs.readFileSync(path.join(source, 'platforms.css'), 'utf8'));
fs.copyFileSync(path.join(root, 'frontend/theme.css'), path.join(output, 'theme.css'));
fs.copyFileSync(path.join(root, 'frontend/i18n.js'), path.join(output, 'i18n.js'));
for (const file of ['manrope-latin-wght-normal.woff2', 'manrope-latin-ext-wght-normal.woff2', 'OFL-Manrope.txt']) {
  fs.copyFileSync(path.join(root, 'frontend/fonts', file), path.join(output, 'fonts', file));
}
let gallery = fs.readFileSync(path.join(root, 'frontend/index.html'), 'utf8')
  .replace('<title>Quadrevo</title>', '<title>Quadrevo</title><link rel="icon" href="/icon.svg" type="image/svg+xml">')
  .replace('<script src="native.js"></script>', '<script src="/web-native.js"></script><script src="/web-cache.js"></script>')
  .replace('<link rel="stylesheet" href="theme.css">', '<link rel="stylesheet" href="theme.css"><link rel="stylesheet" href="/web.css">')
  .replace('URL.revokeObjectURL(v.src)', 'releaseWebMediaUrl(v.src)')
  .replace('<div id="windowButtons">', '<div id="webLinks"><button id="webHome" type="button">Home</button><a href="/about/">About</a><a href="/privacy/">Privacy</a></div><div id="windowButtons">');
const landing = fs.readFileSync(path.join(source, 'index.html'), 'utf8').match(/<body>([\s\S]*?)<\/body>/);
if (!landing) throw Error('Landing page has no body');
const welcome = landing[1]
  .replace('<main class="shell">', '<div class="shell welcome-main">').replace('</main>', '</div>')
  .replace('<a class="button" id="openBrowser" href="/?open=gallery">Use in your browser</a>', '<button class="welcome-open" id="webOpen" type="button">Open gallery</button><button class="welcome-other" id="webChooseOther" type="button" hidden>Choose another folder</button><output id="webWelcomeStatus" aria-live="polite"></output>');
gallery = gallery.replace('<div id="windowBar">', `<body class="web-welcome"><section id="webWelcome" aria-label="Quadrevo">${welcome}</section><div id="windowBar">`);

// Keep the desktop interface shared while replacing browser-only persistence paths.
function replaceSection(start, end, replacement) {
  const first = gallery.indexOf(start), last = gallery.indexOf(end, first + start.length);
  if (first < 0 || last < 0) throw Error(`Web section not found: ${start}`);
  gallery = gallery.slice(0, first) + replacement + gallery.slice(last);
}
replaceSection('function markFailure(', 'let lastScroll=', `
function markFailure(file,key,failed){
 if(failed)failures.add(key);else failures.delete(key)
 for(const video of grid.querySelectorAll('video'))if(video.file===file)markCard(video.parentElement,file)
}
function needsRetry(file){return failures.has(gifId(file))}
`);
replaceSection('const database=new Promise(', 'function display(input)', `
const database=new Promise((resolve,reject)=>{
 const request=indexedDB.open('quadrevo-web-settings',1)
 request.onupgradeneeded=()=>request.result.createObjectStore('pastas')
 request.onsuccess=()=>resolve(request.result)
 request.onerror=()=>reject(request.error)
})
`);
replaceSection('async function indexCache(', 'async function previewGif(', '');
const deletion = 'const warnings=await invoke("delete_video",{id:file.id,cacheNames:names})';
const deletionIndex = gallery.indexOf(deletion);
const cleanupStart = gallery.indexOf('  try{', deletionIndex + deletion.length);
const cleanupEnd = gallery.indexOf('  for(const key of keys){', cleanupStart);
if (deletionIndex < 0 || cleanupStart < 0 || cleanupEnd < 0) throw Error('Web cleanup section not found');
gallery = gallery.slice(0, cleanupStart) + gallery.slice(cleanupEnd);
gallery = gallery.replace('   try{localStorage.removeItem("retry:"+key)}catch{}', '');
fs.writeFileSync(path.join(output, 'index.html'), gallery);
fs.copyFileSync(path.join(root, 'quadrevo-icon.svg'), path.join(output, 'icon.svg'));

const escape = value => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = value => escape(value).replace(/\[([^\]]+)\]\((mailto:[^\s)]+)\)/g, '<a href="$2">$1</a>');
function renderPolicy(file) {
const markdown = fs.readFileSync(path.join(root, 'artifacts/store-listing', file), 'utf8');
return markdown.trim().split(/\r?\n\s*\r?\n/).map(block => {
  if (block === '---') return '<hr>';
  const heading = block.match(/^(#{1,2}) (.+)$/);
  if (heading) return `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`;
  return `<p>${inline(block.replace(/\r?\n/g, ' '))}</p>`;
}).join('\n');
}
const blocks = renderPolicy('privacy-policy.md');
const portuguese = renderPolicy('privacy-policy.pt-BR.md');
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Quadrevo Privacy Policy</title><link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/about/style.css"><link rel="stylesheet" href="/about/platforms.css"><script defer src="/i18n.js"></script></head>
<body><header class="shell top"><a class="brand" href="/"><img src="/icon.svg" alt="">Quadrevo</a><nav class="site-nav"><select class="languageSelect" data-language aria-label="Language"><option value="auto">Automatic</option><option value="en-US">English</option><option value="pt-BR">Português</option></select><a href="/">Home</a></nav></header><main class="shell"><article class="policy" data-policy-language="en-US">${blocks}</article><article class="policy" data-policy-language="pt-BR" hidden>${portuguese}</article></main><footer class="shell"><span>Quadrevo · Alexandre Machado</span><a href="/">Home</a></footer></body></html>`;
fs.writeFileSync(path.join(output, 'privacy/index.html'), html);
console.log(`Site generated in ${output}`);
