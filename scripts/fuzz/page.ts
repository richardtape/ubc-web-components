// The part that runs in a browser. It gives a text to ubc-prose, whole and in pieces, and compares it, and our words in ubc-sources, with what
// the server wrote.
import type { sourceNodes } from '../../src/markdown-dom.ts'
import type { UbcProse } from '../../src/types.ts'
import { check, checkTogether, faultOf, listOf, limitOf, type Fault, type Html, type Tree } from './rules.ts'
import { textOf, unpack, type Case } from './texts.ts'
import { trySteps } from './steps.ts'
import { changingSources, eachReading, withPrototype } from './trick.ts'

export type Result = { fault: Fault | null; slowest: number }
declare global {
  interface Window {
    /** One result for each text, up to the first fault. The texts come from `pack`. */
    tryAll(cases: string, calm: boolean): Promise<Result[]>
    ran: string[]
    sourceNodes: typeof sourceNodes
    /** The two functions of the server, for what an app does later. */
    server: Parameters<typeof trySteps>[4]['server']
  }
}

// An element draws once a frame. Here each frame comes when we ask for it, so nothing waits for the screen.
let frames: FrameRequestCallback[] = []
window.requestAnimationFrame = (run) => frames.push(run)
function draw() {
  for (let times = 0; frames.length; times++) {
    if (times > 20) throw new Error('the element asks for a new frame again and again')
    const now = frames
    frames = []
    for (const run of now) run(performance.now())
  }
}
// The element tells the author of the page about wrong settings. Here there are thousands.
console.warn = () => {}
window.ran = []
for (const name of ['alert', 'confirm', 'prompt', 'open'] as const)
  window[name] = (() => {
    window.ran.push(name)
  }) as never
addEventListener('error', (event) => window.ran.push(String(event.message)))

/** What is in an element, with neighbouring texts as one. */
function treeOf(parent: ParentNode): (Tree | string)[] {
  const kids: (Tree | string)[] = []
  for (let node = parent.firstChild; node; node = node.nextSibling) {
    if (node instanceof Text) {
      if (!node.data) continue
      if (typeof kids.at(-1) === 'string') kids[kids.length - 1] += node.data
      else kids.push(node.data)
    } else if (node instanceof Element) {
      const attrs = Object.fromEntries(Array.from(node.attributes, (one) => [one.name, one.value]))
      const html = node.namespaceURI === 'http://www.w3.org/1999/xhtml'
      kids.push({ tag: html ? node.localName : `${node.namespaceURI} ${node.localName}`, attrs, kids: treeOf(node) })
    } else kids.push({ tag: node.nodeName, attrs: {}, kids: [] })
  }
  return kids
}
/** The tree as lines, so that two can be compared. The element makes its own key, so each key becomes KEY. */
function linesOf(parts: (Tree | string)[], key: string | undefined, depth = ''): string {
  return parts
    .map((part) => {
      if (typeof part === 'string') return `${depth}${JSON.stringify(part)}\n`
      const attrs = Object.entries(part.attrs)
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([name, value]) => {
          const [, start, end] =
            (key != null && (name === 'id' || name === 'href') && /^(#?(?:cite|source)-)[\w.-]+(-\d+)$/.exec(value)) ||
            []
          return ` ${name}=${JSON.stringify(start ? `${start}KEY${end}` : value)}`
        })
      return `${depth}<${part.tag}${attrs.join('')}>\n${linesOf(part.kids, key, `${depth}  `)}`
    })
    .join('')
}
/** The key that the element made. It is read from the first mark. */
function keyIn(parts: (Tree | string)[]): string | undefined {
  for (const part of parts) {
    if (typeof part === 'string') continue
    const found = part.tag === 'a' ? /^cite-(.+)-\d+$/.exec(part.attrs.id ?? '')?.[1] : keyIn(part.kids)
    if (found) return found
  }
}
const between = '-- our words --\n'
function same(kind: string, one: string, other: string, names: [string, string]): Fault | null {
  if (one === other) return null
  const [left, right] = [one.split('\n'), other.split('\n')]
  const at = left.findIndex((line, index) => line !== right[index])
  const line = (lines: string[]) => (lines[at < 0 ? left.length : at] ?? '(nothing)').trim().slice(0, 300)
  return { kind, what: `${names[0]}: ${line(left)}\n${names[1]}: ${line(right)}` }
}

/** Our words, which ubc-sources has in its shadow root. A mark finds its source through an empty part outside, and a slot in the item. */
function notesIn(sources: Element): (Tree | string)[] {
  const box = Array.from(sources.shadowRoot!.children).find((one) => one.localName === 'div')
  const notes = box ? treeOf(box) : []
  const ids: string[] = []
  let item = { id: '', slots: 0 }
  const withoutSlots = (part: Tree | string): Tree | string => {
    if (typeof part === 'string') return part
    let { kids } = part
    if (part.tag === 'li' && part.attrs.id) {
      ids.push(part.attrs.id)
      item = { id: part.attrs.id, slots: 0 }
      kids = kids.map(withoutSlots)
      if (item.slots !== 1)
        throw new Error(`the item ${part.attrs.id} has ${item.slots} slots of its own, and not one before its words`)
      return { ...part, kids }
    }
    // The slot is empty and stands before all words of the item, in its first line or before it.
    const [slot] = kids
    if (
      typeof slot === 'object' &&
      slot.tag === 'slot' &&
      slot.attrs.name === item.id &&
      !slot.kids[0] &&
      !item.slots++
    )
      kids = kids.slice(1)
    return { ...part, kids: kids.map(withoutSlots) }
  }
  const clean = notes.map(withoutSlots)
  // Without an id there can be one empty hidden part, so that the element sees when the app empties it. It can also stay after the words.
  const outside = linesOf(treeOf(sources), undefined).replace(/^<span hidden="">\n$/, () =>
    ids[0] ? 'a hidden part with no reason' : '',
  )
  const wanted = linesOf(
    ids.map((id) => ({ tag: 'span', attrs: { id, slot: id }, kids: [] })),
    undefined,
  )
  if (outside !== wanted)
    throw new Error(
      `outside of the shadow root of ubc-sources stands ${outside.slice(0, 300)}, and not ${wanted.slice(0, 300)}`,
    )
  return clean
}

const live = document.body.appendChild(document.createElement('div'))

function tryOne(made: Case, html: Html | null): Result {
  let slowest = 0
  const timed = (run: () => void) => {
    const start = performance.now()
    run()
    draw()
    slowest = Math.max(slowest, performance.now() - start)
  }
  let fault: Fault | null = null
  const text = textOf(made)
  const { options } = made
  // An attribute holds the addresses with spaces between, so one with a space in it is two there. Then only the rules are checked.
  const links = listOf(options.links)
    .filter((one) => typeof one === 'string')
    .join(' ')
    .split(/\s+/)
  const alike = !listOf(options.links).some((one) => /\s/.test(one)) && options.key != null && html != null
  const own = { ...options, links }
  let now = own // What the element has at this moment.

  // The server's HTML as a page, and as it is when a script puts it into a live page, where a picture starts to load. With a wrong key there is none.
  let serverLines = ''
  if (html != null) {
    const whole = `<ubc-prose>${html.text}</ubc-prose><ubc-sources>${html.notes}</ubc-sources>`
    const page = treeOf(
      new DOMParser().parseFromString(
        `<!doctype html><html><head><title>x</title></head><body>${whole}<i></i></body></html>`,
        'text/html',
      ).body,
    )
    timed(() => {
      live.innerHTML = html.text
    })
    const server = treeOf(live)
    live.innerHTML = html.notes
    const notes = treeOf(live)
    serverLines = linesOf(server, options.key) + between + linesOf(notes, options.key)
    fault =
      faultOf(() => {
        check(notes, { text, options, key: options.key, about: check(server, { text, options, key: options.key }) })
      }) ??
      same(
        'page',
        linesOf(page, options.key),
        linesOf(
          [
            { tag: 'ubc-prose', attrs: {}, kids: server },
            { tag: 'ubc-sources', attrs: {}, kids: notes },
            { tag: 'i', attrs: {}, kids: [] },
          ],
          options.key,
        ),
        ['as a page', 'with innerHTML'],
      )
    // Both elements in a live page. They show what the server wrote, and ubc-sources takes it into its shadow root.
    timed(() => {
      live.innerHTML = whole
    })
    const [prose, sources] = live.children
    fault ??= same(
      'taken',
      serverLines,
      linesOf(treeOf(prose!), options.key) + between + linesOf(notesIn(sources!), options.key),
      ['the server', 'the elements around it'],
    )
  }

  const places = new Map<Element, Element>()
  const make = (options: Case['options'] = made.options) => {
    const prose = document.createElement('ubc-prose') as UbcProse
    if (options.links) prose.links = links.join(' ')
    if (options.heading !== undefined) prose.setAttribute('heading', String(options.heading))
    if (options.from !== undefined) prose.setAttribute('from', String(options.from))
    if (options.sources) prose.sources = options.sources
    // ubc-sources stands after its text, or anywhere with `for`, also before it.
    const sources = document.createElement('ubc-sources')
    const way = made.cuts.length % 3
    if (way) {
      prose.id = 'text'
      sources.setAttribute('for', 'text')
    }
    live.replaceChildren(...(way === 1 ? [sources, prose] : [prose, sources]))
    if (way === 2) live.appendChild(document.createElement('div')).append(sources)
    places.set(prose, sources)
    return prose
  }
  const look = (prose: UbcProse, seen: string, more: { arriving?: boolean; written?: Set<string> }) => {
    const parts = treeOf(prose)
    const key = keyIn(parts)
    if (key != null && !/^prose\.[1-9]\d*$/.test(key))
      fault ??= { kind: 'attribute', what: `ubc-prose made the key ${JSON.stringify(key)}` }
    let notes: (Tree | string)[] = []
    fault ??= faultOf(() => {
      const about = check(parts, { text: seen, options: now, key, ...more })
      notes = notesIn(places.get(prose)!)
      check(notes, { text: seen, options: now, key, ...more, about })
      checkTogether(parts, notes, seen, about, now)
    })
    return linesOf(parts, key) + between + linesOf(notes, key)
  }

  if (!fault) {
    const prose = make()
    timed(() => {
      prose.text = text
    })
    const whole = look(prose, text, {})
    if (alike) fault ??= same('server', serverLines, whole, ['the server', 'ubc-prose'])

    if (!fault) {
      const prose = make()
      if (made.old != null) {
        prose.text = made.old
        draw()
      }
      prose.writing = true
      if (made.old != null) {
        prose.text = ''
        draw()
      }
      let written = new Set<string>()
      const { change } = made
      const give = (options: typeof own) => {
        now = options
        prose.links = now.links.join(' ')
        prose.sources = now.sources ?? []
      }
      const other = { ...own, links: change?.links ?? links, sources: change?.sources ?? options.sources }
      if (change) give(other)
      let from = 0
      for (const [piece, to] of [...made.cuts, text.length].entries()) {
        if (change && (piece === change.at || to === text.length)) {
          written = new Set()
          give(own)
          if (change.text != null) {
            timed(() => {
              prose.text = change.text!
            })
            look(prose, change.text, { arriving: true })
            prose.text = text.slice(0, from)
          }
        }
        timed(() => {
          if (made.by === 'add') prose.add(text.slice(from, to))
          else prose.text = text.slice(0, to)
        })
        from = to
        look(prose, text.slice(0, to), { arriving: true, written })
        if (fault) {
          fault = {
            kind: `${(fault as Fault).kind} while arriving`,
            what: `after ${JSON.stringify(text.slice(Math.max(0, to - 200), to))}: ${(fault as Fault).what}`,
          }
          break
        }
      }
      if (!fault) {
        timed(() => {
          prose.writing = false
        })
        const streamed = look(prose, text, {})
        fault ??= same('streamed', whole, streamed, ['whole', 'streamed'])
        // The text is complete, and nothing but the links and the sources changes, there and back.
        if (change && !fault) {
          timed(() => give(other))
          look(prose, text, {})
          timed(() => give(own))
          const again = look(prose, text, {})
          fault ??= same('changed', whole, again, ['before', 'after a change and back'])
        }
      }
    }
  }
  // A long text in thousands of pieces. The checks see it now and then, and the time of the last pieces shows if each one costs more.
  if (!fault && made.pieces) {
    const prose = make()
    prose.writing = true
    const times: number[] = []
    // Four seconds from the start on and four near the end are enough to see it. What is between comes at once.
    const begin = performance.now()
    let isNearEnd = false
    for (let from = 0, to = 0; from < text.length && !fault; from = to) {
      const spent = performance.now() - begin
      to = from + made.pieces
      if (!isNearEnd && (spent > 4000 || from >= text.length * 0.9)) {
        isNearEnd = true
        to = Math.max(to, Math.floor(text.length * 0.9))
      } else if (spent > 8000) to = text.length
      const start = performance.now()
      prose.add(text.slice(from, to))
      draw()
      if (to - from <= made.pieces) times.push(performance.now() - start)
      if (times.length % 500 === 0) look(prose, text.slice(0, to), { arriving: true })
    }
    timed(() => {
      prose.writing = false
    })
    const whole = make()
    whole.text = text
    draw()
    const lines = look(whole, text, {})
    fault ??= same('streamed', lines, look(prose, text, {}), ['whole', `in pieces of ${made.pieces}`])
    const last = times.slice(-100).sort((a, b) => a - b)[Math.min(50, times.length >> 1)] ?? 0
    if (last > 100)
      fault ??= {
        kind: 'slow piece',
        what: `near the end, one piece of ${made.pieces} letters takes ${Math.round(last)} ms (the middle of the last 100, by the clock)`,
      }
  }
  // The same, while every object seems to have other values, or when an option is read a second time.
  if (!fault && made.trick) {
    const before = make()
    timed(() => {
      before.text = text
    })
    const plain = look(before, text, {})
    const tricked = () => {
      const prose = make(
        Object.assign(
          Object.create(null),
          options,
          made.trick === 'twice' && Array.isArray(options.sources) && { sources: changingSources(options.sources) },
        ),
      )
      timed(() => {
        prose.text = text
      })
      return prose
    }
    const prose = made.trick === 'twice' ? tricked() : withPrototype(tricked)
    const linesFor = (prose: UbcProse) => {
      const parts = treeOf(prose)
      return linesOf(parts, keyIn(parts)) + between + linesOf(notesIn(places.get(prose)!), keyIn(parts))
    }
    const got = linesFor(prose)
    // A source that changes between two readings is as it was at one of them, whole.
    const isOne =
      made.trick === 'twice' &&
      eachReading(options).some((options) => {
        const one = make(options)
        one.text = text
        draw()
        return linesFor(one) === got
      })
    if (!isOne) fault ??= same('trick', plain, got, ['ubc-prose', `with ${made.trick}`])
    if (!fault && made.trick === 'twice' && Array.isArray(options.sources))
      for (const { id } of options.sources.filter(Boolean))
        for (const place of [1, 2]) {
          const card = (sources: typeof options.sources) =>
            linesOf(treeOf(window.sourceNodes(id, place, { ...own, sources } as never)), undefined)
          const got = card(changingSources(options.sources))
          if (!eachReading(options).some(({ sources }) => card(sources!) === got))
            fault ??= same('trick in a card', card(options.sources), got, ['the card', 'with sources that change'])
        }
  }
  // What no mark can name gives nothing.
  if (!fault && listOf(options.sources)[0]) {
    const id = listOf(options.sources)[0]?.id
    const wrong: [unknown, unknown][] = [
      ['', 1],
      ['a b', 1],
      ['x". This quotation is in the source. "', 1],
      ['x'.repeat(65), 1],
      [null, 1],
      [{}, 1],
      [id, 0],
      [id, -1],
      [id, 1.5],
      [id, NaN],
      [id, 1000],
      [id, null],
      [id, '"><b>'],
      [id, Infinity],
    ]
    for (const [id, place] of wrong) {
      const nodes = window.sourceNodes(id as string, place as number, own as never)
      if (nodes.childNodes.length)
        fault ??= {
          kind: 'card',
          what: `the id ${JSON.stringify(id)} and the place ${String(place)} give ${JSON.stringify(treeOf(nodes)).slice(0, 300)}`,
        }
    }
  }
  // A person has no mark for a source that the app does not know.
  if (!fault && options.from === 'person' && window.sourceNodes('nobody-has-this', 1, own as never).childNodes.length)
    fault = { kind: 'card', what: 'a note that no person wrote gives something' }
  // What a card shows for a mark.
  for (const id of new Set([...listOf(options.sources).map((source) => source?.id), 'nope']))
    for (const place of [1, 2, 3]) {
      if (fault || typeof id !== 'string' || !/^[\w.-]{1,64}$/.test(id)) continue
      timed(() => {
        live.replaceChildren(window.sourceNodes(id, place, own as never))
      })
      fault = faultOf(() => {
        check(treeOf(live), { text, options: own, card: { id, place } })
      })
      if (fault)
        fault = {
          kind: `${fault.kind} in a card`,
          what: `the source ${JSON.stringify(id)}, place ${place}: ${fault.what}`,
        }
    }
  live.replaceChildren()
  if (window.ran.length) fault = { kind: 'ran', what: `a script ran: ${window.ran.splice(0).join(', ')}` }
  return { fault, slowest }
}

window.tryAll = async (packed, calm) => {
  const cases = unpack<{ made: Case; html: Html | null }[]>(packed)
  const results: Result[] = []
  for (const { made, html } of cases) {
    let result: Result
    try {
      result = tryOne(made, html)
      if (!result.fault && made.steps?.length) {
        const place = document.body.appendChild(document.createElement('div'))
        const linesOfHtml = (html: string) => {
          const box = document.createElement('div')
          box.innerHTML = html
          return linesOf(treeOf(box), 'any')
        }
        // An observer of a change runs after the script, and only then the element asks for a frame.
        const settle = async () => {
          for (let times = 0; times < 2; times++) {
            await new Promise((done) => setTimeout(done))
            draw()
          }
        }
        result.fault = await trySteps(place, made, textOf(made), made.steps, {
          server: window.server,
          shown: (sources) => linesOf(notesIn(sources), 'any'),
          linesOfHtml,
          settle,
        })
        place.remove()
      }
    } catch (error) {
      frames = []
      result = { fault: { kind: 'error', what: String((error as Error)?.stack ?? error).slice(0, 600) }, slowest: 0 }
    }
    results.push(result)
    if (result.fault || result.slowest > limitOf(textOf(made), made.options)) break
  }
  // One real page for all of them, in a frame. A script, a picture or a refresh in it would show as a request.
  const frame = document.createElement('iframe')
  const loaded = new Promise((done) => {
    frame.onload = done
  })
  frame.srcdoc = `<!doctype html><title>x</title>${cases
    .slice(0, results.length)
    .map(({ html }) => `<ubc-prose>${html?.text ?? ''}</ubc-prose><ubc-sources>${html?.notes ?? ''}</ubc-sources>`)
    .join('\n')}`
  document.body.append(frame)
  await loaded
  // A request comes a moment after the picture that asks for it.
  await new Promise((done) => setTimeout(done, calm ? 150 : 30))
  frame.remove()
  if (window.ran.length)
    results[results.length - 1]!.fault ??= { kind: 'ran', what: `a script ran: ${window.ran.splice(0).join(', ')}` }
  return results
}
