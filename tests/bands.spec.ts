// Bands: parts of the content of ubc-app that run from edge to edge.
import { globSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { themeSource } from '../scripts/theme.ts'
import { adjust, contrast, pageScroll, settle, spacing, visit, wcag, words } from './look.ts'
import { open } from './open.ts'

const [top, side, aside, main, plain] = ['top', 'side', 'aside', 'main', 'plain'].map(
  (name) => `tests/bands/${name}.html`,
) as [string, string, string, string, string]
const widths = [320, 390, 768, 1280, 1920]
const deep = ':root { --ubc-band-background: #002145; --ubc-band-text: #fff }'
const pale = ':root { --ubc-band-background: #ffd24a; --ubc-band-text: #1c1c1c }'

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
})
test.afterEach(() => expect(said.filter((each) => !/ERR_FAILED|ubc\.js|due to access control/.test(each))).toEqual([]))

const resize = async (page: Page, width: number, height = 900) => {
  await page.setViewportSize({ width, height })
  await settle(page)
}
/** Each band and the area that it must fill: from the column of links, if there is one, to the edge of the window without its scrollbar. */
const seen = (page: Page) =>
  page.evaluate(() => {
    const inside = (selector: string) =>
      document.querySelector('ubc-app')?.shadowRoot?.querySelector(selector)?.getBoundingClientRect()
    const nav = document.querySelector('ubc-app')?.matches(':state(column)') ? inside('nav') : undefined
    const width = document.documentElement.clientWidth
    const rtl = document.documentElement.dir === 'rtl'
    const start = (el: Element) => {
      const range = document.createRange()
      range.selectNodeContents(el)
      const box = range.getBoundingClientRect()
      return rtl ? box.right : box.left
    }
    const box = (id: string) => {
      const { left, right, top, bottom } = document.getElementById(id)!.getBoundingClientRect()
      return { left, right, top, bottom }
    }
    return {
      area: rtl ? [0, nav?.left ?? width] : [nav?.right ?? 0, width],
      bands: ['first', 'wide', 'ours', 'last'].map(box),
      column: start(document.querySelector('#words')!),
      words: ['first', 'ours', 'last'].map((id) => start(document.querySelector(`#${id} :is(h1, h2, p)`)!)),
      wide: start(document.querySelector('#wide h2')!),
      header: inside('header')?.bottom,
      footer: inside('footer')?.top,
      content: inside('.content'),
      sideways: document.documentElement.scrollWidth - width,
      bar: innerWidth - width,
    }
  })
const near = (a: number, b: number, what: string) => expect(Math.abs(a - b), `${what}: ${a} and ${b}`).toBeLessThan(0.6)
/** Both edges, the words, the first and the last band. */
const check = async (page: Page, what: string) => {
  const now = await seen(page)
  for (const { left, right } of now.bands) {
    near(left, now.area[0]!, `${what}, left`)
    near(right, now.area[1]!, `${what}, right`)
  }
  for (const each of now.words) near(each, now.column, `${what}, words`)
  const rtl = await page.evaluate(() => document.documentElement.dir === 'rtl')
  near(
    rtl ? now.area[1]! - now.wide : now.wide - now.area[0]!,
    await page.evaluate(() => 1.25 * parseFloat(getComputedStyle(document.documentElement).fontSize)),
    `${what}, wide`,
  )
  near(now.bands[0]!.top, now.header!, `${what}, first`)
  near(now.bands[1]!.bottom, now.bands[2]!.top, `${what}, two bands touch`)
  near(now.bands[3]!.bottom, now.footer!, `${what}, last`)
  expect(now.sideways, what).toBe(0)
  return now
}

for (const path of [top, side, main])
  test.describe(path, () => {
    test('a band reaches both edges, its words start where the column starts, and nothing scrolls sideways', async ({
      page,
    }) => {
      await visit(page, path)
      for (const dir of ['ltr', 'rtl'])
        for (const css of ['', ':root { font-size: 200% }', spacing, ':root { --ubc-page-width: 40rem }']) {
          await page.evaluate((value) => {
            document.documentElement.dir = value
          }, dir)
          await adjust(page, css)
          for (const width of widths) {
            await resize(page, width)
            await check(page, `${width} ${dir} ${css.slice(0, 40)}`)
          }
        }
    })
  })

test('a wide band with no inset lets a picture touch both edges', async ({ page }) => {
  await adjustOn(page, top, ':root { --ubc-band-inset: 0px }')
  for (const width of widths) {
    await resize(page, width)
    const box = (await page.locator('#wide h2').boundingBox())!
    near(box.x, 0, `${width}`)
    near(box.x + box.width, width, `${width}`)
    expect((await pageScroll(page))[0]).toBe(0)
  }
})

async function adjustOn(page: Page, path: string, css: string) {
  await visit(page, path)
  await adjust(page, css)
  await settle(page)
}

test('with an aside, a band stays inside the content', async ({ page }) => {
  await visit(page, aside)
  for (const width of widths) {
    await resize(page, width)
    const { bands, content, sideways } = await seen(page)
    for (const { left, right } of bands) {
      near(left, content!.left, `${width}`)
      near(right, content!.right, `${width}`)
    }
    near(bands[0]!.top, content!.top, `${width}`)
    near(bands[3]!.bottom, content!.bottom, `${width}`)
    expect(sideways).toBe(0)
  }
  // The aside goes and comes back while the page is open.
  await page.locator('[slot="aside"]').evaluate((el) => el.remove())
  await settle(page)
  await check(page, 'without the aside')
})

test('a hidden part, a script or a dialog at the start or the end changes nothing', async ({ page }) => {
  await visit(page, top)
  await page.evaluate(() => {
    const app = document.querySelector('ubc-app')!
    for (const put of ['prepend', 'append'] as const) {
      app[put](
        document.createElement('dialog'),
        Object.assign(document.createElement('p'), { hidden: true }),
        document.createElement('template'),
      )
    }
  })
  await settle(page)
  await check(page, 'hidden parts')
})

test('a hidden band is nobody’s neighbour: the first and last bands that show touch the header and the footer, and words keep their space', async ({
  page,
}) => {
  await visit(page, top)
  const band = (id: string, isHidden = false) =>
    `<section data-ubc-band id="${id}"${isHidden ? ' hidden' : ''}><p>${id}</p></section>`
  const put = async (html: string) => {
    await page.evaluate((html) => {
      document.body.innerHTML = `<ubc-app name="Quiz">${html}<p slot="footer">EOSC 340</p></ubc-app>`
    }, html)
    await settle(page)
    await settle(page)
    return page.evaluate(() => {
      const root = document.querySelector('ubc-app')!.shadowRoot
      const box = (el: Element | null) => {
        const { top, bottom } = el!.getBoundingClientRect()
        return { top, bottom }
      }
      return {
        header: box(root.querySelector('header')),
        footer: box(root.querySelector('footer')),
        parts: [...document.querySelectorAll('ubc-app > :not([slot], [hidden])')].map(box),
      }
    })
  }
  // One of three bands shows.
  for (const shown of [0, 1, 2]) {
    const { header, parts } = await put(['a', 'b', 'c'].map((id, i) => band(id, i !== shown)).join(''))
    near(parts[0]!.top, header.bottom, `${shown}, the header`)
    const plain = await put(band('a'))
    near(parts[0]!.bottom - parts[0]!.top, plain.parts[0]!.bottom - plain.parts[0]!.top, `${shown}, its height`)
    // On a page higher than the window, the last band touches the footer.
    await page.setViewportSize({ width: 1440, height: 200 })
    const low = await put(['a', 'b', 'c'].map((id, i) => band(id, i !== shown)).join(''))
    near(low.parts[0]!.bottom, low.footer.top, `${shown}, the footer of a low window`)
    await page.setViewportSize({ width: 1440, height: 900 })
  }
  // Two bands with one or two hidden parts between them still touch.
  for (const between of [band('b', true), band('b', true) + band('c', true), '<p hidden>Not now</p>']) {
    const { parts } = await put(band('a') + between + band('d'))
    near(parts[0]!.bottom, parts[1]!.top, between)
  }
  // Words keep their space to a band, with a hidden band between them or without it.
  const plain = await put(`<p>Words</p>${band('d')}<p>Words</p>`)
  const gap = ({ parts }: typeof plain) => [parts[1]!.top - parts[0]!.bottom, parts[2]!.top - parts[1]!.bottom]
  expect(gap(plain)[0]).toBeGreaterThan(20)
  expect(gap(await put(`<p>Words</p>${band('b', true)}${band('d')}${band('c', true)}<p>Words</p>`))).toEqual(gap(plain))
})

test('the dark band of the examples keeps the focus ring of our elements 3 to 1', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await visit(page, 'examples/app/bands.html')
  await page.evaluate(() => {
    document
      .querySelector('.deep')!
      .insertAdjacentHTML(
        'beforeend',
        '<ubc-writing name="why"><label>Why? <textarea name="why" autocomplete="off"></textarea></label></ubc-writing>',
      )
  })
  await settle(page)
  await page.keyboard.press('Shift')
  await page.locator('.deep textarea').focus()
  const [ring, back] = await page
    .locator('.deep textarea')
    .evaluate(
      (el) =>
        [getComputedStyle(el).outlineColor, getComputedStyle(el.closest('ubc-writing')!).backgroundColor] as const,
    )
  expect(contrast(ring, back)).toBeGreaterThanOrEqual(3)
})

/** After each frame in which the page changed its size, it looks whether a band is at both edges. The message comes after the browser
 * drew that frame, and before the app can draw the next one. So it sees what a person sees. */
const watch = async (page: Page) => {
  await page.evaluate(() => {
    const state = Object.assign(window, { wrong: [] as string[], looked: 0 })
    const look = () => {
      const app = document.querySelector('ubc-app')!
      const nav = app.matches(':state(column)') ? app.shadowRoot.querySelector('nav')!.getBoundingClientRect().right : 0
      const width = document.documentElement.clientWidth
      const { left, right } = document.querySelector('#first')!.getBoundingClientRect()
      state.looked++
      if (Math.abs(left - nav) > 0.6 || Math.abs(right - width) > 0.6 || document.documentElement.scrollWidth > width)
        state.wrong.push(`${innerWidth}/${width}: ${left} ${right}`)
    }
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = look
    new ResizeObserver(() => port2.postMessage(0)).observe(document.documentElement)
  })
  await settle(page) // the first look is over before the window changes
}
const watched = (page: Page) =>
  page.evaluate(() => {
    const { wrong, looked } = window as unknown as { wrong: string[]; looked: number }
    return { wrong, looked }
  })

for (const path of [top, side])
  test(`${path}: no frame is wrong while the window changes`, async ({ page }) => {
    await visit(page, path)
    await watch(page)
    for (let width = 1300; width > 320; width -= 70) await resize(page, width)
    for (let width = 330; width < 1500; width += 90) await resize(page, width)
    const { wrong, looked } = await watched(page)
    expect(looked).toBeGreaterThan(10)
    expect(wrong).toEqual([])
    await check(page, 'after')
  })

test('a scrollbar that takes room: at rest, when it comes and goes, and while the window changes', async ({
  playwright,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium can show a scrollbar that takes room in a test')
  const browser = await playwright.chromium.launch({
    ignoreDefaultArgs: ['--hide-scrollbars'],
    args: ['--disable-features=OverlayScrollbar'],
  })
  const page = await browser.newPage()
  page.on('pageerror', (error) => said.push(error.message))
  await page.addInitScript(() => addEventListener('error', (event) => console.log(`error: ${event.message}`)))
  page.on('console', (message) => said.push(message.text()))
  for (const path of [top, side]) {
    await visit(page, path)
    for (const width of widths) {
      await resize(page, width)
      expect((await check(page, `${path} ${width}`)).bar, 'the scrollbar takes room').toBeGreaterThan(5)
    }
    // A short page, that is exactly as high as the window or nearly so.
    await page.evaluate(() => {
      for (const each of document.querySelectorAll('#ours, #wide')) (each as HTMLElement).hidden = true
    })
    await resize(page, 1280, 1400)
    expect((await seen(page)).bar).toBe(0)
    await watch(page)
    const bars = new Set<number>()
    for (const [width, height] of [
      [1200, 1400],
      [1000, 1400],
      [900, 1400],
      [700, 1400],
      [1100, 1400],
      [1100, 500],
      [900, 500],
      [900, 1400],
      [1300, 1400],
    ] as const) {
      await resize(page, width, height)
      bars.add((await seen(page)).bar)
    }
    // Inside a band, so the app does not hear of it: only the scrollbar tells it.
    for (let i = 0; i < 4; i++) {
      await page.evaluate(
        (isLong) => {
          document.querySelector('#more-words')?.remove()
          if (isLong)
            document
              .querySelector('#last')!
              .insertAdjacentHTML('beforeend', `<div id="more-words">${'<p>More to read.</p>'.repeat(60)}</div>`)
        },
        i % 2 === 0,
      )
      await settle(page)
      bars.add((await seen(page)).bar)
    }
    // The column of links gets wider and narrower in a page that is exactly as high as the window.
    for (const css of [':root { --ubc-side-width: 22rem }', '']) {
      await adjust(page, css)
      await settle(page)
      const { area, bands, sideways, bar } = await seen(page)
      for (const { left, right } of [bands[0]!, bands[3]!]) {
        near(left, area[0]!, `${path} ${css}, left`)
        near(right, area[1]!, `${path} ${css}, right`)
      }
      expect([sideways, bar]).toEqual([0, 0])
    }
    expect((await watched(page)).wrong).toEqual([])
    expect(said).toEqual([])
    // A picture in a wide band needs the scrollbar only at the greater of two widths. No width is right, so the band can be a little
    // short, but it is the same after each update, and nothing scrolls sideways.
    await adjust(page, ':root { --ubc-band-inset: 0px } .tall { aspect-ratio: 2 } #wide { padding-block: 0 }')
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#wide')!.hidden = false
      document.querySelector('#wide')!.insertAdjacentHTML('beforeend', '<div class="tall"></div>')
    })
    await resize(page, 1300, 900)
    const height = await page.evaluate(() => document.documentElement.scrollHeight)
    let short = 0
    for (let less = -2; less < 14; less++) {
      await resize(page, 1300, height + less)
      const states = new Set<string>()
      for (let i = 0; i < 4; i++) {
        await page.locator('ubc-app').evaluate((app, name) => app.setAttribute('name', `Live poll ${name}`), i)
        await settle(page)
        const { bands, sideways } = await seen(page)
        expect(sideways, `${path} ${height + less}`).toBe(0)
        states.add(`${bands[1]!.left} ${bands[1]!.right}`)
        if (bands[1]!.right < 1299 && i === 0) short++
      }
      expect(states.size, `${path} ${height + less}`).toBe(1)
    }
    expect(short, 'the two widths were seen').toBeGreaterThan(0)
    expect(bars.size, 'windows with and without a scrollbar were seen').toBe(2)
    said = [] // while a page changes to such a picture, the browser can say once that the size changed again
  }
  await browser.close()
})

test('a fixed or sticky part of an app stays where it was', async ({ page }) => {
  for (const path of [top, side]) {
    await visit(page, path, 1280, 700)
    await adjust(
      page,
      '.fixed { position: fixed; inset: auto 0 0 auto; inline-size: 50px; block-size: 50px } .sticky { position: sticky; inset-block-start: 0 }',
    )
    await page.evaluate(() => {
      document.querySelector('#words')!.insertAdjacentHTML('afterend', '<i class="fixed" id="a"></i>')
      document.querySelector('#first')!.insertAdjacentHTML('beforeend', '<i class="fixed" id="b"></i>')
      document.querySelector('#words')!.className = 'sticky'
      scrollTo(0, 700)
    })
    await settle(page)
    for (const id of ['a', 'b'])
      expect(
        await page.locator(`#${id}`).evaluate((el) => {
          const { right, bottom } = el.getBoundingClientRect()
          return [document.documentElement.clientWidth - right, innerHeight - bottom]
        }),
        `${path} ${id}`,
      ).toEqual([0, 0])
    expect(await page.locator('#words').evaluate((el) => Math.round(el.getBoundingClientRect().top))).toBe(0)
    // An old browser gives such a part a container that changes both. So no part of the frame is one.
    expect(
      await page.evaluate(() => {
        const app = document.querySelector('ubc-app')!
        return [app, ...app.shadowRoot.querySelectorAll('*'), ...document.querySelectorAll('[data-ubc-band]')].filter(
          (el) => {
            const { containerType, transform, contain, filter } = getComputedStyle(el)
            return `${containerType} ${transform} ${contain} ${filter}` !== 'normal none none none'
          },
        ).length
      }),
    ).toBe(0)
  }
})

test('headings, words and links have the colour of the band', async ({ page }) => {
  await adjustOn(page, top, deep)
  for (const part of ['h1', 'p', 'a', 'label', '.quiet', '.quiet.danger'])
    expect(
      await page
        .locator(`#first ${part}`)
        .first()
        .evaluate((el) => getComputedStyle(el).color),
      part,
    ).toBe('rgb(255, 255, 255)')
  await adjust(page, `${deep} .mine { color: rgb(1, 2, 3) }`)
  await page.locator('#first a').evaluate((el) => {
    el.setAttribute('class', 'mine')
  })
  expect(await page.locator('#first a').evaluate((el) => getComputedStyle(el).color), 'a rule of an app wins').toBe(
    'rgb(1, 2, 3)',
  )
})

for (const [name, css] of [
  ['the defaults', ''],
  ['a dark band', deep],
  ['a yellow band', pale],
] as const)
  for (const colorScheme of ['light', 'dark'] as const) {
    test(`axe finds nothing with ${name}, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      for (const path of [top, plain]) {
        if (path === plain) await open(page, path)
        else await visit(page, path)
        await adjust(page, css)
        for (const width of [1280, 320]) {
          await resize(page, width)
          expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, `${path} ${width}`).toEqual([])
        }
      }
    })

    test(`the focus ring is 3 to 1 with ${name}, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await adjustOn(page, top, css)
      const real = (value: string) =>
        page.evaluate((v) => {
          const probe = document.querySelector('#first')!.appendChild(document.createElement('i'))
          probe.style.color = `var(${v})`
          const { color } = getComputedStyle(probe)
          probe.remove()
          return color
        }, value)
      const band = await page.locator('#first').evaluate((el) => getComputedStyle(el).backgroundColor)
      await page.keyboard.press('Shift') // so that focus() shows the ring
      for (const [part, behind] of [
        ['#first a', band],
        ['#first button', band],
        ['#first .quiet', band],
        ['#ours td a', await real('--ubc-color-page')],
        ['#ours ubc-message a', await real('--ubc-color-surface')],
      ] as const) {
        const ring = await page
          .locator(part)
          .first()
          .evaluate((el: HTMLElement) => {
            el.focus()
            const { outlineStyle, outlineColor } = getComputedStyle(el)
            return { outlineStyle, outlineColor }
          })
        expect(ring.outlineStyle, part).toBe('solid')
        expect(contrast(ring.outlineColor, behind), part).toBeGreaterThanOrEqual(3)
      }
    })
  }

test('the colours of a band do not reach past our elements, or into a part around it', async ({ page }) => {
  await adjustOn(page, top, deep)
  await page.locator('ubc-app').evaluate((app) => app.setAttribute('data-ubc-brand', ''))
  const color = (part: string) =>
    page
      .locator(part)
      .first()
      .evaluate((el) => getComputedStyle(el).color)
  expect(await color('#first a')).toBe('rgb(255, 255, 255)')
  expect(await color('#ours td a')).not.toBe('rgb(255, 255, 255)')
  expect(await color('#ours ubc-message a')).not.toBe('rgb(255, 255, 255)')
})

test('our elements and a table have the colour of the page behind them, and each element is in the two lists', async ({
  page,
}) => {
  await adjustOn(page, top, deep)
  for (const part of ['ubc-chart', 'ubc-cards', 'ubc-choice', 'ubc-writing', 'ubc-message', 'ubc-table', 'table'])
    expect(
      await page
        .locator(`#ours ${part}`)
        .first()
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      part,
    ).toBe('rgb(255, 255, 255)')
  const css = themeSource().split('/* The words of a band.')[1]!
  const tags = globSync('*.ts', { cwd: new URL('../src/elements/', import.meta.url) }).map(
    (file) => `ubc-${file.slice(0, -3)}`,
  )
  expect(tags.length).toBeGreaterThan(5)
  /** These are only in the second list. */
  const once: Record<string, string> = {
    'ubc-sources': 'it has a colour of its own',
    'ubc-cite': 'it stands in ubc-prose',
    'ubc-turn': 'it stands in ubc-chat',
    'ubc-formula': 'in a line, maths has the colour of its words. As a block it has the box: the next test looks at it',
  }
  // ubc-speak stands in ubc-writing, which is in both.
  // The second match of ubc-molecule and ubc-diagram is in the nested rule at the end, which gives them their box.
  for (const tag of tags.filter((each) => !['ubc-app', 'ubc-stage', 'ubc-speak'].includes(each)))
    expect(css.split(`${tag},`).length - 1, `${tag}: ${once[tag] ?? 'in both'}`).toBe(tag in once ? 1 : 2)
})

/** Maths, a molecule and a diagram on a band, and in another element there. */
const drawings = `
  <p id="line">The mean is <ubc-formula>x = 6.8</ubc-formula> hours.</p>
  <div id="blocks">
    <ubc-formula block number="2.1">\\color{red}{x} + 1</ubc-formula>
    <ubc-molecule name="Ethanol">CCO</ubc-molecule>
    <ubc-diagram name="A request">flowchart TD\n A[Start] --> B[End]</ubc-diagram>
  </div>
  <div id="inside">
    <ubc-message><ubc-formula block>x</ubc-formula><ubc-molecule name="Ethanol">CCO</ubc-molecule></ubc-message>
    <table><tr><td><ubc-diagram name="A request">flowchart TD\n A[Start] --> B[End]</ubc-diagram></td></tr></table>
  </div>
  <div id="bare">
    <label><input type="radio" name="one"> <ubc-molecule name="Ethanol" describe="An alcohol." brief>CCO</ubc-molecule></label>
    <button type="button">Choose <ubc-molecule name="Ethanol" describe="An alcohol." brief>CCO</ubc-molecule></button>
    <a href="#ethanol">Read about <ubc-molecule name="Ethanol" describe="An alcohol." brief>CCO</ubc-molecule></a>
  </div>
  <ubc-choice id="answers"><fieldset>
    <legend>Which one is ethanol?</legend>
    <label><input type="radio" name="two" value="1" checked> <ubc-molecule name="Ethanol" describe="An alcohol." brief>CCO</ubc-molecule></label>
    <label><input type="radio" name="two" value="2"> <ubc-molecule name="Methanol" describe="An alcohol." brief>CO</ubc-molecule></label>
  </fieldset></ubc-choice>`

for (const from of ['the browser', 'a server, with no script'] as const)
  test(`on a band, a block of maths, a molecule and a diagram have one box in the colour of the page, and maths in a line has none: from ${from}`, async ({
    page,
  }) => {
    const script = from === 'the browser'
    const { drawIn } = (await import(
      new URL('../dist/content-server/index.js', import.meta.url).href
    )) as typeof import('../src/content/index.ts')
    await visit(page, top, 1440, 900, script)
    await adjust(page, deep)
    await page.locator('#first').evaluate(
      async (band, html) => {
        const link = Object.assign(document.createElement('link'), {
          rel: 'stylesheet',
          href: '/ui/content/content.css',
        })
        await new Promise((done) => {
          link.onload = done
          document.head.append(link)
        })
        band.insertAdjacentHTML('beforeend', html)
      },
      script ? drawings : await drawIn(drawings),
    )
    for (const tag of ['ubc-molecule', 'ubc-diagram'])
      await expect(page.locator(`#blocks ${tag} svg`).first()).toBeVisible()
    const looks = (part: string) =>
      page.locator(part).evaluateAll((all) => {
        const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
        return all.map((el) => {
          const { backgroundColor, boxShadow, color } = getComputedStyle(el)
          // The looks mix the colour of the words, and the browser gives a mix as oklab(). One dot of it is in RGB.
          pen.fillStyle = color
          pen.fillRect(0, 0, 1, 1)
          const [red, green, blue] = pen.getImageData(0, 0, 1, 1).data
          return [el.localName, backgroundColor, boxShadow !== 'none', `rgb(${red}, ${green}, ${blue})`]
        })
      })
    const [none, white] = ['rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)']
    expect(await looks('#line ubc-formula')).toEqual([['ubc-formula', none, false, white]])
    for (const [part, ground, shadow] of [
      ['#blocks > *', white, true],
      ['#inside :is(ubc-formula, ubc-molecule, ubc-diagram)', none, false],
    ] as const) {
      const all = await looks(part)
      expect(all.map((each) => each.slice(0, 3))).toEqual(
        ['ubc-formula', 'ubc-molecule', 'ubc-diagram'].map((tag) => [tag, ground, shadow]),
      )
      for (const [tag, , , color] of all) expect(contrast(String(color), white), String(tag)).toBeGreaterThan(4.5)
    }
    // In a label, a button or a link, a drawing is bare. A box would cover the words beside it.
    expect((await looks('#bare ubc-molecule')).map((each) => each.slice(0, 3))).toEqual(
      Array(3).fill(['ubc-molecule', none, false]),
    )
    // The checked answer has a ground of its own, and the drawing has the colour of its words.
    const [[, , , words]] = (await looks('#answers label:has(:checked)')) as [string[]]
    expect(await looks('#answers :checked ~ ubc-molecule')).toEqual([['ubc-molecule', none, false, words]])
    const letter = page.locator('#answers :checked ~ ubc-molecule .ubc-mol-letters text').first()
    const ink = await letter.evaluate((el) => [getComputedStyle(el).fill, getComputedStyle(el).color])
    expect(ink[0]).toBe(ink[1])
  })

test('a page with no band pays nothing, and a page scrolled sideways keeps its place', async ({ page }) => {
  await visit(page, 'examples/app/signed-in.html', 1000)
  await page.evaluate(() => {
    const wide = Object.assign(document.createElement('div'), { id: 'far', textContent: 'Far' })
    document.querySelector('ubc-app')!.append(wide)
  })
  await adjust(page, '#far { inline-size: 3000px }')
  await page.evaluate(() => {
    scrollTo(500, 0)
    const written = Object.assign(window, { written: [] as string[] }).written
    const { shadowRoot } = document.querySelector('ubc-app')!
    new MutationObserver((all) => {
      for (const { target } of all)
        written.push(`${(target as Element).className} ${(target as Element).getAttribute('style')}`)
    }).observe(shadowRoot, { subtree: true, attributeFilter: ['style'] })
  })
  await resize(page, 900)
  await resize(page, 1100)
  expect(await page.evaluate(() => scrollX)).toBe(500)
  expect(
    await page.evaluate(() => {
      const { shadowRoot } = document.querySelector('ubc-app')!
      return [
        shadowRoot.querySelector<HTMLElement>('.content')!.style.length,
        (window as unknown as { written: string[] }).written.filter((each) => /band|overflow|content|page/.test(each)),
      ]
    }),
  ).toEqual([0, []])
})

/** Where one band is, and its words, against the edges of the window and the words of the column. */
const one = (page: Page, id = 'late') =>
  page.evaluate((name) => {
    const range = document.createRange()
    range.selectNodeContents(document.querySelector(`#${name} p`)!)
    const { left, right, top } = document.getElementById(name)!.getBoundingClientRect()
    return {
      left,
      right,
      top,
      words: range.getBoundingClientRect().left,
      width: document.documentElement.clientWidth,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }
  }, id)

test('a band that arrives late reaches the edges: in the content, in a main, in a form and with a new attribute', async ({
  page,
}) => {
  const [start0, close] = ['<section data-ubc-band id="late"><p>Late</p>', '</section>']
  for (const [before, html] of [
    ['', start0 + close],
    ['', `<main>${start0}${close}</main>`],
    ['<main id="here"></main>', start0 + close],
  ] as const) {
    await visit(page, 'examples/app/signed-in.html', 1280)
    await page.evaluate(
      ([first, second]) => {
        const app = document.querySelector('ubc-app')!
        app.insertAdjacentHTML('beforeend', first!)
        return new Promise<void>((done) =>
          setTimeout(() => {
            ;(app.querySelector('#here') ?? app).insertAdjacentHTML('beforeend', second!)
            done()
          }, 100),
        )
      },
      [before, html],
    )
    await settle(page)
    const { left, right, words: start, width, sideways } = await one(page)
    expect([left, right, start, sideways], html).toEqual([0, width, 128, 0])
  }
  await visit(page, 'examples/app/signed-in.html', 1280)
  await page
    .locator('ubc-app')
    .evaluate((app) => app.insertAdjacentHTML('beforeend', '<section id="late"><p>Late</p></section>'))
  await settle(page)
  await page.locator('#late').evaluate((el) => el.setAttribute('data-ubc-band', ''))
  await settle(page)
  expect(await one(page)).toMatchObject({ left: 0, right: 1280, words: 128 })
  // In a form it is a plain box in the column, and there is space after it.
  await visit(page, 'examples/app/signed-in.html', 1280)
  await page
    .locator('ubc-app')
    .evaluate((app) =>
      app.insertAdjacentHTML(
        'beforeend',
        '<form><section data-ubc-band id="late"><p>Late</p></section></form><div id="after">After</div>',
      ),
    )
  await settle(page)
  expect(await one(page)).toMatchObject({ left: 128, right: 1152, words: 148 })
  const [box, after] = [(await page.locator('#late').boundingBox())!, (await page.locator('#after').boundingBox())!]
  near(after.y - box.y - box.height, 40, 'the space after it')
})

test('an own margin moves a band up and down, and never its sides or its words', async ({ page }) => {
  for (const path of [top, side, main])
    for (const css of ['.mine { margin: 2rem 0 }', '.mine { margin: 2rem }', '.mine { margin: 2rem auto }']) {
      await visit(page, path)
      await page.evaluate(() => {
        for (const each of document.querySelectorAll('[data-ubc-band]')) each.className = 'mine'
      })
      await adjust(page, css)
      for (const width of widths) {
        await resize(page, width)
        const what = `${path} ${css} ${width}`
        const now = await seen(page)
        for (const { left, right } of now.bands) {
          near(left, now.area[0]!, what)
          near(right, now.area[1]!, what)
        }
        for (const each of now.words) near(each, now.column, what)
        expect(now.sideways, what).toBe(0)
        near(now.bands[0]!.top - now.header!, 2.5 * 16 + 32, `${what}, down`)
      }
    }
})

test('a wrapper with padding at one side, and a grid, never make the page scroll sideways', async ({ page }) => {
  for (const path of [top, side])
    for (const dir of ['ltr', 'rtl']) {
      await visit(page, path)
      await adjust(
        page,
        `${deep} .pad { padding-inline-start: 3rem } .grid { display: grid; grid-template-columns: 1fr 1fr }`,
      )
      await page.evaluate((value) => {
        document.documentElement.dir = value
        document.querySelector('#words')!.insertAdjacentHTML(
          'afterend',
          `<div class="pad"><section data-ubc-band id="late"><p>In a wrapper</p></section><section data-ubc-band="wide"><p>Wide</p></section></div>
          <div class="pad"><div class="grid"><div><section data-ubc-band><p>One</p></section></div><div><section data-ubc-band><p>Two</p></section></div></div></div>`,
        )
      }, dir)
      for (const width of widths) {
        await resize(page, width)
        expect((await one(page)).sideways, `${path} ${dir} ${width}`).toBe(0)
      }
      // The colour does not cover the column of links.
      if (path !== side) continue
      const nav = await page.locator('ubc-app nav').boundingBox()
      const [x, color] = await pixel(page, '#late', dir === 'ltr' ? nav!.x + nav!.width - 4 : nav!.x + 4)
      expect(color, `${dir}, at ${x}`).toEqual([230, 237, 245])
    }
})

test('a style, a link or a noscript before the first band changes nothing', async ({ page }) => {
  await visit(page, top)
  await page
    .locator('ubc-app')
    .evaluate((app) =>
      app.prepend(document.createElement('style'), document.createElement('link'), document.createElement('noscript')),
    )
  await settle(page)
  said = [] // the policy blocks the style, as it must
  await check(page, 'parts that do not show')
})

/** The colour at one place in the space above the words of a band. */
const pixel = async (page: Page, id: string, x: number): Promise<[number, number[]]> => {
  await page.locator(id).scrollIntoViewIfNeeded()
  const y = await page.locator(id).evaluate((el) => el.getBoundingClientRect().top + 8)
  return [x, (await colours(page, { x, y, width: 4, height: 1 }))[1]!]
}

/** The first, the middle and the last colour of a line of the window, or every one. */
const colours = async (page: Page, clip: { x: number; y: number; width: number; height: 1 }, all = false) => {
  const before = said.length
  const picture = (await page.screenshot({ clip })).toString('base64')
  said.splice(before) // Playwright adds a style for a picture, and WebKit reports that the policy blocks it
  return page.evaluate(
    async ([data, isAll]) => {
      const bitmap = await createImageBitmap(
        new Blob([Uint8Array.from(atob(data as string), (c) => c.charCodeAt(0))], { type: 'image/png' }),
      )
      const canvas = Object.assign(document.createElement('canvas'), { width: bitmap.width, height: 1 }).getContext(
        '2d',
        { willReadFrequently: true },
      )!
      canvas.drawImage(bitmap, 0, 0)
      return (isAll ? Array.from({ length: bitmap.width }, (_, x) => x) : [1, bitmap.width >> 1, bitmap.width - 2]).map(
        (x) => [...canvas.getImageData(x, 0, 1, 1).data.slice(0, 3)],
      )
    },
    [picture, all] as const,
  )
}
/** The colours at the left edge, in the middle and at the right edge of the space above the words of a band. */
const edges = async (page: Page, id: string, width: number) => {
  await page.locator(id).scrollIntoViewIfNeeded()
  const y = await page.locator(id).evaluate((el) => el.getBoundingClientRect().top + 8)
  return colours(page, { x: 0, y, width, height: 1 })
}

test('without the script, and on a page without ubc-app, a band is readable and reaches the edges', async ({
  page,
}) => {
  for (const [path, script] of [
    [top, false],
    [side, false],
    [aside, false],
    [main, false],
    [plain, true],
  ] as const)
    for (const dir of ['ltr', 'rtl']) {
      if (script) await open(page, path)
      else await visit(page, path, 1440, 900, false)
      await page.evaluate((value) => {
        document.documentElement.dir = value
      }, dir)
      await adjust(page, deep)
      for (const width of [1440, 320]) {
        await resize(page, width)
        const what = `${path} ${width} ${dir}`
        expect((await pageScroll(page))[0], what).toBe(0)
        // WebKit rounds the colour of a gradient to the next of the 256 steps.
        for (const id of ['#first', '#wide', '#last'])
          for (const color of await edges(page, id, width))
            expect(
              Math.max(...color.map((part, i) => Math.abs(part - [0, 33, 69][i]!))),
              `${what} ${id}: ${color}`,
            ).toBeLessThanOrEqual(1)
        expect(
          (await words(page)).filter(({ left, right }) => left < 8 || right > width - 8),
          what,
        ).toEqual([])
        const { words: starts, column } = await seen(page)
        for (const each of starts) near(each, column, what)
      }
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, path).toEqual([])
    }
})

test('paper has dark words and no wide parts, and forced colours have no picture of a colour', async ({
  page,
  browserName,
}) => {
  await adjustOn(page, top, '.x { --ubc-band-background: #002145; --ubc-band-text: #fff }')
  await page.locator('#first').evaluate((el) => {
    el.setAttribute('class', 'x')
  })
  await page.emulateMedia({ media: 'print' })
  await page.setViewportSize({ width: 700, height: 900 })
  const print = await page.locator('#first').evaluate((el) => {
    const { color, backgroundColor, marginLeft } = getComputedStyle(el)
    return {
      color,
      backgroundColor,
      marginLeft,
      quiet: getComputedStyle(el.querySelector('.quiet')!).color,
      link: getComputedStyle(el.querySelector('a')!).color,
      text: getComputedStyle(document.body).color,
    }
  })
  expect(print).toEqual({
    color: print.text,
    quiet: print.text,
    link: print.text,
    text: print.text,
    backgroundColor: 'rgba(0, 0, 0, 0)',
    marginLeft: '0px',
  })
  await adjust(page, '.x { padding-inline: 9px; color: white; background: rgb(1, 2, 3) }')
  expect(
    await page
      .locator('#first')
      .evaluate((el) => [
        getComputedStyle(el).paddingLeft,
        getComputedStyle(el).backgroundColor,
        getComputedStyle(el).color,
      ]),
    'its white words are dark on paper',
  ).toEqual(['9px', 'rgba(0, 0, 0, 0)', print.text])
  await page.emulateMedia({ media: 'screen' })
  if (browserName === 'webkit') return // Safari has no forced colours
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page, plain)
  expect(await page.locator('#first').evaluate((el) => getComputedStyle(el).borderImageSource)).toBe('none')
})

test('the two examples do not scroll sideways, also with 200% text, and their buttons are in line', async ({
  page,
}) => {
  for (const path of ['examples/app/bands.html', 'examples/app/run.html'])
    for (const css of ['', ':root { font-size: 200% }']) {
      await visit(page, path, 1280)
      await adjust(page, css)
      for (const width of widths) {
        await resize(page, width)
        expect((await pageScroll(page))[0], `${path} ${css} ${width}`).toBe(0)
      }
    }
  said = [] // with 200% text the bar of run.html has a second line, and says so
  await visit(page, 'examples/app/bands.html', 1280)
  const bottom = async (part: string) => {
    const box = (await page.locator(part).boundingBox())!
    return box.y + box.height
  }
  near(await bottom('.welcome input'), await bottom('.welcome button'), 'Join')
  await visit(page, 'examples/app/run.html', 1280)
  const last = (await page.locator('.next button').last().boundingBox())!
  near(last.x + last.width, 1152, 'the last button ends with the column')
})

test('two bands side by side, in a grid or a row, do not cover each other', async ({ page }) => {
  for (const path of [top, side])
    for (const dir of ['ltr', 'rtl'])
      for (const [tag, css] of [
        ['div', 'display: grid; grid-template-columns: 1fr 1fr'],
        ['form', 'display: flex'],
        ['form', 'display: grid; grid-template-columns: 1fr 1fr'],
      ] as const) {
        await visit(page, path, 1280)
        await adjust(page, `${deep} .cells { ${css} } .cells > * { flex: 1 }`)
        await page.evaluate(
          ([name, value]) => {
            document.documentElement.dir = value!
            document
              .querySelector('#words')!
              .insertAdjacentHTML(
                'afterend',
                `<${name} class="cells"><p id="plain">Plain</p><section data-ubc-band id="late"><p>One</p></section><section data-ubc-band id="right"><p>Two</p></section></${name}>`,
              )
          },
          [tag, dir],
        )
        await settle(page)
        // The colour that a band paints past its box is not a part of its box. So this looks at the sizes, and at what is painted.
        const boxes = await Promise.all(
          ['#plain', '#late', '#right'].map(async (id) => (await page.locator(id).boundingBox())!),
        )
        const what = `${path} ${dir} ${tag} ${css}`
        for (const [a, b] of [
          [0, 1],
          [1, 2],
        ] as const)
          expect(Math.max(boxes[a]!.x, boxes[b]!.x) + 0.6, what).toBeGreaterThanOrEqual(
            Math.min(boxes[a]!.x + boxes[a]!.width, boxes[b]!.x + boxes[b]!.width),
          )
        for (const id of ['#late', '#right'])
          expect(await page.locator(id).evaluate((el) => getComputedStyle(el).borderImageSource), what).toBe('none')
        // White words are on the first band, and the plain words are on the page.
        const seenWords = async (id: string) => {
          await page.locator(id).scrollIntoViewIfNeeded()
          const box = (await page.locator(id).boundingBox())!
          const found = new Set<string>()
          for (let y = Math.ceil(box.y); y < box.y + box.height; y += 3)
            for (const color of await colours(page, { x: box.x, y, width: Math.ceil(box.width), height: 1 }, true))
              found.add(color.join())
          return found
        }
        if (dir === 'ltr') {
          expect((await seenWords('#late p')).size, `${what}: the words of the first band show`).toBeGreaterThan(1)
          expect((await seenWords('#plain')).size, `${what}: the words beside it show`).toBeGreaterThan(1)
        }
        await settle(page)
      }
})

test('an open menu that is longer than the page keeps its place when the width changes', async ({ page }) => {
  for (const html of ['<p>Short</p>', '<section data-ubc-band><p>Short</p></section>']) {
    await visit(page, 'examples/app/many-links.html', 400, 300)
    await page.evaluate((content) => {
      const app = document.querySelector('ubc-app')!
      for (const each of [...app.children]) if (each.slot !== 'nav') each.remove()
      app.insertAdjacentHTML('beforeend', content)
    }, html)
    await settle(page)
    await page.locator('ubc-app').getByRole('button', { name: /Menu/ }).click()
    await page.evaluate(() => scrollTo(0, 9999))
    await settle(page)
    const before = await page.evaluate(() => scrollY)
    expect(before).toBeGreaterThan(100)
    for (const width of [420, 390, 400]) {
      await resize(page, width, 300)
      near(await page.evaluate(() => scrollY), before, `${html} ${width}`)
    }
  }
})
