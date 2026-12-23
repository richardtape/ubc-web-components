import { expect, test, type Page } from '@playwright/test'
import { adjust, checkExamples, listen, pass, settle, sideways, stopClock, visit, words } from './pages.ts'

type Card = { id: string; text: string; by?: string | null; hidden?: boolean }
type Cards = HTMLElement & { items: Card[] }

const [presenter, projector, phone, live] = ['presenter', 'projector', 'phone', 'live'].map((name) => `examples/cards/${name}.html`) as [string, string, string, string]

checkExamples([presenter, projector, phone])
test.describe('the page where answers arrive', () => {
  test.beforeEach(({ page }) => page.clock.install())
  checkExamples([live], async (page) => {
    await pass(page, 20_000)
    if (await page.locator('ubc-cards').evaluate((el) => Boolean(el.shadowRoot))) await expect(page.locator('ubc-cards li')).toHaveCount(8)
  })
})

const set = async (page: Page, items: unknown) => {
  await page.locator('ubc-cards').evaluate((el, value) => { (el as Cards).items = value as Card[] }, items)
  await settle(page)
}
const items = (page: Page) => page.locator('ubc-cards').evaluate((el) => (el as Cards).items)
/** The cards that the element draws, and not the list from the server. */
const cards = (page: Page) => page.locator('ubc-cards li[part="card"]')
const card = (page: Page, text: string | RegExp) => cards(page).filter({ hasText: text })
const some = (count: number, from = 1): Card[] => Array.from({ length: count }, (_, i) => ({ id: `n${from + i}`, text: `Answer ${from + i}` }))
/** The name of what has the focus, inside elements too. */
const focused = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    return el?.getAttribute('aria-label') ?? el?.localName
  })
/** Counts an event of the cards, and keeps each detail. The page's own listener does not run, unless it must. */
const record = (page: Page, name: string, only = true) =>
  page.evaluate(([name, only]) => {
    const heard: unknown[] = []
    Object.assign(window, { heard })
    addEventListener(name as string, (event) => { heard.push((event as CustomEvent).detail); if (only) event.stopImmediatePropagation() }, true)
  }, [name, only] as const)
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)

test.describe('what people wrote', () => {
  test('is a list, in the order of items, with each name after its words', async ({ page }) => {
    await visit(page, phone)
    const list = page.locator('ubc-cards ul[part="list"]')
    await expect(page.locator('ubc-cards').getByRole('list')).toHaveCount(1)
    await expect(list).toHaveAttribute('role', 'list') // for Safari
    await expect(list.getByRole('listitem')).toHaveCount(6)
    expect((await list.getByRole('listitem').allInnerTexts()).map((text) => text.split(/\n+/))).toEqual((await items(page)).map(({ text, by }) => (by ? [text, by] : [text])))
    await set(page, [...some(3)].reverse())
    await expect(list.getByRole('listitem')).toHaveText(['Answer 3', 'Answer 2', 'Answer 1'], { useInnerText: true })
    await expect(page.locator('ubc-cards').getByRole('button')).toHaveCount(0)
  })

  test('is words, never HTML, and keeps its line breaks', async ({ page }) => {
    await visit(page, presenter)
    const html = '<img src=x onerror=alert(1)><b>Bold</b>'
    await set(page, [{ id: '1', text: html, by: html }, { id: '2', text: 'Uno\nDos' }])
    await expect(card(page, 'Bold')).toContainText(html + html)
    await expect(page.locator('ubc-cards').locator('img, b')).toHaveCount(0)
    expect((await card(page, 'Uno').locator('.text').innerText()).split('\n')).toEqual(['Uno', 'Dos'])
  })

  test('goes from the right in a language that does, with its name, and the button stays', async ({ page }) => {
    await visit(page, presenter)
    const sides = (text: string) => card(page, text).evaluate((li) => {
      const at = (part: string) => {
        const range = document.createRange()
        range.selectNodeContents(li.querySelector(part)!)
        const box = range.getBoundingClientRect()
        const all = li.querySelector('.words')!.getBoundingClientRect()
        return [box.left - all.left < 2, all.right - box.right < 2]
      }
      return { text: at('.text'), by: at('.by'), button: li.querySelector('button')!.getBoundingClientRect().right }
    })
    const [english, arabic] = [await sides('Why clouds'), await sides('المحيط')]
    expect(english).toMatchObject({ text: [true, false], by: [true, false] })
    expect(arabic).toMatchObject({ text: [false, true], by: [false, true] })
    expect(arabic.button).toBe(english.button)
  })

  test('with no words says so, and 2,000 characters with no space wrap', async ({ page }) => {
    for (const [path, width] of [[presenter, 1440], [presenter, 320], [phone, 320]] as const) {
      await visit(page, path, width, 640)
      await set(page, [{ id: '1', text: '' }, { id: '2', text: ' \n', by: 'Sam' }, { id: '3', text: 'w'.repeat(2000), by: 'm'.repeat(2000) }, { id: '4', text: '🎉👩🏽‍🔬' }])
      await expect(page.locator('ubc-cards').getByText('No words', { exact: true })).toHaveCount(2)
      expect(await sideways(page)).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > width)).toEqual([])
      await expect(card(page, '🎉')).toBeVisible()
    }
  })

  test('has names that are quieter than the words', async ({ page }) => {
    for (const path of [presenter, projector]) {
      await visit(page, path)
      const look = (part: string) => page.locator(`ubc-cards ${part}`).first().evaluate((el) => {
        const { fontSize, color, fontWeight } = getComputedStyle(el)
        return { size: parseFloat(fontSize), weight: Number(fontWeight), color }
      })
      const [text, by] = [await look('.text'), await look('.by')]
      expect(by.size).toBeLessThan(text.size)
      expect(by.weight).toBeLessThan(text.weight)
      expect(by.color).not.toBe(text.color)
    }
  })

  test('looks the same from the server, before the script sets items', async ({ page }) => {
    await visit(page, phone, 1440, 900, false)
    const before = await words(page)
    await visit(page, phone)
    const after = await words(page)
    for (const text of ['Why clouds can cool and warm at the same time', 'Priya', 'Nothing yet 🎉']) {
      const [a, b] = [before, after].map((all) => all.find((each) => each.text === text)!)
      expect(b!.size, text).toBe(a!.size)
      expect(Math.abs(b!.left - a!.left), text).toBeLessThan(1)
    }
  })

  test('items of the wrong shape warn once, and keep the last good ones', async ({ page }) => {
    const said = listen(page)
    await visit(page, phone)
    for (const wrong of [null, 'words', [{ id: 1, text: 'A number' }], [{ id: '1' }], [null], [{ id: '1', text: 'x', hidden: 1 }], [{ id: '1', text: 'x', by: {} }]]) await set(page, wrong)
    await expect(cards(page)).toHaveCount(6)
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/<ubc-cards> items must be a list of { id: string, text: string/)
    await set(page, [{ id: '1', text: 'A row from a database', by: null }])
    await expect(cards(page)).toHaveText(['A row from a database'], { useInnerText: true })
  })
})

test.describe('an empty list', () => {
  test('has words, and a page can give its own', async ({ page }) => {
    await visit(page, phone)
    await set(page, [])
    await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
    await expect(page.locator('ubc-cards li:visible'), 'the words of the server are old now').toHaveCount(0)
    await page.locator('ubc-cards').evaluate((el) => el.append(Object.assign(document.createElement('p'), { slot: 'empty', textContent: 'Be the first.' })))
    await expect(page.getByText('Be the first.')).toBeVisible()
    await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeHidden()
    await set(page, some(1))
    await expect(page.getByText('Be the first.')).toBeHidden()
  })

  test('is never blank before items are set', async ({ page }) => {
    await visit(page, 'examples/app/signed-in.html')
    await page.locator('ubc-app').evaluate((el) => el.append(document.createElement('ubc-cards')))
    await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
  })

  test('does not show for a moment before the cards', async ({ page }) => {
    await visit(page, phone)
    expect(await page.evaluate(() => {
      const next = document.createElement('ubc-cards')
      next.innerHTML = '<ul><li>From the server</li></ul>'
      document.querySelector('ubc-cards')!.replaceWith(next)
      const isShown = [next.querySelector('li')!, next.shadowRoot!.querySelector('.empty')!].map((el) => el.checkVisibility())
      return isShown
    }), 'before the first frame').toEqual([true, false])
  })

  test('has words when each card is hidden from this page', async ({ page }) => {
    await visit(page, phone)
    await set(page, [{ id: '1', text: 'x', hidden: true }])
    await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
  })
})

test.describe('hiding', () => {
  test('without moderate, a hidden card is not drawn, and the developer is told', async ({ page }) => {
    const said = listen(page)
    await visit(page, phone)
    expect(said).toEqual([])
    await set(page, [{ id: '1', text: 'Seen' }, { id: '2', text: 'Rude', hidden: true }])
    await expect(cards(page)).toHaveText(['Seen'], { useInnerText: true })
    expect(await page.locator('ubc-cards').evaluate((el) => el.shadowRoot!.textContent)).not.toContain('Rude')
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/hidden words should never have been sent to this page/)
    expect(said[0]).not.toContain('Rude')
  })

  test('with moderate, a hidden card says so in words', async ({ page }) => {
    const said = listen(page)
    await visit(page, presenter)
    await expect(card(page, 'This class is a waste').getByText('Hidden', { exact: true })).toBeVisible()
    await expect(page.locator('ubc-cards').getByText('Hidden', { exact: true })).toHaveCount(1)
    expect(said).toEqual([])
  })

  test('a press sends one event, and the card changes only when items say so', async ({ page }) => {
    await visit(page, presenter)
    await record(page, 'ubc-hide')
    const it = card(page, 'Why clouds')
    const before = await it.innerText()
    await it.getByRole('button').click()
    await settle(page)
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
    expect(await it.innerText()).toBe(before)
    await set(page, (await items(page)).map((each) => (each.id === 'a2' ? { ...each, hidden: true } : each)))
    await expect(it.getByRole('button')).toHaveText('Show')
    await expect(it.getByText('Hidden', { exact: true })).toBeVisible()
    await it.getByRole('button').click()
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }, { id: 'a2', hidden: false }])
  })

  test('a name of a button begins with its visible word, and says which card', async ({ page }) => {
    await visit(page, presenter)
    await set(page, [
      { id: '1', text: 'The units', by: 'Sam' }, { id: '2', text: 'The units', hidden: true }, { id: '3', text: '', by: 'Priya' }, { id: '4', text: '' },
      { id: '5', text: `Why clouds ${'can cool and warm '.repeat(20)}` }, { id: '6', text: '👩🏽‍🔬'.repeat(200) },
    ])
    const buttons = page.locator('ubc-cards').getByRole('button')
    for (const [i, name] of ['Hide “The units”, Sam', 'Show “The units”', 'Hide “No words”, Priya', 'Hide “No words”'].entries()) await expect(buttons.nth(i)).toHaveAccessibleName(name)
    await expect(buttons.nth(4)).toHaveAccessibleName(/^Hide “Why clouds can .{20,60}…”$/)
    await expect(buttons.nth(5), 'a picture is never cut in two').toHaveAccessibleName(/^Hide “(👩🏽‍🔬)+…”$/u)
    for (const button of await buttons.all()) expect((await button.getAttribute('aria-label'))!.startsWith(await button.innerText())).toBe(true)
  })

  test('each button is 44 px, has a ring of 3 to 1, and works by keyboard', async ({ page, browserName }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, presenter, 390, 844)
      await record(page, 'ubc-hide')
      const buttons = page.locator('ubc-cards').getByRole('button')
      for (const button of await buttons.all()) {
        const box = (await button.boundingBox())!
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      }
      await page.getByRole('button', { name: 'Next question' }).focus()
      const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
      for (const [key, id] of [['Enter', 'a1'], ['Space', 'a2']] as const) {
        await page.keyboard.press(tab)
        await page.keyboard.press(key)
        expect((await heard(page) as { id: string }[]).at(-1)!.id).toBe(id)
        const ring = await buttons.nth(Number(id[1]) - 1).evaluate((el) => {
          const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
          const shades = [outlineColor, getComputedStyle(document.body).backgroundColor].map((color) => {
            const [r, g, b] = color.match(/[\d.]+/g)!.map((part) => Number(part) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
            return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05
          })
          return { line: `${outlineStyle} ${outlineWidth}`, ratio: Math.max(...shades) / Math.min(...shades) }
        })
        expect(ring.line).toBe('solid 3px')
        expect(ring.ratio).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

test.describe('the focus', () => {
  const button = (page: Page, text: string) => card(page, text).getByRole('button')

  test('stays on the button of the same card after a press, an update and new cards in front', async ({ page }) => {
    await visit(page, presenter) // this page makes the change that the button asks for
    await button(page, 'Why clouds').focus()
    await page.keyboard.press('Enter')
    await expect(button(page, 'Why clouds')).toHaveText('Show')
    expect(await focused(page)).toBe('Show “Why clouds can cool and warm at the same time”, Priya Raman')
    await set(page, [...some(5), ...(await items(page)).reverse()])
    expect(await focused(page)).toContain('Show “Why clouds')
  })

  test('goes to the next card when its card goes, or else to the one before, and never to the top of the page', async ({ page, browserName }) => {
    await visit(page, presenter)
    await set(page, some(5))
    await button(page, 'Answer 3').focus()
    await set(page, [...some(2), ...some(2, 4)])
    expect(await focused(page)).toBe('Hide “Answer 4”')
    await set(page, [...some(2), ...some(2, 8)]) // two go together, and others come
    expect(await focused(page)).toBe('Hide “Answer 2”')
    await set(page, some(1))
    expect(await focused(page)).toBe('Hide “Answer 1”')
    await set(page, [])
    expect(await focused(page)).toBe('div') // the empty list
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab') // Safari goes to a button only with Option
    expect(await focused(page), 'the next stop is beside the list').toBe('button')
  })

  test('stays in the list when moderate goes', async ({ page }) => {
    await visit(page, presenter)
    await button(page, 'Why clouds').focus()
    await page.locator('ubc-cards').evaluate((el) => el.removeAttribute('moderate'))
    await settle(page)
    expect(await focused(page)).toBe('div')
  })

  test('is not taken from another part of the page', async ({ page }) => {
    await visit(page, presenter)
    await page.getByRole('button', { name: 'Next question' }).focus()
    await set(page, [])
    expect(await page.evaluate(() => document.activeElement!.textContent)).toBe('Next question')
  })
})

test.describe('a person who reads', () => {
  test('keeps their place while 300 cards arrive in 10 s, in order', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter, 390, 844)
    await set(page, some(40))
    await pass(page, 50)
    await page.evaluate(() => scrollTo(0, 1200))
    const top = () => card(page, /^Answer 20\D*$/).evaluate((el) => el.getBoundingClientRect().top)
    const before = await top()
    for (let count = 70; count <= 340; count += 30) {
      await page.locator('ubc-cards').evaluate((el, all) => {
        // Thirty separate updates in each second.
        all.slice(-30).forEach((_, i) => setTimeout(() => { (el as Cards).items = all.slice(0, all.length - 29 + i) }, i * 33))
      }, some(count))
      await pass(page, 1000)
      expect(await top()).toBe(before)
      expect(await page.evaluate(() => scrollY)).toBe(1200)
    }
    expect(await page.locator('ubc-cards .text').allTextContents()).toEqual(some(340).map(({ text }) => text))
  })

  for (const anchoring of [true, false])
    test(`keeps their place when cards arrive above, in a browser ${anchoring ? 'with' : 'without'} scroll anchoring`, async ({ page }) => {
      if (!anchoring) await page.addInitScript(() => {
        const real = CSS.supports.bind(CSS) as (...args: string[]) => boolean
        CSS.supports = (...args: string[]) => args[0] !== 'overflow-anchor' && real(...args)
      })
      await visit(page, presenter, 390, 844)
      if (!anchoring) await adjust(page, 'html { overflow-anchor: none }')
      await set(page, some(40, 100))
      await page.evaluate(() => scrollTo(0, 1200))
      await settle(page)
      const top = () => card(page, 'Answer 120').evaluate((el) => el.getBoundingClientRect().top)
      const before = await top()
      await set(page, [...some(5), ...some(40, 100)])
      expect(Math.abs(await top() - before)).toBeLessThan(2)
      await set(page, some(35, 105)) // and when cards above go
      expect(Math.abs(await top() - before)).toBeLessThan(2)
      // At the top of the page there is nothing to keep: the newest shows.
      await page.evaluate(() => scrollTo(0, 0))
      await settle(page)
      await set(page, some(40, 100))
      expect(await page.evaluate(() => scrollY)).toBe(0)
    })

  test('keeps selected words when others arrive', async ({ page }) => {
    await visit(page, phone)
    await set(page, some(3))
    const same = await card(page, 'Answer 2').locator('.text').evaluate((el) => { (window as unknown as { kept: Node }).kept = el.firstChild!; return true })
    await set(page, some(9))
    expect(await card(page, 'Answer 2').locator('.text').evaluate((el) => (window as unknown as { kept: Node }).kept === el.firstChild)).toBe(same)
  })
})

test.describe('what a screen reader says', () => {
  const start = async (page: Page) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 100)
  }
  const voice = (page: Page) => page.locator('ubc-cards').getByRole('status').first()
  const update = async (page: Page, all: Card[], ms = 200) => { await set(page, all); await pass(page, ms) }

  test('is nothing on the first load', async ({ page }) => {
    await start(page)
    await pass(page, 20_000)
    await expect(voice(page)).toHaveText('')
    await expect(voice(page)).toHaveAttribute('aria-live', 'polite')
  })

  test('is a count of what arrives, at most every 5 s', async ({ page }) => {
    await start(page)
    await page.locator('ubc-cards').evaluate((el) => {
      const spoken: [number, string][] = []
      Object.assign(window, { spoken })
      for (const each of el.shadowRoot!.querySelectorAll('[role=status]'))
        new MutationObserver(() => { if (each.textContent) spoken.push([Date.now(), each.textContent]) }).observe(each, { childList: true, characterData: true, subtree: true })
    })
    const spoken = () => page.evaluate(() => (window as unknown as { spoken: [number, string][] }).spoken)
    await update(page, some(7))
    await update(page, some(8))
    await update(page, some(12))
    expect((await spoken()).map(([, words]) => words)).toEqual(['7 new answers. 7 in all.'])
    await pass(page, 5000)
    expect((await spoken()).map(([, words]) => words)).toEqual(['7 new answers. 7 in all.', '5 new answers. 12 in all.'])
    await pass(page, 6000)
    await update(page, some(13))
    const all = await spoken()
    expect(all.map(([, words]) => words)).toEqual(['7 new answers. 7 in all.', '5 new answers. 12 in all.', '1 new answer. 13 in all.'])
    for (let i = 1; i < all.length; i++) expect(all[i]![0] - all[i - 1]![0]).toBeGreaterThanOrEqual(5000)
  })

  test('is nothing for a card that only changes, goes, or comes back', async ({ page }) => {
    await start(page)
    const first = await items(page)
    await update(page, [...first].reverse())
    await update(page, first.slice(2))
    await update(page, first)
    await update(page, first.map((each) => ({ ...each, text: `${each.text}!` })))
    await pass(page, 6000)
    await expect(voice(page)).toHaveText('')
  })

  test('does not stay in the page as an old count', async ({ page }) => {
    await start(page)
    await update(page, some(3))
    await expect(voice(page)).toHaveText('3 new answers. 3 in all.')
    await pass(page, 10_000)
    await expect(voice(page)).toHaveText('')
  })

  test('is what a press did, when items say so', async ({ page }) => {
    await start(page)
    const button = card(page, 'Why clouds').getByRole('button')
    const result = page.locator('ubc-cards').getByRole('status').last()
    await button.press('Enter')
    await pass(page, 200)
    await expect(result).toHaveText('Hidden')
    await button.press('Enter')
    await pass(page, 200)
    await expect(result).toHaveText('Shown')
  })
})

test.describe('on a stage', () => {
  const size = (page: Page) => page.locator('ubc-cards .text').first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

  for (const path of [projector, live])
    test(`${path} fits its window, at 24 px or more, and fills it`, async ({ page }) => {
      if (path === live) await stopClock(page)
      for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080]] as const) {
        await visit(page, path, width, height)
        if (path === live) await pass(page, 20_000)
        const what = `${width} x ${height}`
        expect(await page.evaluate(() => [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight]), what).toEqual([0, 0])
        const all = await words(page)
        expect(all.filter((each) => each.size < 24), `${what}: under 24 px`).toEqual([])
        expect(all.filter((each) => each.left < 0 || each.top < 0 || each.right > width || each.bottom > height), `${what}: off the screen`).toEqual([])
        await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
        const [list, aside] = [(await page.locator('ubc-cards').boundingBox())!, (await page.locator('ubc-stage .aside').boundingBox())!]
        expect(aside.y - (list.y + list.height), `${what}: empty space below`).toBeLessThan(height * 0.06)
        const last = Math.max(...all.filter((each) => each.top < aside.y).map((each) => each.bottom))
        expect(last, `${what}: the words reach the lower part`).toBeGreaterThan(height * 0.62)
        if (width === 1920) expect(await size(page)).toBeGreaterThanOrEqual(36)
      }
    })

  test('it takes the size of the stage, and asks for a new fit only when what it shows changes', async ({ page }) => {
    await visit(page, projector)
    const before = await size(page)
    expect(before).toBe(await page.locator('ubc-cards').evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--ubc-stage-size'))))
    await record(page, 'ubc-refit', false)
    await set(page, await items(page))
    expect(await heard(page)).toHaveLength(0)
    await set(page, [...(await items(page)), ...some(14)])
    expect(await heard(page)).toHaveLength(1)
    expect(await size(page)).toBeLessThan(before)
    await set(page, some(1))
    expect(await size(page)).toBeGreaterThan(before)
  })

  test('a long list scrolls alone, and new cards keep the place', async ({ page }) => {
    await visit(page, projector, 1024, 768)
    await set(page, some(80))
    const scroller = page.getByRole('region', { name: 'Content' })
    await scroller.evaluate((el) => el.scrollTo(0, 400))
    await settle(page)
    const top = () => card(page, 'Answer 40').evaluate((el) => el.getBoundingClientRect().top)
    const before = await top()
    await set(page, some(95))
    expect(await top()).toBe(before)
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
  })

  test('the words for no answers are as large as the stage allows', async ({ page }) => {
    await stopClock(page)
    await visit(page, live)
    await pass(page, 100)
    const first = (await words(page)).find(({ text }) => text === 'Yours can be first')!
    expect(first.size).toBeGreaterThanOrEqual(40)
    await pass(page, 200)
    await expect(page.locator('ubc-message').getByRole('status'), 'it is part of the page that opens').toHaveText('')
  })
})

test('an app adjusts it with named values', async ({ page }) => {
  await visit(page, phone)
  const look = () => cards(page).first().evaluate((li) => {
    const { borderTopColor } = getComputedStyle(li)
    return { borderTopColor, weight: getComputedStyle(li.querySelector('.text')!).fontWeight, columns: getComputedStyle(li.parentElement!).gridTemplateColumns.split(' ').length }
  })
  expect((await look()).columns).toBeGreaterThan(1)
  await adjust(page, ':root { --ubc-cards-line: rgb(1, 2, 3); --ubc-cards-weight: 300; --ubc-cards-column: 100% }')
  expect(await look()).toEqual({ borderTopColor: 'rgb(1, 2, 3)', weight: '300', columns: 1 })
})
