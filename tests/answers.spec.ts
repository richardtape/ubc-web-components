import { readFileSync } from 'node:fs'
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { open } from './open.ts'
import { serve } from './server.ts'

const [one, many, rating, quiz, times, reflection] = ['choice/one', 'choice/many', 'choice/rating', 'choice/quiz', 'choice/times', 'writing/reflection'].map((name) => `examples/${name}.html`) as [string, string, string, string, string, string]
const marked = ['one', 'many', 'rating', 'quiz'].map((name) => `examples/choice/marked-${name}.html`)
const examples = [one, many, rating, quiz, times, reflection, ...marked, 'examples/choice/sent.html', 'examples/writing/sent.html', 'examples/writing/signed-out.html']
const wcag = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

let said: string[]
test.beforeEach(({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
})

/** Two frames: one for an element to draw, one for what that drawing changes. */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(done)))))

const visit = async (page: Page, path: string, { width = 390, script = true } = {}) => {
  await page.setViewportSize({ width, height: 844 })
  await open(page, path, { script })
  if (script) await page.waitForFunction(() => customElements.get('ubc-choice') && customElements.get('ubc-writing'), undefined, { timeout: 3000 })
  await settle(page)
}

/** Opens a page, then puts this HTML in it, as an app that draws its own page does. */
const put = async (page: Page, html: string, width?: number) => {
  await visit(page, one, { width })
  await page.evaluate((text) => { document.body.innerHTML = text }, html)
  await settle(page)
}

/** Adds a sheet, as an app does. */
const adjust = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets = [sheet]
  }, css)

const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Presses the words, as a person does. They can be in front of the input. */
const pick = (input: Locator) => input.locator('xpath=..').click({ position: { x: 10, y: 10 } })

/** The words under 4.5 to 1. axe does not look at the words of a disabled input, and this does. */
const faint = (part: Locator) =>
  part.evaluateAll((parts) => {
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
    const paint = (colors: string[]) => {
      canvas.globalAlpha = 1
      for (const color of colors) { canvas.fillStyle = color; canvas.fillRect(0, 0, 1, 1) }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((each) => (each / 255 <= 0.04045 ? each / 255 / 12.92 : ((each / 255 + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05
    }
    return parts.flatMap((root) => [root, ...root.querySelectorAll('*')]).filter((el) => [...el.childNodes].some((node) => node instanceof Text && node.data.trim())).flatMap((el) => {
      const above: Element[] = []
      for (let each: Element | null = el; each; each = each.parentElement) above.unshift(each)
      if (el.matches('[kind="rating"] label')) above.push(el.querySelector('input')!) // it is the box behind the number
      const back = ['white', ...above.map((each) => getComputedStyle(each).backgroundColor)]
      const [a, b] = [paint(back), paint([...back, getComputedStyle(el).color])]
      const ratio = (Math.max(a, b) / Math.min(a, b)) * above.reduce((all, each) => all * Number(getComputedStyle(each).opacity), 1)
      return ratio < 4.5 ? [`${el.textContent!.trim()}: ${ratio.toFixed(2)}`] : []
    })
  })

/** What the form of the page would post. */
const posts = (page: Page) => page.evaluate(() => [...new FormData(document.querySelector('form')!)].map(([name, value]) => `${name}=${value}`))

/** Presses the button that sends, and returns what the browser posted, or undefined when it posted nothing. */
const send = async (page: Page, name: string | RegExp = /^Send/) => {
  const posted = page.waitForRequest((request) => request.method() === 'POST', { timeout: 1500 }).catch(() => undefined)
  await page.getByRole('button', { name }).click()
  const request = await posted
  if (!request) return undefined
  await page.waitForURL(/sent\.html/)
  return new URLSearchParams(request.postData() ?? '').toString()
}

const input = (type: string, name: string, words: readonly (string | number)[], more = '') =>
  words.map((word) => `<label><input type="${type}" name="${name}" value="${word}"${more}> ${word}</label>`).join('')
const choice = (attributes: string, inside: string, question = 'Which one?') =>
  `<main><form method="post" action="sent.html"><ubc-choice ${attributes}><fieldset><legend>${question}</legend>${inside}</fieldset></ubc-choice><button>Send</button><button type="reset">Reset</button></form></main>`
const writing = (attributes: string, textarea = '<textarea name="t" autocomplete="off"></textarea>') =>
  `<main><form method="post" action="sent.html"><ubc-writing ${attributes}><label>What did you learn? ${textarea}</label></ubc-writing><button>Send</button><button type="reset">Reset</button></form></main>`

const drafts = (page: Page) => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key !== 'ubc-writing token').map(([, value]) => value).join('\n'))
const box = (page: Page) => page.locator('textarea')
const count = (page: Page) => page.locator('ubc-writing .count')
const status = (page: Page) => page.locator('ubc-writing [role="status"]')

for (const path of examples)
  test.describe(path, () => {
    for (const colorScheme of ['light', 'dark'] as const)
      test(`axe finds nothing, ${colorScheme}: as it opens, answered, and in error`, async ({ page }) => {
        await page.emulateMedia({ colorScheme })
        await visit(page, path)
        const clean = async (state: string) => {
          for (const width of [1440, 320]) {
            await page.setViewportSize({ width, height: 844 })
            await settle(page)
            expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations, `${state}, ${width}`).toEqual([])
          }
        }
        await clean('as it opens')
        if (!(await page.locator('form').count())) return
        await page.evaluate(() => document.forms[0]!.checkValidity())
        await expect(page.locator('.ubc-error').first()).toBeVisible()
        await clean('in error')
        for (const group of await page.locator('ubc-choice').all()) await pick(group.locator('input:enabled').nth(1))
        for (const each of await box(page).all()) await each.fill('Ice. '.repeat(120))
        await clean('answered')
      })

    test('it is a page to copy, and it fits 320 px, also with the text spacing of WCAG 1.4.12', async ({ page }) => {
      await visit(page, path, { width: 320 })
      const html = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
      expect(html).toContain('<link rel="stylesheet" href="/ui/theme.css">')
      expect(html).toContain('<script type="module" src="/ui/ubc.js"></script>')
      expect(html).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=/)
      expect(await sideways(page)).toBe(0)
      await adjust(page, '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }')
      expect(await sideways(page)).toBe(0)
      const cut = await page.locator('label, legend, button, h1').evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1 && !el.querySelector('small')).map((el) => el.textContent))
      expect(cut).toEqual([])
      expect(said).toEqual([])
    })
  })

test.describe('an ordinary form post', () => {
  for (const script of [true, false])
    test(`carries the answers ${script ? 'with' : 'without'} the script`, async ({ page }) => {
      await visit(page, quiz, { script })
      await page.getByLabel('Water vapour').first().check()
      await page.getByLabel('Ice sheets').check()
      await page.getByLabel('Carbon in the deep ocean').check()
      await box(page).fill('Snow & ice melt.')
      await pick(page.getByLabel('4'))
      expect(await posts(page)).toEqual(['gas=vapour', 'slow=ice-sheets', 'slow=ocean', 'example=Snow & ice melt.', 'sure=4'].map((each) => each.replace('gas=vapour', 'gas=water')))
      expect(await send(page)).toBe('gas=water&slow=ice-sheets&slow=ocean&example=Snow+%26+ice+melt.&sure=4')
    })

  test('without the script the answers already look right', async ({ page }) => {
    const look = async () => ({
      labels: await page.locator('ubc-choice label').evaluateAll((all) => all.map((el) => {
        const { width, height } = el.getBoundingClientRect()
        return [Math.round(width), Math.round(height), getComputedStyle(el).backgroundColor]
      })),
      numbers: await page.locator('[kind="rating"] input').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().height))),
    })
    await visit(page, quiz, { script: false })
    const before = await look()
    await visit(page, quiz)
    expect(await look()).toEqual(before)
    expect(before.labels[0]![1]).toBeGreaterThanOrEqual(56)
  })
})

test.describe('ubc-choice', () => {
  test('the question names the group once, and each input has only its own words', async ({ page }) => {
    await visit(page, one)
    await expect(page.getByRole('group')).toHaveCount(1)
    await expect(page.getByRole('group')).toHaveAccessibleName('Which gas contributes most to Earth’s natural greenhouse effect?')
    await expect(page.getByRole('radio').first()).toHaveAccessibleName('Water vapour')
  })

  test('without a fieldset the element is the group, and it asks for a name', async ({ page }) => {
    await put(page, `<main><h2 id="q">Which?</h2><ubc-choice name="a" aria-labelledby="q">${input('radio', 'a', [1, 2])}</ubc-choice></main>`)
    await expect(page.getByRole('group', { name: 'Which?' })).toHaveCount(1)
    expect(said).toEqual([])
    await put(page, `<main><ubc-choice name="a">${input('radio', 'a', [1, 2])}</ubc-choice></main>`)
    expect(said).toEqual([expect.stringContaining('<legend>')])
  })

  test('each choice is one large target, and a press anywhere on it chooses it', async ({ page }) => {
    await visit(page, one, { width: 320 })
    for (const label of await page.locator('label').all()) {
      const { width, height } = (await label.boundingBox())!
      expect(height).toBeGreaterThanOrEqual(44)
      await label.click({ position: { x: width - 5, y: 5 } })
      await expect(label.locator('input')).toBeChecked()
    }
  })

  test('words with a tag in the middle stay one sentence', async ({ page }) => {
    await put(page, choice('name="a"', '<label><input type="radio" name="a" value="1"> CO<sub>2</sub> gas</label>'))
    const gap = await page.locator('sub').evaluate((sub) => {
      const before = document.createRange()
      before.selectNodeContents(sub.previousSibling!)
      return sub.getBoundingClientRect().left - before.getBoundingClientRect().right
    })
    expect(Math.abs(gap)).toBeLessThan(2)
  })

  test('the chosen one has a mark, not only a colour, also in forced colours', async ({ page }) => {
    for (const path of [one, many, rating]) {
      await visit(page, path)
      const first = page.locator('input').first()
      await pick(first)
      const mark = await first.evaluate((el) => getComputedStyle(el, '::before').content + getComputedStyle(el, '::before').width)
      expect(mark, path).toMatch(/^""[1-9]/)
    }
    await page.emulateMedia({ forcedColors: 'active' })
    for (const path of [one, rating]) {
      await visit(page, path)
      const label = page.locator('label').nth(1)
      const before = await label.screenshot()
      await pick(label.locator('input'))
      await page.evaluate(() => (document.activeElement as HTMLElement).blur())
      expect((await label.screenshot()).equals(before), path).toBe(false)
    }
  })

  test('the focus shows around the choice, and 3 to 1 against the page', async ({ page }) => {
    for (const [path, ringed] of [[one, 'label'], [many, 'label'], [rating, 'input']] as const) {
      await visit(page, path)
      const first = page.locator('input').first()
      await page.keyboard.press('Tab')
      await first.evaluate((el: HTMLInputElement) => { el.checked = true; el.focus() })
      const ring = await (ringed === 'label' ? page.locator('label').first() : first).evaluate((el) => `${getComputedStyle(el).outlineStyle} ${getComputedStyle(el).outlineWidth}`)
      expect(ring, path).toBe('solid 3px')
    }
  })

  test('the arrow keys move and choose, as for any radio button', async ({ page }) => {
    await visit(page, rating)
    await page.locator('input[name="sure"]').first().focus()
    await page.keyboard.press('Space')
    for (const value of ['2', '3']) {
      await page.keyboard.press('ArrowRight')
      await expect(page.locator(`input[name="sure"][value="${value}"]`)).toBeChecked()
      await expect(page.locator(`input[name="sure"][value="${value}"]`)).toBeFocused()
    }
  })

  test('five numbers and ten are each on one line at 320 px, and large enough', async ({ page }) => {
    for (const script of [true, false]) {
      await visit(page, rating, { width: 320, script })
      for (const [name, length] of [['sure', 5], ['pace', 10]] as const) {
        const cells = await page.locator(`input[name="${name}"]`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
        expect(cells).toHaveLength(length)
        expect(new Set(cells.map(({ top }) => Math.round(top))).size, name).toBe(1)
        for (const { width, height } of cells) {
          expect(width, name).toBeGreaterThanOrEqual(24)
          expect(height, name).toBeGreaterThanOrEqual(44)
        }
        for (let i = 1; i < length; i++) expect(cells[i]!.left).toBeGreaterThanOrEqual(cells[i - 1]!.right)
      }
      expect(await sideways(page)).toBe(0)
    }
  })

  test('no content can push a number to a second line', async ({ page }) => {
    await put(page, choice('name="a" kind="rating"', input('radio', 'a', [1, 2, 3, 4, 'Extraordinarily'])), 320)
    await adjust(page, ':root { font-size: 200% }')
    const tops = await page.locator('input').evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)))
    expect(new Set(tops).size).toBe(1)
    expect(await sideways(page)).toBe(0)
  })

  test('the words at the ends belong to their numbers, and stay inside the group', async ({ page }) => {
    await visit(page, rating, { width: 320 })
    await expect(page.locator('input[name="sure"]').first()).toHaveAccessibleName('1 Not sure')
    await expect(page.locator('input[name="sure"]').last()).toHaveAccessibleName('5 Very sure')
    for (const name of ['sure', 'pace']) {
      const group = (await page.locator(`ubc-choice[name="${name}"] fieldset`).boundingBox())!
      const [low, high] = await page.locator(`ubc-choice[name="${name}"] label small`).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))
      expect(low!.left).toBeGreaterThanOrEqual(group.x - 1)
      expect(high!.right).toBeLessThanOrEqual(group.x + group.width + 1)
      expect(low!.right).toBeLessThanOrEqual(high!.left)
      expect(low!.height).toBeLessThan(30)
    }
  })

  test('more than ten numbers warn', async ({ page }) => {
    await put(page, choice('name="a" kind="rating"', input('radio', 'a', Array.from({ length: 11 }, (_, i) => i))))
    expect(said).toEqual([expect.stringMatching(/ten/)])
  })

  test('inputs that disagree with the element are put right, with one warning', async ({ page }) => {
    await put(page, choice('name="a" kind="one"', input('checkbox', 'a', [1, 2], ' checked') + input('radio', 'b', [3])))
    expect(said).toEqual([expect.stringMatching(/<ubc-choice>.*3 of its 3 inputs.*name="a".*type="radio"/)])
    expect(await posts(page)).toHaveLength(1)
    await page.getByLabel('3').check()
    expect(await posts(page)).toEqual(['a=3'])
    said = []
    await put(page, choice('name="a" kind="many"', input('radio', 'a', [1, 2, 3])))
    await page.getByLabel('1').check()
    await page.getByLabel('3').check()
    expect(await posts(page)).toEqual(['a=1', 'a=3'])
    expect(said).toHaveLength(1)
  })

  test('an input with no value, and a wrong kind, each warn', async ({ page }) => {
    await put(page, choice('name="a"', '<label><input type="radio" name="a"> One</label>'))
    expect(said).toEqual([expect.stringMatching(/value/)])
    said = []
    await put(page, choice('name="a" kind="several"', input('radio', 'a', [1])))
    expect(said).toEqual([expect.stringMatching(/"several".*one, many or rating/)])
  })

  for (const path of [one, many])
    test(`${path}: with no answer the form stays, says why in words, and puts the focus on the first choice`, async ({ page }) => {
      await visit(page, path)
      expect(await send(page)).toBeUndefined()
      const error = page.locator('.ubc-error')
      await expect(error).toBeVisible()
      await expect(error).toHaveText(/\w+ \w+/)
      expect(await page.locator('label').first().evaluate((el) => getComputedStyle(el, '::after').borderTopColor)).toBe(await error.evaluate((el) => getComputedStyle(el).color))
      const first = page.locator('input').first()
      await expect(first).toBeFocused()
      await expect(first).toHaveAccessibleDescription(await error.innerText())
      expect(await page.locator('input').evaluateAll((all) => (all[0] as HTMLInputElement).validationMessage)).toBe(await error.innerText())
      await expect(page.getByRole('group')).not.toHaveAccessibleName(await error.innerText())

      await page.locator('input').nth(1).check()
      await expect(error).toHaveCount(0)
      await expect(first).toHaveAccessibleDescription('')
      expect(await send(page)).toContain('=')
    })

  test('many: one answer is enough, and taking it away asks again', async ({ page }) => {
    await visit(page, many)
    const valid = () => page.evaluate(() => document.forms[0]!.checkValidity())
    expect(await valid()).toBe(false)
    await expect(page.locator('.ubc-error')).toHaveText('Choose at least one answer.')
    await page.locator('input').nth(3).check()
    expect(await valid()).toBe(true)
    await page.locator('input').nth(3).uncheck()
    expect(await valid()).toBe(false)
    await page.locator('ubc-choice').evaluate((el) => el.removeAttribute('required'))
    await settle(page)
    expect(await valid()).toBe(true)
  })

  test('many: a choice that the app makes with a script counts when the person sends', async ({ page }) => {
    await visit(page, many)
    await page.locator('input').nth(2).evaluate((el: HTMLInputElement) => { el.checked = true })
    expect(await send(page)).toBe('feedback=permafrost')
  })

  test('many: a disabled group asks for nothing, and an enabled one does', async ({ page }) => {
    await put(page, choice('name="a" kind="many" required', input('checkbox', 'a', [1, 2])).replace('<fieldset>', '<fieldset disabled>'))
    const valid = () => page.evaluate(() => document.forms[0]!.checkValidity())
    expect(await valid()).toBe(true)
    await page.locator('fieldset').evaluate((el: HTMLFieldSetElement) => { el.disabled = false })
    await settle(page)
    expect(await valid()).toBe(false)
    // The first box can close by itself: then the next one carries the message.
    await page.locator('input').first().evaluate((el: HTMLInputElement) => { el.disabled = true })
    await settle(page)
    expect(await valid()).toBe(false)
  })

  test('reset takes the error and the answer away, and asks again', async ({ page }) => {
    await put(page, choice('name="a" kind="many" required', input('checkbox', 'a', [1, 2])))
    await page.getByLabel('1').check()
    await page.getByRole('button', { name: 'Reset' }).click()
    await settle(page)
    await expect(page.locator('.ubc-error')).toHaveCount(0)
    expect(await send(page)).toBeUndefined()
    await expect(page.locator('.ubc-error')).toBeVisible()
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.locator('.ubc-error')).toHaveCount(0)
  })

  test('setting attributes and adding a choice keeps the answer and the focus', async ({ page }) => {
    await visit(page, one)
    await page.locator('input').nth(2).check()
    await page.locator('input').nth(2).focus() // Safari does not focus a radio button that a person presses
    await page.locator('ubc-choice').evaluate((el) => {
      el.removeAttribute('required')
      el.setAttribute('data-round', '2')
      el.querySelector('fieldset')!.insertAdjacentHTML('beforeend', '<label><input type="radio" name="gas" value="argon"> Argon</label>')
    })
    await settle(page)
    await expect(page.locator('input').nth(2)).toBeChecked()
    await expect(page.locator('input').nth(2)).toBeFocused()
    expect(await page.locator('input').evaluateAll((all) => all.some((el) => (el as HTMLInputElement).required))).toBe(false)
  })

  test('labels hold HTML as words, other writing, emoji and 2,000 characters', async ({ page }) => {
    const words = ['<img src=x onerror=alert(1)>', 'بخار الماء هو الجواب', '👩🏽‍🔬 لا 🌍', 'w'.repeat(2000)]
    await put(page, choice('name="a"', input('radio', 'a', [1, 2, 3, 4])), 320)
    await page.locator('label').evaluateAll((labels, all) => labels.forEach((label, i) => { label.lastChild!.textContent = all[i]! }), words)
    await settle(page)
    expect(await sideways(page)).toBe(0)
    for (const [i, each] of words.entries()) await expect(page.locator('label').nth(i)).toHaveText(each)
    await expect(page.locator('label img')).toHaveCount(0)
    await page.evaluate(() => { document.documentElement.dir = 'rtl' })
    const label = (await page.locator('label').nth(1).boundingBox())!
    const radio = (await page.locator('input').nth(1).boundingBox())!
    expect(radio.x).toBeGreaterThan(label.x + label.width / 2)
    expect(await sideways(page)).toBe(0)
  })

  test('groups inside the question have a smaller legend and a name of their own, and post one value', async ({ page }) => {
    await visit(page, times)
    await expect(page.getByRole('group')).toHaveCount(3)
    await expect(page.getByRole('group').first()).toHaveAccessibleName(/^Choose a time to meet/)
    await expect(page.getByRole('group', { name: 'Tuesday 13 January', exact: true }).getByRole('radio')).toHaveCount(3)
    const size = (at: number) => page.locator('legend').nth(at).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    expect(await size(1)).toBeLessThan(await size(0))
    expect(await size(1)).toBe(16)
    expect(await send(page, 'Book this time')).toBeUndefined()
    expect(await page.locator('.ubc-error').evaluate((el) => el.previousElementSibling!.textContent)).toContain('Choose a time to meet')
    await page.getByLabel('10:00').check()
    await page.getByLabel('14:15').check()
    expect(await send(page, 'Book this time')).toBe('time=15-1415')
  })

  test('a choice that is not available says why at full contrast, and has another shape', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, times)
      const taken = page.locator('label', { hasText: 'Taken' }).first()
      expect(await faint(taken)).toEqual([])
      expect(await taken.evaluate((el) => [getComputedStyle(el, '::after').borderTopStyle, getComputedStyle(el.querySelector('input')!, '::before').content])).toEqual(['dashed', '""'])
      await expect(taken.locator('input')).toHaveAccessibleName('10:15 Taken')
    }
  })

  test('a whole group that is closed looks like choices that are not available', async ({ page }) => {
    await put(page, choice('name="a"', `<fieldset disabled><legend>Monday</legend>${input('radio', 'a', [1])}</fieldset><fieldset><legend>Tuesday</legend>${input('radio', 'a', [2])}<label><input type="radio" name="a" value="3" disabled> 3</label></fieldset>`))
    const looks = await page.locator('label').evaluateAll((all) => all.map((el) => {
      const [edge, line] = [getComputedStyle(el, '::after'), getComputedStyle(el.querySelector('input')!, '::before')]
      return [edge.borderTopStyle, edge.borderTopColor, getComputedStyle(el).backgroundColor, getComputedStyle(el).cursor, line.content, line.rotate].join()
    }))
    expect(looks[0]).toBe(looks[2])
    expect(looks[0]).not.toBe(looks[1])
    expect(looks[0]).toContain('dashed')
  })

  test('direction B comes from named values alone, and choosing moves nothing', async ({ page }) => {
    await visit(page, one)
    await adjust(page, `:root {
      --ubc-choice-background: transparent; --ubc-choice-edge-width: 0 0 1px 0; --ubc-choice-padding: 0px; --ubc-choice-gap: 0px;
      --ubc-choice-weight: 400; --ubc-choice-chosen-weight: 600; --ubc-choice-chosen-background: transparent;
      --ubc-choice-chosen-text: var(--ubc-color-action); --ubc-choice-chosen-edge-width: 0 0 3px 0 }`)
    const edge = (at: number) => page.locator('label').nth(at).evaluate((el) => getComputedStyle(el, '::after').borderWidth)
    const places = () => page.locator('label').evaluateAll((all) => all.map((el) => el.getBoundingClientRect().top))
    const before = await places()
    expect(await edge(1)).toBe('0px 0px 1px')
    await page.locator('input').nth(1).check()
    expect(await edge(1)).toBe('0px 0px 3px')
    expect(await places()).toEqual(before)
    const chosen = await page.locator('label').nth(1).evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).fontWeight, getComputedStyle(el).color])
    const action = await page.locator('ubc-app').evaluate((el) => {
      const probe = el.appendChild(document.createElement('i'))
      probe.style.color = 'var(--ubc-color-action)'
      return getComputedStyle(probe).color
    })
    expect(chosen).toEqual(['rgba(0, 0, 0, 0)', '600', action])
    const [label, radio] = [(await page.locator('label').nth(1).boundingBox())!, (await page.locator('input').nth(1).boundingBox())!]
    expect(radio.x).toBe(label.x)
  })
})

test.describe('ubc-writing', () => {
  test('the count is visible, and says how many are too many', async ({ page }) => {
    await put(page, writing('name="t" max="10"'))
    await expect(count(page)).toHaveText('10 characters left')
    await expect(box(page)).toHaveAccessibleDescription('At most 10 characters.')
    await box(page).fill('123456789')
    await expect(count(page)).toHaveText('1 character left')
    await box(page).fill('1234567890123')
    await expect(count(page)).toHaveText('3 characters too many')
  })

  test('a long paste keeps every word, and the form says why it stays', async ({ page }) => {
    await put(page, writing('name="t" max="10"', '<textarea name="t" maxlength="10"></textarea>'))
    await box(page).focus()
    await page.evaluate(() => document.execCommand('insertText', false, 'abcdefghijklmnop'))
    await expect(box(page)).toHaveValue('abcdefghijklmnop')
    expect(await send(page)).toBeUndefined()
    await expect(box(page)).toBeFocused()
    await expect(page.locator('.ubc-error')).toHaveText('Shorten this to 10 characters or fewer.')
    await expect(box(page)).toHaveAccessibleDescription('At most 10 characters. Shorten this to 10 characters or fewer.')
    await box(page).fill('abc')
    await expect(page.locator('.ubc-error')).toHaveCount(0)
    expect(await send(page)).toBe('t=abc')
  })

  test('a required box that is empty says so in words', async ({ page }) => {
    await visit(page, reflection)
    expect(await send(page)).toBeUndefined()
    await expect(page.locator('.ubc-error')).toBeVisible()
    await expect(box(page)).toBeFocused()
    await expect(box(page)).toHaveAccessibleDescription(/one idea from class.*At most 500 characters\. \w+/)
    await expect(box(page)).toHaveAccessibleName('What changed your mind this week?')
    await box(page).pressSequentially('A')
    await expect(page.locator('.ubc-error')).toHaveCount(0)
  })

  test('a screen reader hears the count near the limit, and not at each key', async ({ page }) => {
    await put(page, writing('name="t" max="100"'))
    await page.evaluate(() => {
      const log: string[] = ((window as unknown as { log: string[] }).log = [])
      const part = document.querySelector('ubc-writing')!.shadowRoot!.querySelector('[role="status"]')!
      new MutationObserver(() => log.push(part.textContent!)).observe(part, { childList: true, characterData: true, subtree: true })
    })
    const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log)
    await box(page).pressSequentially('a'.repeat(50))
    await page.waitForTimeout(1200)
    expect(await log()).toEqual([])
    await box(page).fill('a'.repeat(85))
    await box(page).press('End')
    await box(page).pressSequentially('bcdef')
    await expect(status(page)).toHaveText('10 characters left')
    expect(await log()).toEqual(['10 characters left'])
    await box(page).pressSequentially('a'.repeat(11))
    await expect(status(page)).toHaveText('1 character too many')
  })

  for (const old of [false, true]) test(`the box grows and shrinks with its words, and the page does not jump${old ? ', in a browser without field-sizing' : ''}`, async ({ page }) => {
    if (old) await page.addInitScript(() => { CSS.supports = () => false })
    await put(page, writing('name="t"') + '<div class="after"></div>')
    await adjust(page, `.after { block-size: 1500px } ${old ? 'ubc-writing textarea { field-sizing: fixed }' : ''}`)
    const height = async () => (await box(page).boundingBox())!.height
    const small = await height()
    await box(page).fill('line\n'.repeat(30))
    await expect.poll(height).toBeGreaterThan(small * 3)
    expect(await box(page).evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1)
    await settle(page) // Firefox scrolls to the caret a moment after the words come
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))
    const at = await page.evaluate(() => scrollY)
    await box(page).evaluate((el: HTMLTextAreaElement) => { el.focus({ preventScroll: true }); el.setRangeText('x', 0, 0); el.dispatchEvent(new InputEvent('input', { bubbles: true })) })
    await settle(page)
    expect(await page.evaluate(() => scrollY)).toBe(at)
    await box(page).fill('')
    await expect.poll(height).toBe(small)
    await box(page).fill('word '.repeat(80))
    const wide = await height()
    await page.setViewportSize({ width: 320, height: 844 })
    await expect.poll(height).toBeGreaterThan(wide)
  })

  test('the last line that a person types stays on the screen', async ({ page }) => {
    await put(page, writing('name="t"'))
    await box(page).focus()
    for (let i = 0; i < 40; i++) await page.keyboard.press('Enter')
    await settle(page)
    const { y, height } = (await box(page).boundingBox())!
    expect(y + height).toBeLessThanOrEqual(844)
  })

  test('changes around a person who types keep the words, the focus, the caret and the composition', async ({ page, browserName }) => {
    await put(page, writing('name="t" max="50" keep="a"') + '<p class="near">Near</p>')
    await box(page).pressSequentially('Hello world')
    await box(page).evaluate((el: HTMLTextAreaElement) => { el.setSelectionRange(5, 5); (window as unknown as { same: Element }).same = el })
    const client = browserName === 'chromium' ? await page.context().newCDPSession(page) : undefined
    await client?.send('Input.imeSetComposition', { text: 'にほ', selectionStart: 2, selectionEnd: 2 })
    const middle = client ? 'Helloにほ world' : 'Hello world'
    await page.evaluate(() => {
      const el = document.querySelector('ubc-writing')!
      const ended = () => document.body.setAttribute('data-ended', '')
      el.addEventListener('compositionend', ended)
      el.setAttribute('max', '20')
      el.setAttribute('keep', 'b')
      el.setAttribute('data-x', '1')
      document.querySelector('.near')!.innerHTML = '<b>New</b>'
      el.querySelector('label')!.firstChild!.textContent = 'What did you really learn? '
    })
    await settle(page)
    await expect(box(page)).toHaveValue(middle)
    await expect(box(page)).toBeFocused()
    expect(await box(page).evaluate((el: HTMLTextAreaElement) => [el.selectionStart, el === (window as unknown as { same: Element }).same])).toEqual([client ? 7 : 5, true])
    if (client) {
      await expect(page.locator('body')).not.toHaveAttribute('data-ended')
      await client.send('Input.insertText', { text: '日本' })
      await expect(box(page)).toHaveValue('Hello日本 world')
    }
  })

  test('a different name in the textarea is put right, and no textarea warns', async ({ page }) => {
    await put(page, writing('name="t"', '<textarea name="other">x</textarea>'))
    expect(said).toEqual([expect.stringMatching(/name="other".*name="t"/)])
    expect(await posts(page)).toEqual(['t=x'])
    said = []
    await put(page, '<main><ubc-writing name="t"></ubc-writing></main>')
    expect(said).toEqual([expect.stringMatching(/<textarea>/)])
    said = []
    await put(page, writing('name="t" max="many"'))
    expect(said).toEqual([expect.stringMatching(/max.*"many"/)])
  })

  test('holds HTML as words, other writing, emoji and 2,000 characters with no space', async ({ page }) => {
    await put(page, writing('name="t" max="9000" keep="k"'), 320)
    const words = `<b onclick="x">مرحبا</b> 👩🏽‍🔬 ${'w'.repeat(2000)}`
    await box(page).fill(words)
    expect(await sideways(page)).toBe(0)
    await expect(count(page)).toHaveText(`${(9000 - words.length).toLocaleString('en')} characters left`)
    await page.evaluate(() => { document.documentElement.dir = 'rtl' })
    expect(await sideways(page)).toBe(0)
    await visit(page, one)
    await put(page, writing('name="t" max="9000" keep="k"'), 320)
    await expect(box(page)).toHaveValue(words)
  })
})

test.describe('a kept draft', () => {
  const words = 'Ice reflects light.'

  test('returns after a reload, and is gone after sending', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    await visit(page, reflection)
    await expect(box(page)).toHaveValue(words)
    await expect(count(page)).toHaveText(`${500 - words.length} characters left`)
    expect(await send(page)).toBe('reflection=Ice+reflects+light.')
    expect(await drafts(page)).toBe('')
    await visit(page, reflection)
    await expect(box(page)).toHaveValue('')
  })

  test('stays when the browser stops the form, and when the app stops it', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill('w'.repeat(501))
    expect(await send(page)).toBeUndefined()
    await visit(page, reflection)
    await expect(box(page)).toHaveValue('w'.repeat(501))

    await box(page).fill(words)
    await page.evaluate(() => addEventListener('submit', (event) => event.preventDefault())) // later than ours
    expect(await send(page)).toBeUndefined()
    await visit(page, reflection)
    await expect(box(page)).toHaveValue(words)
  })

  test('stays when a person writes more after a send that did not leave the page', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill('First')
    await page.route('**/sent.html', (route) => route.fulfill({ status: 204 })) // the browser stays on the page
    const posted = page.waitForRequest('**/sent.html')
    await page.getByRole('button', { name: 'Send reflection' }).click()
    await posted
    await box(page).fill('Second')
    await visit(page, reflection)
    await expect(box(page)).toHaveValue('Second')
  })

  test('clear() removes the draft, and leaves the words on the page', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    expect(await drafts(page)).toContain(words)
    await page.locator('ubc-writing').evaluate((el) => (el as HTMLElement & { clear(): void }).clear())
    expect(await drafts(page)).toBe('')
    await expect(box(page)).toHaveValue(words)
    await visit(page, reflection)
    await expect(box(page)).toHaveValue('')
  })

  test('a reset button empties the box and removes the draft', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    await page.getByRole('button', { name: 'Delete my draft' }).click()
    await expect(count(page)).toHaveText('500 characters left')
    await expect(box(page)).toHaveValue('')
    expect(await drafts(page)).toBe('')
  })

  test('two boxes, and two apps on one origin, do not mix', async ({ page }) => {
    const two = `<main><ubc-writing name="a" keep="k"><label>A <textarea name="a" autocomplete="off"></textarea></label></ubc-writing>
      <ubc-writing name="b" keep="k"><label>B <textarea name="b" autocomplete="off"></textarea></label></ubc-writing></main>`
    await put(page, two)
    await page.getByLabel('A').fill('for a')
    await page.getByLabel('B').fill('for b')
    await put(page, two)
    await expect(page.getByLabel('A')).toHaveValue('for a')
    await expect(page.getByLabel('B')).toHaveValue('for b')
    expect(said).toEqual([])

    await page.evaluate(() => history.replaceState(null, '', '/another-app/'))
    await page.evaluate((html) => { document.body.innerHTML = html }, two)
    await settle(page)
    await expect(page.getByLabel('A')).toHaveValue('')

    // The same name and the same draft twice is a mistake. The second box keeps nothing.
    await put(page, two.replaceAll('"b"', '"a"'))
    expect(said).toEqual([expect.stringMatching(/keep="k"/)])
    await expect(page.getByLabel('A')).toHaveValue('for a')
    await expect(page.getByLabel('B')).toHaveValue('')
    await page.getByLabel('B').fill('second')
    expect(await drafts(page)).not.toContain('second')
  })

  for (const [how, breakIt] of [
    ['blocked', () => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError') } })],
    ['absent', () => Object.defineProperty(window, 'localStorage', { value: null })],
    ['full', () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } }],
  ] as const)
    test(`storage that is ${how} does not break the page`, async ({ page }) => {
      await page.addInitScript(breakIt)
      await visit(page, reflection)
      await box(page).fill(words)
      await expect(count(page)).toHaveText(`${500 - words.length} characters left`)
      await page.locator('ubc-writing').evaluate((el) => (el as HTMLElement & { clear(): void }).clear())
      expect(said).toEqual([expect.stringMatching(/<ubc-writing>.*draft/)])
      expect(await send(page)).toBe('reflection=Ice+reflects+light.')
    })

  test('a box with no keep never uses storage', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError') } }))
    await visit(page, one)
    await page.evaluate((html) => { document.body.innerHTML = html }, writing('name="t"').replace('action="sent.html"', 'action="/examples/writing/sent.html"'))
    await settle(page)
    await box(page).fill(words)
    expect(await send(page)).toBe('t=Ice+reflects+light.')
    expect(said).toEqual([])
  })

  test('a stored value of the wrong shape is ignored', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    for (const bad of ['{', 'null', '{"text":5}']) {
      await page.evaluate((value) => { for (const key of Object.keys(localStorage)) localStorage.setItem(key, value) }, bad)
      await visit(page, reflection)
      await expect(box(page), bad).toHaveValue('')
    }
    expect(said).toEqual([])
  })

  test('after the back button the count is right', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    await visit(page, one)
    await page.goBack()
    await expect(box(page)).toHaveValue(words)
    await expect(count(page)).toHaveText(`${500 - words.length} characters left`)
  })
})

test.describe('an answer that was marked', () => {
  const [markedOne, markedMany, markedRating, markedQuiz] = marked as [string, string, string, string]
  const mark = (value: string, words = '') => `<small data-mark="${value}">${words}</small>`
  const result = (value: string, words = '') => `<p data-mark="${value}">${words}</p>`
  const closed = (attributes: string, inside: string) => choice(attributes, inside).replace('<fieldset>', '<fieldset disabled>')
  const answer = (name: string, words: string, more = '', type = 'radio', after = '') => `<label><input type="${type}" name="${name}" value="${words}" ${more}> ${words} ${after}</label>`

  test('the result reads in order, with the script and without it: question, result, choices, explanation', async ({ page }) => {
    for (const script of [true, false]) {
      await visit(page, markedMany, { script })
      const group = page.getByRole('group', { name: 'Which of these make warming stronger?', exact: true })
      await expect(group).toHaveCount(1)
      const words = await group.innerText()
      const order = ['Which of these', 'Partly right. You found two', 'Sea ice melts', 'You chose this. It is right.', 'Right, and you did not choose it.', 'You chose this. It is not right.', 'This one makes', 'A feedback makes', 'less ice'].map((each) => words.indexOf(each))
      expect(order).toEqual([...order].sort((a, b) => a - b))
      expect(order).not.toContain(-1)
      await expect(page.getByRole('checkbox', { name: 'Sea ice melts, and dark water takes in more heat You chose this. It is right.', exact: true })).toBeChecked()
      await expect(page.getByRole('checkbox', { name: /methane Right, and you did not choose it\.$/ })).not.toBeChecked()
    }
  })

  test('it cannot be changed, and a form does not post it again', async ({ page }) => {
    for (const script of [true, false]) {
      await visit(page, markedOne, { script })
      const { x, y } = (await page.locator('label').nth(2).boundingBox())!
      await page.mouse.click(x + 20, y + 20)
      expect(await page.locator('input').evaluateAll((all) => all.map((el) => (el as HTMLInputElement).checked))).toEqual([false, true, false, false])
    }
    await put(page, closed('name="a" kind="many" required', result('wrong', 'Not right.') + answer('a', '1', '', 'checkbox')))
    expect(await posts(page)).toEqual([])
    expect(await page.evaluate(() => document.forms[0]!.checkValidity())).toBe(true)
  })

  for (const colorScheme of ['light', 'dark'] as const)
    test(`the words of a closed question are at 4.5 to 1, ${colorScheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      for (const path of marked) {
        await visit(page, path)
        expect(await faint(page.locator('ubc-choice')), path).toEqual([])
      }
    })

  test('each result has its own shape, not only a colour, also in forced colours and in print', async ({ page }) => {
    await put(page, closed('name="a" kind="many"', result('partly', 'Partly right.') + answer('a', '1', 'checked', 'checkbox', mark('right', 'Words')) + answer('a', '2', 'checked', 'checkbox', mark('partly', 'Words')) + answer('a', '3', 'checked', 'checkbox', mark('wrong', 'Words')) + answer('a', '4', '', 'checkbox', mark('right', 'Words'))))
    const shapes = () => page.locator('label [data-mark]').evaluateAll((all) => all.map((el) => {
      const { clipPath, inlineSize, printColorAdjust, color, content } = getComputedStyle(el, '::before')
      return { clipPath, inlineSize, printColorAdjust, content, seen: color !== getComputedStyle(document.body).backgroundColor }
    }))
    for (const media of [{}, { forcedColors: 'active' }, { forcedColors: null, media: 'print' }] as const) {
      await page.emulateMedia(media)
      const all = await shapes()
      expect(new Set(all.slice(0, 3).map(({ clipPath }) => clipPath)).size).toBe(3)
      for (const each of all) expect(each).toMatchObject({ content: '""', inlineSize: '16px', printColorAdjust: 'exact', seen: true })
    }
    const edges = await page.locator('label').evaluateAll((all) => all.map((el) => getComputedStyle(el, '::after').borderTopStyle))
    expect(edges).toEqual(['solid', 'solid', 'solid', 'dashed'])
    await page.emulateMedia({ media: 'screen', forcedColors: 'active' })
    // Without this the browser would paint each shape in the colour of the page. Safari has no forced colours.
    if (await page.evaluate(() => CSS.supports('forced-color-adjust', 'none')))
      expect(await page.locator('label [data-mark]').evaluateAll((all) => all.map((el) => getComputedStyle(el, '::before').forcedColorAdjust))).toEqual(['none', 'none', 'none', 'none'])
  })

  test('a mark with no words gets them, one for each case, and warns', async ({ page }) => {
    const cases = [['right', 'checked', 'You chose this. It is right.'], ['partly', 'checked', 'You chose this. It is partly right.'], ['wrong', 'checked', 'You chose this. It is not right.'], ['right', '', 'Right, and you did not choose it.'], ['partly', '', 'Partly right, and you did not choose it.'], ['wrong', '', 'Not right, and you did not choose it.']] as const
    await put(page, closed('name="a" kind="many"', result('partly') + cases.map(([value, more], i) => answer('a', `${i}`, more, 'checkbox', mark(value))).join('')))
    expect(await page.locator('label [data-mark]').allTextContents()).toEqual(cases.map(([, , words]) => words))
    await expect(page.locator('p[data-mark]')).toHaveText('Partly right.')
    expect(said).toEqual([expect.stringMatching(/no words.*without the script/)])
  })

  test('the app can write its own words, in another language', async ({ page }) => {
    await put(page, closed('name="a"', result('right', 'Bonne réponse.') + answer('a', '1', 'checked', 'radio', mark('right', 'Votre choix. C’est juste.'))))
    await expect(page.locator('label')).toContainText('Votre choix. C’est juste.')
    expect(said).toEqual([])
  })

  test('each mistake in the marks gives one clear warning', async ({ page }) => {
    const right = answer('a', '1', 'checked', 'radio', mark('right', 'Right'))
    for (const [html, words] of [
      [closed('name="a"', result('correct', 'Yes') + right + answer('a', '2', '', 'radio', mark('correct', 'No'))), /data-mark="correct".*right, partly or wrong/],
      [closed('name="a"', right), /<p data-mark="right">.*after the <legend>/],
      [closed('name="a"', right + result('right', 'Right')), /<p data-mark="right">.*after the <legend>/],
      [closed('name="a"', result('right', 'Right') + right + '<div data-explains="answer">x</div>'), /data-explains="answer".*choice or question/],
      [closed('name="a" kind="rating"', answer('a', '1', 'checked', 'radio', mark('right', 'Yes'))), /rating has no right number/],
    ] as const) {
      said = []
      await put(page, html)
      expect(said).toEqual([expect.stringMatching(words)])
    }
  })

  test('a mark in a question that is still open warns that a person can read the answer, and closes it', async ({ page }) => {
    await put(page, choice('name="a" required', result('right', 'Right') + answer('a', '1', '', 'radio', mark('right', 'Right')) + answer('a', '2')))
    expect(said).toEqual([expect.stringMatching(/still open.*read the right answer.*<fieldset disabled>/)])
    await expect(page.locator('input').first()).toBeDisabled()
    expect(await posts(page)).toEqual([])
  })

  test('a result that arrives in the page is announced once, and the focus is not lost', async ({ page }) => {
    await visit(page, one)
    await page.evaluate(() => {
      const log: string[] = ((window as unknown as { log: string[] }).log = [])
      const part = document.querySelector('ubc-choice')!.shadowRoot!.querySelector('[role="status"]')!
      new MutationObserver(() => log.push(part.textContent!)).observe(part, { childList: true, characterData: true, subtree: true })
    })
    await page.locator('input').nth(1).check()
    await page.locator('input').nth(1).focus()
    await page.evaluate(() => {
      const group = document.querySelector('fieldset')!
      group.disabled = true
      group.querySelector('legend')!.insertAdjacentHTML('afterend', '<p data-mark="wrong">Not right.</p>')
      group.querySelector('label')!.insertAdjacentHTML('beforeend', '<small data-mark="right">Right, and you did not choose it.</small>')
    })
    await settle(page)
    await expect(page.locator('p[data-mark]')).toBeFocused()
    await page.locator('ubc-choice').evaluate((el) => el.setAttribute('data-seen', ''))
    await page.locator('ubc-choice').evaluate((el) => el.setAttribute('required', 'required'))
    await settle(page)
    await page.waitForTimeout(300)
    // The focus is on the result, so a screen reader reads it there. A second announcement would repeat it.
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual([])

    // The app can also replace all that is inside.
    const inside = '<legend>Which one?</legend><p data-mark="right">Right.</p><label><input type="radio" name="a" value="1" checked disabled> 1</label>'
    await put(page, choice('name="a"', answer('a', '1')))
    await page.locator('input').focus()
    await page.evaluate((html) => { document.querySelector('fieldset')!.innerHTML = html }, inside)
    await settle(page)
    await expect(page.locator('p[data-mark]')).toBeFocused()

    // A person who is somewhere else stays there.
    await put(page, choice('name="a"', answer('a', '1')))
    await page.getByRole('button', { name: 'Send' }).focus()
    await page.evaluate((html) => { document.querySelector('fieldset')!.innerHTML = html }, inside)
    await settle(page)
    await expect(page.getByRole('button', { name: 'Send' })).toBeFocused()
    await expect(page.locator('ubc-choice [role="status"]')).toHaveText('Right.')
  })

  test('a page that opens with its results announces nothing', async ({ page }) => {
    await visit(page, markedQuiz)
    expect(await page.locator('ubc-choice [role="status"]').allTextContents()).toEqual(['', '', '', ''])
  })

  test('a link in an explanation works by keyboard, and an explanation of a choice is next to it', async ({ page }) => {
    await visit(page, markedOne)
    const link = page.getByRole('link', { name: /IPCC/ })
    await link.focus()
    await expect(link).toBeFocused()
    const label = (await page.locator('label').nth(1).boundingBox())!
    const next = (await page.locator('label').nth(2).boundingBox())!
    const why = (await page.locator('[data-explains="choice"] p').boundingBox())!
    expect(why.y - (label.y + label.height)).toBeLessThan(next.y - (why.y + why.height))
  })

  test('a rating that was sent shows its number and has no mark', async ({ page }) => {
    await visit(page, markedRating, { width: 320 })
    await expect(page.getByRole('radio', { name: '4' })).toBeChecked()
    await expect(page.locator('[data-mark]')).toHaveCount(0)
    expect(await page.locator('input').evaluateAll((all) => new Set(all.map((el) => el.getBoundingClientRect().top)).size)).toBe(1)
  })

  test('no page that still asks holds a mark', () => {
    for (const path of [one, many, rating, quiz, times]) expect(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')).not.toMatch(/data-mark|data-explains/)
  })
})

type Writing = HTMLElement & { clear(): void }

// One test for each row of the table in the comment of ubc-writing.
test.describe('what a browser keeps of the words', () => {
  const words = 'Ice reflects light.'
  const form = (inside: string) => `<form method="post" action="/send">${inside}<button>Send</button><button type="reset">Reset</button></form><a href="/other">Another page</a>`
  const plain = (text = '', more = '') => form(`<ubc-writing name="t" keep="k"><label>What did you learn? <textarea name="t" autocomplete="off"${more}>${text}</textarea></label></ubc-writing>`)
  const fromServer = 'Saved on Monday'
  let server: Awaited<ReturnType<typeof serve>>
  test.beforeEach(async () => {
    server = await serve()
    server.pages['/box'] = plain()
  })
  test.afterEach(() => server.stop())

  const go = async (page: Page, path = '/box') => {
    await page.goto(server.url + path)
    await page.waitForFunction(() => customElements.get('ubc-writing'))
    await settle(page)
  }
  const press = (page: Page) => page.getByRole('button', { name: 'Send', exact: true }).click({ noWaitAfter: true })
  const putBack = (page: Page) => page.getByRole('button', { name: /^Put back/ })
  const sentOffer = (page: Page) => page.getByRole('button', { name: 'Put back the words you sent' })
  const draftOffer = (page: Page) => page.getByRole('button', { name: 'Put back the earlier draft' })
  const stored = (page: Page) => page.evaluate(() => ({
    draft: Object.entries(localStorage).filter(([key]) => key !== 'ubc-writing token').map(([, value]) => JSON.parse(value).text).join('|'),
    copy: Object.values(sessionStorage).map((value) => JSON.parse(value).text).join('|'),
  }))
  const clear = (page: Page) => page.locator('ubc-writing').evaluate((el) => (el as Writing).clear())
  const clearAll = (page: Page) => page.evaluate(() => (customElements.get('ubc-writing') as unknown as { clearAll(): void }).clearAll())

  /** Writes, sends, and waits until the browser is on another page or its own error page. After a broken connection, Safari stays. */
  const sendAndLeave = async (page: Page, text = words) => {
    await go(page)
    await box(page).fill(text)
    const left = page.waitForEvent('framenavigated', { timeout: 1500 }).catch(() => undefined)
    await press(page)
    await left
    await page.waitForTimeout(200)
  }
  /** Leaves an earlier draft on offer: the server has newer words than the draft began from. */
  const withEarlierDraft = async (page: Page) => {
    await go(page)
    await box(page).fill(words)
    server.pages['/box'] = plain(fromServer)
    await go(page)
    await expect(draftOffer(page)).toBeVisible()
  }

  test('a person types: the draft is saved, and the copy stays on offer', async ({ page }) => {
    await sendAndLeave(page)
    await go(page)
    await box(page).pressSequentially('N')
    await expect(sentOffer(page)).toBeVisible()
    expect(await stored(page)).toEqual({ draft: 'N', copy: words })
    await box(page).fill(`${words} More`) // the box has these words now
    await expect(putBack(page)).toBeHidden()
  })

  test('put back: the words come back, and the words that they replace are the copy', async ({ page }) => {
    await sendAndLeave(page)
    await go(page)
    await box(page).fill('Something new')
    await sentOffer(page).click()
    await expect(box(page)).toHaveValue(words)
    await expect(box(page)).toBeFocused()
    expect(await box(page).evaluate((el: HTMLTextAreaElement) => el.selectionStart)).toBe(words.length)
    await expect(status(page)).toHaveText('The words are back in the box.')
    expect(await stored(page)).toEqual({ draft: words, copy: 'Something new' })
    await draftOffer(page).click()
    await expect(box(page)).toHaveValue('Something new')
    expect(await stored(page)).toEqual({ draft: 'Something new', copy: words })
  })

  test('remove: the copy is gone, and the focus is in the box', async ({ page }) => {
    await sendAndLeave(page)
    await go(page)
    await page.getByRole('button', { name: 'Remove the words you sent' }).click()
    await expect(putBack(page)).toBeHidden()
    await expect(box(page)).toBeFocused()
    expect((await stored(page)).copy).toBe('')
  })

  test('the offer is said, is in the description of the box, and passes axe in light and dark', async ({ page }) => {
    await sendAndLeave(page)
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.setViewportSize({ width: 320, height: 800 })
      await go(page)
      await expect(status(page)).toHaveText(/^You sent words from this box/)
      await expect(box(page)).toHaveAccessibleDescription(/^You sent words from this box/)
      for (const button of [putBack(page), page.getByRole('button', { name: /^Remove/ })]) expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      expect((await new AxeBuilder({ page }).withTags(wcag).analyze()).violations).toEqual([])
      expect(await sideways(page)).toBe(0)
      expect(await page.locator('ubc-writing').evaluate((el) => el.shadowRoot!.textContent! + el.outerHTML)).not.toContain('Ice')
    }
    await clear(page)
    await expect(box(page)).toHaveAccessibleDescription('')
  })

  for (const mode of ['fail', 'sign-in', 'reset', 'refused'] as const)
    test(`a send that fails (${mode}), then reopen: the words are offered`, async ({ page }) => {
      if (mode !== 'refused') {
        server.mode = mode
        await sendAndLeave(page)
      } else {
        await go(page)
        await box(page).fill(words)
        await server.stop()
        await press(page)
        await page.waitForTimeout(500)
        await server.start()
      }
      if (mode === 'sign-in') await page.getByRole('link', { name: 'Sign in' }).click()
      await go(page)
      await expect(box(page)).toHaveValue('')
      expect((await stored(page)).draft).toBe('')
      await sentOffer(page).click()
      await expect(box(page)).toHaveValue(words)
    })

  test('a slow send that the person stops, then leaves by a link: the words are offered', async ({ page }) => {
    server.mode = 'slow'
    await go(page)
    await box(page).fill(words)
    // Playwright waits for a send that was stopped, so the page stops it and follows the link itself.
    await page.evaluate(() => setTimeout(() => {
      stop()
      document.querySelector('a')!.click()
    }, 700))
    await press(page)
    await expect.poll(() => server.posted.length).toBe(1)
    await expect.poll(() => page.url()).toContain('/other')
    await expect(page.getByRole('heading')).toHaveText('Another page')
    await go(page)
    await sentOffer(page).click()
    await expect(box(page)).toHaveValue(words)
  })

  test('a good send: no draft is left, another tab gets no offer, and words that the server shows are not offered', async ({ page, context }) => {
    await sendAndLeave(page)
    await expect(page.getByRole('heading')).toHaveText('We have your answer')
    expect(server.posted).toEqual(['t=Ice+reflects+light.'])
    expect(await stored(page)).toEqual({ draft: '', copy: words })
    const second = await context.newPage()
    await go(second)
    await expect(box(second)).toHaveValue('')
    await expect(putBack(second)).toBeHidden()
    server.pages['/box'] = plain(words)
    await go(page)
    await expect(putBack(page)).toBeHidden()
  })

  test('a send of empty or unchanged words, and a send after an earlier draft was offered, keep only what was sent', async ({ page }) => {
    await withEarlierDraft(page)
    await press(page)
    await page.waitForURL(/done/)
    expect(await stored(page)).toEqual({ draft: '', copy: '' })

    server.pages['/box'] = plain()
    await withEarlierDraft(page)
    server.mode = 'fail'
    await box(page).fill('The words that I chose')
    await press(page)
    await expect(page.getByRole('heading')).toHaveText('Something is wrong')
    expect(await stored(page)).toEqual({ draft: '', copy: 'The words that I chose' })
  })

  test('an app that stops the event from spreading leaves no draft behind', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    await page.evaluate(() => document.querySelector('form')!.addEventListener('submit', (event) => event.stopPropagation()))
    await press(page)
    await page.waitForURL(/done/)
    expect((await stored(page)).draft).toBe('')
  })

  test('leave without a send, then reopen: the draft is in the box', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    await go(page, '/other')
    await go(page)
    await expect(box(page)).toHaveValue(words)
    await expect(putBack(page)).toBeHidden()
  })

  for (const [how, cleared] of [['sign-out emptied the storage', true], ['nothing was cleared', false]] as const)
    test(`back from the page cache, when ${how}`, async ({ browserName, playwright }) => {
      test.skip(browserName === 'webkit', 'Playwright cannot turn this cache on in WebKit')
      // Playwright turns this cache off, so this test starts its own browser.
      const browser = await playwright[browserName].launch(browserName === 'chromium'
        ? { channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] }
        : { firefoxUserPrefs: { 'fission.bfcacheInParent': true, 'browser.sessionhistory.max_total_viewers': 8 } })
      try {
        const page = await browser.newPage()
        // Playwright can lose a page that comes back from this cache, so the page itself tells the server what it shows.
        await page.addInitScript(() => addEventListener('pageshow', ({ persisted }) => {
          if (!persisted && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).type === 'back_forward') void fetch('/report', { method: 'POST', body: 'made again' })
          if (persisted) setTimeout(() => fetch('/report', { method: 'POST', body: JSON.stringify({
            box: document.querySelector('textarea')!.value,
            isOffered: !document.querySelector('ubc-writing')!.shadowRoot!.querySelector<HTMLElement>('.offer')!.hidden,
          }) }), 300)
        }))
        // Chromium sometimes makes the page again in its first seconds, and hides the reason. Then try again.
        for (let i = 0; i < 4 && !server.report.includes('box'); i++) {
          await page.goto(`${server.url}/other`)
          await page.evaluate(() => { localStorage.clear(); sessionStorage.clear() })
          // One copy on offer, and new words in the box.
          await sendAndLeave(page)
          await go(page)
          await box(page).fill('New words')
          await expect(sentOffer(page)).toBeVisible()
          await go(page, '/other')
          server.report = ''
          await page.evaluate((isCleared) => {
            if (isCleared) { localStorage.clear(); sessionStorage.clear() }
            setTimeout(() => history.back())
          }, cleared)
          await expect.poll(() => server.report).not.toBe('')
        }
        expect(JSON.parse(server.report)).toEqual(cleared ? { box: '', isOffered: false } : { box: 'New words', isOffered: true })
      } finally {
        await browser.close()
      }
    })

  test('keep with no autocomplete="off" in the HTML warns, and sets it', async ({ page }) => {
    await put(page, writing('name="t" keep="k"', '<textarea name="t"></textarea>'))
    expect(said).toEqual([expect.stringMatching(/<ubc-writing>.*autocomplete="off"/)])
    await expect(box(page)).toHaveAttribute('autocomplete', 'off')
  })

  test('back to a page that the browser makes again: it does not put cleared words in the box', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    await go(page, '/other')
    await clearAll(page)
    await page.goBack()
    await expect(box(page)).toHaveValue('')
  })

  for (const how of ['clear', 'reset', 'clear in the submit event', 'clearAll'] as const)
    test(`after a send that has not left the page, ${how} holds`, async ({ page }) => {
      server.mode = 'slow'
      await go(page)
      await box(page).fill(words)
      // The send waits for the server. Playwright waits too, so the page does the rest itself, then follows a link.
      await page.evaluate((what) => {
        const el = document.querySelector('ubc-writing') as Writing
        if (what === 'clear in the submit event') document.querySelector('form')!.addEventListener('submit', () => el.clear())
        setTimeout(() => {
          if (what === 'clear') el.clear()
          if (what === 'clearAll') (el.constructor as unknown as { clearAll(): void }).clearAll()
          if (what === 'reset') document.querySelector<HTMLElement>('[type="reset"]')!.click()
          setTimeout(() => document.querySelector('a')!.click(), 100)
        }, 500)
      }, how)
      await press(page)
      await expect.poll(() => page.url()).toContain('/other')
      await expect(page.getByRole('heading')).toHaveText('Another page')
      expect(await stored(page)).toEqual({ draft: '', copy: '' })
      await go(page)
      await expect(box(page)).toHaveValue('')
      await expect(putBack(page)).toBeHidden()
    })

  test('clear() and a reset remove the draft and the copy', async ({ page }) => {
    for (const how of ['clear', 'reset']) {
      await sendAndLeave(page)
      await go(page)
      await box(page).fill('New words')
      if (how === 'clear') await clear(page)
      else await page.getByRole('button', { name: 'Reset' }).click()
      await expect(putBack(page), how).toBeHidden()
      await expect(box(page), how).toHaveValue(how === 'clear' ? 'New words' : '')
      expect(await stored(page), how).toEqual({ draft: '', copy: '' })
      await go(page)
      await expect(box(page), how).toHaveValue('')
    }
  })

  test('clear() before the first draw never shows the draft', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    // The app waits for the element, then clears. The page logs every value that a script gives the box.
    await page.addInitScript(() => {
      const log: string[] = ((window as unknown as { log: string[] }).log = [])
      const { set, get } = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!
      Object.defineProperty(HTMLTextAreaElement.prototype, 'value', { get, set(value) { log.push(value); set!.call(this, value) } })
      void customElements.whenDefined('ubc-writing').then(() => (document.querySelector('ubc-writing') as Writing).clear())
    })
    await go(page)
    await expect(box(page)).toHaveValue('')
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual([])
    expect(await stored(page)).toEqual({ draft: '', copy: '' })
  })

  test('clear() on an element that has no textarea yet clears the draft when it comes', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    await go(page, '/other')
    await page.evaluate(() => {
      history.replaceState(null, '', '/box')
      const el = document.createElement('ubc-writing') as Writing
      el.setAttribute('keep', 'k')
      document.querySelector('main')!.append(el)
      el.clear()
      el.innerHTML = '<label>Words <textarea name="t"></textarea></label>'
    })
    await settle(page)
    await expect(box(page)).toHaveValue('')
    expect((await stored(page)).draft).toBe('')
  })

  test('clearAll() works on a page with no box, for each draft, and for the copies in other tabs', async ({ page, context }) => {
    await sendAndLeave(page)
    const second = await context.newPage()
    for (const path of ['/box?q=1', '/box?q=2']) {
      await go(second, path)
      await box(second).fill(words)
    }
    await go(second, '/other')
    expect((await stored(second)).draft).toBe(`${words}|${words}`)
    await clearAll(second)
    expect((await stored(second)).draft).toBe('')
    await go(page)
    await expect(box(page)).toHaveValue('')
    await expect(putBack(page)).toBeHidden()
    expect((await stored(page)).copy).toBe('')
  })

  test('clearAll() also holds for a send that waits in another tab', async ({ page, context }) => {
    server.mode = 'slow'
    const second = await context.newPage()
    await go(second, '/other')
    await go(page)
    await box(page).fill(words)
    await page.evaluate(() => addEventListener('storage', () => setTimeout(() => document.querySelector('a')!.click(), 200))) // it leaves after the other tab clears
    await press(page)
    await expect.poll(() => server.posted.length).toBe(1)
    await clearAll(second)
    await expect.poll(() => page.url()).toContain('/other')
    await expect(page.getByRole('heading')).toHaveText('Another page')
    expect(await stored(page)).toEqual({ draft: '', copy: '' })
  })

  test('the example of a signed-out page clears every draft', async ({ page }) => {
    await visit(page, reflection)
    await box(page).fill(words)
    await visit(page, 'examples/writing/signed-out.html')
    await visit(page, reflection)
    await expect(box(page)).toHaveValue('')
  })

  test('server words that differ stay, and the draft is offered', async ({ page }) => {
    server.pages['/box'] = plain(fromServer)
    await go(page)
    await box(page).fill('Monday, and more')
    server.pages['/box'] = plain('Saved on Tuesday')
    for (let i = 0; i < 2; i++) {
      await go(page)
      await expect(box(page)).toHaveValue('Saved on Tuesday')
      await expect(draftOffer(page)).toBeVisible()
      expect(await stored(page)).toEqual({ draft: '', copy: 'Monday, and more' })
    }
    await draftOffer(page).click()
    await expect(box(page)).toHaveValue('Monday, and more')
    await expect(putBack(page)).toBeHidden() // a reset gives the server's words back
  })

  test('words from before the script loads stay, and the old draft is offered', async ({ page }) => {
    await go(page)
    await box(page).fill(words)
    let load = () => {}
    server.scriptWaits = new Promise((done) => { load = done })
    await page.goto(`${server.url}/box`, { waitUntil: 'commit' })
    await box(page).pressSequentially('New')
    load()
    await expect(draftOffer(page)).toBeVisible()
    await expect(box(page)).toHaveValue('New')
    expect(await stored(page)).toEqual({ draft: 'New', copy: words })
  })

  test('the key changes: each key keeps its own draft, also when the app empties the box with no event', async ({ page }) => {
    await go(page, '/box?id=1')
    await box(page).fill(words)
    await page.evaluate(() => {
      history.pushState(null, '', '/box?id=2')
      document.querySelector('textarea')!.value = ''
    })
    await box(page).pressSequentially('Two')
    await go(page, '/box?id=1')
    await expect(box(page)).toHaveValue(words)
    await go(page, '/box?id=2')
    await expect(box(page)).toHaveValue('Two')

    // The app uses the same element for a question that has a draft.
    await page.locator('ubc-writing').evaluate((el) => {
      history.pushState(null, '', '/box?id=1')
      el.querySelector('textarea')!.value = ''
      el.setAttribute('data-question', '1')
      el.setAttribute('max', '100')
    })
    await expect(box(page)).toHaveValue(words)
    await page.locator('ubc-writing').evaluate((el) => {
      el.setAttribute('keep', 'other')
      el.querySelector('textarea')!.value = ''
    })
    await settle(page)
    await expect(box(page)).toHaveValue('')
  })

  test('the element moves, or the page opens again: the words in the box are never offered as an earlier draft', async ({ page }) => {
    server.pages['/box'] = `${plain()}<div class="there"></div>`
    await go(page)
    for (let i = 0; i < 3; i++) {
      await box(page).press('End')
      await box(page).pressSequentially(`Mine${i} `)
      await page.evaluate(() => {
        document.querySelector('textarea')!.value += '+' // with no event
        const el = document.querySelector('ubc-writing')!
        if (el.parentElement!.matches('form')) document.querySelector('.there')!.append(el)
        else document.querySelector('form')!.prepend(el)
      })
      await settle(page)
      await expect(putBack(page)).toBeHidden()
      expect((await stored(page)).copy).toBe('')
    }
    await box(page).pressSequentially('!')
    const value = await box(page).inputValue()
    await page.reload()
    await expect(box(page)).toHaveValue(value)
    await go(page, '/other')
    await page.goBack()
    await expect(box(page)).toHaveValue(value)
    await settle(page)
    await expect(putBack(page)).toBeHidden()
    expect(await stored(page)).toEqual({ draft: value, copy: '' })
  })

  test('the hour passes: the copy goes, in an open page and on any page with the script', async ({ page }) => {
    await page.clock.install()
    for (const kind of ['sent', 'draft']) {
      if (kind === 'sent') {
        await sendAndLeave(page)
        await go(page)
      } else await withEarlierDraft(page)
      await expect(putBack(page)).toBeVisible()
      await page.clock.fastForward(3_600_001)
      await expect(putBack(page)).toBeHidden()
      expect((await stored(page)).copy).toBe('')
    }
    server.pages['/box'] = plain()
    await sendAndLeave(page)
    await page.evaluate(() => {
      for (const [key, value] of Object.entries(sessionStorage)) sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(value), at: Date.now() - 3_600_001 }))
    })
    await go(page, '/other')
    expect((await stored(page)).copy).toBe('')
  })

  test('a box that is disabled, by itself or by its fieldset, keeps its draft when the rest of the form is sent', async ({ page }) => {
    for (const change of ['disabled', 'fieldset']) {
      await go(page)
      await box(page).fill(words)
      await page.evaluate((how) => {
        const textarea = document.querySelector('textarea')!
        if (how === 'disabled') textarea.disabled = true
        else {
          const fieldset = document.createElement('fieldset')
          fieldset.disabled = true
          document.querySelector('form')!.prepend(fieldset)
          fieldset.append(document.querySelector('ubc-writing')!)
        }
      }, change)
      await press(page)
      await page.waitForURL(/done/)
      await go(page)
      await expect(box(page), change).toHaveValue(words)
    }
  })

  test('only a reset of its own form, that the app did not stop, touches a box', async ({ page }) => {
    server.pages['/box'] = `${plain()}<form id="search"><button type="reset">Clear search</button></form>`
    await go(page)
    await box(page).fill(words)
    await page.getByRole('button', { name: 'Clear search' }).click()
    await page.evaluate(() => document.querySelector('form')!.addEventListener('reset', (event) => event.preventDefault()))
    await page.getByRole('button', { name: 'Reset' }).click()
    await page.waitForTimeout(50)
    await expect(box(page)).toHaveValue(words)
    expect((await stored(page)).draft).toBe(words)
  })
})

test.describe('a name that is missing', () => {
  test('an empty name never replaces a real one, and the first real one is used', async ({ page }) => {
    for (const kind of ['one', 'many']) {
      said = []
      const type = kind === 'one' ? 'radio' : 'checkbox'
      await put(page, choice(`kind="${kind}"`, `<label><input type="${type}" value="1"> 1</label><label><input type="${type}" name="q" value="2" checked> 2</label>`))
      expect(await posts(page), kind).toEqual(['q=2'])
      expect(await page.locator('input').evaluateAll((all) => all.map((el) => (el as HTMLInputElement).name))).toEqual(['q', 'q'])
      expect(said).toEqual([expect.stringContaining('name="q"')])
      said = []
      await put(page, choice(`name="" kind="${kind}"`, input(type, 'q', [1, 2])))
      expect(await page.locator('input').evaluateAll((all) => all.map((el) => (el as HTMLInputElement).name))).toEqual(['q', 'q'])
    }
  })

  test('a control with no name at all warns that the form does not post it', async ({ page }) => {
    await put(page, choice('', '<label><input type="radio" value="1"> 1</label>'))
    expect(said).toEqual([expect.stringMatching(/<ubc-choice>.*no name.*does not post/)])
    said = []
    await put(page, writing('name=""', '<textarea></textarea>'))
    expect(said).toEqual([expect.stringMatching(/<ubc-writing>.*no name.*does not post/)])
    said = []
    await put(page, writing('name=""', '<textarea name="t">x</textarea>'))
    expect(await posts(page)).toEqual(['t=x'])
    expect(said).toEqual([])
  })

  test('two questions with one name in one form warn once', async ({ page }) => {
    const two = (second: string) => choice('name="a"', input('radio', 'a', [1])).replace('<button>', `<ubc-choice name="${second}"><fieldset><legend>Two?</legend>${input('radio', second, [2])}</fieldset></ubc-choice><button>`)
    await put(page, two('a'))
    expect(said).toEqual([expect.stringMatching(/<ubc-choice>.*name="a".*another/)])
    said = []
    await put(page, two('b'))
    expect(said).toEqual([])
  })
})
