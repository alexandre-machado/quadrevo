// Generates original demo media and captures the actual frontend with a local IPC fixture.
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const http = require('node:http')
const crypto = require('node:crypto')
const { spawnSync } = require('node:child_process')
const { Resvg } = require('@resvg/resvg-js')
const { chromium } = require('playwright')
const ffmpeg = require('@ffmpeg-installer/ffmpeg').path

const root = path.resolve(__dirname, '..')
const output = path.join(root, 'artifacts', 'store-listing')
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'quadrevo-listing-'))
const icon = fs.readFileSync(path.join(root, 'quadrevo-icon.svg'), 'utf8')
const iconInner = icon.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '')
const svg = (w, h, content) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + content + '</svg>'
const raster = (source, file) => fs.writeFileSync(file, new Resvg(source, { font: { loadSystemFonts: true } }).render().asPng())
const mark = (x, y, size) => '<svg x="' + x + '" y="' + y + '" width="' + size + '" height="' + size + '" viewBox="0 0 512 512">' + iconInner + '</svg>'
function directory(p) { fs.mkdirSync(p, { recursive: true }); return p }
function logos() {
  const folder = directory(path.join(output, 'logos'))
  for (const size of [71, 150, 300]) {
    raster(svg(size, size, mark(0, 0, size)), path.join(folder, 'tile-' + size + '.png'))
  }
  for (const size of [1080, 2160]) {
    const k = size / 1080
    raster(svg(size, size, '<g transform="scale(' + k + ')">' + artwork(1080, 1080, false) + '</g>'), path.join(folder, 'box-' + size + '.png'))
  }
  for (const w of [720, 1440]) {
    const k = w / 720
    raster(svg(w, w * 1.5, '<g transform="scale(' + k + ')">' + artwork(720, 1080, true) + '</g>'), path.join(folder, 'poster-' + w + 'x' + w * 1.5 + '.png'))
  }
  const featured = directory(path.join(output, 'featured'))
  for (const [w, h] of [[1920, 1080], [3840, 2160]]) {
    raster(featureArt(w, h, 'wide'), path.join(featured, 'super-hero-' + w + 'x' + h + '.png'))
  }
  raster(featureArt(584, 800, 'portrait'), path.join(featured, 'xbox-key-584x800.png'))
  raster(featureArt(1920, 1080, 'titled'), path.join(featured, 'xbox-titled-1920x1080.png'))
  raster(featureArt(1080, 1080, 'square'), path.join(featured, 'xbox-featured-1080x1080.png'))
}

function featureArt(width, height, mode) {
  const [w, h] = mode === 'portrait' ? [584, 800] : mode === 'square' ? [800, 800] : [1200, 675]
  let contours = ''
  for (let i = 0; i < 24; i++) {
    const y = h * .34 + i * h * .038
    contours += '<path d="M-80 ' + y + ' Q' + w * .25 + ' ' + (y - h * .24) + ' ' + w * .54 + ' ' + y +
      ' T' + (w + 100) + ' ' + (y - h * .12) + '" fill="none" stroke="#9e91ff" stroke-opacity=".12" stroke-width="1.2"/>'
  }
  let scene = '<defs>' +
    '<linearGradient id="edge" x2="1" y2="1"><stop stop-color="#d0c4ff"/><stop offset=".45" stop-color="#8171f6"/><stop offset="1" stop-color="#3c3f8d"/></linearGradient>' +
    '<linearGradient id="glass" x2="1" y2="1"><stop stop-color="#6161bc"/><stop offset="1" stop-color="#22254d"/></linearGradient>' +
    '<linearGradient id="sky" x2=".8" y2="1"><stop stop-color="#fb9fc9"/><stop offset=".38" stop-color="#8c78ff"/><stop offset=".75" stop-color="#366fc6"/><stop offset="1" stop-color="#253671"/></linearGradient>' +
    '<radialGradient id="sun"><stop stop-color="#fff2df"/><stop offset=".55" stop-color="#ffc5e6"/><stop offset="1" stop-color="#ae9aff"/></radialGradient>' +
    '<clipPath id="screen"><rect x="83" y="99" width="595" height="330" rx="27"/></clipPath></defs>'
  scene += '<g transform="rotate(-12 395 290)">' +
    '<rect x="146" y="171" width="590" height="325" rx="34" fill="#13172f" stroke="#444578" stroke-width="5"/>' +
    '<rect x="112" y="134" width="590" height="325" rx="34" fill="url(#glass)" stroke="#6861b7" stroke-width="5"/>' +
    '<rect x="80" y="96" width="601" height="336" rx="30" fill="url(#sky)" stroke="url(#edge)" stroke-width="7"/>' +
    '<g clip-path="url(#screen)"><circle cx="503" cy="188" r="57" fill="url(#sun)"/>'
  for (let layer = 0; layer < 7; layer++) {
    let d = 'M65 440 L65 ' + (242 + layer * 24)
    for (let x = 65; x <= 705; x += 16) {
      d += ' L' + x + ' ' + Math.round(242 + layer * 24 + Math.sin(x / (62 + layer * 7) + layer * 1.3) * (35 - layer * 2))
    }
    d += ' L705 445 Z'
    scene += '<path d="' + d + '" fill="' + ['#826ad4', '#695cc1', '#5555ac', '#46499b', '#373c85', '#303573', '#262d62'][layer] + '"/>'
  }
  scene += '</g><path d="M107 111 H638" stroke="#ffffff" stroke-opacity=".38" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M155 481 H685" stroke="#8277ea" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/></g>'
  let placement, title = ''
  if (mode === 'portrait') {
    placement = 'translate(-13 245) scale(.79)'
    title = '<text x="292" y="172" text-anchor="middle" font-size="73" font-weight="700">Quadrevo</text>'
  } else if (mode === 'square') {
    placement = 'translate(12 170) scale(1.04)'
  } else {
    placement = 'translate(535 35) scale(.88)'
    if (mode === 'titled') title = '<text x="82" y="340" font-size="96" font-weight="700">Quadrevo</text>'
  }
  const background = '<defs><radialGradient id="ambient" cx="75%" cy="40%" r="80%">' +
    '<stop stop-color="#39316f"/><stop offset=".45" stop-color="#22243e"/><stop offset="1" stop-color="#101217"/>' +
    '</radialGradient></defs><rect width="' + w + '" height="' + h + '" fill="url(#ambient)"/>' + contours
  const content = background + '<g transform="' + placement + '">' + scene + '</g>' +
    '<g font-family="Segoe UI,Arial,sans-serif" fill="#f1f3f7">' + title + '</g>'
  return svg(width, height, '<g transform="scale(' + width / w + ' ' + height / h + ')">' + content + '</g>')
}
function artwork(w, h, portrait) {
  const s = portrait ? 370 : 420
  const x = (w - s) / 2, y = portrait ? 245 : 185
  let lines = ''
  for (let i = 0; i < 13; i++) {
    const n = i * 34
    lines += '<rect x="' + (-150 + n) + '" y="' + (-130 + n) + '" width="' + (w + 300 - n * 2) + '" height="' + (h + 260 - n * 2) + '" rx="76" fill="none" stroke="#aaa0ff" stroke-opacity="' + (0.05 + i * 0.008) + '" stroke-width="2"/>'
  }
  return '<defs><radialGradient id="glow" cx="50%" cy="38%" r="68%"><stop stop-color="#40377c"/><stop offset=".55" stop-color="#202338"/><stop offset="1" stop-color="#101217"/></radialGradient></defs>' +
    '<rect width="' + w + '" height="' + h + '" fill="url(#glow)"/>' + lines + mark(x, y, s) +
    '<text x="' + w / 2 + '" y="' + (y + s + 105) + '" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="76" font-weight="700" fill="#f1f3f7">Quadrevo</text>'
}

const scenes = [
  ['Mineral Horizon', 'Landscapes', '#e99c72', '#78417d', '#27345b', 0],
  ['Violet Orbit', 'Visual Studies', '#b78bff', '#5640ad', '#171b42', 1],
  ['Night Tide', 'Landscapes', '#3ae1cd', '#176e9d', '#10294d', 2],
  ['Copper Dunes', 'Landscapes', '#ffbe70', '#bd5f48', '#632d49', 0],
  ['Solar Prism', 'Visual Studies', '#ffe388', '#f4776a', '#783c99', 3],
  ['Layered City', 'Architecture', '#8fe7fb', '#467ea9', '#263355', 4],
  ['Polar Aurora', 'Landscapes', '#8af5b9', '#269d9d', '#253d72', 2],
  ['Glass Echoes', 'Visual Studies', '#ff9bc9', '#9951be', '#362b70', 1],
]
function scene(s) {
  const [, , a, b, c, type] = s
  let art = ''
  if (type === 0) {
    art += '<circle cx="690" cy="150" r="76" fill="' + a + '"/>'
    for (let layer = 0; layer < 5; layer++) {
      let points = '0,540 '
      for (let x = 0; x <= 960; x += 40) {
        const y = 235 + layer * 51 + Math.sin(x / (105 - layer * 8) + layer * 1.8) * (54 - layer * 5)
        points += x + ',' + Math.round(y) + ' '
      }
      art += '<polygon points="' + points + '960,540" fill="' + [b, '#885779', '#714664', '#523950', c][layer] + '"/>'
    }
  } else if (type === 1) {
    art += '<circle cx="480" cy="265" r="180" fill="' + c + '"/>'
    for (let i = 0; i < 15; i++) {
      art += '<ellipse cx="480" cy="265" rx="' + (125 + i * 6) + '" ry="' + (49 + i * 4) + '" transform="rotate(-22 480 265)" fill="none" stroke="url(#g)" stroke-width="8"/>'
    }
    art += '<circle cx="480" cy="265" r="67" fill="url(#g)"/>'
  } else if (type === 2) {
    for (let i = 0; i < 25; i++) {
      let d = 'M0 ' + (120 + i * 17)
      for (let x = 0; x <= 960; x += 24) d += ' L' + x + ' ' + Math.round(120 + i * 17 + Math.sin(x / 105 + i * .2) * 43)
      art += '<path d="' + d + '" fill="none" stroke="' + (i % 3 ? a : b) + '" stroke-opacity="' + (.35 + i / 45) + '" stroke-width="5"/>'
    }
  } else if (type === 3) {
    art = '<polygon points="480,65 775,425 200,425" fill="url(#g)"/><polygon points="480,65 480,340 775,425" fill="' + b + '"/><polygon points="200,425 480,340 775,425" fill="' + c + '"/>'
  } else {
    for (let i = 0; i < 13; i++) {
      const x = i * 78 - 15, y = 120 + ((i * 67) % 190)
      art += '<path d="M' + x + ' 540 V' + y + ' l52 -24 v' + (540 - y + 24) + 'z" fill="url(#g)"/><path d="M' + (x + 52) + ' ' + (y - 24) + ' l24 14 V540 h-24z" fill="' + c + '"/>'
    }
  }
  return svg(960, 540, '<defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="' + a + '"/><stop offset=".55" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></linearGradient></defs><rect width="960" height="540" fill="url(#g)"/>' + art)
}
function run(args) {
  const r = spawnSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { encoding: 'utf8' })
  if (r.status !== 0) throw Error(r.stderr || String(r.error))
}
function fixtures() {
  const videos = [], cache = new Map(), metadata = {}
  const hash = s => crypto.createHash('sha256').update(s).digest('hex')
  for (const [i, s] of scenes.entries()) {
    const png = path.join(temp, i + '.png'), jpg = path.join(temp, i + '.jpg'), video = path.join(temp, i + '.webm')
    raster(scene(s), png)
    run(['-i', png, '-frames:v', '1', '-q:v', '2', jpg])
    run(['-loop', '1', '-i', png, '-vf', "scale=1920:1080,zoompan=z='min(zoom+0.0006,1.15)':d=1:s=960x540:fps=12", '-t', '8', '-c:v', 'libvpx', '-pix_fmt', 'yuv420p', '-auto-alt-ref', '0', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '650k', '-an', video])
    const name = s[0] + '.webm', relative = s[1] + '/' + name
    const size = fs.statSync(video).size, lastModified = 1790000000000 + i * 1000
    const item = { id: i, name, relative, path: '/fixture/video/' + i + '.webm', size, lastModified }
    videos.push(item)
    const key = JSON.stringify([relative, size, lastModified])
    cache.set(hash('poster:' + key) + '.jpg', fs.readFileSync(jpg))
    const metaName = hash('metadata:' + key) + '.json'
    const info = { duration: 8, width: 960, height: 540 }
    metadata[metaName] = info
    cache.set(metaName, Buffer.from(JSON.stringify(info)))
  }
  return { videos, cache, metadata }
}
function serve(data) {
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webm': 'video/webm' }
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    if (url.pathname === '/api' && req.method === 'POST') {
      let body = ''
      for await (const chunk of req) body += chunk
      const { command, args = {} } = JSON.parse(body)
      let result
      if (command === 'library') result = { videos: data.videos, cache: true }
      else if (command === 'cache_names') result = [...data.cache.keys()]
      else if (command === 'read_metadata_cache') result = Object.fromEntries(args.names.filter(n => data.metadata[n]).map(n => [n, data.metadata[n]]))
      else if (command === 'read_cache') {
        const bytes = data.cache.get(args.name)
        if (!bytes) { res.writeHead(404); return res.end() }
        return res.end(bytes)
      } else if (command === 'window_is_maximized') result = true
      else result = null
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify(result))
    }
    let file
    if (/^\/fixture\/video\/\d+\.webm$/.test(url.pathname)) file = path.join(temp, path.basename(url.pathname))
    else {
      const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
      file = path.resolve(root, 'frontend', rel)
      if (!file.startsWith(path.join(root, 'frontend') + path.sep)) { res.writeHead(403); return res.end() }
    }
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end() }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
    fs.createReadStream(file).pipe(res)
  })
}
async function main() {
  directory(path.join(output, 'screenshots'))
  logos()
  if (process.argv.includes('--art-only')) return
  const data = fixtures()
  const server = serve(data)
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  let browser
  try {
    browser = await chromium.launch({ channel: 'chrome', headless: true })
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, colorScheme: 'dark', locale: 'pt-BR' })
    await page.addInitScript(() => {
      window.__TAURI__ = { core: {
        convertFileSrc: p => p,
        invoke: async (command, args = {}) => {
          const response = await fetch('/api', { method: 'POST', body: JSON.stringify({ command, args }) })
          if (!response.ok) throw Error('Fixture request failed')
          return command === 'read_cache' ? response.arrayBuffer() : response.json()
        }
      } }
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => document.querySelectorAll('main button video[poster]').length === 8)
    await page.evaluate(() => document.fonts.ready)
    await page.waitForFunction(() => document.querySelector('#stage').textContent.includes('JPEGs completed') || document.querySelector('#stage').textContent.includes('JPEGs concluídos'))
    const shot = name => page.screenshot({ path: path.join(output, 'screenshots', name + '.png') })
    await shot('01-galeria')
    await page.locator('main button').first().click()
    await page.locator('dialog[open] #player').waitFor()
    await page.waitForFunction(() => document.querySelector('#player').readyState >= 2)
    await shot('02-reprodutor')
    await page.locator('#closePlayer').click()
    await page.locator('#query').fill('Landscapes')
    await page.waitForFunction(() => document.querySelectorAll('main button video[poster]').length === 4)
    await shot('03-busca')
    await page.locator('#query').fill('')
    await page.locator('#order').selectOption('az')
    await page.waitForFunction(() => document.querySelectorAll('main button video[poster]').length === 8)
    await page.locator('main button').first().hover()
    await page.waitForTimeout(850)
    await shot('04-navegacao')
  } finally {
    if (browser) await browser.close()
    server.close()
  }
  console.log('Store assets: ' + output)
}
main()
  .catch(error => { console.error(error); process.exitCode = 1 })
  .finally(() => fs.rmSync(temp, { recursive: true, force: true }))
