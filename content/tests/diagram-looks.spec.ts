import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { pageScroll, settle, spacing, wcag } from '../../tests/look.ts'
import { diagramStyles } from '../src/diagram-styles.ts'
import { pageStyles } from '../src/page-styles.ts'
import { blocks, shadowStyles } from '../src/styles.ts'
import { drawings } from './diagram-drawings.ts'
import { open } from './open.ts'

// The real element is not here: these tests are about the styles. Each runs on the same HTML in two places, as in an app: in the
// page, as the server writes it, and in a shadow root.
const places = ['page', 'shadow'] as const
type Place = (typeof places)[number]
const looks = ['figure', 'key', 'board'] as const
type Is = keyof typeof drawings
const kinds = Object.keys(drawings) as Is[]

const inPage = pageStyles('/no-font.woff2')

const name = 'How a request is answered'
const list = `<p>Taking part: Student and Server.</p><h4>Outside the groups</h4><ol class="ubc-dia-list"><li class="ubc-dia-plain"><b>Start</b>: goes to Request arrives <span class="ubc-dia-ref">(1)</span></li><li value="1"><b>Request arrives</b> <span class="ubc-dia-mark">(quiet)</span>: goes to Token valid? <span class="ubc-dia-ref">(2)</span></li><li value="2"><b>Token valid?</b>: goes to Read the class list <span class="ubc-dia-ref">(3)</span> if yes, and to Send 401 <span class="ubc-dia-ref">(4)</span> if no</li></ol>
<h4>Store</h4><ol class="ubc-dia-list"><li value="3"><b>Read the class list</b> <span class="ubc-dia-mark">(you are here)</span>: goes to Database <span class="ubc-dia-ref">(5)</span></li><li value="112"><b>Database</b> <span class="ubc-dia-mark">(important)</span>: nothing follows</li></ol><h5>Links</h5><ul class="ubc-dia-list"><li class="ubc-dia-plain">Dog is a kind of Animal.</li></ul>`
type Settings = { id?: string; is?: Is; look?: string; fit?: string; caption?: boolean; first?: boolean; brief?: boolean; words?: 'open' | 'closed' | 'none'; describe?: string }

/** The exact HTML of the contract. */
function diagram({ id = 'a', is = 'flow', look, fit, caption = true, first = false, brief = false, words = 'open', describe = '' }: Settings = {}): string {
  const scroll = `<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="${name}">${drawings[is]}</div></div>`
  const details = words === 'none' ? '' : `<details class="ubc-words"${words === 'open' ? ' open=""' : ''}><summary><span lang="en">Read as text:</span> ${name}</summary><p class="ubc-made" lang="en">This text was made from the drawing's source. No person has checked it.</p>${list}</details>`
  const side = brief ? '<div class="ubc-voice">In short</div>' : details || describe ? `<div class="ubc-side">${describe && `<p class="ubc-describe">${describe}</p>`}${details}</div>` : ''
  const inside = `<div class="ubc-diagram-all">${caption ? `<p class="ubc-caption">${name}</p>` : ''}${first ? side + scroll : scroll + side}</div>`
  return `<ubc-diagram id="${id}"${look === undefined ? '' : ` look="${look}"`}${fit ? ` fit="${fit}"` : ''}${brief ? ' brief' : ''}>${inside}</ubc-diagram>`
}

/** Opens a page with this body, and puts the styles where the place has them. */
async function show(page: Page, place: Place, body: string, css = '') {
  await open(page, body, { block: /\/content\/content\./ })
  await page.evaluate(([place, inPage, inShadow, css]) => {
    const sheet = (text: string) => { const made = new CSSStyleSheet(); made.replaceSync(text); return made }
    document.adoptedStyleSheets = [sheet(inPage!), sheet(css!)]
    if (place === 'shadow') {
      const styles = sheet(inShadow!)
      for (const each of document.querySelectorAll('ubc-diagram')) {
        const drawn = document.createElement('span')
        drawn.append(...each.childNodes)
        const root = each.attachShadow({ mode: 'open' })
        root.append(drawn)
        root.adoptedStyleSheets = [styles]
      }
    }
    customElements.define('ubc-diagram', class extends HTMLElement {})
    dispatchEvent(new Event('resize')) // a stage fits again
  }, [place, inPage, `*, ::before, ::after { box-sizing: border-box } ${shadowStyles(blocks.diagram)} ${diagramStyles}`, css])
  await settle(page)
}

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number }
/** Where a part of a diagram is. A locator looks through shadow roots. */
const at = (page: Page, id: string, part = ''): Promise<Box> => page.locator(`#${id} ${part}`.trim()).first().evaluate((element) => {
  const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
  return { left, right, top, bottom, width, height }
})
const styleOf = (page: Page, id: string, part: string, name: string, pseudo?: string): Promise<string> =>
  page.locator(`#${id} ${part}`.trim()).first().evaluate((element, [name, pseudo]) => getComputedStyle(element, pseudo).getPropertyValue(name!), [name, pseudo])
/** Which look a diagram has, by what a person sees. */
async function lookOf(page: Page, id: string): Promise<string> {
  if (await styleOf(page, id, '.ubc-dia-number', 'display') !== 'none') return 'key'
  return parseFloat(await styleOf(page, id, '.ubc-caption', 'font-weight')) === 800 ? 'board' : 'figure'
}
/** The names of the drawings that show. */
const shownIn = (page: Page, id = 'a') => page.locator(`#${id} .ubc-dia-pic`).evaluateAll((all) =>
  all.filter((each) => each.checkVisibility() && each.getBoundingClientRect().width > 0).map((each) => /ubc-dia-(written|turned|narrow)/.exec(each.getAttribute('class')!)![1]))

for (const place of places) test.describe(place, () => {
  test('look on the element wins, then the nearest data-diagrams, and with none it is figure', async ({ page }) => {
    await show(page, place, `${diagram({ id: 'none' })}${looks.map((look) => diagram({ id: look, look })).join('')}${diagram({ id: 'odd', look: ' Board ' })}
      <section data-diagrams="board">${diagram({ id: 'around' })}${diagram({ id: 'own', look: 'key' })}${diagram({ id: 'plain', look: 'figure' })}${diagram({ id: 'wrong', look: 'x' })}
      <div data-diagrams="KEY">${diagram({ id: 'near' })}<div data-diagrams="figure">${diagram({ id: 'nearest' })}</div></div></section>`)
    const found: Record<string, string> = {}
    for (const id of ['none', ...looks, 'odd', 'around', 'own', 'plain', 'wrong', 'near', 'nearest']) found[id] = await lookOf(page, id)
    expect(found).toEqual({ none: 'figure', figure: 'figure', key: 'key', board: 'board', odd: 'board', around: 'board', own: 'key', plain: 'figure', wrong: 'board', near: 'key', nearest: 'figure' })
    const opens = (id: string) => styleOf(page, id, '', '--_dia-open')
    expect([await opens('key'), await opens('near'), await opens('own'), await opens('nearest'), await opens('board')]).toEqual(['1', '1', '1', '0', '0'])
  })

  test('one drawing shows at each width, and it is the first that fits', async ({ page }) => {
    await page.setViewportSize({ width: 1500, height: 900 })
    await show(page, place, kinds.map((is) => `<div class="box">${diagram({ id: is, is, words: 'none', caption: false })}</div>`).join(''))
    const faults = await page.evaluate(async (kinds) => {
      const faults: string[] = []
      const edges = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60].flatMap((n) => [n * 16 - 1, n * 16, n * 16 + 1])
      const all = [...new Set([...Array.from({ length: 57 }, (_, i) => 280 + i * 20), ...edges])].filter((n) => n >= 240)
      for (const width of all) {
        for (const box of document.querySelectorAll<HTMLElement>('.box')) { box.style.width = `${width}px` }
        for (const kind of kinds) {
          const host = document.getElementById(kind)!
          const pics = [...(host.shadowRoot ?? host).querySelectorAll('.ubc-dia-pic')]
          const seen = pics.filter((each) => each.checkVisibility())
          const right = pics.filter((each) => {
            const names = each.getAttribute('class')!
            const [from, below] = ['from', 'below'].map((word) => Number(new RegExp(`ubc-dia-${word}-(\\d+)`).exec(names)?.[1] ?? NaN))
            return !names.includes('too-wide') && !(width < from! * 16) && !(width >= below! * 16)
          })
          if (seen.length !== 1 || seen[0] !== right[0] || right.length !== 1) faults.push(`${kind} at ${width}: ${seen.length} show`)
          // What has a smaller one under it never scrolls.
          const scroll = (host.shadowRoot ?? host).querySelector('.ubc-scroll')!
          if (seen[0] && !seen[0].matches('.ubc-dia-narrow, .ubc-dia-pic:only-child') && scroll.scrollWidth > scroll.clientWidth) faults.push(`${kind} at ${width}: it scrolls`)
        }
      }
      return faults
    }, kinds)
    expect(faults).toEqual([])
  })

  test('fit="scroll" shows the written drawing, and it scrolls in its own box', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 })
    await show(page, place, (['flow', 'wide', 'three', 'state'] as const).map((is) => diagram({ id: is, is, fit: 'scroll' })).join('') + diagram({ id: 'turn', is: 'wide', fit: 'turn' }))
    for (const id of ['flow', 'wide', 'three', 'state']) expect(await shownIn(page, id), id).toEqual(['written'])
    expect(await shownIn(page, 'turn')).toEqual(['narrow'])
    expect(await page.locator('#wide .ubc-scroll').evaluate((box) => box.scrollWidth > box.clientWidth)).toBe(true)
    expect((await pageScroll(page))[0]).toBe(0)
  })

  test('the name, the drawing and the words stand where each look has them', async ({ page }) => {
    await page.setViewportSize({ width: 500, height: 900 })
    await show(page, place, looks.map((look) => diagram({ id: look, look, describe: 'What it means' }) + diagram({ id: `${look}-first`, look, first: true })).join(''))
    const order: Record<string, string> = {}
    for (const id of looks.flatMap((look) => [look, `${look}-first`])) {
      const parts = await Promise.all((['caption', 'scroll', 'side'] as const).map(async (part) => ({ part, ...(await at(page, id, `.ubc-${part}`)) })))
      const sorted = parts.sort((a, b) => a.top - b.top)
      order[id] = sorted.map(({ part }) => part).join(' ')
      for (const [i, part] of sorted.entries()) if (i) expect(part.top, `${id}: ${part.part}`).toBeGreaterThanOrEqual(sorted[i - 1]!.bottom - 0.5)
    }
    expect(order).toEqual({
      figure: 'scroll caption side', 'figure-first': 'caption side scroll', key: 'caption scroll side', 'key-first': 'caption side scroll', board: 'caption scroll side', 'board-first': 'caption side scroll',
    })
  })

  test('key puts the list beside the drawing by the width of its own box', async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 })
    await show(page, place, `<div class="box">${diagram({ look: 'key' })}${diagram({ id: 'first', look: 'key', first: true })}${diagram({ id: 'alone', look: 'key', brief: true })}</div>`)
    const beside = async (width: number, id: string) => {
      await page.locator('.box').evaluate((box, width) => { box.style.width = `${width}px` }, width)
      const [scroll, side] = [await at(page, id, '.ubc-scroll'), await at(page, id, '.ubc-side')]
      return scroll.right <= side.left ? 'drawing, list' : side.right <= scroll.left ? 'list, drawing' : scroll.bottom <= side.top ? 'over' : 'under'
    }
    for (const width of [300, 500, 700]) expect(await beside(width, 'a'), `${width}`).toBe('over')
    for (const width of [706, 900, 1100, 1300]) expect(await beside(width, 'a'), `${width}`).toBe('drawing, list')
    expect(await beside(1100, 'first')).toBe('list, drawing')
    expect((await at(page, 'alone', '.ubc-scroll')).width).toBeCloseTo((await at(page, 'alone')).width, 0)
    // The disc has the number of the box, and each row has its reference.
    expect(await styleOf(page, 'a', 'li[value="112"]', 'content', '::before')).toMatch(/112|attr/)
    expect(await styleOf(page, 'a', '.ubc-dia-ref', 'display')).not.toBe('none')
  })

  test('numbers and references show only in key, and a row with no number says none', async ({ page }) => {
    await show(page, place, looks.map((look) => diagram({ id: look, look }) + diagram({ id: `${look}-s`, look, is: 'sequence' })).join(''))
    for (const look of looks) {
      const hidden = look !== 'key'
      for (const [id, part] of [[look, '.ubc-dia-number'], [look, '.ubc-dia-ref'], [`${look}-s`, '.ubc-dia-sequenceNumber'], [`${look}-s`, '.ubc-dia-sequenceNumberCircle']] as const)
        expect(await styleOf(page, id, part, 'display') === 'none', `${look} ${part}`).toBe(hidden)
      expect(await styleOf(page, look, 'li[value]', 'display', '::before') === 'none').toBe(hidden)
      for (const plain of ['ol > .ubc-dia-plain', 'ul > .ubc-dia-plain']) {
        expect(await styleOf(page, look, plain, 'list-style-type'), `${look} ${plain}`).toBe('""')
        expect(await styleOf(page, look, plain, 'content', '::before'), `${look} ${plain}`).toBe('none')
      }
      expect(await styleOf(page, look, 'ol > li[value]', 'list-style-type'), look).toBe(hidden ? 'decimal' : '""')
    }
  })

  test('a mark differs without its colour, also in forced colours', async ({ page }) => {
    for (const forced of ['none', 'active'] as const) {
      await page.emulateMedia({ forcedColors: forced })
      await show(page, place, looks.map((look) => diagram({ id: look, look })).join(''))
      for (const look of looks) {
        const forms = await page.locator(`#${look} .ubc-dia-written .ubc-dia-node`).evaluateAll((nodes) => nodes.map((node) => {
          const shape = getComputedStyle(node.querySelector('rect, polygon, path')!)
          const sign = [node.querySelector('.ubc-dia-here') && 'Here', node.querySelector('.ubc-dia-alert') && '!'].filter(Boolean).join()
          return `${shape.strokeWidth} ${shape.strokeDasharray} ${sign}`
        }))
        // quiet, question, current, warning, important, plain
        expect(new Set([0, 2, 3, 4, 5].map((i) => forms[i])).size, `${look}: ${forms.join(' | ')}`).toBe(5)
        expect(forms[1]).toBe(forms[5])
      }
    }
  })

  test('the marks reach a shape of more than one part, and the lines inside a solid box show', async ({ page }) => {
    await show(page, place, diagram({ is: 'shapes', look: 'board' }) + diagram({ id: 's', is: 'state', look: 'board' }))
    const papers = await page.locator('#a .ubc-dia-warning path').evaluateAll((all) => all.map((each) => getComputedStyle(each).strokeDasharray))
    expect(papers.length).toBe(3)
    expect(new Set(papers)).toEqual(new Set(['8px, 4px']))
    const colors = async (id: string, part: string, ...names: string[]) => painted(page, ...await Promise.all(names.map((name) => styleOf(page, id, part, name))))
    const [lines] = await colors('a', '.ubc-dia-node [fill="none"]', 'stroke')
    const [box] = await colors('a', '.ubc-dia-node > rect', 'fill')
    expect(ratio(lines!, box!)).toBeGreaterThan(4.5)
    // The end of the states has a ring, and the start has not.
    const [ground, ring] = await colors('s', '.ubc-dia-state-end', 'fill', 'stroke')
    const [dot] = await colors('s', '.ubc-dia-end-state-inner', 'fill')
    expect(ratio(ground!, ring!)).toBeGreaterThan(3)
    expect(ratio(ground!, dot!)).toBeGreaterThan(3)
  })

  for (const scheme of ['light', 'dark', 'forced'] as const) test(`contrast, ${scheme}`, async ({ page }) => {
    if (scheme === 'forced') await page.emulateMedia({ forcedColors: 'active' })
    await show(page, place, looks.flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is }))).join(''), scheme === 'dark' ? ':root { color-scheme: dark }' : ':root { color-scheme: light }')
    const faults: string[] = []
    let seen = 0
    for (const look of looks) for (const is of kinds) {
      const pairs = await page.locator(`#${look}-${is}`).evaluate((host) => {
        const root = host.shadowRoot ?? host
        const pairs: { what: string; least: number; front: string; back: string[] }[] = []
        const ground = getComputedStyle(root.querySelector('.ubc-scroll')!).backgroundColor
        const of = (element: Element, name: string) => getComputedStyle(element).getPropertyValue(name)
        for (const pic of root.querySelectorAll('.ubc-dia-pic')) {
          if (!pic.checkVisibility()) continue
          const area = [...pic.querySelectorAll('[fill="var(--_dia-area)"]')].map((each) => of(each, 'fill'))[0]
          const under = area ? [ground, area] : [ground]
          for (const text of pic.querySelectorAll('text')) {
            if (!text.checkVisibility()) continue
            const words = `${text.textContent}`
            // Behind words: what stands before them in their own group, or in the box.
            const own = [...text.parentElement!.children].filter((each) => each !== text && each.matches('rect, polygon, path, circle') && each.getAttribute('fill') !== 'none').at(text.parentElement!.matches('.ubc-dia-message') ? -1 : 0)
            const sits = text.matches('.ubc-dia-messageText, .ubc-dia-loopText, .ubc-dia-sectionTitle, .ubc-dia-cluster text') ? undefined
              : own ?? text.closest('.ubc-dia-node')?.querySelector('rect, polygon, path, circle')
            pairs.push({ what: `words "${words}"`, least: 4.5, front: of(text, 'fill'), back: sits ? [ground, of(sits, 'fill')] : under })
          }
          for (const box of pic.querySelectorAll('.ubc-dia-node > :is(rect, polygon, path, circle):not([fill="none"]), .ubc-dia-actor-top > rect, [fill="var(--_dia-area)"], .ubc-dia-note'))
            pairs.push({ what: `edge of ${box.getAttribute('class') ?? box.parentElement!.getAttribute('class')}`, least: 3, front: of(box, 'stroke'), back: under })
          for (const line of pic.querySelectorAll('.ubc-dia-edgePaths path, .ubc-dia-message line, .ubc-dia-actor-line, .ubc-dia-loopLine')) {
            const paint = of(line, 'stroke')
            pairs.push({ what: 'line', least: 3, front: paint === 'none' ? of(line, 'fill') : paint, back: under })
          }
          for (const sign of pic.querySelectorAll('.ubc-dia-alert circle, .ubc-dia-here rect')) pairs.push({ what: 'sign', least: 3, front: of(sign, 'fill'), back: under })
        }
        return pairs
      })
      const colors = await painted(page, ...pairs.flatMap(({ front, back }) => [front, ...back]))
      for (const { what, least, front, back } of pairs) {
        const [first, ...others] = colors.splice(0, 1 + back.length)
        const flat = others.reduce((under, over) => layered(over, under))
        const found = ratio(layered(first!, flat), flat)
        seen++
        if (found < least) faults.push(`${look} ${is}, ${what}: ${found.toFixed(2)} (${front} on ${back.join(' over ')})`)
      }
    }
    expect(seen).toBeGreaterThan(300)
    expect(faults).toEqual([])
  })

  test('each named value reaches the drawing', async ({ page }) => {
    const names = { box: 'rgb(255, 250, 200)', edge: 'rgb(1, 100, 1)', line: 'rgb(100, 1, 1)', text: 'rgb(1, 1, 100)', 'box-text': 'rgb(50, 1, 50)', background: 'rgb(240, 240, 240)', group: 'rgb(90, 90, 1)', 'line-width': '5px' }
    await show(page, place, `<div class="own">${looks.map((look) => diagram({ id: look, look })).join('')}</div>`, `.own { ${Object.entries(names).map(([each, value]) => `--ubc-diagram-${each}: ${value}`).join('; ')} }`)
    for (const look of looks) {
      const plain = '.ubc-dia-written .ubc-dia-node:last-of-type'
      const found = {
        box: await styleOf(page, look, `${plain} > rect`, 'fill'), edge: await styleOf(page, look, `${plain} > rect`, 'stroke'), line: await styleOf(page, look, '.ubc-dia-written .ubc-dia-edge > path', 'stroke'),
        text: await styleOf(page, look, '.ubc-dia-written .ubc-dia-edgeLabel text', 'fill'), 'box-text': await styleOf(page, look, `${plain} > text`, 'fill'),
        background: await styleOf(page, look, '.ubc-scroll', 'background-color'), group: await styleOf(page, look, '.ubc-dia-written [fill="var(--_dia-area)"]', 'stroke'),
        'line-width': await styleOf(page, look, `${plain} > rect`, 'stroke-width'),
      }
      expect(found, look).toEqual(names)
    }
  })

  for (const [width, height] of [[1024, 768], [1280, 720], [1920, 1080]] as const) test(`on a stage of ${width} × ${height} the drawing fills the free room`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const look of looks) for (const is of ['wide', 'flow', 'sequence'] as const) {
      await show(page, place, '')
      await page.evaluate((html) => { document.body.innerHTML = html }, `<ubc-stage data-diagrams="${look}"><h1 slot="title">What happens after you press Send?</h1>${diagram({ is, brief: true })}<p slot="aside">Join at ubc.test</p></ubc-stage>`)
      if (place === 'shadow') await page.evaluate((css) => {
        const host = document.querySelector('ubc-diagram')!
        const drawn = document.createElement('span')
        drawn.append(...host.childNodes)
        const root = host.attachShadow({ mode: 'open' })
        root.append(drawn)
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(css)
        root.adoptedStyleSheets = [sheet]
      }, `*, ::before, ::after { box-sizing: border-box } ${shadowStyles(blocks.diagram)} ${diagramStyles}`)
      await settle(page)
      await settle(page)
      const what = `${look} ${is}`
      expect(await shownIn(page), what).toEqual(['written'])
      expect(await pageScroll(page), what).toEqual([0, 0])
      await expect(page.locator('ubc-stage .more:visible'), what).toHaveCount(0)
      const [pic, scroll, caption, host] = [await at(page, 'a', '.ubc-dia-written'), await at(page, 'a', '.ubc-scroll'), await at(page, 'a', '.ubc-caption'), await at(page, 'a')]
      const room = look === 'key' ? 32 * parseFloat(await styleOf(page, 'a', '.ubc-scroll', 'font-size')) / 16 : 0
      expect(Math.abs(scroll.width - pic.width - room), what).toBeLessThan(2)
      expect(Math.abs(scroll.height - pic.height - room), what).toBeLessThan(2)
      expect(scroll.width, what).toBeCloseTo(host.width, 0)
      expect(scroll.height + caption.height, what).toBeGreaterThan(host.height * 0.85)
      expect(host.height, `${what}: the room that it has`).toBeGreaterThan(height * 0.45)
      // The ink reaches the edges in one direction, and none is outside.
      const ink = await page.locator('#a .ubc-dia-written').evaluate((svg: SVGSVGElement) => {
        const [, , w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number)
        const { a } = svg.getScreenCTM()!
        return { width: w! * a, height: h! * a }
      })
      expect(Math.min(pic.width - ink.width, pic.height - ink.height), what).toBeLessThan(2)
      expect(Math.min(pic.width - ink.width, pic.height - ink.height), what).toBeGreaterThan(-1)
      expect(Math.min(scroll.left, caption.left), what).toBeGreaterThanOrEqual(0)
      expect(Math.max(scroll.bottom, caption.bottom), what).toBeLessThanOrEqual(height)
    }
  })

  test('320 px, text at 200% and the text spacing of WCAG', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 })
    const body = looks.flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is, describe: 'x'.repeat(200) }))).join('')
    await show(page, place, body)
    expect((await pageScroll(page))[0]).toBe(0)
    const size = () => page.locator('#figure-state .ubc-dia-written').evaluate((each) => each.getBoundingClientRect().width)
    const before = await size()
    await adjustMore(page, 'html { font-size: 200% }')
    expect((await pageScroll(page))[0]).toBe(0)
    expect(await size()).toBeCloseTo(before * 2, 0)
    await adjustMore(page, spacing)
    expect((await pageScroll(page))[0]).toBe(0)
    expect(await page.locator('#figure-flow .ubc-dia-pic text').first().evaluate((each) => parseFloat(getComputedStyle(each).letterSpacing) || 0)).toBe(0)
  })

  test('print shows all of a drawing', async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 900 })
    await page.emulateMedia({ media: 'print' })
    await show(page, place, looks.flatMap((look) => [diagram({ id: look, look, is: 'wide', fit: 'scroll' }), diagram({ id: `${look}-s`, look, is: 'shapes' })]).join(''))
    for (const id of looks.flatMap((look) => [look, `${look}-s`])) {
      const [pic, box] = [await at(page, id, '.ubc-dia-written'), await at(page, id, '.ubc-scroll')]
      expect(pic.right, id).toBeLessThanOrEqual(box.right + 0.5)
      const [w, h] = await page.locator(`#${id} .ubc-dia-written`).evaluate((each) => each.getAttribute('viewBox')!.split(' ').slice(2).map(Number))
      expect(pic.width / pic.height, id).toBeCloseTo(w! / h!, 1)
    }
  })

  test('it has a width in a button and in a flex row, and works beside a message for a wrong source', async ({ page }) => {
    await show(page, place, `<button>${diagram({ brief: true, caption: false })}</button><div style="display:flex">${diagram({ id: 'b' })}</div>
      ${looks.map((look) => `<ubc-diagram id="${look}" look="${look}"><div class="ubc-problem"><span lang="en"><strong>We could not draw this diagram.</strong> Line 2: a box has no closing bracket. Here is what was written:</span> <code class="ubc-source ubc-alone" dir="ltr">flowchart TD\n  A[Start --&gt; B</code></div></ubc-diagram>`).join('')}`)
    expect((await at(page, 'a', '.ubc-scroll')).width).toBeGreaterThan(200)
    expect((await at(page, 'b', '.ubc-scroll')).width).toBeGreaterThan(200)
    for (const look of looks) await expect(page.locator(`#${look} .ubc-source`), look).toBeVisible()
  })

  test('axe finds nothing', async ({ page }) => {
    await show(page, place, `<h1>Diagrams</h1><h2>Looks</h2><h3>All</h3>${looks.flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is }))).join('')}`)
    // What scrolls gets its stop for the keyboard from elements.ts.
    const { violations } = await new AxeBuilder({ page }).withTags(wcag).disableRules(['scrollable-region-focusable']).analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target }) => target)])).toEqual([])
  })
})

test('no rule has a fixed colour, and the rules of the page have no :host', () => {
  expect(diagramStyles).not.toMatch(/#[0-9a-f]{3,8}\b|\brgb|\bhsl/i)
  expect(inPage).not.toContain(':host')
})

/** Adds a sheet to those of `show`. */
const adjustMore = async (page: Page, css: string) => {
  await page.evaluate((css) => { const made = new CSSStyleSheet(); made.replaceSync(css); document.adoptedStyleSheets.push(made) }, css)
  await settle(page)
}
/** Colours as the browser paints them, with how much of each there is. */
const painted = (page: Page, ...colors: string[]): Promise<number[][]> => page.evaluate((colors) => {
  const known = new Map<string, number[]>()
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  return colors.map((color) => {
    if (!known.has(color)) {
      canvas.clearRect(0, 0, 1, 1)
      canvas.fillStyle = 'rgb(255, 0, 255)' // a colour that the canvas cannot read shows as this
      canvas.fillStyle = color
      canvas.fillRect(0, 0, 1, 1)
      known.set(color, [...canvas.getImageData(0, 0, 1, 1).data])
    }
    return known.get(color)!
  })
}, colors)
const layered = (over: number[], under: number[]) => [...[0, 1, 2].map((i) => (over[i]! * over[3]! + under[i]! * (255 - over[3]!)) / 255), 255]
const ratio = (a: number[], b: number[]) => {
  const [one, two] = [a, b].map((all) => {
    const [red, green, blue] = all.map((part) => part / 255).map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  })
  return Math.max(one!, two!) / Math.min(one!, two!)
}
