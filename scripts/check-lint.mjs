import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const TARGET_DIRS = ['src', 'server/src', 'server/prisma', 'server/tests']
const JS_EXTS = new Set(['.js', '.mjs'])

function walk(dir) {
  const full = path.join(ROOT, dir)
  if (!fs.existsSync(full)) return []
  const out = []
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue
    const rel = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walk(rel))
    else out.push(rel)
  }
  return out
}

const files = TARGET_DIRS.flatMap(walk)
let hasError = false

for (const rel of files) {
  const abs = path.join(ROOT, rel)
  const content = fs.readFileSync(abs, 'utf8')

  if (rel.startsWith('src') && content.includes('\u2014')) {
    console.error(`Em dash found in UI source file: ${rel}`)
    hasError = true
  }

  if (JS_EXTS.has(path.extname(rel))) {
    const check = spawnSync(process.execPath, ['--check', abs], { encoding: 'utf8' })
    if (check.status !== 0) {
      console.error(`Syntax check failed for ${rel}:\n${check.stderr}`)
      hasError = true
    }
  }
}

if (hasError) {
  process.exit(1)
}
console.log(`Lint & syntax check passed across ${files.length} files.`)
