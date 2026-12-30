// Runs the server's function on texts, in a thread of its own, so that a text that never ends can be stopped.
import { parentPort, workerData } from 'node:worker_threads'
import { checkServer, faultOf, limits, type Fault, type Html, type Options } from './rules.ts'
import { textOf, type Case } from './texts.ts'
import { eachReading, readTwice, withPrototype } from './trick.ts'

/** What the server made. `html` is null when a wrong key threw, as it must. */
export type Made = { html: Html | null; time: number; fault: Fault | null }

const { code, now } = workerData as { code: string; now: Int32Array }
const { markdownToHtml, notesToHtml } = (await import(
  `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`
)) as Record<'markdownToHtml' | 'notesToHtml', (text: string, options: Options) => string>

/** The ms that this thread worked. On a full computer, a clock counts the waiting too. Old versions of Node have only the clock. */
const spent = () => {
  if (!process.threadCpuUsage) return performance.now()
  const { user, system } = process.threadCpuUsage()
  return (user + system) / 1000
}

parentPort!.on('message', (cases: Case[]) => {
  const results: Made[] = []
  for (const [index, made] of cases.entries()) {
    Atomics.store(now, 0, index)
    const text = textOf(made)
    let time = 0
    let html: Html | null = null
    let tricked: Fault | null = null
    const fault = faultOf(() => {
      const timed = (make: typeof markdownToHtml) => () => {
        const start = spent()
        try {
          return make(text, made.options)
        } finally {
          time = Math.max(time, spent() - start)
        }
      }
      const good = (html = checkServer({ text: timed(markdownToHtml), notes: timed(notesToHtml) }, text, made.options))
      if (made.trick && good)
        for (const [make, plain] of [
          [markdownToHtml, good.text],
          [notesToHtml, good.notes],
        ] as const) {
          const other =
            made.trick === 'twice' ? make(text, readTwice(made.options)) : withPrototype(() => make(text, made.options))
          if (
            other === plain ||
            (made.trick === 'twice' && eachReading(made.options).some((options) => make(text, options) === other))
          )
            continue
          const at = [...plain].findIndex((letter, at) => letter !== other[at])
          tricked = {
            kind: 'trick',
            what: `with ${made.trick}, the HTML is ${JSON.stringify(other.slice(Math.max(0, at - 60), at + 120))}`,
          }
        }
    })
    results.push({ html, time, fault: fault ?? tricked })
    if (fault || tricked || time > limits.time) break
  }
  parentPort!.postMessage(results)
})
parentPort!.postMessage('ready')
