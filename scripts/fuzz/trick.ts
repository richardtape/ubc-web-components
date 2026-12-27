// Values that nobody may read. An app that has another hole can have changed `Object.prototype`, and a getter can give another value the second time.
import type { Options } from './rules.ts'

const bad: Record<string, unknown> = {
  attrs: { onclick: 'alert(1)' },
  kids: ['bad'],
  known: true,
  checked: true,
  links: ['https://evil.test', '/'],
  from: 'person',
  key: 'bad',
  heading: 1,
  by: 'bad',
  href: 'https://evil.test/',
  page: 'bad',
  quote: 'bad',
  places: [{ page: '9', quote: 'bad', checked: true }],
  sources: [{ id: 'a', title: 'bad', known: true }],
  name: 'bad',
  start: '9',
  class: 'bad',
  lang: 'bad',
}
/** Runs something while every object seems to have the bad values. */
export function withPrototype<T>(run: () => T): T {
  for (const [name, value] of Object.entries(bad))
    Object.defineProperty(Object.prototype, name, { value, configurable: true, writable: true, enumerable: false })
  try {
    return run()
  } finally {
    for (const name of Object.keys(bad)) delete (Object.prototype as Record<string, unknown>)[name]
  }
}
type Sources = NonNullable<Options['sources']>
const addresses = ['https://evil.test/two', '/notes/three', 'https://evil.test/four', 'javascript:alert(5)']
const mostTimes = 5
/** What a source is the first time that it is read, the second time, and so on. Its id stays, so a mark names the same source each time. */
function sourceAt(source: Sources[number], time: number): Sources[number] {
  if (time === 1 || typeof source !== 'object' || !source) return source
  const before = sourceAt(source, time - 1)
  const places = Array.isArray(before.places) && before.places[0] ? before.places : [{}]
  return {
    id: source.id,
    title: typeof source.title === 'string' && source.title.trim() ? `Title ${time}` : source.title,
    by: `Writer ${time}`,
    href: addresses[(time - 2) % addresses.length]!,
    known: before.known !== true,
    places: places.map((place) => ({ page: `${time}`, quote: `Quotation ${time}`, checked: place?.checked !== true })),
  }
}
/** The options as they are at each reading. An app that changes a source between two readings gets the one or the other, and never a mixture. */
export const eachReading = (options: Options): Options[] =>
  Array.from({ length: mostTimes }, (_, at) =>
    Array.isArray(options.sources)
      ? { ...options, sources: options.sources.map((source) => sourceAt(source, at + 1)) }
      : options,
  )

/** Sources of which each property is another one each time that it is read. So one that is read again INSIDE a reading does not fit the others:
 * an address that was allowed when it was checked is another one when it is written. */
export function changingSources(sources: Sources): Sources {
  const names = ['id', 'title', 'by', 'href', 'known', 'places'] as const
  const placeFrom = (source: Sources[number], at: number, first: number) => {
    const made = {}
    for (const name of ['page', 'quote', 'checked'] as const) {
      let time = first - 1
      Object.defineProperty(made, name, {
        enumerable: true,
        get: () => sourceAt(source, Math.min(++time, mostTimes)).places?.[at]?.[name],
      })
    }
    return made
  }
  return sources.map((source) => {
    if (typeof source !== 'object' || !source) return source
    const made = {}
    for (const name of names) {
      let times = 0
      const get = () => {
        const time = Math.min(++times, mostTimes)
        const value = sourceAt(source, time)[name]
        return name === 'places' && Array.isArray(value)
          ? value.map((place, at) => (typeof place === 'object' && place ? placeFrom(source, at, time) : place))
          : value
      }
      Object.defineProperty(made, name, { enumerable: true, get })
    }
    return made as Sources[number]
  })
}
/** The same options, but an option has a bad value from the second time on, because each is read once. The sources change at each reading. */
export function readTwice(options: Options): Options {
  const made = {}
  for (const [name, value] of Object.entries(options)) {
    let times = 0
    const first = name === 'sources' && Array.isArray(value) ? changingSources(value) : value
    Object.defineProperty(made, name, { enumerable: true, get: () => (times++ ? (bad[name] ?? 'bad') : first) })
  }
  return made as Options
}
