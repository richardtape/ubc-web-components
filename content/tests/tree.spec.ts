import { expect, test } from '@playwright/test'
import { notAllowed } from '../../src/content/safe.ts'

// Random trees that `notAllowed` accepts. A browser must read each as the tree that its tags say, also where an app can put it, and
// nothing after it can move. This file reads the tags with its own small reader, and does not use the one of safe.ts. The seeds are fixed.
const many = 26_000
const inHtml =
  'b bdi br code dd details div dl dt em h3 h4 h5 h6 i li ol p pre small span strong sub summary sup table tr ul svg math'.split(
    ' ',
  )
const inSvg = 'circle defs desc ellipse g line marker path polygon polyline rect text title tspan svg p'.split(' ')
const inMath =
  'annotation menclose mfrac mi mmultiscripts mn mo mover mpadded mphantom mprescripts mroot mrow ms mspace msqrt mstyle msub msubsup msup mtable mtd mtext mtr munder munderover none semantics math p'.split(
    ' ',
  )
const attributes = [
  '',
  '',
  '',
  ' class="ubc-a"',
  ' lang="en"',
  ' dir="ltr"',
  ' d="M0 0"',
  ' width="1"',
  ' a="b"',
  ' id="ubc-a"',
  ' encoding="application/x-tex"',
  ' xmlns="http://www.w3.org/2000/svg"',
  '\u00a0class="ubc-a"',
  ' ',
]
const words = ['x', 'a &amp; b', '&lt;img src=x&gt;', '\n', ' ', '"', "'", '&notit;', '', '\nx']

function makeTrees(seed: number, isMaths: boolean): string[] {
  const random = (most: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor((seed / 2 ** 32) * most)
  }
  const pick = <T>(all: T[]) => all[random(all.length)]!
  const make = (names: string[], depth: number): string => {
    if (!depth || random(4) === 0) return pick(words)
    const name = pick(names)
    const start = `<${name}${pick(attributes)}`
    if (name === 'br') return `${start}>`
    if (random(6) === 0) return `${start}/>`
    const inside = name === 'svg' ? inSvg : name === 'math' ? inMath : names
    // Half of the time only what can be right, or nothing deep would be accepted.
    const next = random(3)
      ? (({ ol: ['li'], ul: ['li'], dl: ['dt', 'dd'], details: ['summary', 'p', 'ol'] } as Record<string, string[]>)[
          name
        ] ?? inside)
      : inside
    return `${start}>${Array.from({ length: random(4) }, () => make(next, depth - 1)).join('')}</${name}>`
  }
  const found = new Set<string>()
  const start = isMaths ? ['span', 'math'] : inHtml
  while (found.size < many) {
    const html = make(start, 6)
    if (html.length > 12 && html.startsWith('<') && !notAllowed(html, isMaths ? 'formula' : undefined).length)
      found.add(html)
  }
  return [...found]
}

for (const [kind, isMaths, places] of [
  ['maths', true, ['p', 'li', 'h2', 'label', 'div']],
  ['a drawing and its words', false, ['li', 'div']],
] as const)
  test(`a browser reads ${many} random trees of ${kind} as they are written`, async ({ page }) => {
    test.setTimeout(240_000)
    const wrong = await page.evaluate(
      ({ all, places }) => {
        const codes: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }
        const plain = (html: string) => html.replace(/&(amp|lt|gt|quot|#39);/g, (_, code) => codes[code]!)
        const say = (name: string, attributes: string[]) => `<${name.toLowerCase()} ${attributes.sort().join(' ')}>`
        /** What the tags say. */
        const written = (html: string) =>
          html.replace(
            /<(\/?)([A-Za-z0-9]+)((?: [\w-]+="[^"]*")*)(\/?)>|([^<]+)/g,
            (_, end, name, attributes, closed, words) =>
              words !== undefined
                ? `[${plain(words)}]`
                : end
                  ? '</>'
                  : say(
                      name,
                      [...attributes.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, a, b]) => `${a}=${plain(b)}`),
                    ) + (closed || name === 'br' ? '</>' : ''),
          )
        const read = (parent: Node): string =>
          [...parent.childNodes]
            .map((each) =>
              each instanceof Element
                ? `${say(
                    each.localName,
                    [...each.attributes].map(({ name, value }) => `${name}=${value}`),
                  )}${read(each)}</>`
                : `[${(each as Text).data}]`,
            )
            .join('')
        const box = document.createElement('div')
        const bad: string[] = []
        for (const html of all)
          for (const place of places) {
            box.innerHTML =
              place === 'li' ? `<ul><li>${html}</li><li>after</li></ul>` : `<${place}>${html}</${place}><i>after</i>`
            const holder = place === 'li' ? box.firstElementChild?.firstElementChild : box.firstElementChild
            const after = holder?.nextElementSibling
            if (!holder || read(holder) !== written(html) || after?.textContent !== 'after' || after.nextSibling) {
              bad.push(`${place}: ${html}`)
              break
            }
          }
        return bad.sort((a, b) => a.length - b.length).slice(0, 8)
      },
      { all: makeTrees(isMaths ? 7 : 11, isMaths), places: [...places] },
    )
    expect(wrong).toEqual([])
  })
