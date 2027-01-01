import AxeBuilder from '@axe-core/playwright'
import { tableMeasurer } from '@mermaid-js/core/text/runtime'
import { expect, test, type Page } from '@playwright/test'
import { pageScroll, settle, spacing, wcag } from '../../tests/look.ts'
import { diagramStyles } from '../../src/content/diagram-styles.ts'
import { pageStyles } from '../../src/content/page-styles.ts'
import { unescape } from '../../src/content/safe.ts'
import { blocks, firstStyles, shared } from '../../src/content/styles.ts'
import diagramOf from '../../src/content/diagram.ts'
import { makeDraw } from '../../src/content/draw.ts'
import { sources } from './diagram-list.ts'
import { drawingOf, drawn, element as diagram, insideOf, kinds, name, optionsOf } from './diagram-looks.ts'
import { open } from './open.ts'

// The drawings and the words are real, but the element is not here: these tests are about the styles. Each runs on the same HTML in two places, as in an app: in the
// page, as the server writes it, and in a shadow root.
const places = ['page', 'shadow'] as const
type Place = (typeof places)[number]
const looks = ['figure', 'key', 'board'] as const

const inPage = pageStyles('/no-font.woff2')
const inShadow = `*, ::before, ::after { box-sizing: border-box } ${firstStyles(blocks.diagram)} ${shared.parts} ${diagramStyles}`

/** Opens a page with this body, and puts the styles where the place has them. */
async function show(page: Page, place: Place, body: string, css = '') {
  await open(page, body, { block: /\/content\/content\./ })
  await page.evaluate(
    ([place, inPage, inShadow, css]) => {
      const sheet = (text: string) => {
        const made = new CSSStyleSheet()
        made.replaceSync(text)
        return made
      }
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
    },
    [place, inPage, inShadow, css],
  )
  await settle(page)
}

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number }
/** Where a part of a diagram is. A locator looks through shadow roots. */
const at = (page: Page, id: string, part = ''): Promise<Box> =>
  page
    .locator(`#${id} ${part}`.trim())
    .first()
    .evaluate((element) => {
      const { left, right, top, bottom, width, height } = element.getBoundingClientRect()
      return { left, right, top, bottom, width, height }
    })
const styleOf = (page: Page, id: string, part: string, name: string, pseudo?: string): Promise<string> =>
  page
    .locator(`#${id} ${part}`.trim())
    .first()
    .evaluate((element, [name, pseudo]) => getComputedStyle(element, pseudo).getPropertyValue(name!), [name, pseudo])
/** Which look a diagram has, by what a person sees. */
async function lookOf(page: Page, id: string): Promise<string> {
  if ((await styleOf(page, id, '.ubc-dia-number', 'display')) !== 'none') return 'key'
  return parseFloat(await styleOf(page, id, '.ubc-caption', 'font-weight')) === 800 ? 'board' : 'figure'
}
/** The names of the drawings that show. */
const shownIn = (page: Page, id = 'a') =>
  page
    .locator(`#${id} .ubc-dia-pic`)
    .evaluateAll((all) =>
      all
        .filter((each) => each.checkVisibility() && each.getBoundingClientRect().width > 0)
        .map((each) => /ubc-dia-(written|turned|narrow)/.exec(each.getAttribute('class')!)![1]),
    )

for (const place of places)
  test.describe(place, () => {
    test('look on the element wins, then the nearest data-diagrams, and with none it is figure', async ({ page }) => {
      await show(
        page,
        place,
        `${diagram({ id: 'none' })}${looks.map((look) => diagram({ id: look, look })).join('')}${diagram({ id: 'odd', look: ' Board ' })}
      <section data-diagrams="board">${diagram({ id: 'around' })}${diagram({ id: 'own', look: 'key' })}${diagram({ id: 'plain', look: 'figure' })}${diagram({ id: 'wrong', look: 'x' })}
      <div data-diagrams="KEY">${diagram({ id: 'near' })}<div data-diagrams="figure">${diagram({ id: 'nearest' })}</div></div></section>`,
      )
      const found: Record<string, string> = {}
      for (const id of ['none', ...looks, 'odd', 'around', 'own', 'plain', 'wrong', 'near', 'nearest'])
        found[id] = await lookOf(page, id)
      expect(found).toEqual({
        none: 'figure',
        figure: 'figure',
        key: 'key',
        board: 'board',
        odd: 'board',
        around: 'board',
        own: 'key',
        plain: 'figure',
        wrong: 'board',
        near: 'key',
        nearest: 'figure',
      })
      const opens = (id: string) => styleOf(page, id, '', '--_dia-open')
      expect([
        await opens('key'),
        await opens('near'),
        await opens('own'),
        await opens('nearest'),
        await opens('board'),
      ]).toEqual(['1', '1', '1', '0', '0'])
    })

    test('one drawing shows at each width, and it is the first that fits', async ({ page }) => {
      await page.setViewportSize({ width: 1500, height: 900 })
      await show(
        page,
        place,
        kinds.map((is) => `<div class="box">${diagram({ id: is, is, words: 'none', caption: false })}</div>`).join(''),
      )
      const faults = await page.evaluate(async (kinds) => {
        const faults: string[] = []
        const edges = [15, 20, 25, 30, 35, 40, 45, 50, 55, 60].flatMap((n) => [n * 16 - 1, n * 16, n * 16 + 1])
        const all = [...new Set([...Array.from({ length: 57 }, (_, i) => 280 + i * 20), ...edges])].filter(
          (n) => n >= 240,
        )
        for (const width of all) {
          for (const box of document.querySelectorAll<HTMLElement>('.box')) {
            box.style.width = `${width}px`
          }
          // WebKit reads the size of a container for its rules in the next frame.
          await new Promise(requestAnimationFrame)
          for (const kind of kinds) {
            const host = document.getElementById(kind)!
            const pics = [...(host.shadowRoot ?? host).querySelectorAll('.ubc-dia-pic')]
            const seen = pics.filter((each) => each.checkVisibility())
            const right = pics.filter((each) => {
              const names = each.getAttribute('class')!
              const [from, below] = ['from', 'below'].map((word) =>
                Number(new RegExp(`ubc-dia-${word}-(\\d+)`).exec(names)?.[1] ?? NaN),
              )
              return !names.includes('too-wide') && !(width < from! * 16) && !(width >= below! * 16)
            })
            if (seen.length !== 1 || seen[0] !== right[0] || right.length !== 1)
              faults.push(`${kind} at ${width}: ${seen.length} show`)
            // What has a smaller one under it never scrolls.
            const scroll = (host.shadowRoot ?? host).querySelector('.ubc-scroll')!
            if (
              seen[0] &&
              !seen[0].matches('.ubc-dia-narrow, .ubc-dia-pic:only-child') &&
              scroll.scrollWidth > scroll.clientWidth
            )
              faults.push(`${kind} at ${width}: it scrolls`)
          }
        }
        return faults
      }, kinds)
      expect(faults).toEqual([])
    })

    test('fit="scroll" shows the written drawing, and it scrolls in its own box', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      await show(
        page,
        place,
        (['flow', 'wide', 'three', 'state'] as const).map((is) => diagram({ id: is, is, fit: 'scroll' })).join('') +
          diagram({ id: 'turn', is: 'wide', fit: 'turn' }),
      )
      for (const id of ['flow', 'wide', 'three', 'state']) expect(await shownIn(page, id), id).toEqual(['written'])
      expect(await shownIn(page, 'turn')).toEqual(['narrow'])
      expect(await page.locator('#wide .ubc-scroll').evaluate((box) => box.scrollWidth > box.clientWidth)).toBe(true)
      expect((await pageScroll(page))[0]).toBe(0)
    })

    test('the name, the drawing and the words stand where each look has them', async ({ page }) => {
      await page.setViewportSize({ width: 500, height: 900 })
      await show(
        page,
        place,
        looks
          .map(
            (look) =>
              diagram({ id: look, look, describe: 'What it means' }) +
              diagram({ id: `${look}-first`, look, first: true }),
          )
          .join(''),
      )
      const order: Record<string, string> = {}
      for (const id of looks.flatMap((look) => [look, `${look}-first`])) {
        const parts = await Promise.all(
          (['caption', 'scroll', 'side'] as const).map(async (part) => ({
            part,
            ...(await at(page, id, `.ubc-${part}`)),
          })),
        )
        const sorted = parts.sort((a, b) => a.top - b.top)
        order[id] = sorted.map(({ part }) => part).join(' ')
        for (const [i, part] of sorted.entries())
          if (i) expect(part.top, `${id}: ${part.part}`).toBeGreaterThanOrEqual(sorted[i - 1]!.bottom - 0.5)
      }
      expect(order).toEqual({
        figure: 'scroll caption side',
        'figure-first': 'caption side scroll',
        key: 'caption scroll side',
        'key-first': 'caption side scroll',
        board: 'caption scroll side',
        'board-first': 'caption side scroll',
      })
    })

    test('key puts the list beside the drawing by the width of its own box', async ({ page }) => {
      await page.setViewportSize({ width: 1400, height: 900 })
      await show(
        page,
        place,
        `<div class="box">${diagram({ look: 'key' })}${diagram({ id: 'first', look: 'key', first: true })}${diagram({ id: 'alone', look: 'key', brief: true })}</div>`,
      )
      const beside = async (width: number, id: string) => {
        await page.locator('.box').evaluate((box, width) => {
          box.style.width = `${width}px`
        }, width)
        const [scroll, side] = [await at(page, id, '.ubc-scroll'), await at(page, id, '.ubc-side')]
        return scroll.right <= side.left
          ? 'drawing, list'
          : side.right <= scroll.left
            ? 'list, drawing'
            : scroll.bottom <= side.top
              ? 'over'
              : 'under'
      }
      for (const width of [300, 500, 700]) expect(await beside(width, 'a'), `${width}`).toBe('over')
      for (const width of [706, 900, 1100, 1300]) expect(await beside(width, 'a'), `${width}`).toBe('drawing, list')
      expect(await beside(1100, 'first')).toBe('list, drawing')
      expect((await at(page, 'alone', '.ubc-scroll')).width).toBeCloseTo((await at(page, 'alone')).width, 0)
      // The disc has the number of the box, and each row has its reference.
      expect(await styleOf(page, 'a', 'li[value="5"]', 'content', '::before')).toMatch(/5|attr/)
      expect(await styleOf(page, 'a', '.ubc-dia-ref', 'display')).not.toBe('none')
    })

    test('numbers and references show only in key, and a row with no number says none', async ({ page }) => {
      await show(
        page,
        place,
        looks
          .map((look) =>
            (['flow', 'sequence', 'state', 'class'] as const)
              .map((is) => diagram({ id: `${look}-${is}`, look, is }))
              .join(''),
          )
          .join(''),
      )
      for (const look of looks) {
        const hidden = look !== 'key'
        for (const [is, part] of [
          ['flow', '.ubc-dia-number'],
          ['flow', '.ubc-dia-ref'],
          ['sequence', '.ubc-dia-sequenceNumber'],
          ['sequence', '.ubc-dia-sequenceNumberCircle'],
        ] as const)
          expect((await styleOf(page, `${look}-${is}`, part, 'display')) === 'none', `${look} ${part}`).toBe(hidden)
        expect((await styleOf(page, `${look}-flow`, 'li[value]', 'display', '::before')) === 'none').toBe(hidden)
        expect(await styleOf(page, `${look}-flow`, 'li[value]', 'list-style-type'), look).toBe(
          hidden ? 'decimal' : '""',
        )
        // A start, a note, a loop, a link of classes: in an ol and in a ul.
        for (const is of ['sequence', 'state', 'class'] as const) {
          const plain = await page
            .locator(`#${look}-${is} .ubc-dia-plain`)
            .evaluateAll((all) =>
              all.map((each) =>
                [getComputedStyle(each).listStyleType, getComputedStyle(each, '::before').content].join(),
              ),
            )
          expect(plain.length, is).toBeGreaterThan(0)
          expect(new Set(plain), `${look} ${is}`).toEqual(new Set(['"",none']))
        }
      }
    })

    test('a mark differs without its colour, also in forced colours', async ({ page }) => {
      for (const forced of ['none', 'active'] as const) {
        await page.emulateMedia({ forcedColors: forced })
        await show(page, place, looks.map((look) => diagram({ id: look, look })).join(''))
        for (const look of looks) {
          const forms = await page.locator(`#${look} .ubc-dia-written .ubc-dia-node`).evaluateAll((nodes) =>
            nodes.map((node) => {
              const shape = getComputedStyle(node.querySelector('rect, polygon, path')!)
              const sign = [node.querySelector('.ubc-dia-here') && 'Here', node.querySelector('.ubc-dia-alert') && '!']
                .filter(Boolean)
                .join()
              return `${shape.strokeWidth} ${shape.strokeDasharray} ${sign}`
            }),
          )
          // quiet, question, current, warning, important, plain
          expect(new Set([0, 2, 3, 4, 5].map((i) => forms[i])).size, `${look}: ${forms.join(' | ')}`).toBe(5)
          expect(forms[1]).toBe(forms[5])
        }
      }
    })

    test('a mark on a group differs from a plain group and from the other marks, without its colour', async ({
      page,
    }) => {
      for (const forced of ['none', 'active'] as const) {
        await page.emulateMedia({ forcedColors: forced })
        await show(
          page,
          place,
          looks
            .flatMap((look) =>
              (['groups', 'states', 'entities'] as const).map((is) => diagram({ id: `${look}-${is}`, look, is })),
            )
            .join(''),
        )
        for (const look of looks)
          for (const is of ['groups', 'states', 'entities']) {
            const forms = await page
              .locator(`#${look}-${is} .ubc-dia-written .ubc-dia-clusters > g`)
              .evaluateAll((groups) =>
                groups.map((group) =>
                  [
                    ...new Set(
                      [...group.querySelectorAll('rect')].map((each) => {
                        const { strokeWidth, strokeDasharray } = getComputedStyle(each)
                        return `${strokeWidth} ${strokeDasharray}`
                      }),
                    ),
                  ].join(' | '),
                ),
              )
            expect(forms, `${look} ${is}`).toHaveLength(4)
            expect(new Set(forms).size, `${look} ${is} ${forced}: ${forms.join(', ')}`).toBe(4)
          }
      }
    })

    test('the marks reach a shape of more than one part, and the lines inside a solid box show', async ({ page }) => {
      await show(
        page,
        place,
        diagram({ is: 'shapes', look: 'board' }) + diagram({ id: 's', is: 'state', look: 'board' }),
      )
      const papers = await page
        .locator('#a .ubc-dia-written .ubc-dia-warning path')
        .evaluateAll((all) => all.map((each) => getComputedStyle(each).strokeDasharray))
      expect(papers.length).toBe(3)
      expect(new Set(papers)).toEqual(new Set(['8px, 4px']))
      const colors = async (id: string, part: string, ...names: string[]) =>
        painted(page, ...(await Promise.all(names.map((name) => styleOf(page, id, part, name)))))
      const [lines] = await colors('a', '.ubc-dia-node [fill="none"]', 'stroke')
      const [box] = await colors('a', '.ubc-dia-node > rect', 'fill')
      expect(ratio(lines!, box!)).toBeGreaterThan(4.5)
      // Braces have no box behind them, and plain words get no frame.
      const inner = await page
        .locator('#a .ubc-dia-node', { hasText: 'A comment' })
        .first()
        .locator('path')
        .first()
        .evaluate((each) => getComputedStyle(each).stroke)
      expect(inner).toBe(await styleOf(page, 'a', '.ubc-dia-node > polygon', 'stroke'))
      expect(
        await page
          .locator('#a .ubc-dia-written .ubc-dia-node [stroke="none"]')
          .evaluateAll((all) => all.map((each) => getComputedStyle(each).stroke)),
      ).toEqual(['none', 'none'])
      // The end of the states has a ring, and the start has not.
      const [ground, ring] = await colors('s', '.ubc-dia-state-end', 'fill', 'stroke')
      const [dot] = await colors('s', '.ubc-dia-end-state-inner', 'fill')
      expect(ratio(ground!, ring!)).toBeGreaterThan(3)
      expect(ratio(ground!, dot!)).toBeGreaterThan(3)
    })

    for (const scheme of ['light', 'dark', 'forced'] as const)
      test(`contrast, ${scheme}`, async ({ page }) => {
        if (scheme === 'forced') await page.emulateMedia({ forcedColors: 'active' })
        await show(
          page,
          place,
          looks.flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is }))).join(''),
          scheme === 'dark' ? ':root { color-scheme: dark }' : ':root { color-scheme: light }',
        )
        const faults: string[] = []
        let seen = 0
        for (const look of looks)
          for (const is of kinds) {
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
                  const own = [...text.parentElement!.children]
                    .filter(
                      (each) =>
                        each !== text &&
                        each.matches('rect, polygon, path, circle') &&
                        each.getAttribute('fill') !== 'none',
                    )
                    .at(text.parentElement!.matches('.ubc-dia-message') ? -1 : 0)
                  const sits = text.matches(
                    '.ubc-dia-messageText, .ubc-dia-loopText, .ubc-dia-sectionTitle, .ubc-dia-cluster-label',
                  )
                    ? undefined
                    : (own ??
                      text
                        .closest('.ubc-dia-node')
                        ?.querySelector(
                          ':is(rect, polygon, path, circle):not([fill="none"], .ubc-dia-number *, .ubc-dia-here *, .ubc-dia-alert *)',
                        ))
                  pairs.push({
                    what: `words "${words}"`,
                    least: 4.5,
                    front: of(text, 'fill'),
                    back: sits ? [ground, of(sits, 'fill')] : under,
                  })
                }
                for (const box of pic.querySelectorAll(
                  '.ubc-dia-node > :is(rect, polygon, path, circle):not([fill="none"]), .ubc-dia-actor-top > rect, [fill="var(--_dia-area)"], rect.ubc-dia-note',
                ))
                  pairs.push({
                    what: `edge of ${box.getAttribute('class') ?? box.parentElement!.getAttribute('class')}`,
                    least: 3,
                    front: of(box, 'stroke'),
                    back: under,
                  })
                for (const line of pic.querySelectorAll(
                  '.ubc-dia-edgePaths path, .ubc-dia-message line, .ubc-dia-actor-line, .ubc-dia-loopLine',
                )) {
                  const paint = of(line, 'stroke')
                  pairs.push({
                    what: 'line',
                    least: 3,
                    front: paint === 'none' ? of(line, 'fill') : paint,
                    back: under,
                  })
                }
                for (const sign of pic.querySelectorAll('.ubc-dia-alert circle, .ubc-dia-here rect'))
                  pairs.push({ what: 'sign', least: 3, front: of(sign, 'fill'), back: under })
              }
              return pairs
            })
            const colors = await painted(page, ...pairs.flatMap(({ front, back }) => [front, ...back]))
            for (const { what, least, front, back } of pairs) {
              const [first, ...others] = colors.splice(0, 1 + back.length)
              const flat = others.reduce((under, over) => layered(over, under))
              const found = ratio(layered(first!, flat), flat)
              seen++
              if (found < least)
                faults.push(`${look} ${is}, ${what}: ${found.toFixed(2)} (${front} on ${back.join(' over ')})`)
            }
          }
        expect(seen).toBeGreaterThan(300)
        expect(faults).toEqual([])
      })

    test('each named value reaches the drawing', async ({ page }) => {
      const names = {
        box: 'rgb(255, 250, 200)',
        edge: 'rgb(1, 100, 1)',
        line: 'rgb(100, 1, 1)',
        text: 'rgb(1, 1, 100)',
        'box-text': 'rgb(50, 1, 50)',
        background: 'rgb(240, 240, 240)',
        group: 'rgb(90, 90, 1)',
        'line-width': '5px',
      }
      await show(
        page,
        place,
        `<div class="own">${looks.map((look) => diagram({ id: look, look })).join('')}</div>`,
        `.own { ${Object.entries(names)
          .map(([each, value]) => `--ubc-diagram-${each}: ${value}`)
          .join('; ')} }`,
      )
      for (const look of looks) {
        const plain = '.ubc-dia-written .ubc-dia-node:last-of-type'
        const found = {
          box: await styleOf(page, look, `${plain} > rect`, 'fill'),
          edge: await styleOf(page, look, `${plain} > rect`, 'stroke'),
          line: await styleOf(page, look, '.ubc-dia-written .ubc-dia-edge > path', 'stroke'),
          text: await styleOf(page, look, '.ubc-dia-written .ubc-dia-edgeLabel text', 'fill'),
          'box-text': await styleOf(page, look, `${plain} > text`, 'fill'),
          background: await styleOf(page, look, '.ubc-scroll', 'background-color'),
          group: await styleOf(page, look, '.ubc-dia-written [fill="var(--_dia-area)"]', 'stroke'),
          'line-width': await styleOf(page, look, `${plain} > rect`, 'stroke-width'),
        }
        expect(found, look).toEqual(names)
      }
    })

    for (const [width, height] of [
      [1024, 768],
      [1280, 720],
      [1920, 1080],
    ] as const)
      test(`on a stage of ${width} × ${height} the drawing fills the free room`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        for (const look of looks)
          for (const is of ['wide', 'flow', 'sequence'] as const) {
            await show(page, place, '')
            await page.evaluate(
              (html) => {
                document.body.innerHTML = html
              },
              `<ubc-stage data-diagrams="${look}"><h1 slot="title">What happens after you press Send?</h1>${diagram({ is, brief: true })}<p slot="aside">Join at ubc.test</p></ubc-stage>`,
            )
            if (place === 'shadow')
              await page.evaluate((css) => {
                const host = document.querySelector('ubc-diagram')!
                const drawn = document.createElement('span')
                drawn.append(...host.childNodes)
                const root = host.attachShadow({ mode: 'open' })
                root.append(drawn)
                const sheet = new CSSStyleSheet()
                sheet.replaceSync(css)
                root.adoptedStyleSheets = [sheet]
              }, inShadow)
            await settle(page)
            await settle(page)
            const what = `${look} ${is}`
            expect(await shownIn(page), what).toEqual(['written'])
            expect(await pageScroll(page), what).toEqual([0, 0])
            await expect(page.locator('ubc-stage .more:visible'), what).toHaveCount(0)
            const [pic, scroll, caption, host] = [
              await at(page, 'a', '.ubc-dia-written'),
              await at(page, 'a', '.ubc-scroll'),
              await at(page, 'a', '.ubc-caption'),
              await at(page, 'a'),
            ]
            const room =
              look === 'key' ? (32 * parseFloat(await styleOf(page, 'a', '.ubc-scroll', 'font-size'))) / 16 : 0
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
      const body = looks
        .flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is, describe: 'x'.repeat(200) })))
        .join('')
      await show(page, place, body)
      expect((await pageScroll(page))[0]).toBe(0)
      const size = () =>
        page.locator('#figure-state .ubc-dia-written').evaluate((each) => each.getBoundingClientRect().width)
      const before = await size()
      await adjustMore(page, 'html { font-size: 200% }')
      expect((await pageScroll(page))[0]).toBe(0)
      expect(await size()).toBeCloseTo(before * 2, 0)
      await adjustMore(page, spacing)
      expect((await pageScroll(page))[0]).toBe(0)
    })

    test('the words of a drawing have the font and the size that Mermaid measured, whatever the page has', async ({
      page,
    }) => {
      await show(
        page,
        place,
        looks.map((look) => diagram({ id: look, look })).join(''),
        'body { font: italic 700 22px/2 Georgia, serif; letter-spacing: 3px; word-spacing: 5px; text-transform: uppercase }',
      )
      for (const look of looks) {
        const own = await page
          .locator(`#${look} .ubc-dia-node > text`)
          .first()
          .evaluate((each) => {
            const { fontFamily, fontSize, fontStyle, fontWeight, letterSpacing, textTransform, wordSpacing } =
              getComputedStyle(each)
            return {
              fontFamily: fontFamily.replace(/["\s]/g, ''),
              fontSize,
              fontStyle,
              fontWeight,
              textTransform,
              space: (parseFloat(letterSpacing) || 0) + (parseFloat(wordSpacing) || 0),
            }
          })
        expect(own, look).toEqual({
          fontFamily: 'Arimo,Arial,LiberationSans,Helvetica,sans-serif',
          fontSize: '16px',
          fontStyle: 'normal',
          fontWeight: '400',
          textTransform: 'none',
          space: 0,
        })
      }
    })

    test('a source in place of the list keeps its lines and breaks a long word', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 })
      await show(
        page,
        place,
        `<ubc-diagram id="a"><div class="ubc-diagram-all"><p class="ubc-caption">${'x'.repeat(200)}</p><div class="ubc-side"><details class="ubc-words" open=""><summary>Read as text</summary><p><code class="ubc-dia-source">flowchart TD\n  A --&gt; ${'y'.repeat(300)}</code></p></details></div></div></ubc-diagram>`,
      )
      expect((await pageScroll(page))[0]).toBe(0)
      for (const part of ['.ubc-caption', '.ubc-dia-source'])
        expect((await at(page, 'a', part)).right).toBeLessThanOrEqual(320)
      expect((await at(page, 'a', '.ubc-dia-source')).height).toBeGreaterThan(60)
      expect(await styleOf(page, 'a', '.ubc-dia-source', 'white-space-collapse')).toBe('preserve')
    })

    test('print shows all of a drawing', async ({ page }) => {
      await page.setViewportSize({ width: 700, height: 900 })
      await page.emulateMedia({ media: 'print' })
      await show(
        page,
        place,
        looks
          .flatMap((look) => [
            diagram({ id: look, look, is: 'wide', fit: 'scroll' }),
            diagram({ id: `${look}-s`, look, is: 'shapes' }),
          ])
          .join(''),
      )
      for (const id of looks.flatMap((look) => [look, `${look}-s`])) {
        const [pic, box] = [await at(page, id, '.ubc-dia-written'), await at(page, id, '.ubc-scroll')]
        expect(pic.right, id).toBeLessThanOrEqual(box.right + 0.5)
        const [w, h] = await page
          .locator(`#${id} .ubc-dia-written`)
          .evaluate((each) => each.getAttribute('viewBox')!.split(' ').slice(2).map(Number))
        expect(pic.width / pic.height, id).toBeCloseTo(w! / h!, 1)
      }
    })

    test('print puts a tall drawing on one page, with its name', async ({ page, browserName }) => {
      await page.setViewportSize({ width: 700, height: 900 })
      await page.emulateMedia({ media: 'print' })
      await show(page, place, looks.map((look) => diagram({ id: look, look, is: 'tall', words: 'closed' })).join(''))
      for (const look of looks) {
        const pic = page.locator(`#${look} .ubc-dia-pic:visible`)
        const box = await pic.evaluate((each) => {
          const { height } = each.getBoundingClientRect()
          return { height, view: Number(each.getAttribute('viewBox')!.split(' ')[3]) }
        })
        expect(box.view, look).toBeGreaterThan(1200)
        const { top, bottom } = await at(page, look, '.ubc-caption')
        expect(box.height + (bottom - top), look).toBeLessThanOrEqual(900)
        expect(box.height, look).toBeGreaterThan(600)
        expect(await styleOf(page, look, '.ubc-caption', 'break-after'), look).toBe('avoid')
      }
      // Only Chromium can make a PDF here. Each diagram has a page, and none is empty.
      if (browserName === 'chromium')
        expect((await page.pdf({ format: 'A4' })).toString('latin1').match(/\/Type\s*\/Page\b/g)).toHaveLength(
          looks.length,
        )
    })

    test('it has a width in a button and in a flex row, and works beside a message for a wrong source', async ({
      page,
    }) => {
      await show(
        page,
        place,
        `<button>${diagram({ brief: true, caption: false })}</button><div style="display:flex">${diagram({ id: 'b' })}</div>
      ${looks.map((look) => `<ubc-diagram id="${look}" look="${look}"><div class="ubc-problem"><span lang="en"><strong>We could not draw this diagram.</strong> Line 2: a box has no closing bracket. Here is what was written:</span> <code class="ubc-source ubc-alone" dir="ltr">flowchart TD\n  A[Start --&gt; B</code></div></ubc-diagram>`).join('')}`,
      )
      expect((await at(page, 'a', '.ubc-scroll')).width).toBeGreaterThan(200)
      expect((await at(page, 'b', '.ubc-scroll')).width).toBeGreaterThan(200)
      for (const look of looks) await expect(page.locator(`#${look} .ubc-source`), look).toBeVisible()
    })

    test('axe finds nothing', async ({ page }) => {
      await show(
        page,
        place,
        `<h1>Diagrams</h1><h2>Looks</h2><h3>All</h3>${looks.flatMap((look) => kinds.map((is) => diagram({ id: `${look}-${is}`, look, is }))).join('')}`,
      )
      // What scrolls gets its stop for the keyboard from drawings/boxes.ts.
      const { violations } = await new AxeBuilder({ page })
        .withTags(wcag)
        .disableRules(['scrollable-region-focusable'])
        .analyze()
      expect(violations.map(({ id, nodes }) => [id, nodes.slice(0, 3).map(({ target }) => target)])).toEqual([])
    })
  })

// These need no page, so they run once.
test.describe('without a page', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })

  test('no rule has a fixed colour, and the rules of the page have no :host', () => {
    expect(diagramStyles).not.toMatch(/#[0-9a-f]{3,8}\b|\brgb|\bhsl/i)
    expect(inPage).not.toContain(':host')
  })

  test('the tests use the HTML that draw makes', async () => {
    const draw = makeDraw(async () => diagramOf)
    for (const is of kinds) {
      const { current } = optionsOf(is)
      for (const settings of [
        { words: 'closed' },
        { words: 'open', first: true, describe: 'It means this' },
        { brief: true, describe: 'In short' },
        { brief: true, caption: false },
      ] as const) {
        const {
          first = false,
          brief = false,
          describe = '',
          caption = true,
          words = '',
        } = { ...settings } as Parameters<typeof insideOf>[0] & object
        const { html, ok } = await draw('diagram', drawn[is], {
          name,
          current,
          brief,
          describe,
          caption,
          wordsFirst: first,
          open: words === 'open',
        })
        expect(ok, is).toBe(true)
        expect(insideOf({ is, ...settings }), `${is} ${JSON.stringify(settings)}`).toBe(html)
      }
    }
    // The widths that the test of the widths needs.
    const classes = (is: (typeof kinds)[number]) =>
      [...drawingOf(is).html.matchAll(/class="ubc-dia-pic ([^"]*)"/g)].map(([, all]) =>
        all!.replaceAll('ubc-dia-', '').replace(/-\d+/g, ''),
      )
    expect(classes('flow')).toEqual(['written from', 'narrow below'])
    expect(classes('wide')).toEqual(['written too-wide', 'turned from', 'narrow below'])
    expect(classes('three')).toEqual(['written from', 'turned from below', 'narrow below'])
  })

  test('each class and each role of a real drawing has a rule, or needs none', async () => {
    // What Mermaid paints by role alone. A new name here is a question: must a look know it?
    const plain = new Set(
      `edgePaths edge edges flowchart-link edge-thickness-normal edge-thickness-thick edge-thickness-invisible edge-pattern-solid edge-pattern-dotted edge-pattern-dashed marker edgeLabels
      narrow turned nodes default list mark clusters cluster cluster-label participants participant actor-line actor-top actor-box actor-man activations fragments fragment loopLine labelBox labelText loopText loopSection sectionTitle
      notes note note-over note-left note-right noteText note-edge messages message messageText messageLine0 messageLine1 arrowhead boxes box rect text transition state-start statediagram-state end-state-inner
      statediagram-cluster statediagram-cluster-alt outer inner divider statediagram-region region statediagram-note relation extension dependency composition aggregation lollipop interface edgeTerminals title member
      attribute method annotation namespace relationshipLine onlyOne zeroOrMore oneOrMore zeroOrOne row-rect-odd row-rect-even attribute-type attribute-name attribute-keys attribute-comment name`.split(
        /\s+/,
      ),
    )
    const patterns =
      /^(?:fragment-(?:loop|alt|opt|par|critical|break)|participant-(?:participant|actor|boundary|control|entity|database|collections|queue)|activation\d+)$/
    const ruled = new Set([...diagramStyles.matchAll(/\.ubc-dia-([\w-]+)/g)].map(([, each]) => each!))
    const given = new Set([...diagramStyles.matchAll(/(--_dia-[\w-]+):/g)].map(([, each]) => each!))
    const [classes, roles, used] = [new Map<string, string>(), new Map<string, string>(), new Set<string>()]
    let shown = 0
    for (const [from, source] of [
      ...Object.entries(sources).map(([from, { source }]) => [from, source] as const),
      ...kinds.map((is) => [is, drawn[is]] as const),
    ]) {
      const drawing = await diagramOf(source, { block: false, brief: false })
      if ('mistake' in drawing) throw new Error(`${from}: ${drawing.mistake}`)
      shown += drawing.html.split('<svg ').length - 1
      for (const [, all] of (drawing.html + drawing.words).matchAll(/ class="([^"]*)"/g))
        for (const each of all!.split(' ')) {
          const own = each.replace('ubc-dia-', '')
          used.add(own)
          if (!ruled.has(own) && !plain.has(own) && !patterns.test(own)) classes.set(own, from)
        }
      for (const [, role] of drawing.html.matchAll(/var\((--[\w-]+)/g)) if (!given.has(role!)) roles.set(role!, from)
    }
    expect(shown).toBeGreaterThan(100)
    expect([...classes], 'classes with no rule').toEqual([])
    expect([...roles], 'roles with no value').toEqual([])
    // A rule for a name that Mermaid no longer writes does nothing.
    const kindsOfOurs = /^(?:from|below)-\d+$/
    expect(
      [...ruled].filter(
        (each) => !used.has(each) && !kindsOfOurs.test(each) && !['source', 'current', 'here'].includes(each),
      ),
      'rules for a class that no drawing has',
    ).toEqual([])
  })

  test('bold words on an arrow stay on their ground', async () => {
    let count = 0
    const faults: string[] = []
    for (const [from, { source }] of Object.entries(sources)) {
      const drawing = await diagramOf(source, { block: false, brief: false })
      if ('mistake' in drawing) throw new Error(from)
      for (const [, group] of drawing.html.matchAll(/<g class="ubc-dia-edgeLabel(?: [^"]*)?"[^>/]*>(.*?)<\/g>/g)) {
        const ground = Number(/<rect[^>]* width="([\d.]+)"/.exec(group!)?.[1])
        for (const line of group!.replace(/<rect[^>]*>/g, '').split(/<tspan[^>]* y="[^>]*>|<text[^>]*>/)) {
          const words = unescape(line.replace(/<[^>]*>/g, ''))
          if (!words.trim()) continue
          count++
          const wide = tableMeasurer.width(words, { family: 'Arial', size: 16, weight: 700 }, 1)
          if (!(ground >= wide + 4)) faults.push(`${from}: "${words}" is ${wide} on ${ground}`)
        }
      }
    }
    expect(count).toBeGreaterThan(100)
    expect(faults).toEqual([])
  })
})

/** Adds a sheet to those of `show`. */
const adjustMore = async (page: Page, css: string) => {
  await page.evaluate((css) => {
    const made = new CSSStyleSheet()
    made.replaceSync(css)
    document.adoptedStyleSheets.push(made)
  }, css)
  await settle(page)
}
/** Colours as the browser paints them, with how much of each there is. */
const painted = (page: Page, ...colors: string[]): Promise<number[][]> =>
  page.evaluate((colors) => {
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
const layered = (over: number[], under: number[]) => [
  ...[0, 1, 2].map((i) => (over[i]! * over[3]! + under[i]! * (255 - over[3]!)) / 255),
  255,
]
const ratio = (a: number[], b: number[]) => {
  const [one, two] = [a, b].map((all) => {
    const [red, green, blue] = all
      .map((part) => part / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4))
    return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue! + 0.05
  })
  return Math.max(one!, two!) / Math.min(one!, two!)
}
