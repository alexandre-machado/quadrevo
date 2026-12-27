const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const env = { ...process.env };
const cargoName = process.platform === 'win32' ? 'cargo.exe' : 'cargo';
const cargoWorks = spawnSync(cargoName, ['--version'], {
  env, stdio: 'ignore', windowsHide: true
}).status === 0;

if (!cargoWorks) {
  const homes = [
    env.CARGO_HOME,
    env.USERPROFILE && path.join(env.USERPROFILE, '.cargo'),
    path.join(os.homedir(), '.cargo')
  ].filter(Boolean);
  const cargoBin = homes.map(home => path.join(home, 'bin'))
    .find(dir => fs.existsSync(path.join(dir, cargoName)));
  if (!cargoBin) {
    console.error('Cargo não encontrado. Instale o Rust com rustup e tente novamente.');
    process.exit(1);
  }
  const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path') || 'PATH';
  env[pathKey] = cargoBin + path.delimiter + (env[pathKey] || '');
}

const cli = path.join(path.dirname(require.resolve('@tauri-apps/cli/package.json')), 'tauri.js');
const result = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], {
  env, stdio: 'inherit'
});
if (result.error) console.error(result.error.message);
process.exit(result.status ?? 1);
