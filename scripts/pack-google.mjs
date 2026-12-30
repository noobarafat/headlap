/**
 * Turns the built dashboard and engine into the two files Apps Script needs:
 *   google/Engine.js        the same rules the demo runs, as one global called Engine
 *   google/Dashboard.html   the dashboard with its styles, fonts and code inside
 *
 * The code goes in as base64url. Apps Script strips comments from inline scripts and mistakes // inside
 * template strings for one, which breaks any modern bundle pasted in as it is.
 */
import { build } from 'vite'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { alias } from '../vite.config.ts'

const root = resolve(import.meta.dirname, '..'),
  dist = join(root, 'dist')

const lib = await build({
  root,
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    target: 'es2020',
    minify: false,
    lib: { entry: join(root, 'src/engine/index.ts'), name: 'Engine', formats: ['iife'], fileName: () => 'Engine.js' },
  },
})
const code = [lib].flat()[0].output[0].code
writeFileSync(
  join(root, 'google/Engine.js'),
  `/** Built from src/engine. Change it there and run npm run build. */\n${code}`,
)

const html = readFileSync(join(dist, 'app.html'), 'utf8')
const types = { woff2: 'font/woff2', webp: 'image/webp' }
const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)]
  .map(([, href]) => {
    const file = join(dist, href)
    return readFileSync(file, 'utf8').replace(
      /url\(["']?([^"')]+\.(woff2|webp))["']?\)/g,
      (_, u, ext) => `url(data:${types[ext]};base64,${readFileSync(join(dirname(file), u)).toString('base64')})`,
    )
  })
  .join('\n')

// One self-contained script: the entry with everything it imports.
const app = await build({
  root,
  configFile: false,
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
  resolve: { alias },
  build: {
    write: false,
    target: 'es2020',
    cssCodeSplit: false,
    assetsInlineLimit: 1e6,
    rollupOptions: { input: join(root, 'src/app/main.tsx'), output: { format: 'iife', entryFileNames: 'app.js' } },
  },
})
const js = [app].flat()[0].output.find((o) => o.type === 'chunk').code
const packed = Buffer.from(js, 'utf8')
  .toString('base64url')
  .match(/.{1,16000}/g)

writeFileSync(
  join(root, 'google/Dashboard.html'),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<base target="_top">
<title>Headlap</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>
var PACK = [
${packed.map((p) => `"${p}"`).join(',\n')}
];
(function () {
  var raw = atob(PACK.join('').replace(/-/g, '+').replace(/_/g, '/')), bytes = new Uint8Array(raw.length);
  for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  var s = document.createElement('script');
  s.textContent = new TextDecoder().decode(bytes);
  document.body.appendChild(s);
})();
</script>
</body>
</html>
`,
)
const kb = (f) => `${Math.round(readFileSync(join(root, f)).length / 1024)} KB`
console.log(
  `google/Engine.js ${kb('google/Engine.js')}, google/Dashboard.html ${kb('google/Dashboard.html')} (${readdirSync(join(dist, 'assets')).length} assets in the site)`,
)
