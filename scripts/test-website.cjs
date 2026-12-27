const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/website');
const fixture = path.join(root, '.local/website-test.mp4');
fs.mkdirSync(path.dirname(fixture), { recursive: true });
execFileSync(require('@ffmpeg-installer/ffmpeg').path, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=purple:s=320x180:d=2', '-pix_fmt', 'yuv420p', fixture]);
execFileSync(process.execPath, [path.join(__dirname, 'build-website.cjs')]);
const bytes = fs.readFileSync(fixture).toString('base64');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(output, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  if (!file.startsWith(output + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(({ bytes }) => {
      const blob = new File([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], 'sample.mp4', { type: 'video/mp4' });
      const directory = { name: 'Test', kind: 'directory', queryPermission: async () => 'granted', requestPermission: async () => 'granted',
        async *values() { yield { kind: 'file', name: blob.name, getFile: async () => blob }; }, async removeEntry() {} };
      window.showDirectoryPicker = async () => directory;
    }, { bytes });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.getByRole('button', { name: 'Escolher pasta' }).click();
    await page.locator('main button').first().waitFor();
    await page.locator('main button').first().click();
    await page.locator('dialog[open] #player').waitFor();
    await page.waitForFunction(() => document.querySelector('#player').readyState >= 1);
    await page.locator('#closePlayer').click();
    await page.getByRole('button', { name: 'Atualizar' }).click();
    if (errors.length) throw Error(errors.join('\n'));
    console.log('Galeria web, seleção, reprodução e atualização verificadas.');
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
