import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { open } from './open.ts'
import { adjust } from './look.ts'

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

test.describe('check-theme', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'the command chooses its own browser')

  const check = (css: string) => {
    const path = test.info().outputPath(`sheet-${Math.random().toString(36).slice(2)}.css`)
    writeFileSync(path, css)
    return new Promise<{ code: number; out: string }>((done) =>
      execFile(process.execPath, ['scripts/check-theme.ts', path], { cwd: root }, (error, out) => done({ code: Number(error?.code ?? 0), out })))
  }
  const pass = { code: 0, out: 'Every pair passes in light and in dark.\n' }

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

  test('it changes the value that the theme sets, and not one that the theme does not know', async () => {
    const { out } = await check(':root { --ubc-chart-bar: light-dark(#002a5c, #1a74d1) }') // too dark for dark words
    expect(advice(out, '--ubc-chart-bar')).toBeTruthy()
    expect(advice(out, '--ubc-color-text')).toBeUndefined()
    expect(await check(`:root { --ubc-chart-bar: ${advice(out, '--ubc-chart-bar')} }`)).toEqual(pass)
  })
})
