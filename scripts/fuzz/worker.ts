// Runs the server's function on texts, in a thread of its own, so that a text that never ends can be stopped.
import { parentPort, workerData } from 'node:worker_threads'
import { checkServer, faultOf, type Fault, type Options } from './rules.ts'
import { textOf, type Case } from './texts.ts'

/** What the server made. `html` is null when a wrong key threw, as it must. */
export type Made = { html: string | null; time: number; fault: Fault | null }

const { code, now } = workerData as { code: string; now: Int32Array }
const { markdownToHtml } = (await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`)) as { markdownToHtml(text: string, options: Options): string }

parentPort!.on('message', (cases: Case[]) => {
  const results: Made[] = []
  for (const [index, made] of cases.entries()) {
    Atomics.store(now, 0, index)
    const text = textOf(made)
    let time = 0
    let html: string | null = null
    const fault = faultOf(() => {
      html = checkServer(() => {
        const start = performance.now()
        try {
          return markdownToHtml(text, made.options)
        } finally {
          time = performance.now() - start
        }
      }, text, made.options)
    })
    results.push({ html, time, fault })
    if (fault || time > 1000) break
  }
  parentPort!.postMessage(results)
})
parentPort!.postMessage('ready')
