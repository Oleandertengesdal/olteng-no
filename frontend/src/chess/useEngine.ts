import { onBeforeUnmount, ref, shallowRef } from 'vue'
import { engineBase, type EngineVersion } from '@/data/chess/progress'
import { parseBestMove, parseInfo, type SearchInfo } from '@/data/chess/uci'

export type EngineStatus = 'checking' | 'missing' | 'loading' | 'ready' | 'thinking' | 'error'

export interface ThinkLimits {
  movetime?: number
  depth?: number
}

/**
 * Is the engine actually deployed? Dev servers and most static hosts answer a
 * missing file with index.html and status 200 (single-page-app fallback), so
 * a 200 alone proves nothing — the content type has to say wasm.
 */
async function engineIsDeployed(base: string): Promise<boolean> {
  try {
    const response = await fetch(`${base}engine.wasm`, { method: 'HEAD', cache: 'no-store' })
    const type = response.headers.get('content-type') ?? ''
    return response.ok && !type.includes('text/html')
  } catch {
    return false
  }
}

/**
 * One engine instance for the lifetime of the calling component.
 *
 * `think()` resolves with the best move in UCI notation (or null when there is
 * no legal move). Only one search runs at a time; `abort()` throws the running
 * search away by restarting the worker, because the engine cannot be stopped
 * mid-search.
 */
export function useEngine(version: EngineVersion) {
  const status = ref<EngineStatus>('checking')
  const error = ref<string | null>(null)
  const info = shallowRef<SearchInfo | null>(null)
  const name = ref<string | null>(null)

  const base = new URL(engineBase(version), window.location.origin).href
  let worker: Worker | null = null
  let waitingForReady: (() => void) | null = null
  let waitingForMove: ((move: string | null) => void) | null = null

  const onLine = (line: string) => {
    if (line.startsWith('__error__')) {
      status.value = 'error'
      error.value = line.slice('__error__'.length).trim()
      waitingForMove?.(null)
      waitingForMove = null
      return
    }
    if (line.startsWith('id name ')) {
      name.value = line.slice('id name '.length)
      return
    }
    if (line === 'readyok') {
      waitingForReady?.()
      waitingForReady = null
      return
    }
    if (line.startsWith('info')) {
      const parsed = parseInfo(line)
      if (parsed) info.value = parsed
      return
    }
    if (line.startsWith('bestmove')) {
      const resolve = waitingForMove
      waitingForMove = null
      status.value = 'ready'
      resolve?.(parseBestMove(line))
    }
  }

  const spawn = () =>
    new Promise<void>((resolve) => {
      worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (event: MessageEvent<string>) => onLine(event.data)
      worker.onerror = (event) => {
        status.value = 'error'
        error.value = event.message || 'worker error'
      }
      waitingForReady = () => {
        status.value = 'ready'
        resolve()
      }
      status.value = 'loading'
      worker.postMessage({ type: 'init', base })
      worker.postMessage('uci')
      worker.postMessage('isready')
    })

  const start = async () => {
    status.value = 'checking'
    if (!(await engineIsDeployed(base))) {
      status.value = 'missing'
      return
    }
    await spawn()
  }

  /** Searches the position reached by `moves` from the start position. */
  const think = (moves: string[], limits: ThinkLimits): Promise<string | null> => {
    if (!worker || status.value !== 'ready') return Promise.resolve(null)
    status.value = 'thinking'
    info.value = null
    return new Promise((resolve) => {
      waitingForMove = resolve
      const go = limits.depth
        ? `go depth ${limits.depth}`
        : `go movetime ${limits.movetime ?? 1000}`
      worker!.postMessage(`position startpos${moves.length ? ` moves ${moves.join(' ')}` : ''}`)
      worker!.postMessage(go)
    })
  }

  /** Throws away a running search. Resolves once a fresh engine is ready. */
  const abort = async () => {
    if (status.value !== 'thinking') return
    waitingForMove?.(null)
    waitingForMove = null
    worker?.terminate()
    worker = null
    info.value = null
    await spawn()
  }

  const newGame = async () => {
    if (status.value === 'thinking') await abort()
    info.value = null
    worker?.postMessage('ucinewgame')
  }

  onBeforeUnmount(() => {
    worker?.terminate()
    worker = null
  })

  return { status, error, info, name, start, think, abort, newGame }
}
