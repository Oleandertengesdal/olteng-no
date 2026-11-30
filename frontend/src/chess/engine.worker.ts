/// <reference lib="webworker" />
/**
 * Runs the olteng WebAssembly engine off the main thread and speaks plain UCI.
 *
 * The engine files are not bundled: they live in public/chess/engine/<version>/
 * and are loaded at runtime, so a new engine version is a folder copy, not a
 * rebuild of the site. The first message must be `{ type: 'init', base }`,
 * where `base` is the absolute URL of that folder. Every later message is a
 * UCI command string; every line the engine prints is posted back as a string.
 *
 * Each command blocks this worker until it finishes — `go movetime 1000` holds
 * it for a second — and the engine has no asynchronous `stop`. To abandon a
 * search, the page terminates the worker and starts a new one.
 */

type EngineModule = {
  cwrap: (name: string, ret: string, args: string[]) => (line: string) => number
}
type CreateEngine = (options: Record<string, unknown>) => Promise<EngineModule>

const pending: string[] = []
let send: ((line: string) => number) | null = null

async function load(base: string) {
  try {
    const module = (await import(/* @vite-ignore */ `${base}engine.js`)) as {
      default: CreateEngine
    }
    const engine = await module.default({
      print: (line: string) => self.postMessage(line),
      printErr: (line: string) => console.error('[olteng]', line),
      locateFile: (file: string) => `${base}${file}`,
    })
    send = engine.cwrap('uci_command', 'number', ['string'])
    for (const line of pending.splice(0)) send(line)
  } catch (error) {
    self.postMessage(`__error__ ${error instanceof Error ? error.message : String(error)}`)
  }
}

self.onmessage = (event: MessageEvent<string | { type: 'init'; base: string }>) => {
  const data = event.data
  if (typeof data === 'object' && data?.type === 'init') {
    void load(data.base)
    return
  }
  if (typeof data !== 'string') return
  if (send) send(data)
  else pending.push(data)
}
