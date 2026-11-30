#!/usr/bin/env node
/**
 * Brings the chess engine's results and builds into the site.
 *
 *   npm run chess:sync
 *       Copies olteng-chess/testing/results/history.txt (the SPRT log) to
 *       src/data/chess/history.txt, which the progress page is built from.
 *
 *   npm run chess:sync -- --engine ../../olteng-chess/build-wasm --version v0.2
 *       Also copies engine.js + engine.wasm into public/chess/engine/v0.2/.
 *       <folder> can be a local Emscripten build or the unzipped "engine-wasm"
 *       artifact from a CI run. Add the version to engineVersions in
 *       src/data/chess/progress.ts to make it the one visitors play.
 *
 *   --repo <path>   where olteng-chess is (default: ../../olteng-chess,
 *                   i.e. next to olteng-no)
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const option = (name) => {
  const index = args.indexOf(`--${name}`)
  return index >= 0 ? args[index + 1] : undefined
}

const repo = resolve(frontend, option('repo') ?? '../../olteng-chess')
const engineDir = option('engine')
const version = option('version')

let failed = false
const fail = (message) => {
  console.error(`✗ ${message}`)
  failed = true
}

/* ── SPRT history ─────────────────────────────────────────────────────── */

const history = join(repo, 'testing/results/history.txt')
if (existsSync(history)) {
  copyFileSync(history, join(frontend, 'src/data/chess/history.txt'))
  const runs = readFileSync(history, 'utf8')
    .split('\n')
    .filter((line) => line.trim()).length
  console.log(`✓ history.txt: ${runs} SPRT run${runs === 1 ? '' : 's'}`)
} else if (!existsSync(repo)) {
  fail(`olteng-chess not found at ${repo} — pass --repo <path>`)
} else {
  console.log('· no testing/results/history.txt yet — run testing/sprt.sh first')
}

/* ── Engine build ─────────────────────────────────────────────────────── */

if (engineDir || version) {
  if (!engineDir || !version) {
    fail('--engine and --version go together, e.g. --engine build-wasm --version v0.2')
  } else if (!/^v\d+(\.\d+)*$/.test(version)) {
    fail(`version should look like v0.2, got "${version}"`)
  } else {
    const from = resolve(process.cwd(), engineDir)
    const to = join(frontend, 'public/chess/engine', version)
    const files = ['engine.js', 'engine.wasm']
    const missing = files.filter((file) => !existsSync(join(from, file)))
    if (missing.length) {
      fail(`${missing.join(' and ')} not found in ${from}`)
    } else {
      mkdirSync(to, { recursive: true })
      for (const file of files) copyFileSync(join(from, file), join(to, file))
      console.log(`✓ engine ${version} → public/chess/engine/${version}/`)

      const progress = readFileSync(join(frontend, 'src/data/chess/progress.ts'), 'utf8')
      if (!progress.includes(`version: '${version}'`)) {
        console.log(
          `· remember to add ${version} at the top of engineVersions in src/data/chess/progress.ts`,
        )
      }
    }
  }
}

process.exit(failed ? 1 : 0)
