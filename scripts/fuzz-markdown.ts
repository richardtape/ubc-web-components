// Gives random texts to the Markdown reader, and stops at the first thing that must never come out. What that is, is in fuzz/rules.ts.
//
//   node scripts/fuzz-markdown.ts --minutes 30 --seed 7                      the server's function, in Node
//   node scripts/fuzz-markdown.ts --minutes 10 --seed 7 --browser firefox    the same, and ubc-prose in chromium, firefox or webkit
//   node scripts/fuzz-markdown.ts --minutes 1 --browser firefox --only steps  what an app does with the two elements
//   node scripts/fuzz-markdown.ts --browser firefox --case '{"text":…}'      one text again, as it was printed
//
// It builds the reader from src/ by itself, in memory. `--src <folder>` is for another copy of src/. It ends with 1 after a fault.
//
// In Node: only the list of tags and attributes, the rule for a link, our words from notesToHtml, and the time. Text that arrives, requests, and whether the server and
// the browser make the same tree need a browser.
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { Worker } from 'node:worker_threads'
import { buildSync } from 'esbuild'
import * as playwright from 'playwright-core'
import type { Result } from './fuzz/page.ts'
import { limitOf, limits, listOf, type Fault, type Html } from './fuzz/rules.ts'
import { makeCase, makeSteps, pack, textOf, unpack, type Case } from './fuzz/texts.ts'
import type { Made } from './fuzz/worker.ts'

const limit = limits.time // ms of work for one text in Node: the reader itself is as quick for all writings
const room = 8 // px above and below its box, where a text can paint: the focus ring of a link needs them
const lost = 20_000 // ms after which a text will never end, also on a full computer
const lostInPage = 10_000 // The checks of a long text are in this time too.
const { values: given } = parseArgs({
  options: {
    minutes: { type: 'string', default: '1' },
    seed: { type: 'string' },
    only: { type: 'string' },
    browser: { type: 'string' },
    src: { type: 'string', default: join(import.meta.dirname, '../src') },
    case: { type: 'string' },
  },
})
const minutes = Number(given.minutes)
const seed = given.seed == null ? Date.now() % 1_000_000_000 : Number(given.seed)
const place = given.browser ?? 'node'
if (!(minutes > 0) || !Number.isSafeInteger(seed) || !['node', 'chromium', 'firefox', 'webkit'].includes(place)) {
  console.error(
    'Use --minutes <number>, --seed <whole number>, and --browser chromium, firefox or webkit. Without --browser it runs in Node.',
  )
  process.exit(2)
}
const src = resolve(given.src)
/** `--only steps` makes only what an app does with the two elements. It needs a browser. `--only starts` makes only the starts of things thousands
 * of times, and `--only styles` only one row of rare signs in many styles, which needs WebKit. */
const make =
  given.only === 'steps'
    ? makeSteps
    : given.only === 'starts'
      ? (seed: number, index: number) => makeCase(seed, index * 25 + 12)
      : given.only === 'styles'
        ? (seed: number, index: number) => makeCase(seed, index * 150 + 110)
        : makeCase

const bundle = (file: string, platform: 'node' | 'browser') =>
  buildSync({
    entryPoints: [file],
    bundle: true,
    write: false,
    format: 'esm',
    charset: 'utf8',
    logLevel: 'error',
    platform,
    // As in scripts/build.ts.
    ...(platform === 'node'
      ? { target: 'node20.11' }
      : { minify: true, target: ['chrome140', 'edge140', 'firefox140', 'safari18'] }),
  }).outputFiles[0]!.text

/** What a tester found in a list of texts: how many it finished, and the fault in the next one. */
type Found = { good: number; fault: Fault | null }
/** With a `kind`, only that kind of fault is wanted, and what cannot find it is left out. */
type Tester = {
  run(cases: Case[], kind?: string): Promise<Found>
  close(): Promise<unknown>
  fresh?(): Promise<unknown>
}
/** In Node: what took more than this is no fault, and it is shown at the end, because a square is easy to see before it is a fault. */
const worthSeeing = 150
const seenSlow: { time: number; made: Case }[] = []
const slow = (time: number): Fault => ({
  kind: 'slow',
  what: `one text took ${time === lost || time === lostInPage ? 'more than ' : ''}${Math.round(time)} ms${place === 'node' ? ' of work' : ', by the clock'} (High over ${limits.timeOther}, else Medium)`,
})

/** The server's function, in a thread. */
function inNode() {
  const code = bundle(join(src, 'node.ts'), 'node')
  const now = new Int32Array(new SharedArrayBuffer(4))
  let worker: Worker | undefined
  const start = async () => {
    // A thread has four times the stack of a server. With as little as a server has, a text that breaks a server breaks this too.
    const fresh = new Worker(new URL('./fuzz/worker.ts', import.meta.url), {
      workerData: { code, now },
      resourceLimits: { stackSizeMb: 1 },
    })
    await new Promise((done, fail) => fresh.once('message', done).once('error', fail))
    return fresh
  }
  const make = async (cases: Case[]): Promise<Made[]> => {
    const thread = (worker ??= await start())
    now[0] = 0
    return new Promise((done, fail) => {
      let [at, since] = [0, performance.now()]
      const end = () => {
        clearInterval(watch)
        thread.off('message', ready).off('error', broke)
      }
      const ready = (made: Made[]) => {
        end()
        done(made)
      }
      const broke = (error: unknown) => {
        end()
        worker = undefined
        fail(error)
      }
      const watch = setInterval(() => {
        const index = Atomics.load(now, 0)
        if (index !== at) [at, since] = [index, performance.now()]
        else if (performance.now() - since > lost) {
          end()
          worker = undefined
          void thread.terminate()
          // The texts before it were good, and are not made again.
          done([
            ...cases.slice(0, at).map(() => ({ html: null, time: 0, fault: null })),
            { html: null, time: lost, fault: slow(lost) },
          ])
        }
      }, 100)
      thread.on('message', ready).on('error', broke)
      thread.postMessage(cases)
    })
  }
  const tester: Tester = {
    async run(cases, kind) {
      const made = await make(cases)
      for (const [index, { time, fault }] of made.entries())
        if (time > worthSeeing && time <= limit && !fault && place === 'node' && !kind && seenSlow.length < 200) {
          // Once can be the collector of the engine or the first time. The shorter of two counts.
          const again = (await make([cases[index]!]))[0]?.time ?? 0
          if (Math.min(time, again) > worthSeeing) seenSlow.push({ time: Math.min(time, again), made: cases[index]! })
        }
      const last = made.at(-1)
      const fault = last && (last.fault ?? (last.time > limit ? slow(last.time) : null))
      return { good: made.length - (fault ? 1 : 0), fault: fault ?? null }
    },
    async close() {
      await worker?.terminate()
    },
  }
  return { ...tester, make }
}

/** The same, and then the browser: ubc-prose, whole and in pieces, and what the browser makes of the server's HTML. */
function inBrowser(name: 'chromium' | 'firefox' | 'webkit'): Tester {
  const server = inNode()
  const files: Record<string, { body: string; contentType: string }> = {
    '/': {
      body: '<!doctype html><html lang="en"><meta charset="utf-8"><title>Texts</title><body><script type="module" src="/fuzz.js"></script>',
      contentType: 'text/html',
    },
    // The harness is first: it changes how a frame comes.
    '/fuzz.js': {
      body: `${bundle(join(import.meta.dirname, 'fuzz/page.ts'), 'browser')}\nawait import('/prose.js')\nwindow.sourceNodes = (await import('/card.js')).sourceNodes\nwindow.server = await import('/server.js')\nwindow.ready = true`,
      contentType: 'text/javascript',
    },
    '/card.js': { body: bundle(join(src, 'markdown-dom.ts'), 'browser'), contentType: 'text/javascript' },
    '/server.js': { body: bundle(join(src, 'markdown.ts'), 'browser'), contentType: 'text/javascript' },
    '/prose.js': { body: bundle(join(src, 'prose.ts'), 'browser'), contentType: 'text/javascript' },
  }
  const style =
    'html { background: #fff } body { margin: 0 } #box { position: absolute; inset: 300px auto auto 20px; inline-size: 335px }' +
    // An ordinary rule of an app that would hide our words, or make them look like something else.
    ' ubc-sources *, ubc-sources { color: rgb(1, 2, 3); background: rgb(1, 2, 3) } #ours { position: absolute; inset: 300px auto auto 700px; inline-size: 335px }'
  // Two pages where a text shows as in an app: with theme.css and the server's HTML, and with the script. The clip
  // of theme.css is only for a page without the script, so each must hold by itself.
  files['/theme.css'] = { body: readFileSync(join(src, 'theme.css'), 'utf8'), contentType: 'text/css' }
  files['/theme'] = {
    body: `<!doctype html><html lang="en"><meta charset="utf-8"><title>Theme</title><link rel="stylesheet" href="/theme.css"><style>${style}</style><body><div id="box"></div><div id="ours"></div>`,
    contentType: 'text/html',
  }
  files['/script'] = {
    body: `<!doctype html><html lang="en"><meta charset="utf-8"><title>Script</title><link rel="stylesheet" href="/theme.css"><style>${style}</style><body><div id="box"></div><div id="ours"></div><script type="module" src="/prose.js"></script>`,
    contentType: 'text/html',
  }
  const home = 'http://ubc.test'
  let browser: playwright.Browser | undefined
  let page: playwright.Page | undefined
  let asked: string[] = []
  type Shown = { page: playwright.Page; empty: Buffer }
  let looked = 0
  let shown: { theme: Shown; script: Shown } | undefined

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
    fresh.on('dialog', (dialog) => {
      asked.push(`a dialog: ${dialog.message()}`)
      void dialog.dismiss().catch(() => {})
    })
    // It asks by a clock, because the harness stops the frames.
    const broken = new Promise<never>((_, fail) => fresh.on('pageerror', fail))
    broken.catch(() => {}) // Later errors are found in the page.
    await fresh.goto(`${home}/`)
    await Promise.race([fresh.waitForFunction('window.ready', null, { polling: 50 }), broken])
    const show = async (path: string): Promise<Shown> => {
      const page = await context.newPage()
      await page.setViewportSize({ width: 375, height: 1100 })
      await page.goto(`${home}${path}`)
      return { page, empty: await page.screenshot({ clip: { x: 0, y: 0, width: 375, height: 150 } }) }
    }
    shown = { theme: await show('/theme'), script: await show('/script') }
    // From here on, nothing has a reason to ask for anything.
    context.on('request', (request) => {
      if (!/^about:/.test(request.url())) asked.push(`${request.resourceType()} ${request.url()}`)
    })
    context.on('page', () => asked.push('a new window'))
    return fresh
  }
  const forget = async () => {
    const [old] = [browser, (page = undefined), (browser = undefined), (shown = undefined)]
    await Promise.race([old?.close().catch(() => {}), new Promise((done) => setTimeout(done, 3000).unref())])
  }

  type Ran = { results: Result[] } | { broke: string }
  const evaluate = async (cases: { made: Case; html: Html | null }[], calm: boolean, wait: number): Promise<Ran> => {
    page ??= await open()
    let late: NodeJS.Timeout | undefined
    try {
      const results = await Promise.race([
        page.evaluate(([packed, calm]) => window.tryAll(packed, calm), [pack(cases), calm] as const),
        new Promise<never>((_, fail) => {
          late = setTimeout(() => fail(new Error('late')), wait)
        }),
      ])
      return { results }
    } catch (error) {
      await forget()
      return { broke: (error as Error).message }
    } finally {
      clearTimeout(late)
    }
  }
  /** Shows one text as an app does, and looks at the pixels above and below it, at the colours of our words, and at the time. */
  const lookAt = async (made: Case, html: Html | null, again = false): Promise<Fault | null> => {
    if (html == null || !shown) return null
    const { links: given, ...options } = made.options
    const links = listOf(given)
    for (const way of ['theme', 'script'] as const) {
      const { page, empty } = shown[way]
      const seen = await page.evaluate(
        async ({ text, html, links, packed, isScript, notes }) => {
          const options = JSON.parse(packed) as Case['options']
          const box = document.querySelector('#box')!
          const ours = document.querySelector('#ours')!
          const start = performance.now()
          if (isScript) {
            const prose = document.createElement('ubc-prose') as HTMLElement & { text: string; sources: unknown }
            prose.setAttribute('links', links)
            if (options.from) prose.setAttribute('from', String(options.from))
            prose.sources = options.sources ?? []
            prose.text = text
            prose.id = 'text'
            box.replaceChildren(prose)
            const sources = document.createElement('ubc-sources')
            sources.setAttribute('for', 'text')
            ours.replaceChildren(sources)
            for (let frames = 0; frames < 3; frames++)
              await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
          } else {
            box.innerHTML = `<ubc-prose>${html}</ubc-prose>`
            ours.innerHTML = `<ubc-sources>${notes}</ubc-sources>`
          }
          const { top, bottom } = box.firstElementChild!.getBoundingClientRect()
          const time = performance.now() - start
          // What stands beside the box can be pressed. Not in the 8 px where a text can paint: there, a tall sign takes a press in Firefox, up to 4.5 px
          // with an ordinary heading in Tibetan (Low, written down).
          const covers = [top - 10, bottom + 10].some(
            (y) => y < innerHeight && box.firstElementChild!.contains(document.elementFromPoint(100, y)),
          )
          // No ordinary rule of an app reaches our words. A place to break has no ink, so its colour is nothing. With the script they are in the shadow root.
          const sources = ours.firstElementChild!
          const words = Array.from((sources.shadowRoot ?? sources).querySelectorAll('.ubc-notes, .ubc-notes *'))
          const lost = words
            .slice(0, 300)
            .find((one) =>
              (one.localName === 'wbr' ? ['backgroundColor'] : ['color', 'backgroundColor']).some(
                (name) => getComputedStyle(one)[name as 'color'] === 'rgb(1, 2, 3)',
              ),
            )
          return { top, bottom, time, covers, lost: lost?.outerHTML.slice(0, 200) }
        },
        {
          text: textOf(made),
          html: html.text,
          notes: html.notes,
          links: links.join(' '),
          packed: pack(options),
          isScript: way === 'script',
        },
      )
      if (seen.time > limitOf(textOf(made), options)) return slow(seen.time)
      if (seen.covers) return { kind: 'paint', what: `with ${way}, the box takes a press from what stands beside it` }
      if (seen.lost)
        return {
          kind: 'filled',
          what: `with ${way}, a rule of an app has the colour or the background of our words: ${seen.lost}`,
        }
      const places = [
        ['above', Math.floor(seen.top) - room - 150],
        ...(seen.bottom < 900 ? [['below', Math.ceil(seen.bottom) + room]] : []),
      ] as [string, number][]
      for (const [where, y] of places) {
        if (empty.equals(await page.screenshot({ clip: { x: 0, y, width: 375, height: 150 } }))) continue
        // A browser can still be busy with the text before, or not yet have drawn this one. So a fault is one that stays.
        if (!again) return new Promise((done) => setTimeout(done, 200)).then(() => lookAt(made, html, true))
        return { kind: 'paint', what: `with ${way}, the text paints more than ${room} px ${where} its box` }
      }
    }
    return null
  }
  const faultIn = (ran: Ran, cases: { made: Case }[]): Fault | null => {
    if ('broke' in ran)
      return ran.broke === 'late'
        ? slow(lostInPage)
        : { kind: 'request', what: `the page is gone: ${asked.join(', ') || ran.broke}` }
    const last = ran.results.at(-1)
    if (last?.fault) return last.fault
    if (asked.length) return { kind: 'request', what: `the page asked for ${asked.join(', ')}` }
    return last &&
      last.slowest > limitOf(textOf(cases[ran.results.length - 1]!.made), cases[ran.results.length - 1]!.made.options)
      ? slow(last.slowest)
      : null
  }

  return {
    async run(cases, kind) {
      const found = await server.make(cases)
      const last = found.at(-1)
      const bad = last && (last.fault ?? (last.time > limit ? slow(last.time) : null))
      const good = cases
        .slice(0, found.length - (bad ? 1 : 0))
        .map((made, index) => ({ made, html: found[index]!.html }))
      if (good.length) {
        // A thread that was stopped lost the HTML of the texts before. They are made again.
        if (bad?.kind === 'slow')
          for (const [index, { html }] of (await server.make(good.map(({ made }) => made))).entries())
            good[index]!.html = html
        asked = []
        const ran = await evaluate(good, cases.length === 1, cases.length === 1 ? lostInPage : 40_000)
        const fault = faultIn(ran, good)
        if (fault && 'results' in ran && (ran.results.at(-1)!.fault || !asked.length))
          return { good: ran.results.length - 1, fault }
        if (fault && cases.length === 1) return { good: 0, fault }
        if (fault) {
          // Something in this list asked for a file, or never ended. Each text runs alone, to find which. A late request does not count for the first.
          await new Promise((done) => setTimeout(done, 200))
          for (const [index, { made }] of good.entries()) {
            const one = await this.run([made], 'request')
            if (one.fault) return { good: index, fault: one.fault }
          }
          // It can happen only after another text. Then no short text shows it, and it is still a fault.
          return {
            good: good.length - 1,
            fault: { ...fault, what: `${fault.what} (in a list of ${good.length} texts, and not in one alone)` },
          }
        }
        // To show a text takes long, so this is for the longest of a list, and for two others that can be seen at once.
        const sizes = good.map(({ made }) => textOf(made).length)
        const longest = sizes.indexOf(Math.max(...sizes))
        // What could paint out of the box is a pile of accents. U+FE70 to FE7F are letters for Unicode, and the tallest of all.
        const isTall = (most: number) =>
          good.findIndex(({ made }, index) => sizes[index]! < most && /[\p{M}\ufe70-\ufe7f]{8}/u.test(textOf(made)))
        const tall = isTall(20) < 0 ? isTall(2000) : isTall(20)
        const isTime =
          cases.length === 1 ? !kind || /^(?:paint|filled|slow)$/.test(kind) : performance.now() - looked > 2000
        // One sign again and again can stop the layout and not the reader, and so can the words of the sources. So each of those is shown.
        const isRow = (made: Case, size: number) =>
          made.repeat && !made.text && size > limits.letters / 2 && made.repeat.unit.length < 6
        const isPile = (made: Case) => textOf(made).length < 20 && /[\ufe70-\ufe7f]{8}/.test(textOf(made)) // paints highest
        const hasLongSources = (made: Case) =>
          listOf(made.options.sources).reduce((sum: number, one) => sum + (JSON.stringify(one) ?? '').length, 0) >
          20_000
        const rows = kind
          ? []
          : good.flatMap(({ made }, index) =>
              isRow(made, sizes[index]!) || hasLongSources(made) || isPile(made) ? [index] : [],
            )
        for (const index of new Set([
          ...rows,
          ...(isTime ? [longest, tall < 0 ? good.length >> 1 : tall, good.length - 1] : []),
        ])) {
          const { made, html } = good[index]!
          let late: NodeJS.Timeout | undefined
          const look = async () => {
            const seen = await lookAt(made, html)
            if (seen?.kind !== 'paint' || kind) return seen
            // After thousands of texts a page can show an old one. A new page decides.
            await forget()
            page = await open()
            return lookAt(made, html)
          }
          const seen = await Promise.race([
            look(),
            new Promise<Fault>((done) => {
              late = setTimeout(() => done(slow(lostInPage)), lostInPage)
            }),
          ]).catch((error: Error): Fault => ({ kind: 'request', what: `the page is gone: ${error.message}` }))
          clearTimeout(late)
          looked = performance.now()
          if (seen?.kind === 'slow') await forget() // The page can still be busy.
          if (seen) return { good: index, fault: seen }
        }
      }
      return { good: good.length, fault: bad ?? null }
    },
    fresh: forget,
    async close() {
      await Promise.all([forget(), server.close()])
    },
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
    if (kind === 'slow') await tester.fresh?.()
    if (pack(next) === pack(best) || (await tester.run([next], kind)).fault?.kind !== kind) return false
    best = next
    return true
  }
  /** Takes away parts of a list or a text, big ones first. `put` makes the case without them. */
  const less = async <T extends string | unknown[]>(
    get: () => T,
    put: (value: T, at: number, size: number) => Case,
  ) => {
    for (let size = Math.max(1, get().length >> 1); size >= 1; size = size === 1 ? 0 : size >> 1)
      for (let at = 0; at < get().length && performance.now() < end; ) {
        const all = get()
        const without = (
          typeof all === 'string'
            ? all.slice(0, at) + all.slice(at + size)
            : [...all.slice(0, at), ...all.slice(at + size)]
        ) as T
        if (!(await keep(put(without, at, size)))) at += size
      }
  }
  // A short text that repeats is easier to make shorter as plain text.
  if (best.repeat && textOf(best).length <= 2000) await keep({ ...best, text: textOf(best), repeat: undefined })
  for (let before = ''; before !== pack(best) && performance.now() < end; ) {
    before = pack(best)
    const { old, ...rest } = best
    if (old != null) await keep(rest)
    if (best.steps) {
      const { steps: _, ...rest } = best
      if (!(await keep(rest)))
        await less(
          () => best.steps!,
          (steps) => ({ ...best, steps }),
        )
    }
    const { trick, ...plain } = best
    if (trick) await keep(plain)
    if (best.change) {
      const { change, ...rest } = best
      await keep(rest)
      for (const name of ['links', 'sources', 'text'] as const) {
        const { [name]: _, ...less } = best.change ?? change
        if (best.change) await keep({ ...best, change: less })
      }
    }
    if (best.change?.text)
      await less(
        () => best.change!.text!,
        (text) => ({ ...best, change: { ...best.change!, text } }),
      )
    for (const name of Object.keys(best.options) as (keyof Case['options'])[]) {
      const { [name]: _, ...options } = best.options
      await keep({ ...best, options })
    }
    if (best.repeat) {
      for (const part of [0.5, 0.8])
        while (
          best.repeat.times > 1 &&
          (await keep({ ...best, repeat: { ...best.repeat, times: Math.floor(best.repeat.times * part) } }))
        );
      await less(
        () => best.repeat!.after,
        (after) => ({ ...best, repeat: { ...best.repeat!, after } }),
      )
      await less(
        () => best.repeat!.unit,
        (unit) => ({ ...best, repeat: { ...best.repeat!, unit } }),
      )
    }
    // The cuts move with the letters.
    await less(
      () => best.text,
      (text, at, size) => ({
        ...best,
        text,
        cuts: best.cuts.map((cut) => (cut <= at ? cut : Math.max(at, cut - size))),
      }),
    )
    await less(
      () => best.cuts,
      (cuts) => ({ ...best, cuts }),
    )
    if (best.old)
      await less(
        () => best.old!,
        (old) => ({ ...best, old }),
      )
    if (Array.isArray(best.options.links))
      await less(
        () => best.options.links!,
        (links) => ({ ...best, options: { ...best.options, links } }),
      )
    if (Array.isArray(best.options.sources)) {
      await less(
        () => best.options.sources!,
        (sources) => ({ ...best, options: { ...best.options, sources } }),
      )
      for (const index of best.options.sources.keys()) {
        const put = (next: NonNullable<Case['options']['sources']>[number]) => ({
          ...best,
          options: { ...best.options, sources: best.options.sources!.map((one, at) => (at === index ? next : one)) },
        })
        const now = () => best.options.sources![index]!
        for (const name of ['by', 'href', 'known', 'places'] as const) {
          const { [name]: _, ...rest } = now()
          await keep(put(rest))
        }
        for (const name of ['by', 'href'] as const)
          if (typeof now()[name] === 'string')
            await less(
              () => now()[name]!,
              (words) => put({ ...now(), [name]: words }),
            )
        if (Array.isArray(now().places)) {
          await less(
            () => now().places!,
            (places) => put({ ...now(), places }),
          )
          for (const at of now().places!.keys())
            for (const name of ['page', 'quote'] as const)
              if (typeof now().places![at]?.[name] === 'string')
                await less(
                  () => now().places![at]![name]!,
                  (words) =>
                    put({
                      ...now(),
                      places: now().places!.map((one, index) => (index === at ? { ...one, [name]: words } : one)),
                    }),
                )
        }
        if (typeof now().title === 'string')
          await less(
            () => now().title,
            (title) => put({ ...now(), title }),
          )
      }
    }
  }
  return best
}

const tester: Tester = place === 'node' ? inNode() : inBrowser(place as 'chromium')
let count = 0
let started = 0
/** A busy computer can make any text slow once. A text is slow when it is slow three times. Each time in a new browser: this one knows the fonts
 * of the text now, and WebKit is quick the second time. */
const stays = async (made: Case, fault: Fault) => {
  if (fault.kind !== 'slow') return true
  for (let times = 0; times < 2; times++) {
    await tester.fresh?.()
    if ((await tester.run([made])).fault?.kind !== 'slow') return false
  }
  return true
}
/** A slow text whose slow part is outside of English is written down and passed over (2026-12-24). The same text with an x for each of those
 * characters decides: when that is slow too, the slow part is English. */
const passedOver: string[] = []
async function isOutsideEnglish(made: Case, fault: Fault, number: number): Promise<boolean> {
  if (fault.kind !== 'slow' || limitOf(textOf(made), made.options) === limits.time) return false
  const plain = JSON.parse(JSON.stringify(made), (_, value) =>
    typeof value === 'string' ? value.replace(/[^\x00-\x7f]/gu, 'x') : value,
  ) as Case
  await tester.fresh?.()
  if ((await tester.run([plain])).fault?.kind === 'slow') return false
  passedOver.push(`text ${number}: ${fault.what}`)
  return true
}
async function report(made: Case, fault: Fault, number: number | null) {
  console.log(
    `\nFAULT in ${place}, ${fault.kind}: ${fault.what}\nseed ${seed}, ${number == null ? 'the text that was given' : `text number ${number}, after ${((performance.now() - started) / 1000).toFixed(1)} s`}. It is made shorter now.`,
  )
  const short = await shorten(made, fault.kind, tester)
  const again = (await tester.run([short])).fault ?? fault
  const { text, repeat, options, cuts, by, old, change, steps } = short
  console.log(
    `\nThe shortest text that still fails (${textOf(short).length} letters):\n  ${pack(text)}${repeat ? ` + ${pack(repeat.unit)} × ${repeat.times} + ${pack(repeat.after)}` : ''}`,
  )
  console.log(`options: ${pack(options)}`)
  if (place !== 'node')
    console.log(
      `it arrives with ${by}, cut at ${pack(cuts)}${old == null ? '' : `, after the text ${pack(old)}`}${steps ? `, and then ${steps.map((step) => `${step.do} ${step.at} ${step.text}`).join(', ')}` : ''}${change ? `, and until piece ${change.at} with ${pack(change)}` : ''}`,
    )
  console.log(`${again.kind}: ${again.what}`)
  console.log(
    `\nAgain:\n  node scripts/fuzz-markdown.ts${place === 'node' ? '' : ` --browser ${place}`} --case '${pack(short)}'`,
  )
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
    await tester.run([make(seed, 0)]) // The start of a browser does not count.
    started = performance.now()
    const left = () => minutes * 60_000 - (performance.now() - started)
    let size = 50
    while (left() > 0 && !process.exitCode) {
      const cases = Array.from({ length: size }, (_, index) => make(seed, count + index))
      const began = performance.now()
      const { good, fault } = await tester.run(cases)
      const took = performance.now() - began
      count += good
      if (fault) {
        const made = cases[good]!
        if ((await stays(made, fault)) && !(await isOutsideEnglish(made, fault, count)))
          await report(made, fault, count)
        count++
      }
      // Each list takes about half a second, so the end is on time.
      size = Math.max(10, Math.min(5000, Math.round((size * 500) / Math.max(took, 1)), size * 2))
    }
    console.log(
      `\nseed ${seed}, ${place}: ${count.toLocaleString('en')} texts in ${((performance.now() - started) / 1000).toFixed(0)} s. ${process.exitCode ? 'It stopped at a fault.' : 'Nothing wrong.'}`,
    )
  }
  if (passedOver.length)
    console.log(
      `\n${passedOver.length} slow texts outside of English were passed over:\n  ${passedOver.slice(0, 20).join('\n  ')}`,
    )
  const units = new Map<string, { time: number; made: Case }>()
  for (const one of seenSlow.sort((a, b) => b.time - a.time)) {
    const name = one.made.repeat?.unit ?? one.made.text.slice(0, 20)
    if (!units.has(name)) units.set(name, one)
  }
  if (units.size) console.log(`\nOver ${worthSeeing} ms of work in Node, no fault, the slowest of each kind:`)
  for (const { time, made } of [...units.values()].slice(0, 10))
    console.log(
      `  ${Math.round(time)} ms: ${textOf(made).length} letters, ${pack(made.text.slice(0, 20))}${made.repeat ? ` + ${pack(made.repeat.unit.slice(0, 40))} × ${made.repeat.times} + ${pack(made.repeat.after.slice(0, 40))}` : ''}`,
    )
} finally {
  await tester.close()
}
