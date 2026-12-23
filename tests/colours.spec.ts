import { execFile, spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { themes } from '../examples/themes/build.ts'
import { open } from './open.ts'
import { adjust, contrast, shown, wcag } from './look.ts'

const root = new URL('../', import.meta.url).pathname

/** The default look, light and dark. An example theme or a formula must never change it. */
const ours = {
  'color-page': ['#ffffff', '#002145'],
  'color-surface': ['#e6edf5', '#0c3059'],
  'color-text': ['#002145', '#ffffff'],
  'color-muted': ['#47586e', '#b9cbe0'],
  'color-line': ['#c5d1df', '#2f5078'],
  'color-control': ['#5f7690', '#8aa5c4'],
  'color-focus': ['#0055b7', '#8cc2ff'],
  'color-action': ['#0055b7', '#8cc2ff'],
  'color-on-action': ['#ffffff', '#002145'],
  'color-good': ['#0b6b3a', '#7fdba6'],
  'color-warn': ['#8a4b00', '#ffca6b'],
  'color-bad': ['#b3261e', '#ffb0a8'],
}
const wheel = { red: '#c8102e', orange: '#e87722', 'yellow-brown': '#9a6a00', green: '#00703c', 'bright green': '#8bc34a', teal: '#007c89', cyan: '#00ffff', blue: '#0055b7', purple: '#5f2c86', pink: '#e0218a', yellow: '#ffd100', 'the hardest green': '#00ff00', grey: '#6b6f72', black: '#000000' }

/** The colours of the page as the screen shows them. */
const painted = (page: Page, values: string[]) =>
  page.evaluate((all) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const probe = document.body.appendChild(document.createElement('i'))
    return all.map((value) => {
      probe.style.backgroundColor = value
      canvas.fillStyle = getComputedStyle(probe).backgroundColor
      canvas.fillRect(0, 0, 1, 1)
      return `#${[...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((part) => part.toString(16).padStart(2, '0')).join('')}`
    })
  }, values)

for (const [at, colorScheme] of (['light', 'dark'] as const).entries())
  test(`the default colours stay the same, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await open(page, 'examples/theme/index.html')
    expect(await painted(page, Object.keys(ours).map((name) => `var(--ubc-${name})`))).toEqual(Object.values(ours).map((pair) => pair[at]))
  })

test('one value turns the whole look into a colour, and a value that the app sets stays as it is', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await open(page, 'examples/theme/index.html')
  const names = ['action', 'focus', 'text', 'surface', 'muted', 'line', 'control'].map((name) => `var(--ubc-color-${name})`)
  await adjust(page, ':root { --ubc-color-brand: #00703c; --ubc-color-line: #123456 }')
  const after = await painted(page, names)
  expect(after[0]).toBe('#00703c') // it is dark enough for links, so it is not changed
  expect(after[1]).toBe('#00703c')
  expect(after[5]).toBe('#123456')
  for (const each of [2, 3, 4, 6]) {
    const [red, green, blue] = [1, 3, 5].map((at) => parseInt(after[each]!.slice(at, at + 2), 16))
    expect(green, names[each]).toBeGreaterThan(red!)
    expect(green, names[each]).toBeGreaterThan(blue!)
  }
  await adjust(page, ':root { --ubc-color-action: #a00000 }')
  expect(await painted(page, ['var(--ubc-color-focus)'])).toEqual(['#a00000'])
})

test('a brand colour that is easy to read is used as it is', async ({ page }) => {
  await open(page, 'examples/theme/index.html')
  const action = async (scheme: 'light' | 'dark', brand: string) => {
    await page.emulateMedia({ colorScheme: scheme })
    await adjust(page, `:root { --ubc-color-brand: ${brand} }`)
    return (await painted(page, ['var(--ubc-color-action)']))[0]
  }
  for (const brand of ['#c8102e', '#00703c', '#0055b7', '#5f2c86', '#a0410d', '#6b6b00', '#000000', '#cc0066']) expect(await action('light', brand)).toBe(brand)
  for (const brand of ['#8bc34a', '#ffd100', '#ffffff', '#ffb3ae', '#00d5e0']) expect(await action('dark', brand)).toBe(brand)
})

test('a part of a page can have its own brand colour', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await open(page, 'examples/theme/index.html')
  await page.evaluate(() => {
    document.body.innerHTML = `<p id="page">a <a href="#">b</a></p>
      <section data-ubc-brand class="green"><p>a <a href="#">b</a></p>
        <section data-ubc-brand class="red"><p>a <a href="#">b</a></p></section></section>
      <section class="no-attribute"><a href="#">b</a></section>`
  })
  await adjust(page, `:root { --ubc-color-brand: #5f2c86 } .green { --ubc-color-brand: #00703c } .red { --ubc-color-brand: #c8102e } .no-attribute { --ubc-color-brand: #c8102e }`)
  const shownBy = (selector: string, property: string) => page.locator(selector).first().evaluate((el, property) => getComputedStyle(el).getPropertyValue(property), property).then((color) => shown(color))
  const rgb = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
  expect(await shownBy('#page a', 'color')).toEqual(rgb('#5f2c86'))
  expect(await shownBy('.green a', 'color')).toEqual(rgb('#00703c'))
  expect(await shownBy('.red a', 'color')).toEqual(rgb('#c8102e'))
  expect(await shownBy('.no-attribute a', 'color')).toEqual(rgb('#5f2c86')) // the brand works only on :root or with the attribute
  const [red, green, blue] = await shownBy('.red p', 'color') // its words are dark red, not the words of the page
  expect(red).toBeGreaterThan(Math.max(green!, blue!))
  // The attribute on <html> too, so there is a brand on both levels.
  await page.evaluate(() => document.documentElement.setAttribute('data-ubc-brand', ''))
  expect(await shownBy('#page a', 'color')).toEqual(rgb('#5f2c86'))
  expect(await shownBy('.red a', 'color')).toEqual(rgb('#c8102e'))
  const { violations } = await new AxeBuilder({ page }).withTags(wcag).include('section').analyze()
  expect(violations.filter(({ id }) => id === 'color-contrast')).toEqual([])

  // A dark stage. The page behind it is dark too, so this is last.
  await page.evaluate(() => { document.body.innerHTML = '<ubc-stage data-ubc-brand class="green" scheme="dark"><h1 slot="title">a</h1><p>b</p></ubc-stage>' })
  const stage = await shownBy('ubc-stage', 'background-color') // dark green
  expect(stage[1]).toBeGreaterThan(Math.max(stage[0]!, stage[2]!))
  expect(Math.max(...stage)).toBeLessThan(80)
  expect(contrast(await page.locator('ubc-stage h1').evaluate((el) => getComputedStyle(el).color), await page.locator('ubc-stage').evaluate((el) => getComputedStyle(el).backgroundColor))).toBeGreaterThan(10)
})

test('a browser with no relative colours shows words that a person can read', async ({ page }) => {
  test.setTimeout(90_000)
  // This takes the colours away: the browser does not know the name `nothing()`, as an old one does not know `oklch(from …)`.
  await open(page, 'examples/theme/index.html')
  await page.route('http://ubc.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname
    if (!/^\/ui\/.*\.(css|js)$/.test(file)) return route.fallback()
    const text = readFileSync(`${root}dist/${file.slice(4)}`, 'utf8').replaceAll('oklch(from', 'nothing(from').replaceAll('color(from', 'nothing(from')
    return route.fulfill({ body: text, contentType: file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8' })
  })
  for (const path of ['examples/theme/index.html', 'examples/app/course.html', 'examples/chart/presenter.html', 'examples/stage/light.html', 'examples/choice/marked-quiz.html'])
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.goto(`http://ubc.test/${path}`)
      if (path.includes('/stage/')) await page.locator('ubc-stage').evaluate((el, scheme) => el.setAttribute('scheme', scheme), colorScheme)
      for (const theme of ['', ...themes]) {
        await adjust(page, theme && readFileSync(`${root}examples/themes/${theme}.css`, 'utf8'))
        const { violations } = await new AxeBuilder({ page }).withTags(wcag).analyze()
        expect(violations.flatMap(({ id, nodes }) => nodes.map((node) => `${id} ${node.html}`)), `${path}, ${colorScheme}, ${theme || 'default'}`).toEqual([])
      }
    }
})

test.describe('check-theme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the command chooses its own browser')

  const check = (css: string) => {
    const path = test.info().outputPath(`sheet-${Math.random().toString(36).slice(2)}.css`)
    writeFileSync(path, css)
    return new Promise<{ code: number; out: string }>((done) =>
      execFile(process.execPath, ['scripts/check-theme.ts', path], { cwd: root }, (error, out) => done({ code: Number(error?.code ?? 0), out })))
  }
  /** What it writes after this can say that a shade of the brand colour is used. */
  const pass = { code: 0, out: expect.stringMatching(/^Every pair passes in light and in dark\.\n/) }

  for (const [name, brand] of Object.entries(wheel))
    test(`a brand colour gives a look that passes: ${name}`, async () => {
      expect(await check(`:root { --ubc-color-brand: ${brand} }`)).toEqual(pass)
    })

  // Each of these passes as a link on our own pages. So the bar that we make from it must pass too.
  const links = {
    red: ['#b00020', '#ffb3ae'], orange: ['#a33b00', '#ffb27a'], 'yellow-brown': ['#7a5200', '#f2c14e'], green: ['#00703c', '#7fdba6'],
    'strong green': ['#007a00', '#00e676'], teal: ['#006d77', '#5fd9e0'], blue: ['#0000ee', '#8cb4ff'], purple: ['#6a1b9a', '#d9b3ff'], pink: ['#b0006d', '#ff9ed8'], grey: ['#555555', '#c8c8c8'],
  }
  for (const [name, [light, dark]] of Object.entries(links))
    test(`the bar that we make from an action colour passes: ${name}`, async () => {
      expect(await check(`:root { --ubc-color-action: light-dark(${light}, ${dark}) }`)).toEqual(pass)
    })

  test('a browser with no relative colours stops the check, with the reason', () => {
    const fake = 'export const chromium = { launch: async () => ({ newPage: async () => ({ evaluate: async () => false }) }) }'
    const hook = `import { registerHooks } from 'node:module'; registerHooks({ resolve: (name, context, next) =>
      name === 'playwright-core' ? { url: ${JSON.stringify(`data:text/javascript,${encodeURIComponent(fake)}`)}, shortCircuit: true } : next(name, context) })`
    const run = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(hook)}`, 'scripts/check-theme.ts'], { cwd: root, encoding: 'utf8' })
    expect(run.stderr).toContain('is too old')
    expect(run.status).toBe(2)
  })

  // One mistake gives one line, and no pair is measured.
  for (const [css, wrong] of [
    ['--ubc-color-brand: #00703', '--ubc-color-brand is "#00703", and that is not a colour.'],
    ['--ubc-color-brand: banana', '--ubc-color-brand is "banana", and that is not a colour.'],
    ['--ubc-color-brand: 00703c', '--ubc-color-brand is "00703c", and that is not a colour.'],
    ['--ubc-color-brand:', '--ubc-color-brand is empty.'],
    ['--ubc-color-brand: #00703c80', '--ubc-color-brand is "#00703c80", and a part of what is behind it shows through. It must be opaque, such as #00703c.'],
    // The colour that a person sees now: over the page, in light and in dark.
    ['--ubc-color-line: rgba(0, 0, 0, 0.12)', '--ubc-color-line is "rgba(0, 0, 0, 0.12)", and a part of what is behind it shows through. It must be opaque, such as light-dark(#e0e0e0, #001d3c).'],
    ['--ubc-color-line: light-dark(rgb(0 0 0 / 12%), #2f5078)', 'It must be opaque, such as light-dark(#e0e0e0, #2f5078).'],
    ['--ubc-color-page: light-dark(rgb(0 0 0 / 12%), #002145)', 'It must be opaque, such as light-dark(#e0e0e0, #002145).'],
    ['--ubc-color-surface: #ffffff80; --ubc-color-page: #808080', 'It must be opaque, such as #c0c0c0.'],
    ['--ubc-color-line: transparent', 'It must be opaque, such as #c5d1df.'],
    ['--ubc-color-brand: transparent', '--ubc-color-brand is "transparent", and a part of what is behind it shows through. It must be opaque, such as #0055b7.'],
    ['--ubc-chart-bar: bleu', '--ubc-chart-bar is "bleu", and that is not a colour.'],
    ['--ubc-radius: banana', '--ubc-radius is "banana", and that does not work there. Write a value such as 0.25rem.'],
    ['--ubc-heading-weight: heavy', '--ubc-heading-weight is "heavy", and that does not work there. Write a value such as 800.'],
    ['--ubc-color-acton: #00703c', 'There is no value --ubc-color-acton.'],
  ] as const)
    test(`a mistake is named once: ${css}`, async () => {
      const { code, out } = await check(`:root { ${css}; }`)
      expect(code).toBe(1)
      const lines = out.trim().split('\n').filter(Boolean)
      expect(lines[0]).toMatch(/^FAIL: /)
      expect(lines[0]).toContain(wrong)
      expect(out.match(/FAIL/g)).toHaveLength(1)
      expect(lines.length).toBeLessThanOrEqual(3)
    })

  /** The value that the command says to use. */
  const advice = (out: string, name: string) => out.match(new RegExp(`^  ${name}: (.+);$`, 'm'))?.[1]

  test('a bright action colour fails, and the shade that it gives passes', async () => {
    const { code, out } = await check(':root { --ubc-color-action: #8bc34a }')
    expect(code).toBe(1)
    expect(out).toContain('FAIL light: a link on the page')
    const better = advice(out, '--ubc-color-action')
    expect(better).toMatch(/^light-dark\(#[0-9a-f]{6}, #8bc34a\)$/) // dark passes, so its part stays
    expect(await check(`:root { --ubc-color-action: ${better} }`)).toEqual(pass)
    // The nearest shade: one that is a little lighter fails.
    const [red, green, blue] = [1, 3, 5].map((at) => Math.min(255, parseInt(better!.slice(11).slice(at, at + 2), 16) + 6))
    expect((await check(`:root { --ubc-color-action: light-dark(rgb(${red}, ${green}, ${blue}), #8bc34a) }`)).code).toBe(1)
  })

  test('for a bright colour it says how to keep it, and that way passes', async () => {
    const { out } = await check(':root { --ubc-color-action: #8bc34a }')
    expect(out).toContain('--ubc-color-brand: #8bc34a;')
    const [background, words] = [advice(out, '--ubc-header-background'), advice(out, '--ubc-header-text')]
    expect(background).toBe('#8bc34a')
    expect(await check(`:root { --ubc-color-brand: #8bc34a; --ubc-header-background: ${background}; --ubc-header-text: ${words} }`)).toEqual(pass)
  })

  test('more than one value can be wrong, and all of the shades together pass', async () => {
    const { out } = await check(':root { --ubc-color-action: #ffb000; --ubc-color-text: #7a9a7a; --ubc-color-muted: #aabbaa; --ubc-choice-edge: #dddddd }')
    const lines = [...out.matchAll(/^ {2}(--ubc-[\w-]+: .+;)$/gm)].map((match) => match[1]!).filter((line) => !/brand|header/.test(line))
    expect(lines.length).toBeGreaterThanOrEqual(4)
    expect(await check(`:root { ${lines.join(' ')} }`)).toEqual(pass)
  })

  test('the advice about a brand colour is only for an app that sets the action colour', async () => {
    for (const css of ['--ubc-color-page: light-dark(#6699cc, #002145)', '--ubc-color-page: light-dark(#808080, #002145)', '--ubc-color-surface: #777777']) {
      const { code, out } = await check(`:root { ${css} }`)
      expect(code).toBe(1)
      expect(out, css).not.toContain('brand')
    }
  })

  test('each colour that it gives was tried in light and in dark', async () => {
    // In each of these, one value fails in light and another one, or the same one, in dark.
    for (const css of [
      '--ubc-color-action: light-dark(#8bc34a, #333333)',
      '--ubc-color-page: light-dark(#ffffff, #6a6a6a); --ubc-color-muted: light-dark(#aaaaaa, #b9cbe0)',
      '--ubc-header-background: light-dark(#8bc34a, #002145); --ubc-header-text: light-dark(#ffffff, #224466)',
      '--ubc-color-text: light-dark(#888888, #ffffff); --ubc-choice-background: light-dark(#ffffff, #dddddd)',
      '--ubc-color-surface: light-dark(#6b7f95, #0c3059)',
    ]) {
      const { code, out } = await check(`:root { ${css} }`)
      expect(code, css).toBe(1)
      const lines = [...out.split('Is #')[0]!.split('Or keep')[0]!.matchAll(/^ {2}(--ubc-[\w-]+: .+;)$/gm)].map((match) => match[1]!)
      expect(lines.length, out).toBeGreaterThan(0)
      expect(await check(`:root { ${css}; ${lines.join(' ')} }`), `${css}\n${out}`).toEqual(pass)
    }
  })

  test('when its values are not enough, it says so', async () => {
    const { code, out } = await check(':root { --ubc-color-page: light-dark(#ffffff, #8a8a8a); --ubc-color-action: light-dark(#8bc34a, #333333) }')
    expect(code).toBe(1)
    expect(out).toContain('They help, but they are not enough.')
    expect(out).not.toContain('is the nearest shade of the same hue that passes')
    expect(out).toContain('--ubc-color-action has no shade of this hue that passes.')
  })

  test('a bright header can stay, with dark words', async () => {
    const { code, out } = await check(':root { --ubc-header-background: #8bc34a }')
    expect(code).toBe(1)
    const words = out.match(/Or keep #8bc34a, and give it dark words:\n {2}--ubc-header-text: (.+);/)?.[1]
    expect(words).toMatch(/^#[0-9a-f]{6}$/)
    expect(await check(`:root { --ubc-header-background: #8bc34a; --ubc-header-text: ${words} }`)).toEqual(pass)
  })

  test('it says when links do not have the brand colour itself', async () => {
    const red = await check(':root { --ubc-color-brand: #c8102e }') // 5.88 to 1 on white
    expect(red.out).not.toContain('In light')
    expect(red.out).toMatch(/In dark, links and buttons use #[0-9a-f]{6}, not #c8102e: on #[0-9a-f]{6} it is \d\.\d\d to 1, and words need 4\.5 to 1\./)
    const lime = await check(':root { --ubc-color-brand: #8bc34a }')
    expect(lime.out).toMatch(/In light, links and buttons use #[0-9a-f]{6}, not #8bc34a: on #[0-9a-f]{6} it is 1\.\d\d to 1/)
    expect(lime.out).not.toContain('In dark')
    expect((await check(':root { --ubc-color-brand: #8bc34a; --ubc-color-action: light-dark(#457800, #8bc34a) }')).out).not.toContain('links and buttons use')
  })

  test('it changes the value that the theme sets, and not one that the theme does not know', async () => {
    const { out } = await check(':root { --ubc-chart-bar: light-dark(#002a5c, #1a74d1) }') // too dark for dark words
    expect(advice(out, '--ubc-chart-bar')).toBeTruthy()
    expect(advice(out, '--ubc-color-text')).toBeUndefined()
    expect(await check(`:root { --ubc-chart-bar: ${advice(out, '--ubc-chart-bar')} }`)).toEqual(pass)
  })
})
