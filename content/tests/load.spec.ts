import { readFileSync, readdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { problem, type Kind } from '../../src/content/safe.ts'
import { open } from './open.ts'

const { diagram, formula, molecule }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

const dist = new URL('./dist/content/', import.meta.url)
const drawFiles = (asked: string[]) => asked.filter((each) => /\/draw-/.test(each))
const renderers = (asked: string[]) => asked.filter((each) => /\/(formula|molecule|diagram)-/.test(each))
/** Blocks the files that match until the test calls the function that it returns. */
const blockUntil = (path: string) => {
  let isBroken = true
  return {
    block: { test: (each: string) => isBroken && each.includes(path) } as RegExp,
    repair: () => {
      isBroken = false
    },
  }
}
/** The words of the message, and the source when it shows after them. */
const shown = (page: Page, tag: string) =>
  page
    .locator(tag)
    .first()
    .evaluate((element) => {
      const words = element.shadowRoot!.querySelector<HTMLElement>('.ubc-problem')
      const slot = element.shadowRoot!.querySelector('slot')!
      const isAfter = !!words && !!(words.compareDocumentPosition(slot) & Node.DOCUMENT_POSITION_FOLLOWING)
      return (words?.checkVisibility() ? words.textContent : '') + (isAfter && !slot.hidden ? element.textContent : '')
    })

test('a page with only drawings of the server asks for no draw file and no renderer', async ({ page }) => {
  const { asked, said } = await open(
    page,
    `<p>${await formula('x^2')}</p>${await molecule('CCO', { name: 'Ethanol' })}${await diagram('A', { name: 'One step' })}`,
  )
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  await page.waitForTimeout(200)
  expect([...drawFiles(asked), ...renderers(asked)]).toEqual([])
  expect(said).toEqual([])
})

test('ten elements ask for the draw file once, together with their renderer', async ({ page }) => {
  const { asked } = await open(page, '<p><ubc-formula>x</ubc-formula></p>'.repeat(10))
  await expect(page.locator('ubc-formula math')).toHaveCount(10)
  expect(drawFiles(asked)).toHaveLength(1)
  expect(renderers(asked)).toHaveLength(1)
})

test('no renderer waits for the draw file, also of a second kind', async ({ page }) => {
  const { asked } = await open(page, '<p>Words</p>')
  let release = () => {}
  const held = new Promise<void>((done) => {
    release = done
  })
  await page.route('**/draw-*.js', async (route) => {
    await held
    await route.fallback()
  })
  await page.locator('main').evaluate((main) => {
    main.innerHTML = '<ubc-formula>x</ubc-formula><ubc-molecule name="n">C</ubc-molecule>'
  })
  await expect.poll(() => renderers(asked).length).toBe(2)
  release()
  await expect(page.locator('math')).toHaveText('x')
})

test('when the draw file does not load, the source stays, with a message', async ({ page }) => {
  const bad = '&lt;img src=x onerror=window.ran=true&gt;'
  const { said, errors } = await open(
    page,
    `<ubc-diagram name="n">A--&gt;B</ubc-diagram><p><ubc-formula>x^2</ubc-formula></p><ubc-formula block>y</ubc-formula><ubc-molecule name="n">${bad}</ubc-molecule>`,
    { block: /\/draw-/ },
  )
  await expect(page.locator('.ubc-problem')).toHaveCount(4)
  expect(await shown(page, 'ubc-diagram')).toBe(
    'We could not draw this diagram. The part that draws it did not load. Here is what was written: A-->B',
  )
  // The words are a copy of those in safe.ts, for all kinds.
  const words = (kind: Kind, source: string, isInLine: boolean) =>
    problem(kind, source, 'the part that draws it did not load', { isInLine })
      .replace(/<[^>]*>/g, '')
      .replace(/&(lt|gt);/g, (_, code) => (code === 'lt' ? '<' : '>'))
  expect(await shown(page, 'ubc-diagram')).toBe(words('diagram', 'A-->B', false))
  expect(await shown(page, 'ubc-molecule')).toBe(
    words('molecule', bad.replaceAll('&lt;', '<').replaceAll('&gt;', '>'), false),
  )
  expect(await shown(page, 'ubc-formula')).toBe(words('formula', 'x^2', true))
  expect(await shown(page, 'ubc-formula[block]')).toBe(words('formula', 'y', false))
  expect(await page.evaluate(() => 'ran' in window)).toBe(false)
  expect(await page.locator('img').count()).toBe(0)
  expect(errors).toEqual([])
  expect(said.filter((each) => !/404|draw-/.test(each))).toEqual([])
})

test('the event says that the draw file did not load', async ({ page }) => {
  await open(page, '<p>Words</p>', { block: /\/draw-/ })
  expect(
    await page.evaluate(
      () =>
        new Promise((done) => {
          const all: unknown[] = []
          document.addEventListener('ubc-drawn', (event) => all.push((event as CustomEvent).detail))
          document.addEventListener('ubc-refit', () => done(all))
          document.querySelector('main')!.innerHTML = '<ubc-diagram name="n">A</ubc-diagram>'
        }),
    ),
  ).toEqual([{ ok: false, message: 'The part that draws it did not load.' }])
})

for (const path of ['/draw-', '/diagram-'])
  test(`after ${path} did not load, a later try works`, async ({ page }) => {
    const { block, repair } = blockUntil(path)
    const { errors } = await open(page, '<ubc-diagram name="n">A</ubc-diagram>', { block })
    await expect(page.locator('.ubc-problem')).toBeVisible()
    repair()
    await page.locator('ubc-diagram').evaluate((element: Drawn) => {
      element.source = 'B'
    })
    await expect(page.locator('ubc-diagram svg')).toHaveText('B')
    await expect(page.locator('.ubc-problem')).toHaveCount(0)
    expect(errors).toEqual([])
  })

test('after the draw file did not load, the same element with the same source tries again', async ({ page }) => {
  const { block, repair } = blockUntil('/draw-')
  await open(page, '<ubc-diagram name="n">A</ubc-diagram>', { block })
  await expect(page.locator('.ubc-problem')).toBeVisible()
  repair()
  await page.locator('ubc-diagram').evaluate((element) => element.parentNode!.append(element))
  await expect(page.locator('ubc-diagram svg')).toHaveText('A')
})

/** Adds an iframe of the same origin, and moves the first formula into it. It makes one when the page has none. */
const move = (page: Page, source?: string) =>
  page.evaluate(async (source) => {
    const frame = document.createElement('iframe')
    const isLoaded = new Promise((done) => frame.addEventListener('load', done, { once: true }))
    frame.srcdoc = '<main></main>'
    document.body.append(frame)
    await isLoaded
    const element = (document.querySelector('ubc-formula') ??
      Object.assign(document.createElement('ubc-formula'), { textContent: 'x' })) as Drawn
    frame.contentDocument!.querySelector('main')!.append(element)
    if (source) element.source = source
  }, source)
/** What the formula in the iframe shows, and whether the rules of its renderer are there. */
const inFrame = (page: Page) =>
  page.evaluate(() => {
    const element = document.querySelector('iframe')!.contentDocument!.querySelector('ubc-formula')!
    const math = element.shadowRoot!.querySelector('math')
    return {
      math: math?.textContent,
      hasRules:
        !!math && element.ownerDocument.defaultView!.getComputedStyle(math).fontFamily.includes('STIX Two Math'),
      faces: element.ownerDocument.fonts.size,
    }
  })

/** The script adds content.css to the iframe, which has none, and content.css has a face of the font too. Without it, `faces` counts only what the drawing brought. */
const withoutStyles = { block: /content\.css/ }

for (const [name, source, math] of [
  ['and gets a new source', 'y', 'y'],
  ['and keeps its source', undefined, 'x'],
] as const)
  test(`a drawing that moves to another document ${name}`, async ({ page }) => {
    const { errors } = await open(page, '<ubc-formula>x</ubc-formula>', withoutStyles)
    await expect(page.locator('math')).toHaveText('x')
    await move(page, source)
    await expect.poll(() => inFrame(page)).toEqual({ math, hasRules: true, faces: 1 })
    expect(errors).toEqual([])
  })

test('an element that moves to another document before its first drawing', async ({ page }) => {
  const { errors } = await open(page, '<p>Words</p>', withoutStyles)
  await move(page)
  await expect.poll(() => inFrame(page)).toEqual({ math: 'x', hasRules: true, faces: 1 })
  expect(errors).toEqual([])
})

test('a drawing that moves to an iframe without content.css gets it there, once', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>')
  await expect(page.locator('math')).toHaveText('x')
  await move(page)
  const stylesInFrame = () =>
    page.evaluate(() => {
      const frame = document.querySelector('iframe')!.contentDocument!
      return {
        links: [...frame.querySelectorAll('link')].map((link) => new URL(link.href).pathname),
        mark: getComputedStyle(frame.documentElement).getPropertyValue('--_ubc-content').trim(),
      }
    })
  await expect.poll(stylesInFrame).toEqual({ links: ['/ui/content/content.css'], mark: '1' })
})

test('a sheet or a font that fails does not stop a drawing', async ({ page }) => {
  const { errors } = await open(page, '<ubc-formula></ubc-formula>', { block: /content\.css/ })
  await page.locator('ubc-formula').evaluate((element: Drawn) => {
    CSSStyleSheet.prototype.replaceSync = () => {
      throw new Error('no sheet')
    }
    window.FontFace = class {
      constructor() {
        throw new Error('no font')
      }
    } as never
    element.source = 'x'
  })
  await expect(page.locator('math')).toHaveText('x')
  await expect(page.locator('.ubc-problem')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('after any error, the new source shows with a message, and not the old drawing', async ({ page }) => {
  const { errors } = await open(page, '<ubc-formula block>x</ubc-formula>')
  await expect(page.locator('math')).toHaveText('x')
  await page.evaluate(() =>
    document.addEventListener('ubc-drawn', (event) => Object.assign(window, { detail: (event as CustomEvent).detail })),
  )
  await page.locator('ubc-formula').evaluate((element: Drawn) => {
    DOMParser.prototype.parseFromString = () => {
      throw new Error('no parser')
    }
    element.source = 'y'
  })
  await expect(page.locator('.ubc-problem')).toBeVisible()
  await expect(page.locator('math')).toHaveCount(0)
  // Each part did load, so it says the same as `draw` for a renderer that throws.
  expect(await shown(page, 'ubc-formula')).toBe(
    'We could not read this maths. It has a mistake. Here is what was written: y',
  )
  expect(await page.evaluate(() => (window as unknown as { detail: unknown }).detail)).toEqual({
    ok: false,
    message: 'It has a mistake.',
  })
  expect(errors).toEqual([])
})

test('content.js names the draw file with its hash, and holds none of it', () => {
  const [file, ...others] = readdirSync(dist).filter((each) => each.startsWith('draw-'))
  expect(others).toEqual([])
  expect(file).toMatch(/^draw-[0-9A-Z]{8}\.js$/)
  const script = readFileSync(new URL('content.js', dist), 'utf8')
  expect(script).toContain(file)
  expect(script).not.toContain('mprescripts')
  expect(readFileSync(new URL('../index.js', dist), 'utf8')).not.toContain(file)
})
