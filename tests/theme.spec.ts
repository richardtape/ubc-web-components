import { spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { declared, documented, undefinedUses, uses } from './values.ts'

const root = new URL('../', import.meta.url).pathname
const read = (path: string) => (existsSync(root + path) ? readFileSync(root + path, 'utf8') : '')
const theme = read('src/theme.css')
const example = 'examples/theme/index.html'

const names = [
  ...['page', 'surface', 'text', 'muted', 'line', 'control', 'focus', 'action', 'on-action', 'good', 'warn', 'bad'].map((n) => `color-${n}`),
  'font',
  ...['s', 'm', 'l', 'xl', 'stage'].map((n) => `text-${n}`),
  ...[1, 2, 3, 4, 5, 6].map((n) => `space-${n}`),
  'radius',
].map((n) => `--ubc-${n}`)

/** Adds a sheet the way an app does. It goes before theme.css, so only the layer can make it win. */
const adjust = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [sheet]
  }, css)

const style = (page: Page, selector: string, property: string) =>
  page.locator(selector).first().evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('the named values', () => {
  test('theme.css declares each base value and no other', () => {
    expect([...new Set(declared(theme))].sort()).toEqual([...names].sort())
  })

  test('every value used anywhere is defined', () => {
    const base = new Set(names)
    // The check itself must find a value that nothing defines, at any depth.
    expect(undefinedUses('a{color:var(--ubc-x);top:var(--ubc-y, calc(1px + var(--ubc-z)));left:var(--ubc-w, var(--ubc-radius))}', base))
      .toEqual(['--ubc-x', '--ubc-z'])
    const files = ['src/**/*.{css,ts}', 'scripts/*.ts', 'examples/**/*.{css,html}'].flatMap((g) => globSync(g, { cwd: root }))
    expect(files).toContain('src/theme.css')
    for (const file of files) expect(undefinedUses(read(file), base), file).toEqual([])
  })

  test('every part value is in the list, and has the same fallback wherever it is read', () => {
    const list = documented(theme)
    expect(list.size).toBeGreaterThan(0)
    for (const file of ['src/**/*.{css,ts}', 'scripts/*.ts'].flatMap((g) => globSync(g, { cwd: root })))
      for (const { name, fallback } of uses(read(file)))
        if (!names.includes(name)) expect(fallback, `${name} in ${file}`).toBe(list.get(name))
  })

  test('an ordinary rule in an app wins, whatever the order', async ({ page }) => {
    await open(page, example)
    await page.evaluate(() => {
      const sheet = [...document.styleSheets].find((s) => s.href?.endsWith('theme.css'))!
      const rules = [...sheet.cssRules]
      if (!rules.every((rule) => rule instanceof CSSLayerBlockRule && rule.name === 'ubc')) throw new Error('a rule is outside @layer ubc')
    })
    await adjust(page, ':where(button) { background-color: rgb(1, 2, 3) }')
    expect(await style(page, 'button', 'background-color')).toBe('rgb(1, 2, 3)')
  })

  test('one line changes a base value everywhere', async ({ page }) => {
    await open(page, example)
    await adjust(page, ':root { --ubc-color-action: rgb(1, 2, 3); --ubc-radius: 9px }')
    expect(await style(page, 'button', 'background-color')).toBe('rgb(1, 2, 3)')
    expect(await style(page, 'main a, p a', 'color')).toBe('rgb(1, 2, 3)')
    for (const each of ['button', 'input[type=text]', 'dialog']) expect(await style(page, each, 'border-top-left-radius'), each).toBe('9px')
  })

  test('a part value changes only its part', async ({ page }) => {
    await open(page, example)
    const before = await style(page, 'button', 'border-top-left-radius')
    await adjust(page, ':root { --ubc-control-edge: rgb(1, 2, 3); --ubc-heading-weight: 400 }')
    expect(await style(page, 'input[type=text]', 'border-top-color')).toBe('rgb(1, 2, 3)')
    expect(await style(page, 'h1', 'font-weight')).toBe('400')
    expect(await style(page, 'button', 'border-top-left-radius')).toBe(before)
    expect(await style(page, 'button', 'background-color')).not.toBe('rgb(1, 2, 3)')
  })

  test('one part of a light page can be dark', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await open(page, example)
    const light = await style(page, 'button', 'background-color')
    await adjust(page, 'form { color-scheme: dark }')
    const inside = await style(page, 'form button', 'background-color')
    expect(inside).not.toBe(light)
    await page.emulateMedia({ colorScheme: 'dark' })
    expect(await style(page, 'form button', 'background-color')).toBe(inside)
  })
})

for (const scheme of ['light', 'dark'] as const)
  test.describe(`a page of plain HTML, ${scheme}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme })
      await open(page, example)
    })

    test('axe finds nothing, with the dialog closed and open', async ({ page }) => {
      const check = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect((await check()).violations).toEqual([])
      await page.locator('dialog').evaluate((d: HTMLDialogElement) => d.showModal())
      expect((await check()).violations).toEqual([])
    })

    test('the parts take their colours from the named values', async ({ page }) => {
      const real = (value: string) =>
        page.evaluate((v) => {
          const probe = document.body.appendChild(document.createElement('i'))
          probe.style.color = `var(--ubc-color-${v})`
          const color = getComputedStyle(probe).color
          probe.remove()
          return color
        }, value)
      for (const [selector, property, value] of [
        ['body', 'background-color', 'page'],
        ['body', 'color', 'text'],
        ['input[type=text]', 'border-top-color', 'control'],
        ['select', 'border-top-color', 'control'],
        ['textarea', 'border-top-color', 'control'],
        ['input[type=radio]:not(:checked)', 'border-top-color', 'control'],
        ['input[type=radio]:checked', 'border-top-color', 'action'],
        ['input[type=checkbox]:checked', 'background-color', 'action'],
        ['button', 'background-color', 'action'],
        ['button', 'color', 'on-action'],
        ['button.quiet', 'border-top-color', 'control'],
        ['button.danger', 'background-color', 'bad'],
      ] as const)
        expect(await style(page, selector, property), `${selector} ${property}`).toBe(await real(value))
    })
  })

test.describe('a page of plain HTML', () => {
  test('the example has each bare element, and no style or script of its own', async ({ page }) => {
    const problems: string[] = []
    page.on('console', (message) => problems.push(message.text()))
    await open(page, example)
    for (const each of ['h1', 'h2', 'h3', 'p', 'a[href]', 'button', 'button.quiet', 'button.danger', 'input', 'select', 'textarea', 'fieldset', 'table', 'dialog'])
      expect(await page.locator(each).count(), each).toBeGreaterThan(0)
    expect(await page.locator('[style], style, script').count()).toBe(0)
    expect(problems).toEqual([])
  })

  test('it fits 320 px, also with the text spacing of WCAG 1.4.12', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, example)
    expect(await sideways(page)).toBe(0)
    await adjust(page, `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
      p { margin-block-end: 2em !important }`)
    expect(await sideways(page)).toBe(0)
    const cut = await page.locator('button:visible, h1, h2, h3, p, label, legend, td, th, a').evaluateAll((all) =>
      all.filter((el) => el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)).map((el) => el.outerHTML))
    expect(cut).toEqual([])
  })

  test('it holds 2,000 characters with no space in them', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, example)
    for (const each of ['h1', 'h2', 'h3', 'p', 'a', 'button', 'label', 'legend', 'option', 'caption', 'th', 'td']) {
      const was = await page.locator(each).first().evaluate((el) => {
        const html = el.innerHTML
        el.prepend('w'.repeat(2000))
        return html
      })
      expect(await sideways(page), each).toBe(0)
      await page.locator(each).first().evaluate((el, html) => { el.innerHTML = html }, was)
    }
    await page.locator('dialog').evaluate((d: HTMLDialogElement) => {
      d.querySelector('p')!.textContent = 'w'.repeat(2000)
      d.showModal()
    })
    expect(await page.locator('dialog').evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(0)
    expect(await sideways(page)).toBe(0)
  })

  test('a person who sets larger text gets larger text', async ({ page }) => {
    await open(page, example)
    const sizes = () => Promise.all(['p', 'h2', 'input[type=text]', 'button'].map(async (s) => parseFloat(await style(page, s, 'font-size'))))
    const before = await sizes()
    await adjust(page, ':root { font-size: 200% }')
    expect(await sizes()).toEqual(before.map((size) => size * 2))
    await page.setViewportSize({ width: 640, height: 900 })
    expect(await sideways(page)).toBe(0)
  })

  test('each thing to press is at least 44 px high', async ({ page }) => {
    await open(page, example)
    const small = await page.locator('button, select, textarea, input:not([type=radio], [type=checkbox]), label:has(input[type=radio], input[type=checkbox])')
      .evaluateAll((all) => {
        document.querySelector('dialog')!.showModal()
        return all.filter((el) => el.getBoundingClientRect().height < 44).map((el) => el.outerHTML)
      })
    expect(small).toEqual([])
  })

  test('the keyboard focus is always visible', async ({ page }) => {
    await open(page, example)
    await page.keyboard.press('Tab')
    const all = page.locator('a[href], button:visible, input:visible, select, textarea')
    for (let i = 0; i < (await all.count()); i++) {
      const ring = await all.nth(i).evaluate((el: HTMLElement) => {
        el.focus()
        const { outlineStyle, outlineWidth } = getComputedStyle(el)
        return `${outlineStyle} ${outlineWidth}`
      })
      expect(ring, await all.nth(i).evaluate((el) => el.outerHTML)).toBe('solid 3px')
    }
  })
})

test('in forced colours the browser draws the controls, so their state stays visible', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await open(page, example)
  for (const each of ['select', 'input[type=radio]', 'input[type=checkbox]']) expect(await style(page, each, 'appearance'), each).toBe('auto')
})

test('each state of a checkbox looks different', async ({ page }) => {
  await open(page, example)
  const box = page.locator('input[type=checkbox]')
  const looks = new Set<string>()
  for (const state of ['on', 'off', 'partly']) {
    await box.evaluate((el: HTMLInputElement, s) => { el.checked = s === 'on'; el.indeterminate = s === 'partly' }, state)
    looks.add((await box.screenshot()).toString('base64'))
  }
  expect(looks.size).toBe(3)
})

test.describe('check-theme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the command chooses its own browser')

  const check = (...args: string[]) => {
    const run = spawnSync(process.execPath, ['scripts/check-theme.ts', ...args], { cwd: root, encoding: 'utf8' })
    return { code: run.status, out: run.stdout, err: run.stderr }
  }
  const sheet = (css: string) => {
    const path = test.info().outputPath(`sheet-${Math.random().toString(36).slice(2)}.css`)
    writeFileSync(path, css)
    return path
  }

  test('ours passes in light and in dark', () => {
    const { code, out } = check()
    expect(out).toMatch(/passes in light and in dark/)
    expect(code).toBe(0)
  })

  test('pale yellow on white fails, and the pair is named', () => {
    const { code, out } = check(sheet(':root { --ubc-color-text: #ffffa0; --ubc-color-page: #ffffff }'))
    expect(code).toBe(1)
    expect(out).toMatch(/light: .*--ubc-color-text #ffffa0 on --ubc-color-page #ffffff is 1\.0\d to 1.*4\.5 to 1/)
  })

  test('it reports every pair that fails, only in the scheme where it fails', () => {
    const { code, out } = check(sheet(':root { --ubc-color-muted: light-dark(#bbbbbb, #ffffff) }'))
    expect(code).toBe(1)
    expect(out).toContain('--ubc-color-muted #bbbbbb on --ubc-color-page')
    expect(out).toContain('--ubc-color-muted #bbbbbb on --ubc-color-surface')
    expect(out).not.toContain('dark:')
  })

  test('control edges, the focus ring and a bar need 3 to 1', () => {
    const { code, out } = check(sheet(`:root { --ubc-color-control: light-dark(#949494, #8aa5c4); --ubc-color-focus: #dddddd; --ubc-chart-bar: #e6edf5 }`))
    expect(code).toBe(1)
    expect(out).toMatch(/--ubc-color-focus #dddddd on --ubc-color-page #ffffff is 1\.35 to 1.*3 to 1/)
    const chosen = check(sheet(':root { --ubc-control-background: light-dark(#0055b7, #8cc2ff) }'))
    expect(chosen.out).toContain('--ubc-color-action #0055b7 on --ubc-control-background #0055b7')
    expect(out).toMatch(/--ubc-chart-bar #e6edf5 on --ubc-chart-track #ffffff .*3 to 1/)
    expect(out).not.toContain('--ubc-color-control #949494 on --ubc-color-page') // 3.03 to 1
  })

  test('a part value is checked as well as a base value', () => {
    const { code, out } = check(sheet(':root { --ubc-header-background: #777777; --ubc-header-text: #888888 }'))
    expect(code).toBe(1)
    expect(out).toContain('--ubc-header-text #888888 on --ubc-header-background #777777')
  })

  test('words are checked against a bar only where the bar is behind them', () => {
    const strong = ':root { --ubc-chart-bar: var(--ubc-color-action); --ubc-chart-track: #d5dde7;'
    const dark = '--ubc-color-page: #ffffff; --ubc-color-surface: #e6edf5; color-scheme: light;'
    expect(check(sheet(`${strong} ${dark} }`)).out).toContain('on --ubc-chart-bar #0055b7')
    const line = check(sheet(`${strong} ${dark} --ubc-chart-bar-size: 0.5rem; --ubc-chart-bar-room: 0.75rem }`))
    expect(line.out).not.toContain('FAIL')
    expect(line.code).toBe(0)
  })

  test('a transparent value is checked against what is behind it', () => {
    const { out } = check(sheet(':root { --ubc-choice-background: transparent; --ubc-choice-chosen-background: transparent; --ubc-choice-chosen-text: #ffffa0 }'))
    expect(out).toContain('--ubc-choice-chosen-text #ffffa0 on --ubc-choice-chosen-background #ffffff')
    expect(out).not.toContain('on --ubc-choice-background')
  })

  test('sheets apply in order, and the last one wins', () => {
    const bad = sheet(':root { --ubc-color-text: #ffffa0 }')
    const good = sheet(':root { --ubc-color-text: light-dark(#000000, #ffffff) }')
    expect(check(bad, good).code).toBe(0)
    expect(check(good, bad).code).toBe(1)
  })

  test('a value that is not a colour fails by name', () => {
    const { code, out } = check(sheet(':root { --ubc-color-action: bleu }'))
    expect(code).toBe(1)
    expect(out).toMatch(/--ubc-color-action.*bleu.*not a colour/)
  })

  test('a sheet that is not there is a plain error', () => {
    const { code, err } = check('no-such.css')
    expect(code).toBe(2)
    expect(err).toContain('no-such.css')
    expect(err).not.toContain('    at ')
  })
})
