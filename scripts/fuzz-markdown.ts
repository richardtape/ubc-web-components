// Gives random texts to the Markdown reader, and stops at the first thing that must never come out. What that is, is in fuzz/rules.ts.
//
//   node scripts/fuzz-markdown.ts --minutes 30 --seed 7                      the server's function, in Node
//   node scripts/fuzz-markdown.ts --minutes 10 --seed 7 --browser firefox    the same, and ubc-prose in chromium, firefox or webkit
//   node scripts/fuzz-markdown.ts --browser firefox --case '{"text":…}'      one text again, as it was printed
//
// It builds the reader from src/ by itself, in memory. `--src <folder>` is for another copy of src/. It ends with 1 after a fault.
//
// In Node: only the list of tags and attributes, the rule for a link, and the time. Text that arrives, requests, and whether the server and
// the browser make the same tree need a browser.
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import { buildSync } from 'esbuild'
import * as playwright from 'playwright-core'
import type { Result } from './fuzz/page.ts'
import type { Fault } from './fuzz/rules.ts'
import { makeCase, pack, textOf, unpack, type Case } from './fuzz/texts.ts'
import type { Made } from './fuzz/worker.ts'

const limit = 1000 // ms for one text
const lost = 5000 // ms after which a text will never end
const lostInPage = 10_000 // The checks of a long text are in this time too.
const { values: given } = parseArgs({
  options: { minutes: { type: 'string', default: '1' }, seed: { type: 'string' }, browser: { type: 'string' }, src: { type: 'string', default: join(import.meta.dirname, '../src') }, case: { type: 'string' } },
})
const minutes = Number(given.minutes)
const seed = given.seed == null ? Date.now() % 1_000_000_000 : Number(given.seed)
const place = given.browser ?? 'node'
if (!(minutes > 0) || !Number.isSafeInteger(seed) || !['node', 'chromium', 'firefox', 'webkit'].includes(place)) {
  console.error('Use --minutes <number>, --seed <whole number>, and --browser chromium, firefox or webkit. Without --browser it runs in Node.')
  process.exit(2)
}
const src = resolve(given.src)

const bundle = (file: string, platform: 'node' | 'browser') => buildSync({
  entryPoints: [file], bundle: true, write: false, format: 'esm', charset: 'utf8', logLevel: 'error', platform,
  // As in scripts/build.ts.
  ...(platform === 'node' ? { target: 'node20.11' } : { minify: true, target: ['chrome140', 'edge140', 'firefox140', 'safari18'] }),
}).outputFiles[0]!.text

/** What a tester found in a list of texts: how many it finished, and the fault in the next one. */
type Found = { good: number; fault: Fault | null }
type Tester = { run(cases: Case[]): Promise<Found>; close(): Promise<unknown> }
const slow = (time: number): Fault => ({ kind: 'slow', what: `one text took ${time === lost || time === lostInPage ? 'more than ' : ''}${Math.round(time)} ms` })

/** The server's function, in a thread. */
function inNode() {
  const code = bundle(join(src, 'node.ts'), 'node')
  const now = new Int32Array(new SharedArrayBuffer(4))
  let worker: Worker | undefined
  const start = async () => {
    // A thread has four times the stack of a server. With as little as a server has, a text that breaks a server breaks this too.
    const fresh = new Worker(new URL('./fuzz/worker.ts', import.meta.url), { workerData: { code, now }, resourceLimits: { stackSizeMb: 1 } })
    await new Promise((done, fail) => fresh.once('message', done).once('error', fail))
    return fresh
  }
  const make = async (cases: Case[]): Promise<Made[]> => {
    const thread = (worker ??= await start())
    now[0] = 0
    return new Promise((done, fail) => {
      let [at, since] = [0, performance.now()]
      const end = () => { clearInterval(watch); thread.off('message', ready).off('error', broke) }
      const ready = (made: Made[]) => { end(); done(made) }
      const broke = (error: unknown) => { end(); worker = undefined; fail(error) }
      const watch = setInterval(() => {
        const index = Atomics.load(now, 0)
        if (index !== at) [at, since] = [index, performance.now()]
        else if (performance.now() - since > lost) {
          end()
          worker = undefined
          void thread.terminate()
          // The texts before it were good, and are not made again.
          done([...cases.slice(0, at).map(() => ({ html: null, time: 0, fault: null })), { html: null, time: lost, fault: slow(lost) }])
        }
      }, 100)
      thread.on('message', ready).on('error', broke)
      thread.postMessage(cases)
    })
  }
  const tester: Tester = {
    async run(cases) {
      const made = await make(cases)
      const last = made.at(-1)
      const fault = last && (last.fault ?? (last.time > limit ? slow(last.time) : null))
      return { good: made.length - (fault ? 1 : 0), fault: fault ?? null }
    },
    async close() { await worker?.terminate() },
  }
  return { ...tester, make }
}

/** The same, and then the browser: ubc-prose, whole and in pieces, and what the browser makes of the server's HTML. */
function inBrowser(name: 'chromium' | 'firefox' | 'webkit'): Tester {
  const server = inNode()
  const files: Record<string, { body: string; contentType: string }> = {
    '/': { body: '<!doctype html><html lang="en"><meta charset="utf-8"><title>Texts</title><body><script type="module" src="/fuzz.js"></script>', contentType: 'text/html' },
    // The harness is first: it changes how a frame comes.
    '/fuzz.js': { body: `${bundle(join(import.meta.dirname, 'fuzz/page.ts'), 'browser')}\nawait import('/prose.js')\nwindow.sourceNodes = (await import('/card.js')).sourceNodes\nwindow.ready = true`, contentType: 'text/javascript' },
    '/card.js': { body: bundle(join(src, 'markdown-dom.ts'), 'browser'), contentType: 'text/javascript' },
    '/prose.js': { body: bundle(join(src, 'prose.ts'), 'browser'), contentType: 'text/javascript' },
  }
  const home = 'http://ubc.test'
  let browser: playwright.Browser | undefined
  let page: playwright.Page | undefined
  let asked: string[] = []

  const open = async () => {
    browser ??= await playwright[name].launch()
    const context = await browser.newContext()
    // There is no policy here. The policy is a second wall, and the reader must hold without it.
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      const file = url.origin === home ? files[url.pathname + url.search] : undefined
      return file ? route.fulfill(file) : route.abort()
    })
    const fresh = await context.newPage()
    fresh.on('dialog', (dialog) => { asked.push(`a dialog: ${dialog.message()}`); void dialog.dismiss().catch(() => {}) })
    // It asks by a clock, because the harness stops the frames.
    const broken = new Promise<never>((_, fail) => fresh.on('pageerror', fail))
    broken.catch(() => {}) // Later errors are found in the page.
    await fresh.goto(`${home}/`)
    await Promise.race([fresh.waitForFunction('window.ready', null, { polling: 50 }), broken])
    // From here on, nothing has a reason to ask for anything.
    context.on('request', (request) => { if (!/^about:/.test(request.url())) asked.push(`${request.resourceType()} ${request.url()}`) })
    context.on('page', () => asked.push('a new window'))
    return fresh
  }
  const forget = async () => {
    const [old] = [browser, (page = undefined), (browser = undefined)]
    await Promise.race([old?.close().catch(() => {}), new Promise((done) => setTimeout(done, 3000).unref())])
  }

  type Ran = { results: Result[] } | { broke: string }
  const evaluate = async (cases: { made: Case; html: string | null }[], calm: boolean, wait: number): Promise<Ran> => {
    page ??= await open()
    let late: NodeJS.Timeout | undefined
    try {
      const results = await Promise.race([
        page.evaluate(([packed, calm]) => window.tryAll(packed, calm), [pack(cases), calm] as const),
        new Promise<never>((_, fail) => { late = setTimeout(() => fail(new Error('late')), wait) }),
      ])
      return { results }
    } catch (error) {
      await forget()
      return { broke: (error as Error).message }
    } finally {
      clearTimeout(late)
    }
  }
  const faultIn = (ran: Ran): Fault | null => {
    if ('broke' in ran) return ran.broke === 'late' ? slow(lostInPage) : { kind: 'request', what: `the page is gone: ${asked.join(', ') || ran.broke}` }
    const last = ran.results.at(-1)
    if (last?.fault) return last.fault
    if (asked.length) return { kind: 'request', what: `the page asked for ${asked.join(', ')}` }
    return last && last.slowest > limit ? slow(last.slowest) : null
  }

  return {
    async run(cases) {
      const found = await server.make(cases)
      const last = found.at(-1)
      const bad = last && (last.fault ?? (last.time > limit ? slow(last.time) : null))
      const good = cases.slice(0, found.length - (bad ? 1 : 0)).map((made, index) => ({ made, html: found[index]!.html }))
      if (good.length) {
        // A thread that was stopped lost the HTML of the texts before. They are made again.
        if (bad?.kind === 'slow') for (const [index, { html }] of (await server.make(good.map(({ made }) => made))).entries()) good[index]!.html = html
        asked = []
        const ran = await evaluate(good, cases.length === 1, cases.length === 1 ? lostInPage : 40_000)
        const fault = faultIn(ran)
        if (fault && 'results' in ran && (ran.results.at(-1)!.fault || !asked.length)) return { good: ran.results.length - 1, fault }
        if (fault && cases.length === 1) return { good: 0, fault }
        if (fault) {
          // Something in this list asked for a file, or never ended. Each text runs alone, to find which. A late request does not count for the first.
          await new Promise((done) => setTimeout(done, 200))
          for (const [index, { made }] of good.entries()) {
            const one = await this.run([made])
            if (one.fault) return { good: index, fault: one.fault }
          }
          // It can happen only after another text. Then no short text shows it, and it is still a fault.
          return { good: good.length - 1, fault: { ...fault, what: `${fault.what} (in a list of ${good.length} texts, and not in one alone)` } }
        }
      }
      return { good: good.length, fault: bad ?? null }
    },
    async close() { await Promise.all([forget(), server.close()]) },
  }
}

/** Makes a text shorter while it keeps the same kind of fault. */
async function shorten(from: Case, kind: string, tester: Tester): Promise<Case> {
  const end = performance.now() + 25_000
  let best = from
  const keep = async (next: Case) => {
    if (performance.now() > end) return false
    const { length } = textOf(next)
    next = { ...next, cuts: [...new Set(next.cuts)].filter((at) => at > 0 && at < length) }
    if (pack(next) === pack(best) || (await tester.run([next])).fault?.kind !== kind) return false
    best = next
    return true
  }
  /** Takes away parts of a list or a text, big ones first. `put` makes the case without them. */
  const less = async <T extends string | unknown[]>(get: () => T, put: (value: T, at: number, size: number) => Case) => {
    for (let size = Math.max(1, get().length >> 1); size >= 1; size = size === 1 ? 0 : size >> 1)
      for (let at = 0; at < get().length && performance.now() < end;) {
        const all = get()
        const without = (typeof all === 'string' ? all.slice(0, at) + all.slice(at + size) : [...all.slice(0, at), ...all.slice(at + size)]) as T
        if (!(await keep(put(without, at, size)))) at += size
      }
  }
  // A short text that repeats is easier to make shorter as plain text.
  if (best.repeat && textOf(best).length <= 2000) await keep({ ...best, text: textOf(best), repeat: undefined })
  for (let before = ''; before !== pack(best) && performance.now() < end;) {
    before = pack(best)
    const { old, ...rest } = best
    if (old != null) await keep(rest)
    if (best.change) {
      const { change, ...rest } = best
      await keep(rest)
      for (const name of ['links', 'sources', 'text'] as const) {
        const { [name]: _, ...less } = best.change ?? change
        if (best.change) await keep({ ...best, change: less })
      }
    }
    if (best.change?.text) await less(() => best.change!.text!, (text) => ({ ...best, change: { ...best.change!, text } }))
    for (const name of Object.keys(best.options) as (keyof Case['options'])[]) {
      const { [name]: _, ...options } = best.options
      await keep({ ...best, options })
    }
    if (best.repeat) {
      for (const part of [0.5, 0.8]) while (best.repeat!.times > 1 && (await keep({ ...best, repeat: { ...best.repeat!, times: Math.floor(best.repeat!.times * part) } })));
      await less(() => best.repeat!.after, (after) => ({ ...best, repeat: { ...best.repeat!, after } }))
      await less(() => best.repeat!.unit, (unit) => ({ ...best, repeat: { ...best.repeat!, unit } }))
    }
    // The cuts move with the letters.
    await less(() => best.text, (text, at, size) => ({ ...best, text, cuts: best.cuts.map((cut) => (cut <= at ? cut : Math.max(at, cut - size))) }))
    await less(() => best.cuts, (cuts) => ({ ...best, cuts }))
    if (best.old) await less(() => best.old!, (old) => ({ ...best, old }))
    if (best.options.links) await less(() => best.options.links!, (links) => ({ ...best, options: { ...best.options, links } }))
    if (best.options.sources) {
      await less(() => best.options.sources!, (sources) => ({ ...best, options: { ...best.options, sources } }))
      for (const [index, source] of best.options.sources!.entries()) {
        const put = (next: typeof source) => ({ ...best, options: { ...best.options, sources: best.options.sources!.map((one, at) => (at === index ? next : one)) } })
        const now = () => best.options.sources![index]!
        for (const name of ['by', 'href', 'known', 'places'] as const) {
          const { [name]: _, ...rest } = now()
          await keep(put(rest))
        }
        if (typeof now().title === 'string') await less(() => now().title, (title) => put({ ...now(), title }))
      }
    }
  }
  return best
}

const tester: Tester = place === 'node' ? inNode() : inBrowser(place as 'chromium')
let count = 0
let started = 0
/** A busy computer can make any text slow once. A text is slow when it is slow three times. */
const stays = async (made: Case, fault: Fault) => {
  if (fault.kind !== 'slow') return true
  for (let times = 0; times < 2; times++) if ((await tester.run([made])).fault?.kind !== 'slow') return false
  return true
}
async function report(made: Case, fault: Fault, number: number | null) {
  console.log(`\nFAULT in ${place}, ${fault.kind}: ${fault.what}\nseed ${seed}, ${number == null ? 'the text that was given' : `text number ${number}, after ${((performance.now() - started) / 1000).toFixed(1)} s`}. It is made shorter now.`)
  const short = await shorten(made, fault.kind, tester)
  const again = (await tester.run([short])).fault ?? fault
  const { text, repeat, options, cuts, by, old, change } = short
  console.log(`\nThe shortest text that still fails (${textOf(short).length} letters):\n  ${pack(text)}${repeat ? ` + ${pack(repeat.unit)} × ${repeat.times} + ${pack(repeat.after)}` : ''}`)
  console.log(`options: ${pack(options)}`)
  if (place !== 'node') console.log(`it arrives with ${by}, cut at ${pack(cuts)}${old == null ? '' : `, after the text ${pack(old)}`}${change ? `, and until piece ${change.at} with ${pack(change)}` : ''}`)
  console.log(`${again.kind}: ${again.what}`)
  console.log(`\nAgain:\n  node scripts/fuzz-markdown.ts${place === 'node' ? '' : ` --browser ${place}`} --case '${pack(short)}'`)
  process.exitCode = 1
}

try {
  if (given.case != null) {
    const made = { cuts: [], options: {}, by: 'add', ...unpack<Partial<Case>>(given.case) } as Case
    const { fault } = await tester.run([made])
    if (fault) await report(made, fault, null)
    else console.log(`Nothing wrong in ${place}.`)
  } else {
    console.log(`seed ${seed}, ${place}, ${minutes} minutes`)
    await tester.run([makeCase(seed, 0)]) // The start of a browser does not count.
    started = performance.now()
    const left = () => minutes * 60_000 - (performance.now() - started)
    let size = 50
    while (left() > 0 && !process.exitCode) {
      const cases = Array.from({ length: size }, (_, index) => makeCase(seed, count + index))
      const began = performance.now()
      const { good, fault } = await tester.run(cases)
      const took = performance.now() - began
      count += good
      if (fault) {
        const made = cases[good]!
        if (await stays(made, fault)) await report(made, fault, count)
        count++
      }
      // Each list takes about half a second, so the end is on time.
      size = Math.max(10, Math.min(5000, Math.round((size * 500) / Math.max(took, 1)), size * 2))
    }
    console.log(`\nseed ${seed}, ${place}: ${count.toLocaleString('en')} texts in ${((performance.now() - started) / 1000).toFixed(0)} s. ${process.exitCode ? 'It stopped at a fault.' : 'Nothing wrong.'}`)
  }
} finally {
  await tester.close()
}
