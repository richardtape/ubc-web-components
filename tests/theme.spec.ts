import { spawnSync } from 'node:child_process'
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { themeSource, themeValues } from '../scripts/theme.ts'
import { declared, documented, undefinedUses, uses, withoutLooks } from './values.ts'

const root = new URL('../', import.meta.url).pathname
const read = (path: string) => (existsSync(root + path) ? readFileSync(root + path, 'utf8') : '')
const theme = themeSource()
const example = 'examples/theme/index.html'

const names = [
  ...[
    'brand',
    'page',
    'surface',
    'text',
    'muted',
    'line',
    'control',
    'focus',
    'action',
    'on-action',
    'good',
    'warn',
    'bad',
  ].map((n) => `color-${n}`),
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
  page
    .locator(selector)
    .first()
    .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)

const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

test.describe('the named values', () => {
  test('theme.css declares each base value and no other', () => {
    // A name that begins with --_ is for one rule and the elements inside it. An app does not read it or set it.
    expect(
      [...new Set(declared(theme))].filter((name) => !name.startsWith('--_')).sort(),
      'theme.css sets only the base values. Read any other one with a fallback, and put it in the list of src/theme/values.txt',
    ).toEqual([...names].sort())
  })

  test('every value used anywhere is defined', () => {
    const base = new Set(names)
    // The check itself must find a value that nothing defines, at any depth.
    expect(
      undefinedUses(
        'a{color:var(--ubc-x);top:var(--ubc-y, calc(1px + var(--ubc-z)));left:var(--ubc-w, var(--ubc-radius))}',
        base,
      ),
    ).toEqual(['--ubc-x', '--ubc-z'])
    const files = ['src/**/*.{css,ts}', 'scripts/*.ts', 'examples/**/*.{css,html}'].flatMap((g) =>
      globSync(g, { cwd: root }),
    )
    expect(files).toContain('src/theme/base.css')
    // src/content/ makes some names from parts, so its rules count as they are built.
    const all = [...files.filter((file) => !file.startsWith('src/content/')), 'dist/content/content.css']
    for (const file of all) expect(undefinedUses(read(file), base), file).toEqual([])
  })

  test('every part value is in the list, and has the same fallback wherever it is read', () => {
    const list = documented(themeValues())
    expect(list.size).toBeGreaterThan(0)
    // A layout can have a fallback of its own, when the list says so. Then each of its rules reads the value with that one.
    const own = [...themeValues().matchAll(/^\s*(--ubc-[\w-]+) \| .* In layout="(\w+)" the fallback is (.+)\.$/gm)].map(
      ([, name, layout, fallback]) => ({ name, layout, fallback }),
    )
    const rest = theme.replace(/^ *ubc-choice\[layout="(\w+)"\][^{}]*\{[^{}]*\}/gm, (rule, layout) => {
      for (const { name, fallback } of uses(rule))
        if (!names.includes(name))
          expect(fallback, `${name} in ${layout}`).toBe(
            own.find((each) => each.name === name && each.layout === layout)?.fallback ?? list.get(name),
          )
      return ''
    })
    expect(rest).not.toBe(theme)
    // The header has two defaults: the list gives the first, and says the one for a phone.
    // The files of src/theme/ count as the joined text without the rules of a layout, so they are not read one by one.
    // The rules of maths, molecules and diagrams read a fallback from their look, so the next test reads them in content.css.
    const texts = ['src/**/*.ts', 'scripts/*.ts']
      .flatMap((g) => globSync(g, { cwd: root }))
      .filter((file) => !file.startsWith('src/content/'))
      .map((file) => ({ file, text: read(file) }))
    for (const { file, text } of [
      { file: 'src/theme/', text: rest },
      { file: 'src/theme/values.txt', text: themeValues().replace(/ In layout="\w+" the fallback is .+$/gm, '') },
      ...texts,
    ])
      for (const { name, fallback } of uses(text))
        if (!names.includes(name) && !(name === '--ubc-header-height' && fallback === '3.5rem'))
          expect(fallback, `${name} in ${file}`).toBe(list.get(name))
  })

  test('the values of maths, molecules and diagrams have in the list the fallback of their default look', () => {
    const list = documented(themeValues())
    const css = read('dist/content/content.css')
    const found = uses(css).filter(({ name }) => /^--ubc-(?:formula|molecule|diagram)-/.test(name))
    for (const { name, fallback } of found) expect(withoutLooks(fallback!, css), name).toBe(list.get(name))
    const listed = [...list.keys()].filter((name) => /^--ubc-(?:formula|molecule|diagram)-/.test(name))
    expect([...new Set(found.map(({ name }) => name))].sort()).toEqual(listed.sort())
    // The values of other parts of the page have the fallback of the list, word for word. These two are for a page with no theme.css.
    const onPurpose = [
      '--ubc-choice-chosen-background | var(--ubc-color-action, Highlight)',
      '--ubc-stage-size | var(--ubc-text-m, 1rem)',
    ]
    const others = uses(css)
      .filter(({ name, fallback }) => list.has(name) && !listed.includes(name) && fallback !== list.get(name))
      .map(({ name, fallback }) => `${name} | ${fallback}`)
    expect([...new Set(others)].sort()).toEqual(onPurpose)
  })

  test('an ordinary rule in an app wins, whatever the order', async ({ page }) => {
    await open(page, example)
    await page.evaluate(() => {
      const sheet = [...document.styleSheets].find((s) => s.href?.endsWith('theme.css'))!
      const rules = [...sheet.cssRules]
      if (!rules.every((rule) => rule instanceof CSSLayerBlockRule && rule.name === 'ubc'))
        throw new Error('a rule is outside @layer ubc')
    })
    await adjust(page, ':where(button) { background-color: rgb(1, 2, 3) }')
    expect(await style(page, 'button', 'background-color')).toBe('rgb(1, 2, 3)')
  })

  test('one line changes a base value everywhere', async ({ page }) => {
    await open(page, example)
    await adjust(page, ':root { --ubc-color-action: rgb(1, 2, 3); --ubc-radius: 9px }')
    expect(await style(page, 'button', 'background-color')).toBe('rgb(1, 2, 3)')
    expect(await style(page, 'main a, p a', 'color')).toBe('rgb(1, 2, 3)')
    for (const each of ['button', 'input[type=text]', 'dialog'])
      expect(await style(page, each, 'border-top-left-radius'), each).toBe('9px')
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
      const check = () =>
        new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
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
        ['input[type=range]', 'accent-color', 'action'],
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
    for (const each of [
      'h1',
      'h2',
      'h3',
      'p',
      'a[href]',
      'button',
      'button.quiet',
      'button.danger',
      'input',
      'select',
      'textarea',
      'fieldset',
      'table',
      'dialog',
    ])
      expect(await page.locator(each).count(), each).toBeGreaterThan(0)
    expect(await page.locator('[style], style, script:not([src])').count()).toBe(0)
    expect(problems).toEqual([])
  })

  test('it fits 320 px, also with the text spacing of WCAG 1.4.12', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, example)
    expect(await sideways(page)).toBe(0)
    await adjust(
      page,
      `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }
      p { margin-block-end: 2em !important }`,
    )
    expect(await sideways(page)).toBe(0)
    const cut = await page
      .locator('button:visible, h1, h2, h3, p, label, legend, td, th, a')
      .evaluateAll((all) =>
        all
          .filter(
            (el) =>
              el.clientWidth > 0 && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1),
          )
          .map((el) => el.outerHTML),
      )
    expect(cut).toEqual([])
  })

  test('`hidden` hides every styled element', async ({ page }) => {
    await open(page, example)
    const seen = await page.evaluate(() => {
      const inputs = ['text', 'file', 'range', 'radio', 'checkbox', 'submit', 'button', 'reset'].map((type) =>
        Object.assign(document.createElement('input'), { type }),
      )
      const others = [
        'h1',
        'h2',
        'h3',
        'p',
        'a',
        'button',
        'label',
        'select',
        'textarea',
        'fieldset',
        'legend',
        'table',
        'caption',
        'tr',
        'th',
        'td',
        'dialog',
        'div',
      ].map((tag) => document.createElement(tag))
      const row = document.createElement('label')
      row.innerHTML = '<input type="radio"> One'
      const wrapper = Object.assign(document.createElement('div'), { className: 'table-scroll' })
      const dialog = Object.assign(document.createElement('dialog'), { open: true })
      return [...inputs, ...others, row, wrapper, dialog]
        .filter((el) => {
          el.hidden = true
          document.body.append(el)
          return getComputedStyle(el).display !== 'none'
        })
        .map((el) => el.outerHTML)
    })
    expect(seen).toEqual([])
    // The browser must be able to find these words, so they are not display: none.
    expect(
      await page.evaluate(() => {
        const p = document.createElement('p')
        p.setAttribute('hidden', 'until-found')
        document.body.append(p)
        return getComputedStyle(p).display
      }),
    ).toBe('block')
  })

  test('a table keeps short words whole at 320 px, and scrolls in its own box by keyboard', async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, example)
    const box = page.locator('.table-scroll', { has: page.getByRole('columnheader', { name: 'Submitted' }) })
    await expect(box).toHaveAttribute('role', 'region')
    await expect(box).toHaveAccessibleName(/./)
    const broken = () =>
      page.locator('th, td').evaluateAll((cells) =>
        cells.flatMap((cell) => {
          const text = cell.firstChild as Text
          return [...text.data.matchAll(/\S+/g)]
            .filter((word) => {
              const range = document.createRange()
              range.setStart(text, word.index)
              range.setEnd(text, word.index + word[0].length)
              return range.getClientRects().length > 1
            })
            .map((word) => word[0])
        }),
      )
    expect(await page.locator('thead th').allTextContents()).toEqual(
      expect.arrayContaining(['Student', 'Submitted', 'Assignment', 'Grade']),
    )
    expect(await broken()).toEqual([])
    expect(await sideways(page)).toBe(0)

    await box
      .locator('td')
      .first()
      .evaluate((cell) => {
        cell.textContent = 'w'.repeat(2000)
      })
    expect(await sideways(page)).toBe(0)
    expect(await box.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
    await page.keyboard.press('Tab')
    await box.focus()
    expect(await box.evaluate((el) => getComputedStyle(el).outlineWidth)).toBe('3px')
    // WebKit needs Option for this, also on a page with no styles.
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowRight' : 'ArrowRight')
    await expect.poll(() => box.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)

    // Without the wrapper, words are still whole.
    await open(page, example)
    await page.locator('.table-scroll').evaluateAll((all) => all.forEach((el) => el.replaceWith(...el.children)))
    expect(await broken()).toEqual([])
  })

  test('a radio button or a checkbox with no label around it is at least 24 px', async ({ page }) => {
    await open(page, example)
    const sizes = await page.evaluate(() =>
      ['radio', 'checkbox'].flatMap((type) => {
        const input = document.body.appendChild(Object.assign(document.createElement('input'), { type }))
        const { width, height } = input.getBoundingClientRect()
        return [width, height]
      }),
    )
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(24)
  })

  test('it holds 2,000 characters with no space in them', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await open(page, example)
    for (const each of ['h1', 'h2', 'h3', 'p', 'a', 'button', 'label', 'legend', 'option', 'caption', 'th', 'td']) {
      const was = await page
        .locator(each)
        .first()
        .evaluate((el) => {
          const html = el.innerHTML
          el.prepend('w'.repeat(2000))
          return html
        })
      expect(await sideways(page), each).toBe(0)
      await page
        .locator(each)
        .first()
        .evaluate((el, html) => {
          el.innerHTML = html
        }, was)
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
    const sizes = () =>
      Promise.all(
        ['p', 'h2', 'input[type=text]', 'button'].map(async (s) => parseFloat(await style(page, s, 'font-size'))),
      )
    const before = await sizes()
    await adjust(page, ':root { font-size: 200% }')
    expect(await sizes()).toEqual(before.map((size) => size * 2))
    await page.setViewportSize({ width: 640, height: 900 })
    expect(await sideways(page)).toBe(0)
  })

  test('each thing to press is at least 44 px high', async ({ page }) => {
    await open(page, example)
    const small = await page
      .locator(
        'button, select, textarea, input:not([type=radio], [type=checkbox]), label:has(input[type=radio], input[type=checkbox])',
      )
      .evaluateAll((all) => {
        document.querySelector('dialog')!.showModal()
        return all.filter((el) => el.getBoundingClientRect().height < 44).map((el) => el.outerHTML)
      })
    expect(small).toEqual([])
  })

  test('the keyboard focus is always visible', async ({ page }) => {
    await open(page, example)
    await page.keyboard.press('Tab')
    const all = page.locator('a[href], .table-scroll, button:visible, input:visible, select, textarea')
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
  for (const each of ['select', 'input[type=radio]', 'input[type=checkbox]'])
    expect(await style(page, each, 'appearance'), each).toBe('auto')
})

test('each state of a checkbox looks different', async ({ page }) => {
  await open(page, example)
  const box = page.locator('input[type=checkbox]')
  const looks = new Set<string>()
  for (const state of ['on', 'off', 'partly']) {
    await box.evaluate((el: HTMLInputElement, s) => {
      el.checked = s === 'on'
      el.indeterminate = s === 'partly'
    }, state)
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
    const { code, out } = check(
      sheet(
        `:root { --ubc-color-control: light-dark(#949494, #8aa5c4); --ubc-color-focus: #dddddd; --ubc-chart-bar: #e6edf5 }`,
      ),
    )
    expect(code).toBe(1)
    expect(out).toMatch(/--ubc-color-focus #dddddd on --ubc-color-page #ffffff is 1\.35 to 1.*3 to 1/)
    const chosen = check(sheet(':root { --ubc-control-background: light-dark(#0055b7, #8cc2ff) }'))
    expect(chosen.out).toContain('--ubc-color-action #0055b7 on --ubc-control-background #0055b7')
    expect(out).toMatch(/--ubc-chart-bar #e6edf5 on --ubc-chart-track #ffffff .*3 to 1/)
    expect(out).not.toContain('--ubc-color-control #949494 on --ubc-color-page') // 3.03 to 1
  })

  test('each of the four colours of a plot needs 3 to 1 on the page, in light and in dark', () => {
    const { code, out } = check(
      sheet(`:root { ${[1, 2, 3, 4].map((n) => `--ubc-plot-${n}: light-dark(#aaaaaa, #2a4a70)`).join('; ')} }`),
    )
    expect(code).toBe(1)
    for (const n of [1, 2, 3, 4]) {
      expect(out).toMatch(new RegExp(`FAIL light: .*--ubc-plot-${n} #aaaaaa on --ubc-color-page #ffffff .*3 to 1`))
      expect(out).toMatch(new RegExp(`FAIL dark: .*--ubc-plot-${n} #2a4a70 on --ubc-color-page .*3 to 1`))
    }
  })

  test('a part value is checked as well as a base value', () => {
    const { code, out } = check(sheet(':root { --ubc-header-background: #777777; --ubc-header-text: #888888 }'))
    expect(code).toBe(1)
    expect(out).toContain('--ubc-header-text #888888 on --ubc-header-background #777777')
    expect(check(sheet(':root { --ubc-bar-background: #ffd24a; --ubc-bar-text: #ffffff }')).out).toContain(
      '--ubc-bar-text #ffffff on --ubc-bar-background #ffd24a',
    )
    expect(check(sheet(':root { --ubc-bar-background: #ffd24a; --ubc-bar-text: #1c1c1c }')).code).toBe(0)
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
    const { out } = check(
      sheet(
        ':root { --ubc-choice-background: transparent; --ubc-choice-chosen-background: transparent; --ubc-choice-chosen-text: #ffffa0 }',
      ),
    )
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

  test('a path that is not a file is a plain error', () => {
    const { code, err } = check('src')
    expect(code).toBe(2)
    expect(err).toMatch(/src.*directory/i)
    expect(err).not.toContain('    at ')
  })

  test('a relative @import is loaded and checked', () => {
    const folder = test.info().outputPath('theme')
    mkdirSync(`${folder}/parts`, { recursive: true })
    writeFileSync(`${folder}/main.css`, '@import "parts/colours.css";')
    writeFileSync(`${folder}/parts/colours.css`, ':root { --ubc-color-text: #ffffa0 }')
    const { code, out } = check(`${folder}/main.css`)
    expect(out).toContain('--ubc-color-text #ffffa0 on --ubc-color-page #ffffff')
    expect(code).toBe(1)
  })

  test('an @import that does not load stops the check', () => {
    for (const missing of ['./gone.css', 'https://example.com/gone.css']) {
      const { code, out, err } = check(sheet(`@import "${missing}"; :root { --ubc-radius: 2px }`))
      expect(code).toBe(2)
      expect(err).toContain('gone.css')
      expect(out).not.toContain('Every pair passes')
    }
  })

  test('values that do not reach :root are named as not checked', () => {
    for (const [css, where] of [
      ['.brand { --ubc-color-text: #ffffa0 }', '.brand'],
      ['@media (min-width: 900rem) { :root { --ubc-color-text: #ffffa0 } }', '900rem'],
      ['main { & .brand { --ubc-color-text: #ffffa0 } }', '.brand'],
      ['.brand { & { --ubc-color-text: #ffffa0 } }', '.brand'],
      ['.brand { @media (min-width: 1px) { --ubc-color-text: #ffffa0 } }', '.brand'],
    ] as const) {
      const { code, out } = check(sheet(css))
      expect(out, css).toMatch(/NOT CHECKED: --ubc-color-text/)
      expect(out, css).toContain(where)
      expect(out, css).not.toContain('Every pair passes')
      expect(code, css).toBe(2)
    }
  })

  test('values that reach :root in one scheme, or that a later sheet replaces, count as checked', () => {
    const { code, out } = check(
      sheet(
        '@media (prefers-color-scheme: dark) { :root { --ubc-color-muted: #dddddd } } @layer mine { html { --ubc-radius: 0 } }',
      ),
      sheet(
        '@supports (color: red) { :root { & { --ubc-radius: 4px } @media (min-width: 1px) { --ubc-space-1: 5px } } }',
      ),
    )
    expect(out).toContain('Every pair passes')
    expect(code).toBe(0)
  })

  test('a contrast failure and a value that is not checked are both reported', () => {
    const { code, out } = check(sheet(':root { --ubc-color-text: #ffffa0 } .brand { --ubc-radius: 0 }'))
    expect(out).toContain('FAIL light')
    expect(out).toContain('NOT CHECKED: --ubc-radius')
    expect(code).toBe(1)
  })

  test('the edge of an input with an error is checked against the background of the input', () => {
    const { code, out } = check(
      sheet(':root { color-scheme: light; --ubc-control-background: #c0504a; --ubc-control-edge: #ffffff }'),
    )
    expect(code).toBe(1)
    expect(out).toMatch(/--ubc-color-bad #b3261e on --ubc-control-background #c0504a .*3 to 1/)
  })

  test('when no browser starts, the reason is given', () => {
    const fake = 'export const chromium = { launch: async () => { throw new Error("the disk is full") } }'
    const hook = `import { registerHooks } from 'node:module'; registerHooks({ resolve: (name, context, next) =>
      name === 'playwright-core' ? { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(fake)}`)}, shortCircuit: true } : next(name, context) })`
    const run = spawnSync(
      process.execPath,
      ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, 'scripts/check-theme.ts'],
      { cwd: root, encoding: 'utf8' },
    )
    expect(run.status).toBe(2)
    expect(run.stderr).toContain('the disk is full')
  })
})

test('in a page from right to left, the arrow of a select stands in its own room, in a table too', async ({ page }) => {
  await open(page, example)
  await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><title>t</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script>
    <select aria-label="one"><option>اختر يومًا</option></select><div dir="ltr"><select aria-label="two"><option>Choose a day</option></select></div>
    <ubc-table sortable><table><thead><tr><th scope="col">Name</th><th scope="col">Day</th></tr></thead><tbody><tr><th scope="row">Ada</th><td>Monday</td></tr><tr><th scope="row">Sam</th><td>Friday</td></tr></tbody></table></ubc-table></html>`)
  await page.setViewportSize({ width: 390, height: 844 })
  /** The side with the room, and the side with the arrow. */
  const sides = (name: string | RegExp) =>
    page.getByRole('combobox', { name }).evaluate((el) => {
      const { paddingLeft, paddingRight, backgroundPositionX: x } = getComputedStyle(el)
      return [
        parseFloat(paddingLeft) > parseFloat(paddingRight) ? 'left' : 'right',
        x.split(', ').every((each) => /^(?:left )?\d/.test(each)) ? 'left' : 'right',
      ]
    })
  await expect.poll(() => sides('one')).toEqual(['left', 'left'])
  await expect.poll(() => sides('two')).toEqual(['right', 'right'])
  await expect.poll(() => sides(/Sort/)).toEqual(['left', 'left'])
})
