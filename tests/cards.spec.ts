import { expect, test, type Page } from '@playwright/test'
import { contrast } from './look.ts'
import { adjust, background, checkExamples, listen, pass, settle, sideways, stopClock, visit, words } from './pages.ts'

type Card = { id: string | number; text: string; by?: string | null; hidden?: boolean }
type Cards = HTMLElement & { items: Card[] }

const [presenter, projector, phone, live] = ['presenter', 'projector', 'phone', 'live'].map(
  (name) => `examples/cards/${name}.html`,
) as [string, string, string, string]

checkExamples([presenter, projector, phone])
test.describe('the page where answers arrive', () => {
  test.beforeEach(({ page }) => page.clock.install())
  checkExamples([live], async (page) => {
    await pass(page, 20_000)
    if (await page.locator('ubc-cards').evaluate((el) => Boolean(el.shadowRoot)))
      await expect(page.locator('ubc-cards li')).toHaveCount(8)
  })
})

const set = async (page: Page, items: unknown) => {
  await page.locator('ubc-cards').evaluate((el, value) => {
    ;(el as Cards).items = value as Card[]
  }, items)
  await settle(page)
}
const items = (page: Page) => page.locator('ubc-cards').evaluate((el) => (el as Cards).items)
/** The cards that the element draws, and not the list from the server. */
const cards = (page: Page) => page.locator('ubc-cards li[part="card"]')
const card = (page: Page, text: string | RegExp) => cards(page).filter({ hasText: text })
const some = (count: number, from = 1): Card[] =>
  Array.from({ length: count }, (_, i) => ({ id: `n${from + i}`, text: `Answer ${from + i}` }))
/** The name of what has the focus, inside elements too. */
const focused = (page: Page) =>
  page.evaluate(() => {
    let el = document.activeElement
    while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement
    return el?.getAttribute('aria-label') ?? el?.localName
  })
/** Counts an event of the cards, and keeps each detail. The page's own listener does not run, unless it must. */
const record = (page: Page, name: string, only = true) =>
  page.evaluate(
    ([name, only]) => {
      const heard: unknown[] = []
      Object.assign(window, { heard })
      addEventListener(
        name as string,
        (event) => {
          heard.push((event as CustomEvent).detail)
          if (only) event.stopImmediatePropagation()
        },
        true,
      )
    },
    [name, only] as const,
  )
const heard = (page: Page) => page.evaluate(() => (window as unknown as { heard: unknown[] }).heard)

test.describe('what people wrote', () => {
  test('is a list, in the order of items, with each name after its words', async ({ page }) => {
    await visit(page, phone)
    const list = page.locator('ubc-cards ul[part="list"]')
    await expect(page.locator('ubc-cards').getByRole('list')).toHaveCount(1)
    await expect(list).toHaveAttribute('role', 'list') // for Safari
    await expect(list.getByRole('listitem')).toHaveCount(6)
    expect((await list.getByRole('listitem').allInnerTexts()).map((text) => text.split(/\n+/))).toEqual(
      (await items(page)).map(({ text, by }) => (by ? [text, by] : [text])),
    )
    await set(page, [...some(3)].reverse())
    await expect(list.getByRole('listitem')).toHaveText(['Answer 3', 'Answer 2', 'Answer 1'], { useInnerText: true })
    await expect(page.locator('ubc-cards').getByRole('button')).toHaveCount(0)
  })

  test('is words, never HTML, and keeps its line breaks', async ({ page }) => {
    await visit(page, presenter)
    const html = '<img src=x onerror=alert(1)><b>Bold</b>'
    await set(page, [
      { id: '1', text: html, by: html },
      { id: '2', text: 'Uno\nDos' },
    ])
    await expect(card(page, 'Bold')).toContainText(html + html)
    await expect(page.locator('ubc-cards').locator('img, b')).toHaveCount(0)
    expect((await card(page, 'Uno').locator('.text').innerText()).split('\n')).toEqual(['Uno', 'Dos'])
  })

  test('goes from the right in a language that does, with its name, and the button stays', async ({ page }) => {
    await visit(page, presenter)
    const sides = (text: string) =>
      card(page, text).evaluate((li) => {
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
    for (const [path, width] of [
      [presenter, 1440],
      [presenter, 320],
      [phone, 320],
    ] as const) {
      await visit(page, path, width, 640)
      await set(page, [
        { id: '1', text: '' },
        { id: '2', text: ' \n', by: 'Sam' },
        { id: '3', text: 'w'.repeat(2000), by: 'm'.repeat(2000) },
        { id: '4', text: '🎉👩🏽‍🔬' },
      ])
      await expect(page.locator('ubc-cards').getByText('No words', { exact: true })).toHaveCount(2)
      expect(await sideways(page)).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > width)).toEqual([])
      await expect(card(page, '🎉')).toBeVisible()
    }
  })

  test('has names that are quieter than the words', async ({ page }) => {
    for (const path of [presenter, projector]) {
      await visit(page, path)
      const look = (part: string) =>
        page
          .locator(`ubc-cards ${part}`)
          .first()
          .evaluate((el) => {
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

  test('a bad item is left out with a warning, and never keeps words that the same update takes away', async ({
    page,
  }) => {
    const said = listen(page)
    await visit(page, phone)
    const fine = { id: '1', text: 'Fine' }
    for (const bad of [
      { id: '3', text: null },
      { id: NaN, text: 'x' },
      { id: Infinity, text: 'x' },
      { id: null, text: 'x' },
      { id: true, text: 'x' },
      { id: { $oid: '3' }, text: 'x' },
      { id: '3' },
      null,
      'words',
      { id: '3', text: 'x', by: {} },
    ]) {
      await set(page, [fine, { id: '2', text: 'RUDE' }])
      await expect(cards(page)).toHaveCount(2)
      await set(page, [fine, bad])
      await expect(cards(page), JSON.stringify(bad)).toHaveText(['Fine'], { useInnerText: true })
    }
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/<ubc-cards> left out an item that is not { id: string \| number, text: string/)
    await set(page, [{ id: '1', text: 'A row from a database', by: null, hidden: null }])
    await expect(cards(page)).toHaveText(['A row from a database'], { useInnerText: true })
  })

  test('a row as SQLite, Postgres or Mongo gives it is a card, and its id stays as it is', async ({ page }) => {
    const said = listen(page)
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    const rows = [
      { id: 7, text: 'From SQLite', by: null, hidden: 0, at: '2026-01-09 10:15:00' },
      { id: 0, text: 'Its first row', by: 'Ada', hidden: 1 },
      { id: '9007199254740993', text: 'From Postgres, with a bigint', by: null, hidden: false },
      { id: '65a1b2c3d4e5f60718293a4b', text: 'From Mongo', hidden: null, at: new Date(0) },
    ]
    await set(page, rows)
    await expect(cards(page)).toHaveCount(4)
    expect((await items(page)).map(({ id }) => id)).toEqual(rows.map(({ id }) => id))
    await page.waitForTimeout(600) // Show needs a rest
    for (const { text, hidden } of rows)
      await card(page, text)
        .getByRole('button', { name: hidden ? 'Show' : 'Hide' })
        .click()
    expect(await heard(page)).toEqual(rows.map(({ id, hidden }) => ({ id, hidden: !hidden })))
    await set(
      page,
      rows.map((row) => (row.id === 7 ? { ...row, hidden: 1 } : row)),
    )
    await expect(card(page, 'From SQLite').getByRole('button')).toHaveText('Show')
    expect(said).toEqual([])
  })

  test('a hidden card with a number as its id does not show without moderate', async ({ page }) => {
    await visit(page, phone)
    await set(page, [
      { id: 1, text: 'Fine', hidden: 0 },
      { id: 2, text: 'RUDE', hidden: 1 },
      { id: 3, text: 'RUDE', hidden: 'false' },
    ])
    await expect(cards(page)).toHaveText(['Fine'], { useInnerText: true })
  })

  test('1 and then "1" is the same card: its focus, its state and its place stay, and its event has the last id', async ({
    page,
  }) => {
    const said = listen(page)
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    await set(page, [
      { id: 1, text: 'One' },
      { id: 2, text: 'Two', hidden: 1 },
    ])
    await card(page, 'One').getByRole('button').focus()
    await cards(page).evaluateAll((all) => Object.assign(window, { all }))
    await set(page, [
      { id: '1', text: 'One' },
      { id: '2', text: 'Two', hidden: true },
    ])
    expect(
      await cards(page).evaluateAll((all) =>
        all.every((each, i) => each === (window as unknown as { all: Element[] }).all[i]),
      ),
    ).toBe(true)
    expect(await focused(page)).toBe('Hide “One”')
    await expect(card(page, 'Two').getByText('Hidden', { exact: true })).toBeVisible()
    await card(page, 'One').getByRole('button').click()
    await set(page, [
      { id: 1, text: 'One', hidden: 1 },
      { id: 2, text: 'Two', hidden: 1 },
    ])
    await expect(page.locator('ubc-cards .voice').last()).toHaveText('Hidden: “One”')
    await page.waitForTimeout(600)
    await card(page, 'One').getByRole('button').click()
    expect(await heard(page)).toEqual([
      { id: '1', hidden: true },
      { id: 1, hidden: false },
    ])
    expect(said).toEqual([])
  })

  test('a card whose id changes from 1 to "1" is not a new card for a screen reader', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 200)
    const voice = page.locator('ubc-cards .voice').first()
    await set(page, [
      { id: 1, text: 'One' },
      { id: 2, text: 'Two' },
    ])
    await pass(page, 200)
    await expect(voice, 'they are new on this page').toHaveText('New answers: 2. 2 in all.')
    await set(page, [
      { id: '1', text: 'One' },
      { id: '2', text: 'Two' },
    ])
    await pass(page, 8000) // the old words go after 7 s, and new ones come after 5 s
    await expect(voice).toHaveText('')
  })

  test('items with one id are all drawn, and one that is hidden hides them all', async ({ page }) => {
    const said = listen(page)
    const isShared = (each: string) => each.includes('as a number and as text')
    for (const path of [phone, presenter]) {
      await visit(page, path)
      said.length = 0
      const other = { id: 2, text: 'Other' }
      const hiddenOnes = cards(page).filter({ has: page.locator('.state:visible') })
      for (const [first, second, third] of [
        [1, '1', 1],
        ['1', 1, '1'],
        ['1', '1', '1'],
        [1, 1, 1],
      ] as const) {
        const copies = [
          { id: first, text: 'Copy' },
          { id: second, text: 'Copy' },
        ]
        await set(page, [...copies, other])
        await expect(cards(page)).toHaveCount(3)
        await expect(hiddenOnes).toHaveCount(0)
        const isAllHidden = async (count: number) => {
          if (path === presenter) {
            await expect(hiddenOnes).toHaveCount(count)
            await expect(cards(page)).toHaveCount(count + 1)
          } else {
            await expect(cards(page)).toHaveText(['Other'], { useInnerText: true })
            expect(await page.locator('ubc-cards').evaluate((el) => el.shadowRoot!.innerHTML)).not.toContain('Copy')
          }
        }
        for (const at of [0, 1]) {
          await set(page, [...copies.map((each, i) => (i === at ? { ...each, hidden: 1 } : each)), other])
          await isAllHidden(2)
          await set(page, [...copies, other])
          await expect(hiddenOnes).toHaveCount(0)
          await expect(cards(page)).toHaveCount(3)
        }
        // A third copy comes later: a hidden one hides those that show, and one that is not hidden stays hidden with the others.
        await set(page, [...copies, other, { id: third, text: 'Copy', hidden: true }])
        await isAllHidden(3)
        await set(page, [{ ...copies[0]!, hidden: true }, copies[1]!, other])
        await set(page, [
          { ...copies[0]!, hidden: true },
          copies[1]!,
          other,
          { id: third, text: 'Copy', hidden: false },
        ])
        await isAllHidden(3)
      }
      expect(said.filter(isShared), path).toHaveLength(1)
    }
  })

  test('a hidden item that is not right hides the good card with its id', async ({ page }) => {
    await visit(page, phone)
    // An app can add changes to the end of its list, and a server can take the words out of a hidden card.
    for (const change of [
      { id: 5, hidden: true },
      { id: '5', text: null, hidden: 1 },
    ])
      for (const isFirst of [true, false]) {
        const good = [
          { id: 5, text: 'RUDE' },
          { id: 6, text: 'Fine' },
        ]
        await set(page, isFirst ? [change, ...good] : [...good, change])
        await expect(cards(page)).toHaveText(['Fine'], { useInnerText: true })
      }
  })

  test('any value of hidden but false, 0 and nothing hides the card', async ({ page }) => {
    await visit(page, phone)
    for (const hidden of [1, true, 'true', 'false', '', {}, []]) {
      await set(page, [
        { id: '1', text: 'Fine' },
        { id: '2', text: 'RUDE' },
      ])
      await expect(cards(page)).toHaveCount(2)
      await set(page, [
        { id: '1', text: 'Fine' },
        { id: '2', text: 'RUDE', hidden },
      ])
      await expect(cards(page), JSON.stringify(hidden)).toHaveText(['Fine'], { useInnerText: true })
    }
    await set(
      page,
      [false, 0, null].map((hidden, i) => ({ id: `${i}`, text: 'Fine', hidden })),
    )
    await expect(cards(page)).toHaveCount(3)
  })

  test('a value that is not a list draws no cards, and warns', async ({ page }) => {
    const said = listen(page)
    await visit(page, phone)
    for (const wrong of [null, 'words', { id: '1', text: 'x' }]) {
      await set(page, some(2))
      await set(page, wrong)
      await expect(cards(page)).toHaveCount(0)
      await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
    }
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/items must be a list/)
  })
})

test.describe('an empty list', () => {
  test('has words, and a page can give its own', async ({ page }) => {
    await visit(page, phone)
    await set(page, [])
    await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
    await expect(page.locator('ubc-cards li:visible'), 'the words of the server are old now').toHaveCount(0)
    await page
      .locator('ubc-cards')
      .evaluate((el) =>
        el.append(Object.assign(document.createElement('p'), { slot: 'empty', textContent: 'Be the first.' })),
      )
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
    expect(
      await page.evaluate(() => {
        const next = document.createElement('ubc-cards')
        next.innerHTML = '<ul><li>From the server</li></ul>'
        document.querySelector('ubc-cards')!.replaceWith(next)
        const isShown = [next.querySelector('li')!, next.shadowRoot.querySelector('.empty')!].map((el) =>
          el.checkVisibility(),
        )
        return isShown
      }),
      'before the first frame',
    ).toEqual([true, false])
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
    await set(page, [
      { id: '1', text: 'Seen' },
      { id: '2', text: 'Rude', hidden: true },
    ])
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
    await expect(page.locator('ubc-cards').getByText('Hidden', { exact: true }).filter({ visible: true })).toHaveCount(
      1,
    )
    expect(said).toEqual([])
  })

  test('a press sends one event, and the card changes only when items say so', async ({ page }) => {
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    const it = card(page, 'Why clouds')
    const before = await it.innerText()
    await it.getByRole('button').click()
    await settle(page)
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
    expect(await it.innerText()).toBe(before)
    await set(
      page,
      (await items(page)).map((each) => (each.id === 'a2' ? { ...each, hidden: true } : each)),
    )
    await expect(it.getByRole('button')).toHaveText('Show')
    await expect(it.getByText('Hidden', { exact: true })).toBeVisible()
    await page.waitForTimeout(600)
    await it.getByRole('button').click()
    expect(await heard(page)).toEqual([
      { id: 'a2', hidden: true },
      { id: 'a2', hidden: false },
    ])
  })

  test('a name of a button begins with its visible word, and says which card', async ({ page }) => {
    await visit(page, presenter)
    await set(page, [
      { id: '1', text: 'The units', by: 'Sam' },
      { id: '2', text: 'The units', hidden: true },
      { id: '3', text: '', by: 'Priya' },
      { id: '4', text: '' },
      { id: '5', text: `Why clouds ${'can cool and warm '.repeat(20)}` },
      { id: '6', text: '👩🏽‍🔬'.repeat(200) },
    ])
    const buttons = page.locator('ubc-cards').getByRole('button')
    for (const [i, name] of [
      'Hide “The units”, Sam',
      'Show “The units”',
      'Hide “No words”, Priya',
      'Hide “No words”',
    ].entries())
      await expect(buttons.nth(i)).toHaveAccessibleName(name)
    await expect(buttons.nth(4)).toHaveAccessibleName(/^Hide “Why clouds can .{20,60}…”$/)
    await expect(buttons.nth(5), 'a picture is never cut in two').toHaveAccessibleName(/^Hide “(👩🏽‍🔬)+…”$/u)
    for (const button of await buttons.all())
      expect((await button.getAttribute('aria-label'))!.startsWith(await button.innerText())).toBe(true)
  })

  test('each button is 44 px, has a ring of 3 to 1, and works by keyboard', async ({ page, browserName }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await visit(page, presenter, 390, 844)
      await record(page, 'ubc-moderate')
      const buttons = page.locator('ubc-cards').getByRole('button')
      for (const button of await buttons.all()) {
        const box = (await button.boundingBox())!
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      }
      await page.getByRole('button', { name: 'Next question' }).focus()
      const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
      for (const [key, id] of [
        ['Enter', 'a1'],
        ['Space', 'a2'],
      ] as const) {
        await page.keyboard.press(tab)
        await page.keyboard.press(key)
        expect(((await heard(page)) as { id: string }[]).at(-1)!.id).toBe(id)
        const ring = await buttons.nth(Number(id[1]) - 1).evaluate((el) => {
          const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
          return {
            line: `${outlineStyle} ${outlineWidth}`,
            color: outlineColor,
            page: getComputedStyle(document.body).backgroundColor,
          }
        })
        expect(ring.line).toBe('solid 3px')
        expect(contrast(ring.color, ring.page)).toBeGreaterThanOrEqual(3)
      }
    }
  })
})

test.describe('a double press', () => {
  /** A page that answers each event after `delay` ms. It changes the card, or takes it away. */
  const answering = (page: Page, delay: number, takesAway = false) =>
    page.locator('ubc-cards').evaluate(
      (el, [delay, takesAway]) => {
        const heard: { id: string; hidden: boolean }[] = []
        Object.assign(window, { heard })
        addEventListener(
          'ubc-moderate',
          (event) => {
            event.stopImmediatePropagation()
            const { id, hidden } = (event as CustomEvent<{ id: string; hidden: boolean }>).detail
            heard.push({ id, hidden })
            const answer = () => {
              const all = (el as Cards).items
              ;(el as Cards).items = takesAway
                ? all.filter((each) => each.id !== id)
                : all.map((each) => (each.id === id ? { ...each, hidden } : each))
            }
            if (delay) setTimeout(answer, delay)
            else answer()
          },
          true,
        )
      },
      [delay, takesAway] as const,
    )
  const middle = async (page: Page) => {
    const box = (await card(page, 'Why clouds').getByRole('button').boundingBox())!
    return [box.x + box.width / 2, box.y + box.height / 2] as const
  }
  const second = async (page: Page, wait: number, clickCount: number) => {
    const place = await middle(page)
    await page.mouse.click(...place)
    await pass(page, wait)
    await page.mouse.move(...place)
    await page.mouse.down({ clickCount })
    await page.mouse.up({ clickCount })
  }
  const hold = async (page: Page, key: string) => {
    await card(page, 'Why clouds').getByRole('button').focus()
    for (let i = 0; i < 15; i++) {
      await page.keyboard.down(key)
      await pass(page, 40)
    }
    await page.keyboard.up(key)
  }
  const ways: [string, (page: Page) => Promise<void>][] = [
    ['a double-click', (page) => second(page, 60, 2)],
    ['a slow double-click', (page) => second(page, 650, 2)],
    ['a double tap', (page) => second(page, 250, 1)],
    ['a held Enter', (page) => hold(page, 'Enter')],
    ['a held Space', (page) => hold(page, 'Space')],
  ]
  for (const delay of [0, 150])
    for (const [name, press] of ways)
      test(`${name} hides a card once, on a page that answers after ${delay} ms`, async ({ page }) => {
        await stopClock(page)
        await visit(page, presenter)
        await pass(page, 1000)
        await answering(page, delay)
        await press(page)
        await pass(page, 700)
        expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
        const button = card(page, 'Why clouds').getByRole('button')
        await expect(button).toHaveText('Show')
        // A person who means it a moment later is heard.
        await button.click()
        await pass(page, 200)
        await expect(button).toHaveText('Hide')
      })

  for (const [name, press] of ways.filter(([name]) => name.startsWith('a held'))) // two clicks or taps can be two cards, and Hide never waits
    test(`${name} does not reach the card that takes the place of one that went`, async ({ page }) => {
      await stopClock(page)
      await visit(page, presenter)
      await pass(page, 1000)
      await answering(page, 0, true)
      await press(page)
      await pass(page, 700)
      expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
      await card(page, 'The units').getByRole('button').click()
      expect(await heard(page)).toHaveLength(2)
    })

  test('a second tap before the page answers asks for the same again', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await answering(page, 1000)
    await second(page, 100, 1)
    await pass(page, 1500)
    expect(await heard(page)).toEqual([
      { id: 'a2', hidden: true },
      { id: 'a2', hidden: true },
    ])
    await expect(card(page, 'Why clouds').getByRole('button')).toHaveText('Show')
  })

  for (const answer of ['marks', 'removes', 'moves'])
    for (const gap of [150, 350, 600])
      for (const way of ['pointer', 'keyboard'])
        test(`five cards in a row are all hidden, ${gap} ms apart by ${way}, on a page that ${answer} each one`, async ({
          page,
        }) => {
          await stopClock(page) // on a busy computer a real wait is longer, and a longer one is a rest
          await visit(page, presenter)
          await pass(page, 1000)
          await set(page, some(8))
          await pass(page, 50)
          await page.locator('ubc-cards').evaluate((el, answer) => {
            const heard: unknown[] = []
            Object.assign(window, { heard })
            addEventListener(
              'ubc-moderate',
              (event) => {
                event.stopImmediatePropagation()
                const { id, hidden } = (event as CustomEvent<{ id: string; hidden: boolean }>).detail
                heard.push({ id, hidden })
                const all = (el as Cards).items.map((each) => (each.id === id ? { ...each, hidden } : each))
                const others = all.filter((each) => each.id !== id)
                ;(el as Cards).items =
                  answer === 'marks'
                    ? all
                    : answer === 'removes'
                      ? others
                      : [...others, ...all.filter((each) => each.id === id)]
              },
              true,
            )
          }, answer)
          for (let i = 1; i <= 5; i++) {
            const button = card(page, `Answer ${i}`).getByRole('button')
            if (way === 'pointer') {
              const box = (await button.boundingBox())!
              await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
            } else {
              if (i === 1 || answer !== 'removes') await button.focus() // when a card goes, the focus is on the next one already
              await page.keyboard.press('Enter')
            }
            await pass(page, gap)
          }
          expect(await heard(page)).toEqual(some(5).map(({ id }) => ({ id, hidden: true })))
        })

  test('a quick click on the Hide of another card counts, also when the browser calls it a double-click', async ({
    page,
  }) => {
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    await set(page, some(3))
    const box = (await card(page, 'Answer 1').getByRole('button').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    const click = async (clickCount: number) => {
      await page.mouse.down({ clickCount })
      await page.mouse.up({ clickCount })
    }
    await click(1)
    await click(2)
    expect(await heard(page), 'on the same card it is a double-click').toEqual([{ id: 'n1', hidden: true }])
    await set(page, [...some(1, 9), ...some(3)])
    await click(3)
    await click(4)
    expect(await heard(page)).toEqual([
      { id: 'n1', hidden: true },
      { id: 'n9', hidden: true },
    ])
  })

  test('the second click of a slow double-click on Show does nothing', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await answering(page, 2000)
    await pass(page, 600)
    const box = (await card(page, 'waste of time').getByRole('button').boundingBox())!
    await page.mouse.move(box.x + 10, box.y + box.height / 2)
    for (const clickCount of [1, 2]) {
      await page.mouse.down({ clickCount })
      await page.mouse.up({ clickCount })
      await pass(page, 700)
    }
    expect(await heard(page)).toEqual([{ id: 'a4', hidden: false }])
  })

  test('Hide works at once while new cards arrive on top', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await answering(page, 0)
    for (let i = 1; i <= 6; i++) {
      await set(page, [...some(1, i), ...(await items(page))])
      const box = (await cards(page).getByRole('button', { name: /^Hide/ }).nth(2).boundingBox())!
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
      expect(await heard(page)).toHaveLength(i)
      await pass(page, 100)
    }
  })

  test('a press just after the word changed was meant for the old word', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await answering(page, 600)
    await second(page, 800, 1)
    await pass(page, 700)
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
  })

  test('a person who works through several cards quickly is heard each time', async ({ page, browserName }) => {
    await visit(page, presenter)
    await answering(page, 0)
    const buttons = page.locator('ubc-cards').getByRole('button')
    for (const i of [0, 1, 2]) await buttons.nth(i).click()
    expect(((await heard(page)) as { id: string }[]).map(({ id }) => id)).toEqual(['a1', 'a2', 'a3'])
    for (const id of ['a4', 'a5', 'a6']) {
      if (id === 'a4') await buttons.nth(3).focus()
      else await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
      await page.keyboard.press('Enter')
      expect(((await heard(page)) as { id: string }[]).at(-1)!.id).toBe(id)
    }
  })

  for (const [name, gaps] of [
    ['three', [250, 280]],
    ['five', [180, 180, 180, 180]],
    ['twelve', Array<number>(11).fill(400)],
  ] as [string, number[]][])
    for (const way of ['Enter', 'taps'])
      for (const delay of [0, 150])
        test(`a burst of ${name} hides once (${way}), on a page that answers after ${delay} ms, and a press after a rest works`, async ({
          page,
        }) => {
          await stopClock(page) // on a busy computer 400 real ms can be 500, and that is a rest
          await visit(page, presenter)
          await pass(page, 1000)
          await answering(page, delay)
          const place = await middle(page)
          await card(page, 'Why clouds').getByRole('button').focus()
          const press = () => (way === 'Enter' ? page.keyboard.press('Enter') : page.mouse.click(...place))
          await press()
          for (const gap of gaps) {
            await pass(page, gap)
            await press()
          }
          expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
          await pass(page, 650)
          if (way === 'Enter') await press()
          else await card(page, 'Why clouds').getByRole('button').click()
          expect(await heard(page)).toEqual([
            { id: 'a2', hidden: true },
            { id: 'a2', hidden: false },
          ])
        })

  test('a key that was held for a long time needs a rest too', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await answering(page, 0)
    await card(page, 'Why clouds').getByRole('button').focus()
    for (let i = 0; i < 16; i++) {
      await page.keyboard.down('Enter')
      await pass(page, 50)
    }
    await page.keyboard.up('Enter')
    await pass(page, 100)
    await page.keyboard.press('Enter')
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
  })

  test('the words of a card keep their place and their width when it is hidden', async ({ page }) => {
    await visit(page, presenter, 390, 844)
    const words = () =>
      card(page, 'The ice melts')
        .locator('.text')
        .evaluate((el) => {
          const { left, top, width } = el.getBoundingClientRect()
          return { left, top, width }
        })
    const before = await words()
    await card(page, 'The ice melts').getByRole('button').click()
    await expect(card(page, 'The ice melts').getByRole('button')).toHaveText('Show')
    expect(await words()).toEqual(before)
  })

  for (const change of ['moves it to the end', 'gets a new card on top', 'takes it away'])
    test(`a press meant for Hide never shows a card, when the page ${change} 700 ms later`, async ({ page }) => {
      await stopClock(page)
      await visit(page, presenter)
      await pass(page, 1000)
      await answering(page, 0)
      const box = (await card(page, 'The units').getByRole('button').boundingBox())!
      const place = [box.x + box.width / 2, box.y + box.height / 2] as const
      await page.mouse.click(...place)
      await pass(page, 700)
      const all = await items(page)
      const it = all.find(({ id }) => id === 'a3')!
      const others = all.filter(({ id }) => id !== 'a3')
      await set(
        page,
        change.startsWith('moves') ? [...others, it] : change.startsWith('gets') ? [...some(1), ...all] : others,
      )
      await pass(page, 100)
      for (let i = 0; i < 3; i++) await page.mouse.click(...place)
      expect(((await heard(page)) as { hidden: boolean }[]).filter(({ hidden }) => !hidden)).toEqual([])
      await expect(card(page, 'waste of time').getByText('Hidden', { exact: true })).toBeVisible()
    })

  test('Show and Hide never share a place, whatever the width, the columns, the language and the words', async ({
    page,
  }) => {
    const texts = [
      'a',
      'Why clouds can cool and warm at the same time '.repeat(4),
      'لماذا يستغرق المحيط كل هذا الوقت ليسخن؟',
      'w'.repeat(300),
      '',
      '🎉',
    ]
    const all = texts.flatMap((text, i) =>
      [undefined, 'Sam', 'ليلى حداد', 'm'.repeat(200)].flatMap((by, j) =>
        [false, true].map((hidden) => ({ id: `${i}-${j}-${hidden}`, text, by, hidden })),
      ),
    )
    const sides = (word: string) =>
      page
        .locator('ubc-cards')
        .getByRole('button', { name: new RegExp(`^${word}`) })
        .evaluateAll((buttons) =>
          buttons.map((el) => {
            const { left, right, height, width } = el.getBoundingClientRect()
            const edge = el.closest('li')!.getBoundingClientRect()
            const isAtStart =
              Math.abs(getComputedStyle(el).direction === 'rtl' ? edge.right - right : left - edge.left) < 1
            return { left, right, height, width, isAtStart }
          }),
        )
    await visit(page, presenter, 320, 800)
    for (const dir of ['ltr', 'rtl'])
      for (const [width, columns] of [
        [320, 1],
        [390, 1],
        [768, 2],
        [1440, 1],
        [1440, 3],
      ] as const) {
        await page.setViewportSize({ width, height: 800 })
        await page.evaluate((dir) => {
          document.documentElement.dir = dir
        }, dir)
        await adjust(page, `ubc-cards::part(list) { grid-template-columns: repeat(${columns}, minmax(0, 1fr)) }`)
        await set(page, all)
        const [shows, hides] = [await sides('Show'), await sides('Hide')]
        const what = `${dir} ${width} px, ${columns} columns`
        expect([shows.length, hides.length], what).toEqual([24, 24])
        const room = Math.min(
          ...shows.flatMap((show) => hides.map((hide) => Math.max(show.left - hide.right, hide.left - show.right))),
        )
        expect(room, what).toBeGreaterThanOrEqual(24)
        expect(
          shows.filter(({ isAtStart }) => !isAtStart),
          `${what}: Show is at the start of its card`,
        ).toEqual([])
        for (const each of [...shows, ...hides]) expect(Math.min(each.height, each.width)).toBeGreaterThanOrEqual(44)
        expect(await sideways(page)).toBe(0)
      }
  })

  test('a press meant for Show does not show another card that has just moved there', async ({ page }) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 1000)
    await record(page, 'ubc-moderate')
    const three = some(3).map((each) => ({ ...each, hidden: true }))
    await set(page, three)
    await pass(page, 50)
    await pass(page, 600)
    const box = (await card(page, 'Answer 2').getByRole('button').boundingBox())!
    const place = [box.x + 10, box.y + box.height / 2] as const
    await set(page, three.slice(1))
    await pass(page, 50)
    for (let i = 0; i < 4; i++) {
      await page.mouse.click(...place)
      await pass(page, 300)
    }
    expect(await heard(page)).toEqual([])
    await pass(page, 400)
    await card(page, 'Answer 3').getByRole('button').click()
    expect(await heard(page)).toEqual([{ id: 'n3', hidden: false }])
  })

  // The rule for each press: on Hide it hides, and a hidden card is shown only by a person who went to its own Show.
  for (const [i, [columns, dir]] of (
    [
      [1, 'ltr'],
      [1, 'rtl'],
      [2, 'ltr'],
      [2, 'rtl'],
    ] as const
  ).entries())
    test(`a random sequence keeps the rule: ${columns} column(s), ${dir}`, async ({ page }) => {
      test.setTimeout(90_000) // for a computer that is busy
      await stopClock(page)
      await visit(page, presenter, columns === 1 ? 390 : 768, 844)
      await page.evaluate((dir) => {
        document.documentElement.dir = dir
      }, dir)
      await adjust(page, `ubc-cards::part(list) { grid-template-columns: repeat(${columns}, minmax(0, 1fr)) }`)
      let seed = 20261222 + i
      const random = (below: number) => {
        seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff // the same steps each time
        return Math.floor((seed / 0x80000000) * below)
      }
      const pick = <T>(all: T[]) => all[random(all.length)]!
      // The page answers after a while. Sometimes it takes the card away, or moves it to the end.
      await page.locator('ubc-cards').evaluate((el) => {
        const it = el as Cards
        const heard: { id: string; hidden: boolean }[] = []
        Object.assign(window, { heard, wait: 0, then: 0 })
        addEventListener(
          'ubc-moderate',
          (event) => {
            event.stopImmediatePropagation()
            const { id, hidden } = (event as CustomEvent<{ id: string; hidden: boolean }>).detail
            const { wait, then } = window as unknown as { wait: number; then: number }
            heard.push({ id, hidden })
            const answer = () => {
              const all = it.items.map((each) => (each.id === id ? { ...each, hidden } : each))
              const others = all.filter((each) => each.id !== id)
              it.items = then === 1 ? others : then === 2 ? [...others, ...all.filter((each) => each.id === id)] : all
            }
            if (wait) setTimeout(answer, wait)
            else answer()
          },
          true,
        )
      })
      const give = async (all: Card[]) => {
        await set(page, all)
        await pass(page, 20)
      }
      let next = 100
      const change = async () => {
        const all = await items(page)
        const fresh = { ...some(1, next++)[0]!, hidden: random(2) === 0 }
        const it = pick([...all, fresh])
        const others = all.filter((each) => each !== it)
        await give(
          pick([
            [fresh, ...all],
            [...all, fresh],
            [...others, it],
            [it, ...others],
            all.length > 5 ? others : [fresh, ...all],
          ]),
        )
      }
      /** What a press would reach now, such as { word: 'Hide', id: 'n3' }. */
      const target = (point?: readonly [number, number]) =>
        page.locator('ubc-cards').evaluate((el, point) => {
          const root = el.shadowRoot!
          const button = (point ? root.elementFromPoint(...point) : root.activeElement)?.closest('button')
          const [, word, number] = button?.getAttribute('aria-label')?.match(/^(\w+) “Answer (\d+)/) ?? []
          return word ? { word, id: `n${number}` } : undefined
        }, point)

      await give(some(8).map((each, j) => ({ ...each, by: j % 2 ? 'Sam' : undefined, hidden: j % 3 === 0 })))
      await pass(page, 700)
      const counts = { hidden: 0, shown: 0, ignored: 0 }
      for (let step = 0; step < 14; step++) {
        await page.evaluate(([wait, then]) => Object.assign(window, { wait, then }), [
          pick([0, 150, 600, 900]),
          pick([0, 0, 1, 2]),
        ] as const)
        const word = pick(['Hide', 'Show'])
        const buttons = page.locator('ubc-cards').getByRole('button', { name: new RegExp(`^${word}`) })
        const all = await buttons.count()
        if (!all) {
          await change()
          await pass(page, 700)
          continue
        }
        const button = buttons.nth(random(all))
        await button.scrollIntoViewIfNeeded()
        const box = (await button.boundingBox())!
        const point = [box.x + box.width / 2, box.y + box.height / 2] as const
        const byKey = random(2) === 0
        if (byKey) await button.focus()
        const own = new Set([`n${(await button.getAttribute('aria-label'))!.match(/Answer (\d+)/)![1]}`])
        const isMoved = random(3) === 0
        if (isMoved) await change()
        let rest = Infinity
        let before: { word: string; id: string } | undefined
        const isBurst = (word === 'Show' && !byKey) || random(2) === 0
        for (let j = 0, presses = 2 + random(4); j < presses; j++) {
          const at = await target(byKey ? undefined : point)
          const from = (await heard(page)).length
          const isRepeat = j > 0 && random(4) === 0 // a held Enter, or the second click of a double-click
          if (byKey && isRepeat) {
            await page.keyboard.down('Enter') // the key is still down from here
            const first = (await heard(page)).length
            await page.keyboard.down('Enter')
            expect(await heard(page), 'a held key').toHaveLength(first)
            await page.keyboard.up('Enter')
          } else if (byKey) await page.keyboard.press('Enter')
          else {
            await page.mouse.move(...point)
            await page.mouse.down({ clickCount: isRepeat ? 2 : 1 })
            await page.mouse.up({ clickCount: isRepeat ? 2 : 1 })
          }
          const events = ((await heard(page)) as { id: string; hidden: boolean }[]).slice(from)
          const what = `step ${step}, press ${j}: ${byKey ? 'Enter' : 'pointer'}${isRepeat ? ' again' : ''} on ${JSON.stringify(at)}, aimed at ${word} of ${[...own].join()}, after ${rest} ms: ${JSON.stringify(events)}`
          const isDouble = !byKey && isRepeat && before?.word === 'Hide' && before.id === at?.id
          before = at
          if (at?.word === 'Hide' && !isDouble) expect(events, what).toEqual([{ id: at.id, hidden: true }])
          else if (at?.word === 'Show' && events.length) {
            expect(events, what).toEqual([{ id: at.id, hidden: false }])
            expect(own.has(at.id), what).toBe(true)
            expect(rest, what).toBeGreaterThanOrEqual(480)
          } else expect(events, what).toEqual([])
          if (word === 'Show' && j === 0 && !isMoved) expect(events, `${what}: a person who means it`).toHaveLength(1)
          // With the keyboard, the focus goes from Hide to the Show of the same card, so after a rest a person can take it back.
          if (byKey && at?.word === 'Hide') own.add(at.id)
          for (const { hidden } of events) counts[hidden ? 'hidden' : 'shown']++
          if (!events.length) counts.ignored++
          // A pointer that stays after Show was pressed can be over another Show later. So those presses come quickly.
          rest = 20 + random(isBurst ? 420 : 1000)
          await pass(page, rest)
          if (byKey && random(4) === 0) {
            // The card with the focus goes. This is where the focus can go wrong.
            const id = (await target())?.id
            await give((await items(page)).filter((each) => each.id !== id))
          } else if (random(5) === 0) await change()
        }
        await pass(page, 1500)
      }
      expect(counts.hidden).toBeGreaterThan(4)
      expect(counts.shown).toBeGreaterThan(2)
      expect(counts.ignored).toBeGreaterThan(2)
    })

  test('a translated button still sends what it means', async ({ page }) => {
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    const translate = (words: string) =>
      card(page, 'Why clouds')
        .getByRole('button')
        .evaluate((el, words) => {
          el.textContent = words
        }, words)
    await translate('Masquer')
    await card(page, 'Why clouds').getByRole('button').click()
    expect(await heard(page)).toEqual([{ id: 'a2', hidden: true }])
    await set(page, [...(await items(page)), ...some(1)])
    await expect(card(page, 'Why clouds').getByRole('button'), 'an update does not undo the translation').toHaveText(
      'Masquer',
    )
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

  test('goes to the next card when its card goes, or else to the one before, and never to the top of the page', async ({
    page,
    browserName,
  }) => {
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
    expect(await focused(page)).toBe('Answers') // the empty list
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Shift+Tab' : 'Shift+Tab') // Safari goes to a button only with Option
    expect(await focused(page), 'the next stop is beside the list').toBe('button')
  })

  test('never goes to the Show of another card', async ({ page }) => {
    await visit(page, presenter)
    await record(page, 'ubc-moderate')
    const list = (hidden: number[]) => some(5).map((each, i) => ({ ...each, hidden: hidden.includes(i + 1) }))
    await set(page, list([4, 5]))
    await button(page, 'Answer 3').focus()
    await set(
      page,
      list([4, 5]).filter(({ id }) => id !== 'n3'),
    )
    expect(await focused(page), 'the cards after it are hidden').toBe('Hide “Answer 2”')
    await set(page, list([2, 3]))
    await button(page, 'Answer 1').focus()
    await set(page, list([2, 3]).slice(1))
    expect(await focused(page), 'over the hidden ones').toBe('Hide “Answer 4”')
    await set(page, list([2, 3, 4, 5]))
    await button(page, 'Answer 1').focus()
    await set(page, list([2, 3, 4, 5]).slice(1))
    expect(await focused(page)).toBe('Answers')
    await expect(page.getByRole('group', { name: 'Answers' })).toBeFocused()
    await page.waitForTimeout(700)
    await page.keyboard.press('Enter')
    expect(await heard(page)).toEqual([])
    await page.locator('ubc-cards').evaluate((el) => el.setAttribute('unit', 'questions'))
    await expect(page.getByRole('group', { name: 'Questions' })).toBeFocused()
  })

  test('shows its ring on the list too, whole, and not after a pointer', async ({ page, browserName }) => {
    for (const [path, forcedColors] of [
      [presenter, 'none'],
      [projector, 'none'],
      [presenter, 'active'],
    ] as const) {
      await page.emulateMedia({ forcedColors })
      await visit(page, path, 1024, 768)
      const all = page.locator('ubc-cards').getByRole('group', { name: 'Answers' })
      const ring = () =>
        all.evaluate((el) => {
          const { outlineStyle, outlineWidth, outlineOffset, outlineColor } = getComputedStyle(el)
          const reach = parseFloat(outlineWidth) + parseFloat(outlineOffset)
          const box = el.getBoundingClientRect()
          // What can cut it: the window, and each part around it that hides what is outside.
          let room = Math.min(box.left, box.top, innerWidth - box.right)
          for (
            let each: Element | null = el;
            each;
            each = each.assignedSlot ?? each.parentElement ?? ((each.getRootNode() as ShadowRoot).host || null)
          ) {
            if (each === el || getComputedStyle(each).overflowX === 'visible' || each === document.documentElement)
              continue
            const around = each.getBoundingClientRect()
            room = Math.min(room, box.left - around.left, around.right - box.right, box.top - around.top)
          }
          return {
            line: `${outlineStyle} ${outlineWidth}`,
            isWhole: room >= reach,
            isSeen: outlineColor !== getComputedStyle(document.body).backgroundColor,
          }
        })
      const list = path === projector ? some(60) : some(4)
      await page.locator('ubc-cards').evaluate((el) => el.setAttribute('moderate', ''))
      await set(page, list)
      await card(page, /Answer 1\D/)
        .getByRole('button')
        .focus()
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
      await set(page, list.map((each) => ({ ...each, hidden: true })).slice(2))
      await expect(all).toBeFocused()
      expect(await ring(), `${path}, forced colours ${forcedColors}`).toEqual({
        line: 'solid 3px',
        isWhole: true,
        isSeen: true,
      })
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
      expect(await focused(page), 'and the next stop is in the list').toMatch(/^Show/)
    }

    await page.emulateMedia({ forcedColors: 'none' })
    await visit(page, presenter)
    await page.locator('ubc-cards').evaluate((el) =>
      addEventListener(
        'ubc-moderate',
        (event) => {
          event.stopImmediatePropagation()
          ;(el as Cards).items = []
        },
        true,
      ),
    )
    await set(page, some(1))
    await card(page, 'Answer 1').getByRole('button').click()
    await expect(cards(page)).toHaveCount(0)
    expect(
      await page.locator('ubc-cards .all').evaluate((el) => getComputedStyle(el).outlineStyle),
      'after a pointer took the last card away',
    ).toBe('none')
    await page.locator('ubc-cards').getByText('No answers yet.').click()
    expect(
      await page.locator('ubc-cards .all').evaluate((el) => getComputedStyle(el).outlineStyle),
      'after a click on the list',
    ).toBe('none')
  })

  test('stays in the list when moderate goes', async ({ page }) => {
    await visit(page, presenter)
    await button(page, 'Why clouds').focus()
    await page.locator('ubc-cards').evaluate((el) => el.removeAttribute('moderate'))
    await settle(page)
    expect(await focused(page)).toBe('Answers')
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
        all.slice(-30).forEach((_, i) =>
          setTimeout(() => {
            ;(el as Cards).items = all.slice(0, all.length - 29 + i)
          }, i * 33),
        )
      }, some(count))
      await pass(page, 1000)
      expect(await top()).toBe(before)
      expect(await page.evaluate(() => scrollY)).toBe(1200)
    }
    expect(await page.locator('ubc-cards .text').allTextContents()).toEqual(some(340).map(({ text }) => text))
  })

  for (const anchoring of [true, false])
    test(`keeps their place when cards arrive above, in a browser ${anchoring ? 'with' : 'without'} scroll anchoring`, async ({
      page,
    }) => {
      if (!anchoring)
        await page.addInitScript(() => {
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
      expect(Math.abs((await top()) - before)).toBeLessThan(2)
      await set(page, some(35, 105)) // and when cards above go
      expect(Math.abs((await top()) - before)).toBeLessThan(2)
      // At the top of the page there is nothing to keep: the newest shows.
      await page.evaluate(() => scrollTo(0, 0))
      await settle(page)
      await set(page, some(40, 100))
      expect(await page.evaluate(() => scrollY)).toBe(0)
    })

  test('keeps their place near the end of the page when cards above go', async ({ page }) => {
    await visit(page, presenter, 390, 844)
    await set(page, some(45, 100))
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight - innerHeight - 100)) // the page gets shorter than this
    await settle(page)
    const top = () => card(page, 'Answer 140').evaluate((el) => el.getBoundingClientRect().top)
    const before = await top()
    await set(page, some(35, 110))
    expect(Math.abs((await top()) - before)).toBeLessThan(2)
  })

  test('keeps selected words when others arrive', async ({ page }) => {
    await visit(page, phone)
    await set(page, some(3))
    const same = await card(page, 'Answer 2')
      .locator('.text')
      .evaluate((el) => {
        ;(window as unknown as { kept: Node }).kept = el.firstChild!
        return true
      })
    await set(page, some(9))
    expect(
      await card(page, 'Answer 2')
        .locator('.text')
        .evaluate((el) => (window as unknown as { kept: Node }).kept === el.firstChild),
    ).toBe(same)
  })
})

test.describe('what a screen reader says', () => {
  const start = async (page: Page) => {
    await stopClock(page)
    await visit(page, presenter)
    await pass(page, 100)
  }
  const voice = (page: Page) => page.locator('ubc-cards').getByRole('status').first()
  const update = async (page: Page, all: Card[], ms = 200) => {
    await set(page, all)
    await pass(page, ms)
  }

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
        new MutationObserver(() => {
          if (each.textContent) spoken.push([Date.now(), each.textContent])
        }).observe(each, { childList: true, characterData: true, subtree: true })
    })
    const spoken = () => page.evaluate(() => (window as unknown as { spoken: [number, string][] }).spoken)
    await update(page, some(7))
    await update(page, some(8))
    await update(page, some(12))
    expect((await spoken()).map(([, words]) => words)).toEqual(['New answers: 7. 7 in all.'])
    await pass(page, 5000)
    expect((await spoken()).map(([, words]) => words)).toEqual([
      'New answers: 7. 7 in all.',
      'New answers: 5. 12 in all.',
    ])
    await pass(page, 6000)
    await update(page, some(13))
    const all = await spoken()
    expect(all.map(([, words]) => words)).toEqual([
      'New answers: 7. 7 in all.',
      'New answers: 5. 12 in all.',
      'New answers: 1. 13 in all.',
    ])
    for (let i = 1; i < all.length; i++) expect(all[i]![0] - all[i - 1]![0]).toBeGreaterThanOrEqual(5000)
  })

  test('is nothing for a card that only changes, goes, or comes back', async ({ page }) => {
    await start(page)
    const first = await items(page)
    await update(page, [...first].reverse())
    await update(page, first.slice(2))
    await update(page, first)
    await update(
      page,
      first.map((each) => ({ ...each, text: `${each.text}!` })),
    )
    await pass(page, 6000)
    await expect(voice(page)).toHaveText('')
  })

  test('does not stay in the page as an old count', async ({ page }) => {
    await start(page)
    await update(page, some(3))
    await expect(voice(page)).toHaveText('New answers: 3. 3 in all.')
    await pass(page, 10_000)
    await expect(voice(page)).toHaveText('')
  })

  test('is what a press did, when items say so', async ({ page }) => {
    await start(page)
    const button = card(page, 'Why clouds').getByRole('button')
    const result = page.locator('ubc-cards').getByRole('status').last()
    await button.press('Enter')
    await pass(page, 600)
    await expect(result).toHaveText('Hidden: “Why clouds can cool and warm at the same time”')
    await button.press('Enter')
    await pass(page, 200)
    await expect(result).toHaveText('Shown: “Why clouds can cool and warm at the same time”')
  })

  test('is what a press did, also when the focus is somewhere else by then, and for each of two cards', async ({
    page,
  }) => {
    await start(page)
    await record(page, 'ubc-moderate') // this page answers later
    await card(page, 'Why clouds').getByRole('button').press('Enter')
    await card(page, 'The units').getByRole('button').press('Enter')
    await page.getByRole('button', { name: 'Next question' }).focus()
    await pass(page, 1000)
    const result = page.locator('ubc-cards').getByRole('status').last()
    await expect(result).toHaveText('')
    await update(
      page,
      (await items(page)).map((each) => ({ ...each, hidden: true })),
    )
    await expect(result, 'only the cards that were pressed').toHaveText(
      'Hidden: “Why clouds can cool and warm at the same time” Hidden: “The units on the forcing graph”',
    )
  })

  test('is what a press did, also when the page takes the card away', async ({ page }) => {
    await start(page)
    await record(page, 'ubc-moderate')
    await card(page, 'Why clouds').getByRole('button').press('Enter')
    await update(
      page,
      (await items(page)).filter(({ id }) => id !== 'a2' && id !== 'a7'),
    )
    await expect(page.locator('ubc-cards').getByRole('status').last(), 'not the card that nobody pressed').toHaveText(
      'Removed: “Why clouds can cool and warm at the same time”',
    )
  })

  test('counts from the first list that has something in it', async ({ page }) => {
    await stopClock(page)
    await visit(page, 'examples/app/signed-in.html')
    await page.locator('ubc-app').evaluate((el) => el.append(document.createElement('ubc-cards')))
    await update(page, [])
    await update(page, some(40), 6000)
    await expect(voice(page)).toHaveText('')
    await update(page, some(41))
    await expect(voice(page)).toHaveText('New answers: 1. 41 in all.')
  })

  test('waits until a tab in the background is seen', async ({ page }) => {
    await start(page)
    await background(page, true)
    await update(page, some(3), 20_000)
    await expect(voice(page)).toHaveText('')
    await background(page, false)
    await expect(voice(page)).toHaveText('New answers: 3. 3 in all.')
  })
})

test.describe('on a stage', () => {
  const size = (page: Page) =>
    page
      .locator('ubc-cards .text')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

  for (const path of [projector, live])
    test(`${path} fits its window, at 24 px or more, and fills it`, async ({ page }) => {
      if (path === live) await stopClock(page)
      for (const [width, height] of [
        [1024, 768],
        [1440, 900],
        [1920, 1080],
      ] as const) {
        await visit(page, path, width, height)
        if (path === live) await pass(page, 20_000)
        const what = `${width} x ${height}`
        expect(
          await page.evaluate(() => [
            document.documentElement.scrollWidth - innerWidth,
            document.documentElement.scrollHeight - innerHeight,
          ]),
          what,
        ).toEqual([0, 0])
        const all = await words(page)
        expect(
          all.filter((each) => each.size < 24),
          `${what}: under 24 px`,
        ).toEqual([])
        expect(
          all.filter((each) => each.left < 0 || each.top < 0 || each.right > width || each.bottom > height),
          `${what}: off the screen`,
        ).toEqual([])
        await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0)
        const [list, aside] = [
          (await page.locator('ubc-cards').boundingBox())!,
          (await page.locator('ubc-stage .aside').boundingBox())!,
        ]
        expect(aside.y - (list.y + list.height), `${what}: empty space below`).toBeLessThan(height * 0.06)
        const last = Math.max(...all.filter((each) => each.top < aside.y).map((each) => each.bottom))
        expect(last, `${what}: the words reach the lower part`).toBeGreaterThan(height * 0.62)
        if (width === 1920) expect(await size(page)).toBeGreaterThanOrEqual(36)
      }
    })

  test('it takes the size of the stage, and asks for a new fit only when what it shows changes', async ({ page }) => {
    await visit(page, projector)
    const before = await size(page)
    expect(before).toBe(
      await page
        .locator('ubc-cards')
        .evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue('--ubc-stage-size'))),
    )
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

test('unit changes the words for new cards and for none, and nothing else', async ({ page }) => {
  await stopClock(page)
  await visit(page, presenter)
  await pass(page, 100)
  const unit = (value: string) =>
    page.locator('ubc-cards').evaluate((el, value) => el.setAttribute('unit', value), value)
  const names = () =>
    page
      .locator('ubc-cards')
      .getByRole('button')
      .evaluateAll((all) => all.map((each) => each.ariaLabel))
  const before = await names()
  await unit('questions')
  await pass(page, 100)
  expect(await names()).toEqual(before)
  await set(page, [...(await items(page)), ...some(2)])
  await pass(page, 200)
  await expect(page.locator('ubc-cards').getByRole('status').first()).toHaveText('New questions: 2. 9 in all.')
  await set(page, [])
  await pass(page, 100)
  await expect(page.locator('ubc-cards').getByText('No questions yet.')).toBeVisible()
  await unit(' ')
  await pass(page, 100)
  await expect(page.locator('ubc-cards').getByText('No answers yet.')).toBeVisible()
})

test('an app adjusts it with named values', async ({ page }) => {
  await visit(page, phone)
  const look = () =>
    cards(page)
      .first()
      .evaluate((li) => {
        const { borderTopColor } = getComputedStyle(li)
        return {
          borderTopColor,
          weight: getComputedStyle(li.querySelector('.text')!).fontWeight,
          columns: getComputedStyle(li.parentElement!).gridTemplateColumns.split(' ').length,
        }
      })
  expect((await look()).columns).toBeGreaterThan(1)
  await adjust(page, ':root { --ubc-cards-line: rgb(1, 2, 3); --ubc-cards-weight: 300; --ubc-cards-column: 100% }')
  expect(await look()).toEqual({ borderTopColor: 'rgb(1, 2, 3)', weight: '300', columns: 1 })
})
