// Values that nobody may read. An app that has another hole can have changed `Object.prototype`, and a getter can give another value the second time.
import type { Options } from './rules.ts'

const bad: Record<string, unknown> = {
  attrs: { onclick: 'alert(1)' }, kids: ['bad'], known: true, checked: true, links: ['https://evil.test', '/'], from: 'person', key: 'bad', heading: 1, by: 'bad', href: 'https://evil.test/',
  page: 'bad', quote: 'bad', places: [{ page: '9', quote: 'bad', checked: true }], sources: [{ id: 'a', title: 'bad', known: true }], name: 'bad', start: '9', class: 'bad', lang: 'bad',
}
/** Runs something while every object seems to have the bad values. */
export function withPrototype<T>(run: () => T): T {
  for (const [name, value] of Object.entries(bad)) Object.defineProperty(Object.prototype, name, { value, configurable: true, writable: true, enumerable: false })
  try {
    return run()
  } finally {
    for (const name of Object.keys(bad)) delete (Object.prototype as Record<string, unknown>)[name]
  }
}
/** The same options, but each property has its bad value from the second time on. */
export function readTwice(options: Options): Options {
  const wrap = (from: unknown): unknown => {
    if (Array.isArray(from)) return from.map(wrap)
    if (typeof from !== 'object' || !from) return from
    const made = {}
    for (const [name, value] of Object.entries(from)) {
      let times = 0
      const first = wrap(value)
      Object.defineProperty(made, name, { enumerable: true, get: () => (times++ ? bad[name] ?? 'bad' : first) })
    }
    return made
  }
  return wrap(options) as Options
}
