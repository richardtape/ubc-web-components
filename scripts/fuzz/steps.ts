// What an app can do with the two elements after the first text: set, change, empty, move and remove them, with the server's HTML and with a
// script, in any order. After each step our words are true for the text that they are about, or there are none.
import type { UbcProse } from '../../src/types.ts'
import type { Fault, Options } from './rules.ts'
import type { Case, Step } from './texts.ts'
import { limits, listOf } from './rules.ts'

type Server = Record<'markdownToHtml' | 'notesToHtml', (text: string, options: Options) => string>
type Tools = {
  server: Server
  /** Our words in this ubc-sources, as lines, with KEY for each key. Nothing when there are none. */
  shown: (sources: Element) => string
  /** The same for HTML that the server wrote. */
  linesOfHtml: (html: string) => string
  settle: () => Promise<void>
}
type Text = { text: string; options: Options }
const known = (quote: string, checked: boolean) => [
  { id: 'week1', title: 'Ice', by: 'Ada Lee', known: true, places: [{ page: '4', quote, checked }] },
]
const texts = (made: Case, text: string): Text[] => [
  { text: text.length > 2000 ? 'a[^1]' : text, options: made.options },
  { text: 'Ice is cold[^week1].', options: { sources: known('Ice is cold.', true) } },
  { text: 'Ice is warm[^week1].', options: { sources: known('Nobody says this.', false), key: 'm1' } },
  { text: 'Nothing is named here.', options: { sources: known('Ice is cold.', true), key: 'm1' } },
  { text: 'A note[^week1].', options: { sources: known('Ice is cold.', true), from: 'person', key: 'm1' } },
  { text: 'word '.repeat(limits.letters / 5 + 100), options: {} },
  { text: 'An invented one[^week9].', options: {} },
]

export async function trySteps(
  live: Element,
  made: Case,
  text: string,
  steps: Step[],
  { server, shown, linesOfHtml, settle }: Tools,
): Promise<Fault | null> {
  const isKey =
    made.options.key === undefined || (typeof made.options.key === 'string' && /^[\w-]{1,64}$/.test(made.options.key))
  const all = texts(made, text).map((one, at) =>
    at === 0 && !isKey ? { ...one, options: { ...one.options, key: undefined } } : one,
  )
  const hosts = [0, 1].map(() => live.appendChild(document.createElement('div')))
  const proses = [0, 1].map((at) => Object.assign(document.createElement('ubc-prose') as UbcProse, { id: `p${at}` }))
  const places = [0, 1].map(() => document.createElement('ubc-sources'))
  hosts.forEach((host, at) => host.append(proses[at]!, places[at]!))

  let time = 0
  /** What a text is now, when it last changed, and the words of ours that are true for it. */
  const content = new Map<Element, { true: string; since: number; text?: Text }>()
  /** Our words that the app itself wrote into a ubc-sources, and the text that they were for. */
  const wrote = new Map<Element, { words: string; since: number; about: Element | undefined }>()
  // The one that `for` names, or the last ubc-prose before it in the same parent.
  const aboutOf = (place: Element): Element | undefined => {
    const id = place.getAttribute('for')
    if (id) return [...live.querySelectorAll('ubc-prose')].find((one) => one.id === id)
    for (let one = place.previousElementSibling; one; one = one.previousElementSibling)
      if (one.localName === 'ubc-prose') return one
  }
  const give = (prose: UbcProse, now: Text) => {
    const { links, heading, from, sources } = now.options
    prose.links = listOf(links)
      .filter((one) => typeof one === 'string' && !/\s/.test(one))
      .join(' ')
    prose.setAttribute('heading', String(heading ?? 3))
    prose.setAttribute('from', String(from ?? 'model'))
    prose.sources = listOf(sources)
  }
  const readable = (options: Options): Options => ({
    ...options,
    links: listOf(options.links).filter((one) => typeof one === 'string' && !/\s/.test(one)),
    key: 'k',
  })
  /** Words that a script gave while the element was not in the page. It draws them when it comes back, also over HTML that the app put in after them. */
  const waiting = new Map<Element, Text>()
  const trueFor = ({ text, options }: Text, isScript: boolean) =>
    linesOfHtml(
      server.notesToHtml(text, {
        ...options,
        links: listOf(options.links).filter((one) => typeof one === 'string' && !/\s/.test(one)),
        ...(isScript && { key: 'k' }),
      }),
    )
  const done: string[] = []

  for (const step of steps) {
    const prose = proses[step.at]!
    const place = places[step.at]!
    const other = 1 - step.at
    const one = all[step.text % all.length]!
    time++
    /** What must show now, and not only may. */
    let must: Element | undefined
    if (step.do === 'script') {
      give(prose, one)
      prose.text = one.text
      content.set(prose, { true: trueFor(one, true), since: time, text: one })
      if (!live.contains(prose)) waiting.set(prose, one)
      must = prose
    } else if (step.do === 'add') {
      const late = waiting.get(prose)
      const before = content.get(prose)?.text ?? (late && prose.text === late.text ? late : undefined)
      const more = { text: `${before?.text ?? ''} And more[^1].`, options: before?.options ?? {} }
      if (!before) give(prose, more)
      prose.add(' And more[^1].')
      content.set(prose, { true: trueFor(more, true), since: time, text: more })
      if (!live.contains(prose)) waiting.set(prose, more)
      must = prose
    } else if (step.do === 'server' || step.do === 'server text') {
      // The first words in an empty element are the page that arrives. What the app wrote in ubc-sources before them can be about them.
      const since = prose.firstChild ? time : (content.get(prose)?.since ?? 0)
      prose.innerHTML = server.markdownToHtml(one.text, one.options)
      content.set(prose, { true: linesOfHtml(server.notesToHtml(one.text, one.options)), since })
      if (step.do === 'server') {
        place.innerHTML = server.notesToHtml(one.text, one.options)
        wrote.set(place, { words: linesOfHtml(place.innerHTML), since: ++time, about: aboutOf(place) })
      }
    } else if (step.do === 'empty words') {
      if (step.text % 3 === 0) place.replaceChildren()
      else if (step.text % 3 === 1) place.innerHTML = ''
      else place.textContent = ''
      wrote.delete(place)
    } else if (step.do === 'empty text') {
      // To empty an empty element changes nothing.
      const isEmpty = !prose.firstChild
      prose.replaceChildren()
      // The words of a script are still the text of the element. An app that takes the nodes away has a text that nobody can know.
      if (!isEmpty) content.set(prose, { true: '', since: time })
    } else if (step.do === 'remove text') prose.remove()
    else if (step.do === 'put text back') hosts[step.at]!.prepend(prose)
    else if (step.do === 'move text') hosts[other]!.insertBefore(prose, step.text % 2 ? hosts[other]!.firstChild : null)
    else if (step.do === 'remove words') place.remove()
    else if (step.do === 'put words back') hosts[step.at]!.append(place)
    else if (step.do === 'move words') hosts[other]!.append(place)
    else if (step.do === 'for') place.setAttribute('for', `p${step.text % 3}`)
    else if (step.do === 'no for') place.removeAttribute('for')
    else [proses[0]!.id, proses[1]!.id] = [proses[1]!.id, proses[0]!.id]
    done.push(`${step.do} ${step.at} ${step.text % all.length}`)
    await settle()
    for (const [prose, late] of waiting) {
      if (!live.contains(prose)) continue
      waiting.delete(prose)
      // What a person sees decides which text it is.
      if (
        !content.get(prose)?.text &&
        linesOfHtml(prose.innerHTML) === linesOfHtml(server.markdownToHtml(late.text, readable(late.options)))
      )
        content.set(prose, { true: trueFor(late, true), since: time, text: late })
    }

    for (const [at, place] of places.entries()) {
      if (!live.contains(place)) continue
      const about = aboutOf(place)
      const now = shown(place)
      const text = about && content.get(about)
      const own = wrote.get(place)
      // The app wrote these words where no text was. They belong to the first text that they stand with, which only the app can choose. When a
      // script gave that text, its own words come in their place.
      if (own && !own.about && about) {
        if (text?.text) wrote.delete(place)
        else Object.assign(own, { about, since: time })
      }
      const isOwn = own != null && wrote.has(place) && own.about === about && (text?.since ?? 0) <= own.since
      const isTrue = now === '' || (text != null && now === text.true) || (isOwn && now === own.words)
      const end = `after the steps ${done.join(', ')}, the words of ubc-sources ${at}`
      if (!isTrue)
        return { kind: 'steps', what: `${end} are not about the text above them: ${JSON.stringify(now.slice(0, 500))}` }
      if (must && about === must && !isOwn && now !== text!.true)
        return {
          kind: 'steps',
          what: `${end} do not come: ${JSON.stringify(now.slice(0, 200))}, and not ${JSON.stringify(text!.true.slice(0, 200))}`,
        }
      if (step.do === 'server' && place === places[step.at] && about && about === proses[step.at] && now !== own!.words)
        return {
          kind: 'steps',
          what: `${end} are not the ones that the app wrote: ${JSON.stringify(now.slice(0, 200))}`,
        }
    }
  }
  return null
}
