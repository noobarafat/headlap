/** Puts dist on the gh-pages branch, which GitHub Pages serves. Run after npm run build. */
import { execFileSync as run } from 'node:child_process'
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..'),
  dist = join(root, 'dist'),
  git = (...a) => run('git', a, { cwd: root, encoding: 'utf8' }).trim()
if (!existsSync(join(dist, 'index.html'))) throw new Error('Run npm run build first.')
const tree = join(mkdtempSync(join(tmpdir(), 'headlap-')), 'pages'),
  here = (...a) => run('git', a, { cwd: tree, encoding: 'utf8' }).trim()
let known = true
try {
  git('fetch', 'origin', 'gh-pages:refs/remotes/origin/gh-pages')
} catch {
  known = false
}
if (known) git('worktree', 'add', '-B', 'gh-pages', tree, 'origin/gh-pages')
else git('worktree', 'add', '--orphan', '-B', 'gh-pages', tree)
try {
  for (const f of readdirSync(tree)) if (f !== '.git') rmSync(join(tree, f), { recursive: true })
  cpSync(dist, tree, { recursive: true })
  here('add', '-A')
  if (here('status', '--porcelain')) here('commit', '-m', `Site from ${git('rev-parse', '--short', 'HEAD')}`)
  here('push', 'origin', 'gh-pages')
  console.log('On its way to GitHub Pages.')
} finally {
  git('worktree', 'remove', '--force', tree)
}
