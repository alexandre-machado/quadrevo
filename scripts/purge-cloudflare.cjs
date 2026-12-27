// Purge only this site's public URLs after deployment.
const fs = require('node:fs');
const path = require('node:path');
const token = process.env.CLOUDFLARE_API_TOKEN;
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
async function api(endpoint, options = {}) {
  const response = await fetch('https://api.cloudflare.com/client/v4' + endpoint, {
    ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  });
  const body = await response.json();
  if (!response.ok || !body.success) throw Error(`Cloudflare HTTP ${response.status}; códigos ${(body.errors || []).map(e => e.code).join(',')}`);
  return body.result;
}
async function main() {
  if (!token || !account) throw Error('Secrets Cloudflare ausentes');
  const zones = await api(`/zones?name=machado.cc&account.id=${encodeURIComponent(account)}`);
  const zone = zones.find(item => item.name === 'machado.cc');
  if (!zone) throw Error('Zona machado.cc não encontrada; verifique Zone Read.');
  const root = path.resolve(__dirname, '../artifacts/website');
  const urls = ['https://quadrevo.machado.cc/'];
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.name !== '_headers') {
        const relative = path.relative(root, full).split(path.sep).join('/').replace(/index\.html$/, '');
        if (relative) urls.push('https://quadrevo.machado.cc/' + relative);
      }
    }
  }
  visit(root);
  await api(`/zones/${zone.id}/purge_cache`, { method: 'POST', body: JSON.stringify({ files: urls }) });
  console.log(`Cache invalidado para ${urls.length} URLs públicas do Quadrevo.`);
}
main().catch(error => { console.error(error.message, 'Verifique as permissões Zone Read e Cache Purge para machado.cc.'); process.exitCode = 1; });
