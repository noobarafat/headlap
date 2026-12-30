/**
 * Opens the real Dashboard.html against the real Code.js, with a stand-in for Sheets and Gmail.
 * Nothing leaves this computer. Handy for changing the installed system without a Google account.
 *
 *   npm run google        then open http://localhost:4180
 *   /tick?day=2026-11-05&time=10:00&run=sweep   moves the clock and runs a trigger
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { google } from '../test/fake-google.ts'

const o = google(),
  page = () => readFileSync(join(import.meta.dirname, '../google/Dashboard.html'), 'utf8')
o.at('2026-11-02', '09:30')
o.run('setUp')
const shim = `<script>
(function () {
  function runner(ok, no) { return { withSuccessHandler: function (f) { return runner(f, no) }, withFailureHandler: function (f) { return runner(ok, f) }, api: function (json) { fetch('/api', { method: 'POST', body: json }).then(function (r) { return r.text() }).then(ok, no) } } }
  window.google = { script: { run: runner(function () {}, function () {}) } };
})();
</script>`
createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  if (u.pathname === '/api') {
    let b = ''
    q.on('data', (c) => (b += c))
    q.on('end', () => r.end(o.run('api', b)))
    return
  }
  if (u.pathname === '/tick') {
    o.at(u.searchParams.get('day'), u.searchParams.get('time') || '10:00')
    const f = u.searchParams.get('run')
    if (['sweep', 'morning'].includes(f)) o.run(f)
    return r.end(
      JSON.stringify({ sent: o.g.outbox.map((m) => [m.to, m.subject]), toOwner: o.g.notes.map((m) => m.subject) }),
    )
  }
  if (u.pathname === '/answer') {
    const t = [...o.threads.values()].find((t) => t.messages.some((m) => m.raw.to === u.searchParams.get('from')))
    o.receive(u.searchParams.get('from'), u.searchParams.get('text'), { thread: t?.id })
    return r.end('ok')
  }
  r.setHeader('content-type', 'text/html; charset=utf-8')
  r.end(page().replace('<div id="root">', shim + '<div id="root">'))
}).listen(4180, () => console.log('http://localhost:4180'))
