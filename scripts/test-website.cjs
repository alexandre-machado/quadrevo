const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'artifacts/website');
const fixture = path.join(root, '.local/website-test.mp4');
fs.mkdirSync(path.dirname(fixture), { recursive: true });
execFileSync(require('@ffmpeg-installer/ffmpeg').path, ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=purple:s=320x180:d=2', '-pix_fmt', 'yuv420p', fixture]);
execFileSync(process.execPath, [path.join(__dirname, 'build-website.cjs')]);
const bytes = fs.readFileSync(fixture).toString('base64');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp' };
const headers = fs.readFileSync(path.join(root, 'site/_headers'), 'utf8');
const csp = headers.match(/Content-Security-Policy: (.+)/)[1].trim();
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(output, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname));
  if (!file.startsWith(output + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  res.setHeader('Content-Security-Policy', csp);
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true });
    const page = await browser.newPage();
    const errors = [];
    const requests = [];
    const messages = [];
    page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') messages.push(message.text()); });
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', request => requests.push(request.url()));
    await page.addInitScript(({ bytes }) => {
      const blob = new File([Uint8Array.from(atob(bytes), c => c.charCodeAt(0))], 'private-canary-7429.mp4', { type: 'video/mp4' });
      const stored = new Map();
      window.__testCache = stored;
      const cache = { async *values() { for (const name of stored.keys()) yield { kind: 'file', name }; },
        async getFileHandle(name, options = {}) {
          if (!stored.has(name) && !options.create) throw new DOMException('Missing', 'NotFoundError');
          return { name, getFile: async () => stored.get(name), createWritable: async () => ({
            write: async value => stored.set(name, value), close: async () => {}, abort: async () => {} }) };
        }, async removeEntry(name) { stored.delete(name); } };
      const directory = { name: 'Test', kind: 'directory', queryPermission: async () => 'granted', requestPermission: async () => 'granted',
        async getDirectoryHandle(name) { if (name !== '.quadrevo-cache') throw Error('Unexpected directory'); return cache; },
        async *values() { yield { kind: 'file', name: blob.name, getFile: async () => blob }; }, async removeEntry() {} };
      window.showDirectoryPicker = async () => directory;
    }, { bytes });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.getByRole('button', { name: 'Open gallery' }).waitFor();
    await page.getByRole('link', { name: 'Download Quadrevo.exe' }).waitFor();
    const exeResponse = await page.request.get(`http://127.0.0.1:${server.address().port}/downloads/Quadrevo.exe`);
    const hashResponse = await page.request.get(`http://127.0.0.1:${server.address().port}/downloads/Quadrevo.exe.sha256`);
    if (!exeResponse.ok() || !hashResponse.ok()) throw Error('Windows download unavailable');
    const digest = crypto.createHash('sha256').update(await exeResponse.body()).digest('hex');
    if (!(await hashResponse.text()).startsWith(digest)) throw Error('Invalid SHA-256');
    await page.waitForFunction(() => [...document.querySelectorAll('#webWelcome .tile img')].length === 4 &&
      [...document.querySelectorAll('#webWelcome .tile img')].every(img => img.complete && img.naturalWidth > 0));
    await page.getByRole('button', { name: 'Open gallery' }).click();
    await page.locator('main button').first().waitFor();
    try {
      await page.waitForFunction(() => Array.from(window.__testCache.keys()).some(name => name.endsWith('.jpg')), null, { timeout: 12000 });
    } catch (error) {
      console.error('Diagnostics', await page.locator('#stage').textContent(), await page.locator('#stats').textContent(), messages.slice(-5), errors);
      throw error;
    }
    await page.locator('main button').first().click();
    await page.locator('dialog[open] #player').waitFor();
    await page.waitForFunction(() => document.querySelector('#player').readyState >= 1);
    await page.locator('#closePlayer').click();
    await page.getByRole('button', { name: 'Refresh' }).click();
    await page.getByRole('button', { name: 'Home' }).click();
    await page.getByRole('button', { name: 'Open gallery' }).waitFor();
    await page.getByRole('button', { name: 'Open gallery' }).click();
    await page.locator('#appContent').waitFor();
    const cacheSize = await page.evaluate(() => window.__testCache.size);
    await page.getByRole('button', { name: 'Remove folder from gallery' }).click();
    await page.getByRole('button', { name: 'Open gallery' }).waitFor();
    if (await page.evaluate(() => window.__testCache.size) !== cacheSize) throw Error('Remover pasta apagou cache');
    await page.reload();
    await page.getByRole('button', { name: 'Open gallery' }).waitFor();
    await page.getByRole('button', { name: 'Open gallery' }).click();
    await page.locator('main button').first().waitFor();
    await page.setViewportSize({ width: 480, height: 800 });
    if (await page.locator('#galleryHeader').evaluate(el => getComputedStyle(el).position) !== 'sticky') throw Error('Toolbar is not sticky');
    const about = await browser.newPage();
    await about.goto(`http://127.0.0.1:${server.address().port}/about/`);
    const style = await about.locator('body').evaluate(element => getComputedStyle(element).backgroundColor);
    if (style === 'rgba(0, 0, 0, 0)') throw Error('Landing page CSS did not load');
    await about.close();
    const direct = await browser.newPage();
    await direct.goto(`http://127.0.0.1:${server.address().port}/?open=gallery`);
    await direct.locator('#appContent').waitFor();
    await direct.close();
    const portuguese = await browser.newPage({ locale: 'pt-BR' });
    await portuguese.goto(`http://127.0.0.1:${server.address().port}/`);
    await portuguese.getByRole('button', { name: 'Abrir galeria' }).waitFor();
    await portuguese.getByRole('heading', { name: 'Escolha como abrir o Quadrevo' }).waitFor();
    await portuguese.getByRole('link', { name: 'Baixar Quadrevo.exe' }).waitFor();
    if (await portuguese.locator('html').getAttribute('lang') !== 'pt-BR') throw Error('Portuguese detection failed');
    await portuguese.getByRole('combobox', { name: 'Idioma' }).selectOption('en-US');
    await portuguese.getByRole('button', { name: 'Open gallery' }).waitFor();
    await portuguese.goto(`http://127.0.0.1:${server.address().port}/privacy/`);
    await portuguese.getByRole('heading', { name: 'Quadrevo Privacy Policy' }).waitFor();
    await portuguese.close();
    await page.waitForTimeout(500);
    if (requests.some(url => url.includes('private-canary-7429'))) throw Error('A local name was sent in a request');
    const origin = `http://127.0.0.1:${server.address().port}`;
    if (requests.some(url => !url.startsWith(origin + '/') && !url.startsWith('blob:') && !url.startsWith('data:'))) throw Error('Unexpected external request');
    const blocked = await page.evaluate(async () => { try { await fetch('/privacy-probe'); return false; } catch { return true; } });
    if (!blocked) throw Error('CSP did not block the connection');
    if (errors.length) throw Error(errors.join('\n'));
    console.log('Web gallery, selection, playback, and refresh verified.');
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
