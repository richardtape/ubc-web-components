// The look of ubc-choice with a layout. The buttons of the days and the words of a time that is gone are written here by hand,
// as the script makes them, so this file tests theme.css alone.
import { readFileSync } from 'node:fs'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { contrast, spacing } from './look.ts'
import { adjust, axe, settle, sideways, visit } from './pages.ts'

const layouts = ['tiles', 'days', 'sheet'] as const
type Layout = (typeof layouts)[number]
const root = new URL('../', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8')
const themes = ['back-row', 'department', 'lab-bench', 'language-class', 'quiet-page']

const choice = (words: string, value: string, more = '') => `<label><input type="radio" name="slot" value="${value}"${more}> ${words}</label>`
const group = (legend: string, inside: string, state?: 'open' | 'closed', chosen = '') =>
  `<fieldset><legend id="day">${legend}</legend>${state ? `<button type="button" class="ubc-open" id="open" aria-expanded="${state === 'open'}" aria-labelledby="day open">${chosen}</button>` : ''}${inside}</fieldset>`
const question = (layout: string, groups: string, more = '') =>
  `<ubc-choice name="slot" ${layout && `layout="${layout}"`} ${more}><fieldset><legend>Which time?</legend>${groups}</fieldset></ubc-choice>`

/** Puts HTML in the page, with theme.css and no script of ours. */
const put = async (page: Page, html: string, width = 1280) => {
  await visit(page, 'examples/times/none.html', width, 844, false)
  await page.evaluate((html) => { document.body.innerHTML = `<main>${html}</main>` }, html)
  await settle(page)
}
/** An example, with the button of each day where the layout is days. The day of `open` is open. */
const example = async (page: Page, layout: Layout, width: number, open = 1) => {
  await visit(page, `examples/times/${layout}.html`, width, 844, false)
  if (layout === 'days') await page.evaluate((open) => document.querySelectorAll('fieldset fieldset').forEach((day, i) => {
    if (!day.querySelector('input') || day.querySelector('.ubc-open')) return
    day.querySelector('legend')!.id = `day-${i}`
    day.querySelector('legend')!.insertAdjacentHTML('afterend', `<button type="button" class="ubc-open" id="open-${i}" aria-expanded="${i === open}" aria-labelledby="day-${i} open-${i}"></button>`)
  }), open)
  await settle(page)
}
const box = async (where: Locator) => (await where.boundingBox())!
const boxes = (where: Locator) => where.evaluateAll((all) => all.filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
const css = (where: Locator, property: string, pseudo?: string) => where.evaluate((el, [property, pseudo]) => getComputedStyle(el, pseudo).getPropertyValue(property!), [property, pseudo] as const)
/** How many are on the first line. */
const across = (all: DOMRect[]) => all.filter(({ top }) => Math.abs(top - all[0]!.top) < 2).length
/** Words that are cut, or that are outside their label. */
const cut = (page: Page) => page.locator('fieldset fieldset > :is(label, legend, .ubc-open), fieldset fieldset summary, .week > *').evaluateAll((all) => all.filter((el) => {
  if (!el.checkVisibility() || !el.textContent!.trim()) return false
  const range = document.createRange()
  range.selectNodeContents(el)
  const [words, own] = [range.getBoundingClientRect(), el.getBoundingClientRect()]
  return el.scrollWidth > el.clientWidth + 1 || words.top < own.top - 2 || words.bottom > own.bottom + 2 || own.right > innerWidth
}).map((el) => el.textContent))

const day = (page: Page, n: number) => page.locator('fieldset fieldset').nth(n)

test('each selector of the block starts with a layout, .ubc-why in ubc-choice, or .week', () => {
  const theme = read('src/theme.css')
  const block = theme.slice(theme.indexOf('/* The week that a page shows')).replace(/\/\*[\s\S]*?\*\//g, '')
  const preludes = [...block.matchAll(/([^{}]+)\{/g)].map((match) => match[1]!.trim()).filter((each) => !each.startsWith('@'))
  expect(preludes.length).toBeGreaterThan(40)
  const selectors = preludes.flatMap((each) => each.split(/,(?![^(]*\))/)).map((each) => each.trim())
  expect(selectors.filter((each) => !/^(ubc-choice\[layout|\.week\b|ubc-choice.*\.ubc-why)/.test(each))).toEqual([])
})

test('with no layout, or a rating, the block changes nothing', async ({ page }) => {
  const groups = group('Monday', choice('10:15 am <small>Room 214</small>', 'a') + choice('10:30 am', 'b', ' checked') + '<details><summary>2 taken</summary><p>9:00</p></details>')
  const looks = () => page.locator('ubc-choice, ubc-choice *').evaluateAll((all) => all.map((el) => [undefined, '::before', '::after'].map((pseudo) => {
    const style = getComputedStyle(el, pseudo)
    return [...style].map((name) => `${name}: ${style.getPropertyValue(name)}`).join(';')
  })))
  for (const [html, same] of [[question('', groups), true], [question('tiles', groups), false]] as const) {
    await put(page, html)
    const now = await looks()
    await page.evaluate(() => {
      const layer = [...document.styleSheets].find((sheet) => sheet.href?.endsWith('theme.css'))!.cssRules[0] as CSSLayerBlockRule
      const from = [...layer.cssRules].findIndex((rule) => (rule as CSSStyleRule).selectorText === '.week')
      while (layer.cssRules.length > from) layer.deleteRule(from)
    })
    expect(JSON.stringify(await looks()) === JSON.stringify(now)).toBe(same)
  }
  await put(page, question('days', '', 'kind="rating"').replace('</legend>', `</legend>${[1, 2, 3].map((n) => choice(`${n}`, `${n}`)).join('')}`))
  expect(across(await boxes(page.locator('label')))).toBe(3)
  expect(await css(page.locator('ubc-choice'), 'container-type')).toBe('normal')
})

test.describe('tiles', () => {
  test('at 390 px three are on a line, and the days are below each other', async ({ page }) => {
    await example(page, 'tiles', 390)
    expect(across(await boxes(day(page, 1).locator('label')))).toBe(3)
    expect(across(await boxes(page.locator('fieldset fieldset')))).toBe(1)
  })

  test('at 1280 px the days are side by side, with one tile on a line', async ({ page }) => {
    await example(page, 'tiles', 1280)
    expect(across(await boxes(page.locator('fieldset fieldset')))).toBe(4)
    expect(across(await boxes(day(page, 1).locator('label')))).toBe(1)
  })

  test('the columns follow the room of the element, not the window', async ({ page }) => {
    await example(page, 'tiles', 1280)
    await adjust(page, 'form { inline-size: 24rem }')
    expect(across(await boxes(page.locator('fieldset fieldset')))).toBe(1)
    // A flexible box asks its content for a width. The element must still be there, and must not be wider than its room.
    await adjust(page, 'form { display: flex; flex-wrap: wrap }')
    expect((await box(page.locator('ubc-choice'))).width).toBeGreaterThan(900)
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await sideways(page)).toBe(0)
  })

  test('the chosen one has a fill and a tick, for a radio button and a checkbox', async ({ page }) => {
    for (const path of ['tiles', 'two']) {
      await visit(page, `examples/times/${path}.html`, 390, 844, false)
      const label = page.locator('label').first()
      expect(await css(label, 'content', '::before')).toBe('none')
      const before = await css(label, 'background-color')
      await label.click()
      await expect(label.locator('input')).toBeChecked()
      expect(await css(label, 'content', '::before')).toBe('""')
      expect(await css(label, 'background-color')).not.toBe(before)
      expect(await css(label.locator('input'), 'opacity')).toBe('0')
    }
  })

  test('more than one small stacks, below the time', async ({ page }) => {
    await put(page, question('tiles', group('Monday', choice('10:15 am <small>Room 214</small> <small class="ubc-why">Just taken</small>', 'a'))), 390)
    const [first, second] = await boxes(page.locator('label small')) as [DOMRect, DOMRect]
    expect(second.top).toBeGreaterThanOrEqual(first.bottom - 1)
  })
})

test.describe('days', () => {
  test('a closed day is one line of at least 68 px, and the button covers all of it', async ({ page }) => {
    for (const width of [390, 1280]) {
      await example(page, 'days', width)
      const [line, legend, button] = [await box(day(page, 0)), await box(day(page, 0).locator('legend')), await box(day(page, 0).locator('button'))]
      expect(line.height).toBeGreaterThanOrEqual(68)
      for (const each of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(button[each] - legend[each]), each).toBeLessThan(1)
      expect(Math.abs(button.y + button.height - line.y - line.height)).toBeLessThan(1)
      expect(button.height).toBeGreaterThanOrEqual(68)
      await expect(day(page, 0).locator('label').first()).toBeHidden()
      await expect(day(page, 0).locator('details')).toBeHidden()
      // A press on the words of the legend is a press on the button.
      await page.evaluate(() => document.querySelector('.ubc-open')!.addEventListener('click', () => { document.title = 'pressed' }))
      await page.mouse.click(legend.x + 30, legend.y + 22)
      expect(await page.title()).toBe('pressed')
    }
  })

  test('the chosen words are below the words of the day, also when both need more lines', async ({ page }) => {
    const long = question('days', group('Wednesday the twenty-third of September <small>12 free, 10:00 am to 12:45 pm, in the Buchanan building</small>', choice('10:15 am', 'a', ' checked'), 'closed', 'Chosen: 10:15 to 10:30 am in Buchanan D 217'))
    for (const width of [320, 1280]) {
      await put(page, long, width)
      for (const sheet of ['', ':root { font-size: 200% }', spacing]) {
        await adjust(page, sheet)
        await settle(page)
        const [small, words, button, line] = await page.evaluate(() => {
          const range = document.createRange()
          range.selectNodeContents(document.querySelector('.ubc-open')!)
          return [document.querySelector('legend small')!, range, document.querySelector('.ubc-open')!, document.querySelector('fieldset fieldset')!].map((each) => each.getBoundingClientRect().toJSON() as DOMRect)
        }) as [DOMRect, DOMRect, DOMRect, DOMRect]
        expect(words.top).toBeGreaterThanOrEqual(small.bottom - 2)
        expect(button.bottom).toBeGreaterThanOrEqual(words.bottom)
        expect(line.bottom).toBeGreaterThanOrEqual(button.bottom - 1)
        expect(await sideways(page)).toBe(0)
        // The first line of a long legend is part of the button too, and the day above it is not.
        const at = (y: number) => page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.className, [line.left + 30, y] as const)
        await page.evaluate(() => scrollTo(0, 0))
        const top = (await box(page.locator('fieldset fieldset'))).y
        expect(await at(top + 9)).toBe('ubc-open')
        expect(await at(top - 2)).not.toBe('ubc-open')
      }
    }
  })

  test('no background covers the words of a line, also when it is open, has the mouse, or is in forced colours', async ({ page }) => {
    for (const forcedColors of ['none', 'active'] as const)
      for (const width of [390, 1280])
        for (const state of ['open', 'closed'] as const) {
          await page.emulateMedia({ forcedColors, colorScheme: 'light', reducedMotion: 'reduce' })
          await put(page, question('days', group('Monday 11 January <small>2 free, 10:15 to 11:30 am</small>', choice('10:15 am', 'a', ' checked'), state, 'Chosen: 10:15 am')), width)
          await page.locator('.ubc-open').hover()
          // Every background has the colour of the page, so a line looks the same without them, unless one is over a word.
          const same = '.ubc-open:hover, .ubc-open, legend { --ubc-color-surface: var(--ubc-color-page) } label { visibility: hidden }'
          const line = page.locator('fieldset fieldset')
          await adjust(page, same)
          const shown = await line.screenshot()
          await adjust(page, `${same} .ubc-open { background: none !important; forced-color-adjust: none } legend { background: none !important }`)
          expect(shown.equals(await line.screenshot()), `${forcedColors}, ${width}, ${state}`).toBe(true)
          await adjust(page, `${same} .ubc-open::after { visibility: hidden }`)
          expect(shown.equals(await line.screenshot()), 'the arrow shows').toBe(false)
        }
  })

  test('the times of an open day are below its line at 390 px, two on a line, and beside it at 1280 px', async ({ page }) => {
    await example(page, 'days', 390)
    let [button, times] = [await box(day(page, 1).locator('button')), await boxes(day(page, 1).locator('label'))]
    expect(across(times)).toBe(2)
    expect(times[0]!.top - (button.y + button.height)).toBeCloseTo(16, 0)
    await example(page, 'days', 1280);
    [button, times] = [await box(day(page, 1).locator('button')), await boxes(day(page, 1).locator('label'))]
    expect(across(times)).toBe(4)
    for (const { left } of times) expect(left).toBeGreaterThan(button.x + button.width + 20)
    expect(Math.abs(times[0]!.top - button.y)).toBeLessThan(1)
    for (const { width } of times) expect(width).toBeGreaterThanOrEqual(152)
  })

  test('with no button every day is open', async ({ page }) => {
    await visit(page, 'examples/times/days.html', 390, 844, false)
    await expect(page.locator('ubc-choice label:visible')).toHaveCount(10)
  })
})

test.describe('sheet', () => {
  test('a choice, folded words and a plain line have the same columns, at 390 and 1280 px', async ({ page }) => {
    for (const width of [390, 1280]) {
      await example(page, 'sheet', width)
      const lines = await day(page, 0).locator(':scope > label, :scope > p, summary').evaluateAll((all) => all.map((el) => {
        const range = document.createRange()
        const words = [...el.childNodes].find((node) => node.nodeType === 3 && node.textContent!.trim())!
        range.setStart(words, words.textContent!.search(/\S/))
        range.setEnd(words, words.textContent!.trimEnd().length)
        const [time, place, own] = [range.getBoundingClientRect(), el.querySelector('small')!.getBoundingClientRect(), el.getBoundingClientRect()]
        return { start: Math.round(time.left), end: Math.round(place.right), oneLine: Math.abs(time.top + time.height / 2 - place.top - place.height / 2) < 4, height: own.height }
      }))
      expect(lines).toHaveLength(5)
      for (const each of lines) {
        expect(each).toMatchObject({ start: lines[0]!.start, end: lines[0]!.end, oneLine: true })
        expect(each.height).toBeGreaterThanOrEqual(44)
      }
      const [legend, first] = [await box(day(page, 0).locator('legend')), await box(day(page, 0).locator('label').first())]
      if (width === 1280) expect(first.x).toBeGreaterThanOrEqual(legend.x + legend.width)
      else expect(first.x).toBe(legend.x)
    }
  })

  test('why a time is gone is below the time, not at the end of the line', async ({ page }) => {
    for (const place of ['<small>Room 214</small> ', '']) {
      await put(page, question('sheet', group('Monday', choice(`10:15 am ${place}<small class="ubc-why">Just taken</small>`, 'a', ' checked'))), 390)
      const [why, label] = [await box(page.locator('.ubc-why')), await box(page.locator('label'))]
      expect(why.x).toBeCloseTo(label.x + 50, 0)
      expect(why.y).toBeGreaterThan(label.y + 30)
    }
  })
})

for (const layout of layouts)
  test.describe(`every layout: ${layout}`, () => {
    test('long words at 320 px, with 200% text and the text spacing of WCAG 1.4.12: a choice grows, and nothing is cut', async ({ page }) => {
      const words = 'Donnerstagnachmittagssprechstunde <small>Naturwissenschaftliches Institutsgebäude, Raum 214</small> <small class="ubc-why">Vor einem Augenblick vergeben</small>'
      const html = question(layout, `<nav class="week"><a href="#">Vorherige</a> <strong>11. bis 15. Januar</strong> <a href="#">Nächste</a></nav>${group('Donnerstag, der vierzehnte Januar <small>3 frei</small>', choice(words, 'a') + choice('10:45 am', 'b', ' checked') + '<details open><summary>5 vergeben</summary><p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>', layout === 'days' ? 'open' : undefined, layout === 'days' ? 'Chosen: 10:45 am' : '')}`)
      for (const width of [320, 1280]) {
        await put(page, html, width)
        for (const sheet of ['', ':root { font-size: 200% }', spacing, `:root { font-size: 200% } ${spacing}`]) {
          await adjust(page, sheet)
          await settle(page)
          expect(await cut(page), `${width} ${sheet}`).toEqual([])
          expect(await sideways(page), `${width} ${sheet}`).toBe(0)
        }
      }
    })

    test('40 times fit 320 px, and none covers another', async ({ page }) => {
      const times = Array.from({ length: 40 }, (_, i) => choice(`${9 + Math.floor(i / 4)}:${String((i % 4) * 15).padStart(2, '0')} am <small>Room 214</small>`, `${i}`)).join('')
      await put(page, question(layout, group('Monday', times, layout === 'days' ? 'open' : undefined)), 320)
      for (const width of [320, 1280]) {
        await page.setViewportSize({ width, height: 640 })
        await settle(page)
        const all = await boxes(page.locator('label'))
        expect(all).toHaveLength(40)
        expect(await sideways(page)).toBe(0)
        expect(all.flatMap((a, i) => all.slice(i + 1).filter((b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1))).toEqual([])
      }
    })

    test('each part to press is at least 44 px, in each theme', async ({ page }) => {
      for (const width of [320, 1280]) {
        await example(page, layout, width)
        for (const name of ['', ...themes]) {
          await adjust(page, name && read(`examples/themes/${name}.css`))
          await settle(page)
          const all = await boxes(page.locator('ubc-choice :is(label, summary, .ubc-open), .week a'))
          expect(all.length).toBeGreaterThan(6)
          for (const { width, height } of all) expect(Math.min(width, height), name).toBeGreaterThanOrEqual(43.99)
          expect(await cut(page), name).toEqual([])
          expect(await sideways(page), name).toBe(0)
        }
      }
    })

    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing in ${colorScheme}, in each theme, with a chosen time, one that is gone and one that is not free`, async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'the colours are the same in each browser')
        test.setTimeout(90_000)
        await page.emulateMedia({ colorScheme })
        await example(page, layout, 1280)
        await page.evaluate(() => {
          const [, , , chosen, gone, off] = document.querySelectorAll<HTMLInputElement>('ubc-choice input')
          for (const input of [chosen!, gone!]) { input.type = 'checkbox'; input.checked = true }
          off!.disabled = true
          for (const input of [gone!, off!]) input.parentElement!.insertAdjacentHTML('beforeend', '<small class="ubc-why">Just taken</small>')
          const button = chosen!.closest('fieldset')!.querySelector('.ubc-open')
          if (button) button.textContent = 'Chosen: 2:15 pm'
        })
        for (const name of ['', ...themes]) {
          await adjust(page, name && read(`examples/themes/${name}.css`))
          await settle(page)
          expect(await axe(page), name).toEqual([])
          // axe leaves out the words of a disabled choice. They say why, so they must be easy to read.
          const off = page.locator('label:has(:disabled)')
          for (const words of [off, off.locator('.ubc-why')]) expect(contrast(await css(words, 'color'), await css(page.locator('body'), 'background-color')), name).toBeGreaterThanOrEqual(4.5)
          const gone = page.locator('label:has(:checked):has(.ubc-why)')
          expect(contrast(await css(gone, 'color'), await css(gone, 'background-color')), name).toBeGreaterThanOrEqual(4.5)
        }
      })

    test('a chosen time that is gone does not look chosen, and has an edge', async ({ page }) => {
      await put(page, question(layout, group('Monday', choice('10:15 am', 'a', ' checked') + choice('10:30 am <small class="ubc-why">Just taken</small>', 'b').replaceAll('slot', 'other').replace('value', 'checked value'))))
      const [chosen, gone] = [page.locator('label').first(), page.locator('label').nth(1)]
      const bad = await css(gone, 'color')
      expect(bad).not.toBe(await css(chosen, 'color'))
      expect(await css(gone.locator('small'), 'color')).toBe(bad)
      expect(await css(gone, 'border-top-color', '::after')).toBe(bad)
      expect(await css(gone, 'border-top-width', '::after')).toBe('2px')
      expect(await css(gone, 'background-color')).toBe(await css(page.locator('body'), 'background-color'))
      if (layout === 'tiles') expect(await css(gone, 'content', '::before')).toBe('none')
    })

    test('an error shows at each free choice', async ({ page }) => {
      await put(page, question(layout, group('Monday', choice('10:15 am', 'a'))).replace('</legend>', '</legend><p class="ubc-error">Choose one.</p>'))
      const bad = await css(page.locator('.ubc-error'), 'color')
      expect(await css(layout === 'sheet' ? page.locator('input') : page.locator('label'), 'border-top-color', layout === 'sheet' ? undefined : '::after')).toBe(bad)
      const [error, first] = [await box(page.locator('.ubc-error')), await box(page.locator('fieldset fieldset'))]
      expect(first.y).toBeGreaterThanOrEqual(error.y + error.height)
    })

    test('forced colours show the chosen one', async ({ page }) => {
      await page.emulateMedia({ forcedColors: 'active' })
      for (const why of ['', ' <small class="ubc-why">Just taken</small>']) {
        await put(page, question(layout, group('Monday', choice('10:15 am', 'a') + choice(`10:30 am${why}`, 'b', ' checked'))))
        expect(await css(page.locator('label').nth(1), 'border-top-width', '::after')).toBe('4px')
        expect(await css(page.locator('label').first(), 'border-top-width', '::after')).not.toBe('4px')
      }
    })

    test('a rule of an app with one class wins', async ({ page }) => {
      await example(page, layout, 390)
      await page.evaluate(() => document.querySelectorAll('ubc-choice, ubc-choice *').forEach((el) => el.classList.add('mine')))
      await adjust(page, '.mine { background-color: rgb(1, 2, 3); color: rgb(4, 5, 6); margin: 7px; padding: 9px }')
      const wrong = await page.locator('.mine').evaluateAll((all) => all.filter((el) => {
        const { backgroundColor, color, marginTop, paddingLeft } = getComputedStyle(el)
        return backgroundColor !== 'rgb(1, 2, 3)' || color !== 'rgb(4, 5, 6)' || marginTop !== '7px' || paddingLeft !== '9px'
      }).map((el) => el.outerHTML.slice(0, 80)))
      expect(wrong).toEqual([])
    })

    test('each --ubc-choice value still works', async ({ page }) => {
      await put(page, question(layout, group('Monday', choice('10:15 am', 'a') + choice('10:30 am', 'b') + choice('10:45 am', 'c', ' checked') + choice('11:00 am', 'd'), layout === 'days' ? 'open' : undefined)), 390)
      const [plain, chosen] = [page.locator('label').first(), page.locator('label').nth(2)]
      const space = async () => { const [a, , c] = await boxes(page.locator('label')); return layout === 'days' ? c!.top - a!.bottom : (await boxes(page.locator('label')))[3]!.top - a!.bottom }
      const wide = async () => parseFloat(await css(plain, 'padding-right'))
      for (const [name, value, get, wanted] of [
        ['background', 'rgb(1, 2, 3)', () => css(plain, 'background-color'), 'rgb(1, 2, 3)'],
        ['edge', 'rgb(1, 2, 3)', () => css(plain, 'border-top-color', '::after'), 'rgb(1, 2, 3)'],
        ['edge-width', '5px', () => css(plain, 'border-top-width', '::after'), '5px'],
        ['edge-width', '5px', () => css(chosen, 'border-top-width', '::after'), '5px'],
        ['radius', '9px', () => css(plain, 'border-top-left-radius'), '9px'],
        ['chosen-background', 'rgb(1, 2, 3)', () => css(chosen, 'background-color'), 'rgb(1, 2, 3)'],
        ['chosen-text', 'rgb(1, 2, 3)', () => css(chosen, 'color'), 'rgb(1, 2, 3)'],
        ['chosen-edge', 'rgb(1, 2, 3)', () => css(chosen, 'border-top-color', '::after'), 'rgb(1, 2, 3)'],
        ['chosen-edge-width', '6px', () => css(chosen, 'border-top-width', '::after'), '6px'],
        ['weight', '300', () => css(plain, 'font-weight'), '300'],
        ['chosen-weight', '900', () => css(chosen, 'font-weight'), '900'],
      ] as const) {
        await adjust(page, '')
        expect(await get(), `${name} is not so already`).not.toBe(wanted)
        await adjust(page, `:root { --ubc-choice-${name}: ${value} }`)
        expect(await get(), name).toBe(wanted)
      }
      for (const [name, get] of [['gap', space], ['padding', wide]] as const) {
        await adjust(page, '')
        const before = await get()
        await adjust(page, `:root { --ubc-choice-${name}: 40px }`)
        expect(await get(), name).toBeGreaterThan(before + 3)
      }
    })
  })

test('the three parts of the week are on one line, in their places, also when one link is not there', async ({ page }) => {
  for (const width of [320, 1280]) {
    await visit(page, 'examples/times/none.html', width, 844, false)
    const [week, all] = [await box(page.locator('.week')), await boxes(page.locator('.week > *'))]
    const middle = (each: DOMRect) => each.top + each.height / 2
    for (const each of all) expect(Math.abs(middle(each) - middle(all[0]!))).toBeLessThan(2)
    expect(all[0]!.left).toBeCloseTo(week.x, 0)
    expect(all[2]!.right).toBeCloseTo(week.x + week.width, 0)
    await page.locator('.week a').first().evaluate((el) => el.remove())
    const now = await box(page.locator('.week strong'))
    expect(Math.abs(now.x + now.width / 2 - week.x - week.width / 2)).toBeLessThan(40)
  }
})
