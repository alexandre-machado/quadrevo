const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('frontend/i18n.js');
const catalog = source.match(/const quadrevoMessages = ([\s\S]*?);\s*const quadrevoLocale/);
if (!catalog) throw Error('Translation catalog not found');
const messages = JSON.parse(catalog[1]);
const missing = [];
for (const file of ['frontend/index.html', 'frontend/native.js', 'site/web-native.js']) {
  for (const match of read(file).matchAll(/(?<![\w.])t\(("(?:\\.|[^"\\])*")\)/g)) {
    const message = JSON.parse(match[1]);
    if (!Object.hasOwn(messages, message)) missing.push(`${file}: ${message}`);
  }
}
if (missing.length) {
  console.error('Missing Portuguese translations:\n' + missing.join('\n'));
  process.exit(1);
}
console.log('Translation catalog verified.');
