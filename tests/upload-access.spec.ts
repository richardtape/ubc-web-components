// ubc-upload for everyone: WCAG 2.2 AA in each layout, with no file, and while files are sent, not stored, and stored.
import { globSync, readFileSync } from 'node:fs'
import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { contrast } from './look.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, settle, sideways, tooSmall, visit } from './pages.ts'
import { startUploads } from './upload-server.ts'

const layouts = ['list', 'sheets', 'line', 'places'] as const
type Layout = (typeof layouts)[number]
/** `sending` is last: a page that sends a file asks before it goes. */
const states = ['empty', 'stored', 'failed', 'sending'] as const
type State = (typeof states)[number]
type Lab = Awaited<ReturnType<typeof startUploads>> & { open(html: string): Promise<void> }
type Names = { photo?: string; second?: string; wrong?: string; stored?: string[] }

const line = (name: string, at: number) =>
  `<li data-file="${at}">${name} <small>2.1 MB</small> <button name="remove" value="${at}" formnovalidate>Remove</button></li>`
/** The input that the tests use is `photo`, in each layout. */
const form = (layout: Layout, stored: string[] = [], settings = '') => {
  const list = `<ul>${stored.map(line).join('')}</ul>`
  const label = (words: string, input: string) =>
    `<label>${words} <small>PDF or photos, each at most 9 MB.</small> <input type="file" ${input}></label>`
  const photo = label('Photos of your work', 'name="photo" accept=".pdf,image/*" multiple data-max-files="5"')
  const inside =
    layout === 'places'
      ? `<div>${label('Your report', 'name="report" accept=".pdf"')}</div><div>${photo}${list}</div>`
      : photo + list
  return `<form method="post" action="/files" enctype="multipart/form-data"><ubc-upload layout="${layout}" max-mb="9" next="/next" ${settings}>${inside}</ubc-upload><button>Send files</button></form>`
}
const whole = (
  main: string,
  root = 'lang="en"',
) => `<!doctype html><html ${root}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lab 3</title>
  <link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script></head><body><ubc-app name="Lab reports"><h1>Lab 3</h1>${main}</ubc-app></body></html>`

const test = base.extend<{ lab: Lab }>({
  lab: async ({ page }, use) => {
    let html = ''
    const server = await startUploads({
      routes: {
        'GET /lab': ({ send }) => send(200, html),
        'GET /next': ({ send }) => send(200, '<!doctype html><title>Next</title><h1>Next</h1>'),
      },
    })
    await use({
      ...server,
      open: async (now) => {
        html = now
        await page.goto(`${server.url}/lab`)
        await extrasReady(page)
        await settle(page)
      },
    })
    await server.close()
  },
})

const type = (name: string) =>
  name.endsWith('.txt') ? 'text/plain' : name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg'
const file = (name: string, size = 100) => ({ name, mimeType: type(name), buffer: Buffer.alloc(size, 'x') })
const send = (page: Page) => page.getByRole('button', { name: 'Send files' }).click()

/** Brings a page to a state. `failed` and `sending` also have a stored file, a waiting one and a refused one. */
async function show(
  page: Page,
  lab: Lab,
  layout: Layout,
  state: State,
  {
    photo = 'photo.jpg',
    second = 'second.jpg',
    wrong = 'notes.txt',
    stored = ['report.pdf', 'IMG_4127.jpg'],
  }: Names = {},
  root?: string,
) {
  await lab.open(whole(form(layout, state === 'empty' ? [] : stored), root))
  if (state === 'empty' || state === 'stored') return
  if (state === 'failed') lab.next('cut')
  else lab.slow(200_000)
  await page
    .locator('input[name="photo"]')
    .setInputFiles([file(photo, state === 'sending' ? 8_000_000 : 100), file(second), file(wrong)])
  await send(page)
  await expect(page.locator(`ubc-upload [data-state="${state}"]`)).toHaveCount(1)
  // The browser gives 1 MB to the computer at once, and that is 12%. After that, the bar is between its ends for a long time.
  if (state === 'sending')
    await expect
      .poll(() =>
        page
          .locator('ubc-upload')
          .evaluate((el) => el.shadowRoot!.querySelector<HTMLProgressElement>('li progress:not([hidden])')?.value ?? 0),
      )
      .toBeGreaterThanOrEqual(12)
}
/** The layout "line" with its list open. */
async function openList(page: Page) {
  const more = page.locator('ubc-upload details')
  if (!(await more.isVisible()) || (await more.evaluate((el: HTMLDetailsElement) => el.open))) return
  await more.locator('summary').click()
  await settle(page)
}

/** What is cut in the element, or on top of other words: words outside the window, their button, or a box that hides what is outside it. */
const cut = (page: Page) =>
  page.locator('ubc-upload').evaluate((host) => {
    const found: string[] = []
    const all: { node: Node; box: DOMRect }[] = []
    const up = (el: Element): Element | null =>
      el.assignedSlot ?? el.parentElement ?? (el.getRootNode() as ShadowRoot).host ?? null
    const read = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        const parent = node.parentElement!
        if (!node.textContent!.trim() || !parent.checkVisibility() || parent.closest('.voice')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        for (const box of range.getClientRects()) {
          if (box.width < 1) continue
          all.push({ node, box })
          const what = `${node.textContent!.trim().slice(0, 30)}: ${Math.round(box.left)} to ${Math.round(box.right)}`
          if (box.left < 0 || box.right > document.documentElement.clientWidth)
            found.push(`outside the window, ${what}`)
          for (let each: Element | null = parent; each && each !== document.body; each = up(each)) {
            const { overflowX, overflowY, clipPath } = getComputedStyle(each)
            if (
              !each.matches('button, summary') &&
              overflowX === 'visible' &&
              overflowY === 'visible' &&
              clipPath === 'none'
            )
              continue
            const { left, right, top, bottom } = each.getBoundingClientRect()
            if (box.left < left - 1 || box.right > right + 1 || box.top < top - 1 || box.bottom > bottom + 1)
              found.push(`outside its <${each.localName}>, ${what}`)
          }
        }
      }
    }
    read(host)
    read(host.shadowRoot!)
    // The box of a line of words is higher than the letters, so a quarter on each side does not count.
    const inner = ({ top, bottom, height }: DOMRect) => [top + height / 4, bottom - height / 4] as const
    for (const [at, a] of all.entries())
      for (const b of all.slice(at + 1)) {
        const [[aTop, aBottom], [bTop, bBottom]] = [inner(a.box), inner(b.box)]
        if (
          a.node !== b.node &&
          a.box.left < b.box.right - 1 &&
          b.box.left < a.box.right - 1 &&
          aTop < bBottom &&
          bTop < aBottom
        )
          found.push(
            `on top of each other: ${a.node.textContent!.trim().slice(0, 30)}, ${b.node.textContent!.trim().slice(0, 30)}`,
          )
      }
    return found
  })

/** The text spacing of WCAG 1.4.12, also inside each element. */
const space = (page: Page) =>
  page.evaluate(() => {
    const css =
      '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }'
    const add = (root: Document | ShadowRoot) => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet]
      for (const el of root.querySelectorAll('*')) if (el.shadowRoot) add(el.shadowRoot)
    }
    add(document)
  })

const isIn = (page: Page, name: string) => page.context().browser()!.browserType().name() === name
/** In Safari, Tab goes to buttons only with a setting of the Mac. With the Option key it always does. */
const tab = (page: Page) => (isIn(page, 'webkit') ? 'Alt+Tab' : 'Tab')

/**
 * The part with the focus: its words, and what is wrong with how it shows. No words when the page itself has it.
 * `isWhole`: all of it is in the window. Else a part of it is enough, as in 2.4.11.
 */
const focused = (page: Page, isWhole: boolean) =>
  page.evaluate((isWhole) => {
    let at = document.activeElement
    while (at?.shadowRoot?.activeElement) at = at.shadowRoot.activeElement
    if (!at || at === document.body || at === document.documentElement) return { words: '', wrong: '' }
    const { left, right, top, bottom } = at.getBoundingClientRect()
    const [x, y] = [(left + right) / 2, (Math.max(top, 0) + Math.min(bottom, innerHeight)) / 2]
    let over: Element | null = document.elementFromPoint(x, y)
    while (over?.shadowRoot) {
      const inside: Element | null = over.shadowRoot.elementFromPoint(x, y)
      if (!inside || inside === over) break
      over = inside
    }
    const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(at)
    // In our element the ring is in sight too. A button of the page has the place that the browser gives it, in whole pixels.
    const ring = at.getRootNode() instanceof ShadowRoot ? parseFloat(outlineWidth) + parseFloat(outlineOffset) : -1
    const isOut = isWhole ? top < ring || bottom > innerHeight - ring : bottom < 12 || top > innerHeight - 12
    const wrong =
      isOut || left < ring || right > innerWidth - ring
        ? `outside the window: ${top} to ${bottom}`
        : !at.contains(over)
          ? `behind ${over?.outerHTML.slice(0, 80)}`
          : outlineStyle === 'none' || parseFloat(outlineWidth) < 2
            ? 'no ring'
            : ''
    return { words: at.textContent.replace(/\s+/g, ' ').trim(), wrong }
  }, isWhole)
/** Firefox does not scroll to a part when some of it is in the window. So all of it is only asked there after the element itself moved something. */
const inSight = async (page: Page, isWhole = !isIn(page, 'firefox')) => {
  await settle(page)
  const { words, wrong } = await focused(page, isWhole)
  expect(wrong, words).toBe('')
  return words
}
/** Presses Tab until the focus is on the part with these words. At each stop the focus is in sight. */
const tabTo = async (page: Page, words: string) => {
  const stops: string[] = []
  for (let at = 0; at < 40; at++) {
    await page.keyboard.press(tab(page))
    const now = await inSight(page)
    if (now === words) return
    stops.push(now)
  }
  throw new Error(`Tab never comes to "${words}". It comes to: ${stops.join(', ')}`)
}

/** The colours on the screen at some places of a part, each from 0 to 1. */
const pixels = async (page: Page, part: Locator, places: [number, number][]) => {
  await part.scrollIntoViewIfNeeded()
  const clip = (await part.boundingBox())!
  const picture = (await page.screenshot({ clip })).toString('base64')
  return page.evaluate(
    async ({ picture, places }) => {
      const bitmap = await createImageBitmap(
        new Blob([Uint8Array.from(atob(picture), (each) => each.charCodeAt(0))], { type: 'image/png' }),
      )
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!
      canvas.drawImage(bitmap, 0, 0)
      return places.map(
        ([x, y]) =>
          `rgb(${[...canvas.getImageData(Math.floor(x * bitmap.width), Math.floor(y * bitmap.height), 1, 1).data].slice(0, 3).join()})`,
      )
    },
    { picture, places },
  )
}
/** What fills a bar or a sheet, and the rest of it. */
const fillOf = async (page: Page, layout: Layout) => {
  const parts = page.locator('ubc-upload')
  if (layout === 'sheets')
    return pixels(page, parts.locator('[data-state="sending"] .paper'), [
      [0.9, 0.93],
      [0.3, 0.1],
    ])
  return pixels(
    page,
    layout === 'line'
      ? parts.locator('.bars progress:not(.not)').nth(2)
      : parts.locator('[data-state="sending"] progress'),
    [
      [0.02, 0.5],
      [0.98, 0.5],
    ],
  )
}

/** Each colour of words, and each edge that a person must see, with what is behind it. The background of a part is that of the first part around it that has one. */
const colours = (page: Page) =>
  page.locator('ubc-upload').evaluate((host) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (...all: string[]) => {
      canvas.clearRect(0, 0, 1, 1)
      for (const color of all) {
        canvas.fillStyle = color
        canvas.fillRect(0, 0, 1, 1)
      }
      return [...canvas.getImageData(0, 0, 1, 1).data]
    }
    const rgb = (...all: string[]) =>
      `rgb(${paint(...all)
        .slice(0, 3)
        .join()})`
    const up = (el: Element): Element | null =>
      el.assignedSlot ?? el.parentElement ?? (el.getRootNode() as ShadowRoot).host ?? null
    const behind = (el: Element | null): string => {
      for (; el; el = up(el)) {
        const { backgroundColor } = getComputedStyle(el)
        if (paint(backgroundColor)[3]) return rgb(behind(up(el)), backgroundColor)
      }
      return 'rgb(255,255,255)'
    }
    const found = { words: [] as [string, string, string][], edges: [] as [string, string, string][] }
    const read = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const [node, parent] = [walker.currentNode, walker.currentNode.parentElement!]
        if (
          !node.textContent!.trim() ||
          !parent.checkVisibility() ||
          parent.closest('.voice, [aria-disabled], :disabled')
        )
          continue
        found.words.push([
          node.textContent!.trim(),
          rgb(behind(parent), getComputedStyle(parent).color),
          behind(parent),
        ])
      }
    }
    read(host)
    read(host.shadowRoot!)
    const isSeen = (el: Element) => el.getClientRects().length > 0 && el.checkVisibility()
    for (const el of host.shadowRoot!.querySelectorAll('[part="choose"], [part="drop"], progress')) {
      const { borderTopColor, borderTopWidth } = getComputedStyle(el)
      if (!isSeen(el) || (el.matches('[part="drop"]') && !el.closest('.sheets, .line'))) continue
      if (!parseFloat(borderTopWidth)) found.edges.push([`${el.localName} has no edge`, 'rgb(0,0,0)', 'rgb(0,0,0)'])
      for (const [where, back] of [
        ['around', behind(up(el))],
        ['inside', behind(el)],
      ] as const)
        found.edges.push([`the edge of ${el.localName}, ${where}`, rgb(back, borderTopColor), back])
    }
    for (const el of host.shadowRoot!.querySelectorAll('.sheets .paper')) {
      const [edge, inside, fill] = [
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el, '::before').backgroundColor,
        getComputedStyle(el.querySelector('i')!).backgroundColor,
      ]
      found.edges.push(
        ['a sheet, around', rgb(edge), behind(up(el))],
        ['a sheet, inside', rgb(edge), rgb(inside)],
        ['what fills a sheet', rgb(fill), rgb(inside)],
      )
    }
    return found
  })

const long = 'Group-7-sea-ice-thickness-measurements-and-calculations-week-3-final-checked.pdf'
const longNames: Names = {
  photo: long.replace('.pdf', '.jpg'),
  second: 'IMG_4127 (2) from the second day on the ice.jpg',
  wrong: `${'z'.repeat(120)}.txt`,
  stored: [`1-${long}`, 'قياسات الجليد البحري.pdf'],
}

for (const layout of layouts)
  test.describe(layout, () => {
    test('axe reports nothing, in light and dark', async ({ page, lab }) => {
      for (const state of states) {
        await show(page, lab, layout, state)
        for (const isOpen of layout === 'line' && state !== 'empty' ? [false, true] : [false]) {
          if (isOpen) await openList(page)
          for (const colorScheme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme })
            expect(await axe(page), `${state}, ${colorScheme}, ${isOpen}`).toEqual([])
          }
        }
      }
    })

    test('a keyboard alone: choose, remove, try again, open the list, hand in; the focus is always in sight', async ({
      page,
      lab,
    }) => {
      await page.setViewportSize({ width: 390, height: 420 })
      await lab.open(whole(form(layout, ['report.pdf'])))
      lab.stored.push({ id: '0', name: 'report.pdf', bytes: Buffer.from('a'), person: 'nobody' })
      const chooser = page.waitForEvent('filechooser')
      await tabTo(page, `${layout === 'line' ? 'Add' : 'Choose more files'} Photos of your work`)
      await page.keyboard.press('Enter')
      await (await chooser).setFiles([file('photo.jpg'), file('second.jpg'), file('notes.txt')])
      await expect(page.locator('ubc-upload [part="file"]')).toHaveCount(4)
      await inSight(page, true)

      if (layout === 'line') {
        await tabTo(page, '4 files')
        await page.keyboard.press('Enter')
        await expect(page.getByRole('button', { name: 'Remove report.pdf' })).toBeVisible()
        expect(await inSight(page)).toBe('4 files')
      }
      await tabTo(page, 'Remove notes.txt')
      await page.keyboard.press('Space')
      await expect(page.locator('ubc-upload [part="file"]')).toHaveCount(3)
      expect(await inSight(page)).not.toBe('')
      await tabTo(page, 'Remove report.pdf') // the server has this one
      await page.keyboard.press('Enter')
      await expect(page.locator('ubc-upload [part="file"]')).toHaveCount(2)
      expect(await inSight(page)).toBe('Remove photo.jpg')
      expect(lab.stored).toEqual([])

      lab.next('cut')
      await tabTo(page, 'Send files')
      await page.keyboard.press('Enter')
      await expect(page.getByRole('button', { name: 'Try again photo.jpg' })).toBeFocused()
      await inSight(page)
      lab.slow(60)
      // The lines are drawn again at this press. Safari scrolled the page to its top then.
      await page.evaluate(() => {
        const before = scrollY
        addEventListener(
          'click',
          () =>
            setTimeout(() => {
              if (before > 0 && scrollY === 0) document.body.dataset.top = ''
            }),
          { once: true },
        )
      })
      await page.keyboard.press('Enter')
      await expect(page.locator('ubc-upload [data-state="sending"]')).toHaveCount(1)
      expect(await inSight(page)).toBe('Try again photo.jpg')
      await expect(page.locator('body'), 'the page did not go to its top').not.toHaveAttribute('data-top')
      lab.slow()
      await page.waitForURL('**/next')
      expect(lab.stored.map(({ name }) => name)).toEqual(['photo.jpg', 'second.jpg'])
    })

    test('each target is 44 px high; at 320 px and with text of 200% nothing is cut or scrolls sideways', async ({
      page,
      lab,
    }) => {
      for (const state of states) {
        await page.setViewportSize({ width: 320, height: 640 })
        await adjust(page, '').catch(() => {}) // there is no page yet
        await show(page, lab, layout, state, longNames)
        for (const isOpen of layout === 'line' && state !== 'empty' ? [false, true] : [false]) {
          if (isOpen) await openList(page)
          for (const css of ['', ':root { font-size: 200% }'])
            for (const width of [320, 390, 768, 1280]) {
              await adjust(page, css)
              await page.setViewportSize({ width, height: 800 })
              await settle(page)
              const what = `${state}, ${width} px, ${css}`
              expect.soft(await sideways(page), what).toBe(0)
              expect.soft(await tooSmall(page), what).toEqual([])
              expect.soft(await cut(page), what).toEqual([])
            }
          await adjust(page, '')
        }
      }
    })

    test('the text spacing of 1.4.12 cuts nothing', async ({ page, lab }) => {
      for (const state of states) {
        await show(page, lab, layout, state, longNames)
        await openList(page)
        await space(page)
        for (const width of [320, 768, 1280]) {
          await page.setViewportSize({ width, height: 800 })
          await settle(page)
          expect.soft(await sideways(page), `${state}, ${width}`).toBe(0)
          expect.soft(await cut(page), `${state}, ${width}`).toEqual([])
        }
      }
    })

    test('words are 4.5 to 1; edges, sheets and bars 3 to 1, in the themes too', async ({ page, lab }) => {
      test.setTimeout(60_000)
      const looks = [
        '',
        ...themes.map((name) => readFileSync(new URL(`../examples/themes/${name}.css`, import.meta.url), 'utf8')),
      ]
      for (const state of states) {
        await show(page, lab, layout, state)
        await openList(page)
        for (const [at, css] of looks.entries())
          for (const colorScheme of ['light', 'dark'] as const) {
            await page.emulateMedia({ colorScheme })
            await adjust(page, css)
            await settle(page)
            const what = `${state}, ${colorScheme}, ${themes[at - 1] ?? 'default'}`
            const { words, edges } = await colours(page)
            expect(words.length, what).toBeGreaterThan(2)
            expect(edges.length, what).toBeGreaterThan(0)
            expect
              .soft(
                words.filter(([, front, back]) => contrast(front, back) < 4.5),
                what,
              )
              .toEqual([])
            expect
              .soft(
                edges.filter(([, front, back]) => contrast(front, back) < 3),
                what,
              )
              .toEqual([])
            if (state === 'sending') {
              const [fill, rest] = await fillOf(page, layout)
              expect.soft(contrast(fill!, rest!), `${what}: ${fill} on ${rest}`).toBeGreaterThanOrEqual(3)
            }
          }
      }
    })

    test('forced colours: each state has words, and the bar and the sheet have an edge', async ({ page, lab }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      for (const state of ['stored', 'failed', 'sending'] as const) {
        await show(page, lab, layout, state)
        await openList(page)
        const words = await page
          .locator('ubc-upload [part="file"]')
          .evaluateAll((all) =>
            all.map((each) => [
              (each as HTMLElement).dataset.state,
              (each.querySelector('.state b') as HTMLElement).innerText.replace(/\d+/, '1'),
            ]),
          )
        const said: Record<string, string> = {
          stored: 'Stored',
          ready: 'Not sent yet',
          sending: 'Sending, 1%',
          refused: 'Not stored.',
          failed: 'Not stored.',
        }
        for (const [state, text] of words) expect(text).toBe(said[state!])
        const edges = await page.locator('ubc-upload').evaluate((el) =>
          [...el.shadowRoot!.querySelectorAll('progress, .sheets .paper')]
            .filter((part) => part.getClientRects().length)
            .map((part) => {
              const { borderTopStyle, borderTopWidth, clipPath } = getComputedStyle(part)
              return [borderTopStyle === 'none' ? '' : parseFloat(borderTopWidth) >= 1, clipPath]
            }),
        )
        if (layout === 'sheets' || state === 'sending') expect(edges.length).toBeGreaterThan(0)
        expect(edges.filter(([hasEdge, clip]) => !hasEdge || clip !== 'none')).toEqual([])
      }
      const [fill, rest] = await fillOf(page, layout)
      expect(contrast(fill!, rest!), `${fill} on ${rest}`).toBeGreaterThanOrEqual(3)
      await page.locator('ubc-upload [part="choose"]').last().focus()
      await page.keyboard.press(`Shift+${tab(page)}`)
      await page.keyboard.press(tab(page)) // the ring is for a person with a keyboard
      await expect(page.locator('ubc-upload [part="choose"]').last()).toBeFocused()
      expect(
        await page
          .locator('ubc-upload [part="choose"]')
          .last()
          .evaluate((el) => getComputedStyle(el).outlineStyle),
      ).toBe('solid')
    })

    test('less motion: the bar jumps', async ({ page, lab }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await show(page, lab, layout, 'sending')
      await openList(page)
      expect(
        await page.locator('ubc-upload').evaluate((el) =>
          [...el.shadowRoot!.querySelectorAll('*')].flatMap((part) =>
            [undefined, '::before', '::after', '::-webkit-progress-value', '::-moz-progress-bar']
              .filter((pseudo) => {
                const { transitionDuration, animationName, scrollBehavior } = getComputedStyle(part, pseudo)
                return (
                  /[1-9]/.test(transitionDuration) || !/^(none)?$/.test(animationName) || scrollBehavior === 'smooth'
                )
              })
              .map((pseudo) => `${part.className}${pseudo ?? ''}`),
          ),
        ),
      ).toEqual([])
      // A script cannot read the style of what fills a bar, so this reads the rules.
      expect(
        await page.locator('ubc-upload').evaluate((el) => {
          const read = (rules: CSSRuleList): string[] =>
            [...rules].flatMap((rule) => [
              ...('style' in rule && /(transition|animation)[\w-]*:/.test((rule as CSSStyleRule).style.cssText)
                ? [rule.cssText]
                : []),
              ...('cssRules' in rule ? read(rule.cssRules as CSSRuleList) : []),
            ])
          const root = el.shadowRoot!
          const sheets = [...root.adoptedStyleSheets, ...root.styleSheets]
          return sheets.length ? sheets.flatMap((sheet) => read(sheet.cssRules)) : ['no sheet was read']
        }),
      ).toEqual([])
      // A bar with no value moves for ever.
      expect(
        await page
          .locator('ubc-upload progress')
          .evaluateAll((all) => all.filter((bar) => (bar as HTMLProgressElement).position < 0).length),
      ).toBe(0)
      expect(await page.locator('ubc-upload').evaluate((el) => el.shadowRoot!.getAnimations().length)).toBe(0)
    })

    test('each bar has the name of its file; each Remove and Try again names its file', async ({ page, lab }) => {
      for (const state of ['failed', 'sending'] as const) {
        await show(page, lab, layout, state)
        if (state === 'sending' && layout === 'line')
          await expect(page.locator('ubc-upload [part="summary"]')).toContainText(/Sending photo\.jpg, \d+%/) // the list is closed
        await openList(page)
        const files = page.locator('ubc-upload').getByRole('listitem')
        await expect(files).toHaveCount(5)
        for (const [at, name] of ['report.pdf', 'IMG_4127.jpg', 'photo.jpg', 'second.jpg', 'notes.txt'].entries()) {
          await expect(files.nth(at).getByText(name, { exact: true }).first()).toBeVisible()
          await expect(files.nth(at).getByRole('button', { name: `Remove ${name}`, exact: true })).toHaveCount(1)
          await expect(page.getByRole('button', { name: `Remove ${name}`, exact: true })).toHaveCount(1)
        }
        await expect(page.getByRole('button', { name: /^Try again/ })).toHaveCount(state === 'failed' ? 1 : 0)
        if (state === 'failed') {
          for (const what of ['Try again', 'Remove'])
            await expect(
              page.getByRole('button', { name: `${what} photo.jpg`, exact: true }),
            ).toHaveAccessibleDescription(/^Not stored\. The connection is slow or lost/)
          await expect(page.getByRole('progressbar')).toHaveCount(0)
        } else {
          // In "sheets" a sheet fills, and only the words say how much.
          await expect(files.nth(2)).toContainText(/Sending, \d+%/)
          await expect(page.getByRole('progressbar')).toHaveCount(layout === 'sheets' ? 0 : 1)
          if (layout !== 'sheets')
            await expect(files.nth(2).getByRole('progressbar', { name: 'photo.jpg', exact: true })).toHaveCount(1)
        }
      }
    })

    test('a page in Arabic, right to left: our words are English, and the names keep their direction', async ({
      page,
      lab,
    }) => {
      // A sign at the end goes to the wrong side when a name has the direction of the page.
      const names: Names = { photo: 'Ice 3!', second: 'بحر 3!', wrong: 'Lab (3).txt', stored: ['ثلج 3.pdf', 'Lab 3!'] }
      const shown = [names.photo!, names.second!, names.wrong!, ...names.stored!]
      // At the end, a page from left to right that sends a file with an Arabic name.
      for (const [state, isArabic] of [...states.map((state) => [state, true] as const), ['sending', false] as const]) {
        if (isArabic) await show(page, lab, layout, state, names, 'lang="ar" dir="rtl"')
        else {
          await page.goto('about:blank')
          await show(page, lab, layout, state, { ...names, photo: names.second!, second: names.photo! }, 'lang="ku"')
        }
        for (const isOpen of layout === 'line' && state !== 'empty' ? [false, true] : [false]) {
          if (isOpen) await openList(page)
          const found = await page.locator('ubc-upload').evaluate((el, shown) => {
            const wrong: string[] = []
            /** The letters from left to right, on each line. */
            const order = (node: Node) =>
              [...node.textContent!]
                .map((letter, at) => {
                  const range = document.createRange()
                  range.setStart(node, at)
                  range.setEnd(node, at + 1)
                  const { left, right, top } = range.getBoundingClientRect()
                  return { letter, x: (left + right) / 2, y: Math.round(top / 8) }
                })
                .sort((a, b) => a.y - b.y || a.x - b.x)
                .map(({ letter }) => letter)
                .join('')
            const walker = document.createTreeWalker(el.shadowRoot!, NodeFilter.SHOW_TEXT)
            let count = 0
            while (walker.nextNode()) {
              const [node, parent] = [walker.currentNode, walker.currentNode.parentElement!]
              const text = node.textContent!.trim()
              if (!/\p{L}/u.test(text) || parent.closest('style, .paper') || /^(, )?[\d.]+ (MB|KB)$/.test(text))
                continue
              const isName = shown.includes(text)
              const isOurs = !isName && !text.startsWith('Photos of') && !text.startsWith('Your report')
              const lang = parent.closest('[lang]')?.getAttribute('lang') ?? 'the page'
              if (isOurs !== (lang === 'en')) wrong.push(`${text} has lang="${lang}"`)
              if (!isName || parent.closest('.voice') || !parent.checkVisibility()) continue
              count++
              const reference = document.body.appendChild(
                Object.assign(document.createElement('div'), { dir: 'auto', textContent: node.textContent }),
              )
              if (order(node) !== order(reference.firstChild!))
                wrong.push(`${text} shows as ${order(node)}, not ${order(reference.firstChild!)}`)
              reference.remove()
            }
            return { wrong, count }
          }, shown)
          expect.soft(found.wrong, `${state}, ${isArabic}, ${isOpen}`).toEqual([])
          if (state !== 'empty') expect(found.count, state).toBeGreaterThan(0)
          for (const width of [1280, 320]) {
            await page.setViewportSize({ width, height: 800 })
            await settle(page)
            expect.soft(await sideways(page), `${state}, ${width}`).toBe(0)
            expect.soft(await cut(page), `${state}, ${width}`).toEqual([])
          }
          await page.setViewportSize({ width: 1280, height: 800 })
        }
      }
    })
  })

for (const path of globSync('examples/upload/*.html', { cwd: new URL('../', import.meta.url).pathname }).sort())
  test(`the page does not jump when the script comes, within 2 px, ${path}`, async ({ page }) => {
    for (const width of [1440, 390]) {
      const room = async (script: boolean) => {
        await visit(page, path, width, 900, script)
        expect(await page.locator('ubc-upload').evaluate((el) => el.matches(':defined'))).toBe(script)
        // The part after it is what jumps.
        return page
          .locator('ubc-upload')
          .evaluate((el) => el.nextElementSibling!.getBoundingClientRect().top - el.getBoundingClientRect().top)
      }
      const before = await room(false)
      expect.soft(Math.abs((await room(true)) - before), `${width} px, before: ${before}`).toBeLessThanOrEqual(2)
    }
  })
